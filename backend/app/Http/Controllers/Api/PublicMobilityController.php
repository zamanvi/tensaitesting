<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\CvAccess;
use App\Support\CvPreview;
use Illuminate\Http\JsonResponse;

// Public list of CVs shown on the Skilled Worker Mobility page (/mobility).
// A CV is listed only when every one of these is true:
//   * the person has switched their share link on (public_enabled, public_token)
//   * the person has given consent to share (share_consent_at)
//   * My CV is active, not paused by staff (status = active)
//   * staff has approved and sent it (sent_at is set)
// That is the same rule the single CV link uses (CvAccess::publicLinkIsLive),
// so a hidden CV is hidden here too. Only the public-safe preview is used:
// short name, reference number and age. Phone, e-mail and address are never
// included. Never cached, never indexed.
class PublicMobilityController extends Controller
{
    // GET /api/public/mobility
    public function index(): JsonResponse
    {
        $headers = ['Cache-Control' => 'no-store, max-age=0', 'X-Robots-Tag' => 'noindex, nofollow'];

        $rows = CvAccess::with(['application', 'candidate'])
            ->where('public_enabled', true)
            ->where('status', 'active')
            ->whereNotNull('public_token')
            ->whereNotNull('share_consent_at')
            ->whereNotNull('sent_at')
            ->orderByDesc('sent_at')
            ->limit(200)
            ->get();

        $items = $rows
            ->filter(fn (CvAccess $access) => $access->publicLinkIsLive())
            ->map(function (CvAccess $access) {
                $cv = CvPreview::publicVersion($access);

                return [
                    'token'    => $access->public_token,
                    'ref'      => $cv['ref'] ?? null,
                    'name'     => $cv['name'] ?? null,
                    'headline' => $cv['headline'] ?? null,
                ];
            })
            ->values();

        return response()->json(['items' => $items], 200, $headers);
    }
}
