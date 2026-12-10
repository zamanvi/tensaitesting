<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\CvAccess;
use App\Models\Setting;
use App\Support\CvInterview;
use App\Support\CvPreview;
use App\Support\CvSummarizer;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

// "My CV" for a signed-in student account. The section is free to look at
// for everyone; the assistant is opened by staff (see Talent Passports →
// "Activate CV"), which is what `enabled` reports. Nothing here ever returns
// admin_notes or the raw chat_log.
class StudentCvController extends Controller
{
    // GET /api/student/cv
    public function show(Request $request): JsonResponse
    {
        $access = $this->accessFor($request);

        // Self-serve: a student opens their own My CV without waiting for staff.
        // Staff still control visibility (hold, share link) and approval.
        if (! $access && $request->user()->gateway_type === 'student') {
            $access = CvAccess::activateFor($request->user());
            $access->load(['application', 'candidate']);
        }

        return response()->json($this->payload($access));
    }

    // POST /api/student/cv/answer  { field_key, value?  }   (empty value = skip an optional one)
    public function answer(Request $request): JsonResponse
    {
        $data = $request->validate([
            'field_key' => 'required|string|max:100',
            'value'     => 'nullable|string|max:2000',
        ]);

        $access = $this->accessFor($request);
        if (! $access || ! $access->isActive()) {
            return response()->json(['message' => 'My CV is not open for your account yet.'], 403);
        }

        CvInterview::answer($access, $data['field_key'], $data['value'] ?? null);

        return response()->json($this->payload($this->accessFor($request)));
    }

    // POST /api/student/cv/submit  { consent: true }
    // "I finished my CV — please review it." This does NOT put the CV in All
    // Applications; staff do that after checking it.
    public function submit(Request $request): JsonResponse
    {
        $request->validate(['consent' => 'required|accepted']);

        $access = $this->accessFor($request);

        if (! $access || ! $access->isActive()) {
            return response()->json(['message' => 'My CV is not open for your account yet.'], 403);
        }
        if ($access->sent_at) {
            return response()->json(['message' => 'Your CV has already been sent to our team.'], 422);
        }

        $missing = $access->missingRequired();
        if ($missing) {
            return response()->json([
                'message' => 'Please fill in the required details first: ' . implode(', ', $missing),
                'missing' => $missing,
            ], 422);
        }

        $access->submitForReview();

        return response()->json($this->payload($this->accessFor($request)));
    }

    // POST /api/student/cv/visibility  { public: bool }
    // The person chooses whether their approved CV is listed on the Skilled Worker
    // Mobility page. Turning it on needs staff approval first (sent_at). Staff can
    // still hold the CV at any time, which hides it whatever this says.
    public function visibility(Request $request): JsonResponse
    {
        $data = $request->validate(['public' => 'required|boolean']);

        $access = $this->accessFor($request);
        if (! $access || ! $access->isActive()) {
            return response()->json(['message' => 'My CV is not open for your account yet.'], 403);
        }

        if ($data['public']) {
            if (! $access->sent_at) {
                return response()->json(['message' => 'Your CV can be shown after our team approves it.'], 422);
            }
            $access->forceFill(['public_enabled' => true])->save();
            $access->ensureToken();
        } else {
            $access->forceFill(['public_enabled' => false])->save();
        }

        return response()->json($this->payload($this->accessFor($request)));
    }

    // POST /api/student/cv/proofs  { title, url }
    // A proof is a link the person keeps in their own drive. Staff check it before it is shown.
    public function addProof(Request $request): JsonResponse
    {
        $data = $request->validate([
            'title' => 'required|string|max:160',
            'url'   => 'required|url:http,https|max:500',
        ]);

        $access = $this->accessFor($request);
        if (! $access || ! $access->isActive()) {
            return response()->json(['message' => 'My CV is not open for your account yet.'], 403);
        }

        $access->proofs()->create(['title' => $data['title'], 'url' => $data['url']]);

        return response()->json($this->payload($this->accessFor($request)));
    }

    // PATCH /api/student/cv/proofs/{id}  { title, url }
    // Editing a link sends it back to "not checked": staff must open the new link again.
    public function updateProof(Request $request, int $id): JsonResponse
    {
        $data = $request->validate([
            'title' => 'required|string|max:160',
            'url'   => 'required|url:http,https|max:500',
        ]);

        $access = $this->accessFor($request);
        if (! $access || ! $access->isActive()) {
            return response()->json(['message' => 'My CV is not open for your account yet.'], 403);
        }

        $proof = $access->proofs()->whereKey($id)->first();
        if (! $proof) {
            return response()->json(['message' => 'Link not found.'], 404);
        }

        $changed = $proof->title !== $data['title'] || $proof->url !== $data['url'];
        $proof->fill($data);
        if ($changed) {
            $proof->checked_at = null;
            $proof->checked_by_user_id = null;
        }
        $proof->save();

        return response()->json($this->payload($this->accessFor($request)));
    }

    // POST /api/student/cv/improve  { field_key, text }
    // A suggestion only: nothing is saved until the person applies it. Limited per person
    // per day so the AI cost stays small.
    public function improve(Request $request): JsonResponse
    {
        $data = $request->validate([
            'field_key' => 'required|string|in:' . implode(',', array_keys(CvSummarizer::IMPROVABLE)),
            'text'      => 'required|string|max:2000',
        ]);

        $access = $this->accessFor($request);
        if (! $access || ! $access->isActive()) {
            return response()->json(['message' => 'My CV is not open for your account yet.'], 403);
        }
        if (! CvSummarizer::configured()) {
            return response()->json(['message' => 'AI suggestions are not available right now.'], 503);
        }

        $userId = $request->user()->id;
        $usedToday = \App\Models\AiUsageLog::where('feature', CvSummarizer::FEATURE_IMPROVE)
            ->where('user_id', $userId)
            ->where('created_at', '>=', now()->startOfDay())
            ->count();
        if ($usedToday >= 10) {
            return response()->json(['message' => 'You have used today\'s 10 suggestions. Please try again tomorrow.'], 429);
        }

        $context = CvSummarizer::facts($access->application?->form_data ?? []);
        $suggestion = CvSummarizer::improve($data['field_key'], $data['text'], $context, $userId);

        if ($suggestion === null) {
            return response()->json(['message' => 'No safe suggestion this time. Your text is fine as it is, or try again.'], 422);
        }

        return response()->json(['suggestion' => $suggestion, 'remaining' => 10 - $usedToday - 1]);
    }

    // DELETE /api/student/cv/proofs/{id}
    public function removeProof(Request $request, int $id): JsonResponse
    {
        $access = $this->accessFor($request);
        if (! $access || ! $access->isActive()) {
            return response()->json(['message' => 'My CV is not open for your account yet.'], 403);
        }

        $access->proofs()->whereKey($id)->delete();

        return response()->json($this->payload($this->accessFor($request)));
    }

    private function accessFor(Request $request): ?CvAccess
    {
        return CvAccess::with(['application', 'candidate'])
            ->where('user_id', $request->user()->id)
            ->first();
    }

    private function payload(?CvAccess $access): array
    {
        $enabled = $access !== null && $access->isActive();

        return [
            'enabled'     => $enabled,
            'paused'      => $access !== null && ! $enabled,
            'visibility'  => $enabled ? [
                'approved' => (bool) $access->sent_at,
                'public'   => (bool) $access->public_enabled,
                'live'     => $access->publicLinkIsLive(),
            ] : null,
            // Shown to the person when staff place the CV on hold (CV Settings).
            'hold_notice' => $access !== null && ! $enabled ? [
                'en' => \App\Models\Setting::get('cv_hold_notice_en', ''),
                'bn' => \App\Models\Setting::get('cv_hold_notice_bn', ''),
                'ja' => \App\Models\Setting::get('cv_hold_notice_ja', ''),
            ] : null,
            // Guidance staff keep in CV Settings, shown to the candidate while filling in.
            'guidance'    => [
                'country_formats'    => Setting::get('cv_rule_country_formats', ''),
                'document_checklist' => Setting::get('cv_rule_document_checklist', ''),
            ],
            'proofs'      => $enabled ? $access->proofs()->get()->map(fn ($p) => [
                'id'         => $p->id,
                'title'      => $p->title,
                'url'        => $p->url,
                'checked_at' => $p->checked_at?->toDateString(),
            ])->values() : [],
            // Countries to choose from (staff keep this list in the admin panel).
            'destinations' => \App\Models\CvDestination::active()->map->toPublic()->values(),
            'stage'       => $access !== null ? $access->stage() : null,
            'application' => $enabled && $access->application ? [
                'id'               => $access->application->id,
                'application_code' => $access->application->application_code,
                'progress'         => (int) $access->application->progress,
                'status'           => $access->application->status,
            ] : null,
            'missing'     => $enabled && ! $access->cv_submitted_at ? $access->missingRequired() : [],
            'interview'   => $enabled ? CvInterview::state($access) : null,
            'preview'     => $enabled ? CvPreview::build($access) : null,
            'assistant'   => $enabled ? [
                'used'      => $access->ai_messages_used,
                'limit'     => $access->ai_messages_limit,
                'remaining' => max(0, $access->ai_messages_limit - $access->ai_messages_used),
                'summary_available' => CvSummarizer::configured(),
                'improve_available' => CvSummarizer::configured(),
            ] : null,
        ];
    }
}
