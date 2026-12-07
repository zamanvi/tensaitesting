<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AffiliateProfile;
use App\Models\Application;
use App\Models\ApplicationDocument;
use App\Models\Commission;
use App\Models\CvAccess;
use App\Models\FormTemplate;
use App\Models\Setting;
use App\Models\TensaiNotification;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

class ApplicationController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $user = $request->user();
        $with = ['formTemplate:id,name,country,visa_type,intake_options', 'documents', 'branch:id,name'];
        if ($user->hasRole('super_admin')) {
            // Affiliate/commission info is super-admin-only — see formatAffiliate().
            $with[] = 'user:id,name,email,referred_by';
            $with[] = 'user.referrer:id,name,affiliate_code,gateway_type';
            $with[] = 'commission';
        } else {
            $with[] = 'user:id,name,email';
        }
        $q = Application::with($with)->latest();

        if ($user->hasRole(['super_admin', 'admin'])) {
            // Show non-agency apps freely; agency apps only when submitted or explicitly marked live
            $q->where(function ($sub) {
                $sub->where('submitted_by_role', '!=', 'agency')
                    ->orWhere('status', '!=', 'draft')
                    ->orWhere('live_to_school', true);
            });
        } elseif ($user->hasRole(['branch_admin', 'branch_manager'])) {
            $q->where('branch_id', $user->branch_id);
        } else {
            $q->where('user_id', $user->id);
            // Job CVs belong to My CV, not My Application. Students never see them here.
            if ($user->gateway_type === 'student') {
                $q->withoutJobCvs();
            }
        }

        if ($request->query('status')) $q->where('status', $request->query('status'));
        if ($request->query('role'))   $q->where('submitted_by_role', $request->query('role'));

        $paginated = $q->paginate(50);
        $paginated->getCollection()->transform(fn ($app) => $this->format($app, $user));
        return response()->json($paginated);
    }

    public function store(Request $request): JsonResponse
    {
        $user = $request->user();

        // Only roles that are permitted to create applications
        // Fall back to gateway_type in case Spatie role wasn't assigned on older accounts
        $allowed = ['super_admin', 'admin', 'branch_admin', 'branch_manager', 'agency', 'student'];
        $allowedGateway = ['agency', 'student', 'institution'];
        if (!$user->hasRole($allowed) && !in_array($user->gateway_type, $allowedGateway)) {
            return response()->json(['message' => 'Your account type cannot create applications.'], 403);
        }

        $data = $request->validate([
            'form_template_id' => 'required|exists:form_templates,id',
            'student_name'     => 'nullable|string|max:255',
            'student_email'    => 'nullable|string|max:255',
            'student_phone'    => 'nullable|string|max:50',
            'whatsapp_no'      => 'nullable|string|max:50',
            'permanent_address'=> 'nullable|string|max:500',
            'form_data'        => 'nullable|array',
        ]);

        // Students may have multiple applications — no restriction

        FormTemplate::where('id', $data['form_template_id'])
            ->where('status', 'published')->where('is_active', true)->firstOrFail();

        $app = Application::create([
            'form_template_id'  => $data['form_template_id'],
            'user_id'           => $user->id,
            'submitted_by_role' => $this->roleOf($user),
            'branch_id'         => $user->hasRole(['branch_admin', 'branch_manager']) ? $user->branch_id : null,
            'student_name'      => $data['student_name'] ?? null,
            'student_email'     => $data['student_email'] ?? null,
            'student_phone'     => $data['student_phone'] ?? null,
            'whatsapp_no'       => $data['whatsapp_no'] ?? null,
            'permanent_address' => $data['permanent_address'] ?? null,
            'form_data'         => $data['form_data'] ?? [],
            'progress'          => 0,
            'status'            => 'draft',
        ]);

        return response()->json(['application' => $this->format($app, $user)], 201);
    }

    public function show(Request $request, int $id): JsonResponse
    {
        return response()->json($this->format($this->findOwned($request, $id), $request->user()));
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $app = $this->findOwned($request, $id);

        // Accepted/rejected applications cannot be edited — only draft/submitted can
        if (in_array($app->status, ['accepted', 'rejected'])) {
            return response()->json(['message' => 'Accepted or rejected applications cannot be edited.'], 422);
        }

        $data = $request->validate([
            'student_name'     => 'sometimes|string|max:255',
            'student_email'    => 'sometimes|nullable|string|max:255',
            'student_phone'    => 'sometimes|nullable|string|max:50',
            'whatsapp_no'      => 'sometimes|nullable|string|max:50',
            'permanent_address'=> 'sometimes|nullable|string|max:500',
            'form_data'        => 'sometimes|array',
        ]);

        if (isset($data['form_data'])) {
            $app->form_data = array_merge($app->form_data ?? [], $data['form_data']);
            unset($data['form_data']);
        }

        $app->fill($data);
        $app->progress = $app->recalculateProgress();
        $app->save();

        return response()->json($this->format($app, $request->user()));
    }

    public function submit(Request $request, int $id): JsonResponse
    {
        $app = $this->findOwned($request, $id);

        if (in_array($app->status, ['accepted', 'rejected'])) {
            return response()->json(['message' => 'Cannot resubmit an accepted or rejected application.'], 422);
        }
        if ($app->progress < 50) {
            return response()->json(['message' => 'Progress must be at least 50% to submit.'], 422);
        }

        // A Job CV is sent for review from My CV (with the person's consent),
        // never straight into All Applications from here.
        if (CvAccess::where('application_id', $app->id)->exists()) {
            return response()->json(['message' => 'Please use "Send my CV for review" on the My CV page.'], 422);
        }

        $app->update(['status' => 'submitted', 'submitted_at' => now()]);

        return response()->json($this->format($app, $request->user()));
    }

    public function liveToSchool(Request $request, int $id): JsonResponse
    {
        $app = $this->findOwned($request, $id);
        $turningOn = !$app->live_to_school;

        $app->update([
            'live_to_school'    => $turningOn,
            'live_to_school_at' => $turningOn ? now() : null,
        ]);

        if ($turningOn) {
            $this->createReferralCommission($app->fresh());
        }

        return response()->json($this->format($app->fresh(), $request->user()));
    }

    /**
     * A referred student's application just went live_to_school (service purchased/delivered).
     * Pay the referrer a real, locked commission — mirrors LeadController's enrolled-status hook,
     * but keyed off the specific service (FormTemplate) instead of a flat per-country fee.
     */
    private function createReferralCommission(Application $app): void
    {
        $buyer = $app->user ?? User::find($app->user_id);
        if (!$buyer?->referred_by) return;

        // Guard against duplicate commissions if toggled off and back on
        if (Commission::where('application_id', $app->id)->exists()) return;

        $referrer = User::find($buyer->referred_by);
        if (!$referrer) return;

        // Re-fetch full record — $app->formTemplate may be eager-loaded with a
        // restricted column list (see findOwned) that excludes the fee fields.
        $template = FormTemplate::find($app->form_template_id);
        $platformAdminId = (int) config('app.platform_admin_id', 1);

        if ($referrer->isAffiliate()) {
            $amount = $template?->affiliateCommissionAmount();
            if ($amount === null || $amount <= 0) return;

            Commission::create([
                'application_id' => $app->id,
                'type'           => 'affiliate_associate',
                'payer_id'       => $platformAdminId,
                'payee_id'       => $referrer->id,
                'amount'         => $amount,
                'currency'       => $template->fee_currency ?? 'BDT',
                'status'         => 'due',
            ]);

            $profile = AffiliateProfile::firstWhere('user_id', $referrer->id);
            if ($profile) {
                $profile->increment('pending_payout', $amount);
                $profile->increment('converted_referrals');
            }

            TensaiNotification::create([
                'user_id'    => $referrer->id,
                'type'       => 'commission_due',
                'title'      => 'Commission Earned',
                'body'       => "A student you referred purchased {$template->name}. ".number_format($amount, 2)." {$template->fee_currency} commission is now due.",
                'data'       => ['application_id' => $app->id, 'amount' => $amount],
                'action_url' => '/dashboard/affiliate/commissions',
            ]);
        } else {
            // Plain student (or other non-affiliate) referrer: flat fee for the
            // service's country, same admin-configured schedule used for enrollments.
            $fees   = json_decode(Setting::get('referral_fees', '{}'), true) ?: [];
            $amount = (float) ($fees[$template?->country] ?? 0);
            if ($amount <= 0) return;

            Commission::create([
                'application_id' => $app->id,
                'type'           => 'student_referral',
                'payer_id'       => $platformAdminId,
                'payee_id'       => $referrer->id,
                'amount'         => $amount,
                'currency'       => 'BDT',
                'status'         => 'due',
            ]);

            TensaiNotification::create([
                'user_id'    => $referrer->id,
                'type'       => 'commission_due',
                'title'      => 'Referral Commission Earned',
                'body'       => "A friend you referred purchased a service. ৳{$amount} commission is now due.",
                'data'       => ['application_id' => $app->id, 'amount' => $amount],
                'action_url' => '/dashboard/student/referral',
            ]);
        }
    }

    public function updateStatus(Request $request, int $id): JsonResponse
    {
        $app  = Application::findOrFail($id);
        $data = $request->validate(['status' => 'required|in:draft,submitted,accepted,rejected']);
        $app->update($data);
        return response()->json($this->format($app, $request->user()));
    }

    public function uploadDocument(Request $request, int $id): JsonResponse
    {
        $app = $this->findOwned($request, $id);
        $request->validate(['file' => 'required|file|max:10240', 'doc_type' => 'required|string', 'field_key' => 'nullable|string', 'label' => 'nullable|string']);

        $file    = $request->file('file');
        $disk    = $this->storageDisk();
        $docType = $request->input('doc_type');

        try {
            $path = $file->store("applications/{$app->id}", $disk);
        } catch (\Throwable $e) {
            \Log::error('Document upload failed', ['error' => $e->getMessage(), 'app' => $app->id]);
            return response()->json(['message' => 'File storage failed: ' . $e->getMessage()], 500);
        }

        if (!$path) {
            return response()->json(['message' => 'File storage returned false — check R2 credentials in Railway env vars.'], 500);
        }

        $existing = ApplicationDocument::where('application_id', $app->id)->where('doc_type', $docType)->first();
        if ($existing) {
            try { Storage::disk($disk)->delete($existing->file_path); } catch (\Throwable) {}
            $existing->delete();
        }

        $doc = ApplicationDocument::create([
            'application_id' => $app->id,
            'doc_type'       => $docType,
            'field_key'      => $request->input('field_key') ?? $docType,
            'label'          => $request->input('label', $docType),
            'file_path'      => $path,
            'original_name'  => $file->getClientOriginalName(),
            'file_size'      => $file->getSize(),
            'mime_type'      => $file->getMimeType(),
        ]);

        $app->progress = $app->fresh()->recalculateProgress();
        $app->save();

        return response()->json(['document' => $doc->append('url'), 'progress' => $app->progress]);
    }

    public function destroy(Request $request, int $id): JsonResponse
    {
        $app = $this->findOwned($request, $id);

        // Students may only delete their own draft applications
        $user = $request->user();
        if (!$user->hasRole(['super_admin', 'admin', 'branch_admin', 'branch_manager'])) {
            if ($app->status !== 'draft') {
                return response()->json(['message' => 'Only draft applications can be deleted.'], 403);
            }
            // The Job CV belongs to the My CV section; deleting it would leave
            // an opened My CV with nothing behind it.
            if (CvAccess::where('application_id', $app->id)->exists()) {
                return response()->json(['message' => 'Your Job CV cannot be deleted. Please contact our team.'], 403);
            }
        }

        // Delete all associated documents from storage
        $disk = $this->storageDisk();
        foreach ($app->documents ?? [] as $doc) {
            try { Storage::disk($disk)->delete($doc->file_path); } catch (\Throwable) {}
        }
        $app->documents()->delete();
        $app->delete();

        return response()->json(['message' => 'Application deleted.']);
    }

    public function deleteDocument(Request $request, int $id, int $docId): JsonResponse
    {
        $app = $this->findOwned($request, $id);
        $doc = ApplicationDocument::where('application_id', $app->id)->findOrFail($docId);

        $disk = $this->storageDisk();
        try { Storage::disk($disk)->delete($doc->file_path); } catch (\Throwable) {}
        $doc->delete();

        $app->progress = $app->fresh()->recalculateProgress();
        $app->save();

        return response()->json(['progress' => $app->progress]);
    }

    private function storageDisk(): string
    {
        if (!app()->environment('production')) return 'public';
        $key = config('filesystems.disks.r2.key');
        return ($key && $key !== '') ? 'r2' : 'public';
    }

    private function findOwned(Request $request, int $id): Application
    {
        $user = $request->user();
        $q    = Application::with(['formTemplate:id,name,country,visa_type,intake_options', 'documents'])->where('id', $id);

        if ($user->hasRole(['super_admin', 'admin'])) {
            // unrestricted
        } elseif ($user->hasRole(['branch_admin', 'branch_manager'])) {
            $q->where('branch_id', $user->branch_id);
        } elseif ($user->hasRole('agency')) {
            $q->where('submitted_by_role', 'agency')->where('user_id', $user->id);
        } else {
            $q->where('user_id', $user->id);
        }

        return $q->firstOrFail();
    }

    private function roleOf($user): string
    {
        if ($user->hasRole(['super_admin', 'admin'])) return 'admin';
        if ($user->hasRole(['branch_admin', 'branch_manager'])) return 'branch_admin';
        if ($user->hasRole('agency') || $user->gateway_type === 'agency') return 'agency';
        return 'student';
    }

    private function format(Application $app, ?User $viewer = null): array
    {
        $isSuperAdmin = $viewer?->hasRole('super_admin') ?? false;

        $with = ['formTemplate:id,name,country,visa_type,intake_options', 'documents', 'branch:id,name'];
        $with[] = $isSuperAdmin ? 'user:id,name,email,referred_by' : 'user:id,name,email';
        if ($isSuperAdmin) {
            $with[] = 'user.referrer:id,name,affiliate_code,gateway_type';
            $with[] = 'commission';
        }
        $app->loadMissing($with);

        return [
            'id'                => $app->id,
            'application_code'  => $app->application_code,
            'form_template_id'  => $app->form_template_id,
            'form_template'     => $app->formTemplate ? [
                'id'             => $app->formTemplate->id,
                'name'           => $app->formTemplate->name,
                'country'        => $app->formTemplate->country,
                'visa_type'      => $app->formTemplate->visa_type,
                'intake_options' => $app->formTemplate->intake_options ?? [],
            ] : null,
            'user_id'           => $app->user_id,
            'submitted_by_role' => $app->submitted_by_role,
            'submitter_name'    => $app->user?->name,
            'submitter_email'   => $app->user?->email,
            'affiliate'         => $isSuperAdmin ? $this->formatAffiliate($app) : null,
            'branch_id'         => $app->branch_id,
            'branch_name'       => $app->branch?->name,
            'student_name'      => $app->student_name,
            'student_email'     => $app->student_email,
            'student_phone'     => $app->student_phone,
            'whatsapp_no'       => $app->whatsapp_no,
            'permanent_address' => $app->permanent_address,
            'form_data'         => $app->form_data ?? [],
            'progress'          => $app->progress,
            'status'            => $app->status,
            'submitted_at'      => $app->submitted_at?->toISOString(),
            'live_to_school'    => (bool) $app->live_to_school,
            'live_to_school_at' => $app->live_to_school_at?->toISOString(),
            'created_at'        => $app->created_at->toISOString(),
            'updated_at'        => $app->updated_at->toISOString(),
            'documents'         => $app->documents->map(fn ($d) => [
                'id'            => $d->id,
                'doc_type'      => $d->doc_type,
                'field_key'     => $d->field_key,
                'label'         => $d->label,
                'url'           => $d->url,
                'original_name' => $d->original_name,
                'file_size'     => $d->file_size,
                'mime_type'     => $d->mime_type,
            ])->values()->toArray(),
        ];
    }

    /**
     * Null when the buyer wasn't referred by anyone. Otherwise who referred them
     * (affiliate or plain student) plus the commission tied to this application,
     * if one has been created yet (only happens once the app goes live_to_school).
     *
     * Only meaningful for self-service submissions: for agency/branch/admin-submitted
     * applications, `user_id` is the staff account that filled the form in, not the
     * student — any referral on that account is unrelated to this specific applicant,
     * so showing it would misleadingly suggest an affiliate brought in that student.
     */
    private function formatAffiliate(Application $app): ?array
    {
        if ($app->submitted_by_role !== 'student') return null;

        $referrer = $app->user?->referrer;
        if (!$referrer) return null;

        $commission = $app->commission;

        return [
            'referrer_id'         => $referrer->id,
            'referrer_name'       => $referrer->name,
            'referrer_code'       => $referrer->affiliate_code,
            'is_affiliate'        => $referrer->isAffiliate(),
            'commission_amount'   => $commission?->amount !== null ? (float) $commission->amount : null,
            'commission_currency' => $commission?->currency,
            'commission_status'   => $commission?->status,
        ];
    }
}