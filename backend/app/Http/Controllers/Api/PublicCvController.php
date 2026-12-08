<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\CvAccess;
use App\Support\CvPreview;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

// The shareable CV link. It answers only while staff have switched the link on,
// the person has given their consent, and My CV is active; in every other case
// (wrong token, link off, paused, no consent) the answer is the same 404, so a
// token cannot be probed for. Never cached, never indexed.
class PublicCvController extends Controller
{
    // GET /api/public/cv/{token}
    public function show(string $token): JsonResponse
    {
        $headers = ['Cache-Control' => 'no-store, max-age=0', 'X-Robots-Tag' => 'noindex, nofollow'];

        if (! preg_match('/^[A-Za-z0-9]{32}$/', $token)) {
            return response()->json(['message' => 'Not found.'], 404, $headers);
        }

        $access = CvAccess::with(['application', 'candidate'])
            ->where('public_token', $token)
            ->first();

        if (! $access || ! $access->publicLinkIsLive()) {
            return response()->json(['message' => 'Not found.'], 404, $headers);
        }

        return response()->json(CvPreview::publicVersion($access), 200, $headers);
    }

    // GET /api/public/docs/{docsToken}
    // Private link staff send to an employer. Only proofs that staff have checked.
    // Same 404 for every failure, never cached or indexed.
    public function docs(string $docsToken): JsonResponse
    {
        $headers = ['Cache-Control' => 'no-store, max-age=0', 'X-Robots-Tag' => 'noindex, nofollow'];

        if (! preg_match('/^[A-Za-z0-9]{32}$/', $docsToken)) {
            return response()->json(['message' => 'Not found.'], 404, $headers);
        }

        $access = CvAccess::with('candidate')->where('docs_token', $docsToken)->first();
        if (! $access || ! $access->docsLinkIsLive()) {
            return response()->json(['message' => 'Not found.'], 404, $headers);
        }

        $items = $access->proofs()->whereNotNull('checked_at')->get()
            ->map(fn ($p) => ['title' => $p->title, 'url' => $p->url, 'checked_at' => $p->checked_at?->toDateString()])
            ->values();

        return response()->json(['ref' => $access->candidate?->code, 'items' => $items], 200, $headers);
    }

    // POST /api/public/cv/{token}/inquiry  { code, lang?, format? }
    // Logged when an employer taps "Contact via Tensai". The code is also written into the
    // WhatsApp message, so staff can find the CV from it. Same 404 as the CV itself when
    // the link is not live; repeating a code changes nothing.
    public function inquiry(Request $request, string $token): JsonResponse
    {
        $headers = ['Cache-Control' => 'no-store, max-age=0', 'X-Robots-Tag' => 'noindex, nofollow'];

        if (! preg_match('/^[A-Za-z0-9]{32}$/', $token)) {
            return response()->json(['message' => 'Not found.'], 404, $headers);
        }

        $data = $request->validate([
            'code'   => ['required', 'regex:/^[A-Z0-9]{6}$/'],
            'lang'   => 'nullable|in:en,bn,ja',
            'format' => ['nullable', 'regex:/^[a-z0-9_-]{1,40}$/'],
        ]);

        $access = CvAccess::where('public_token', $token)->first();
        if (! $access || ! $access->publicLinkIsLive()) {
            return response()->json(['message' => 'Not found.'], 404, $headers);
        }

        \App\Models\CvInquiry::firstOrCreate(
            ['code' => $data['code']],
            ['cv_access_id' => $access->id, 'lang' => $data['lang'] ?? null, 'format' => $data['format'] ?? null],
        );

        return response()->json(['ok' => true], 200, $headers);
    }
}
