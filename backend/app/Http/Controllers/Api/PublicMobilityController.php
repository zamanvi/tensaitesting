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

                $data = $access->application?->form_data ?? [];

                return [
                    'token'        => $access->public_token,
                    'ref'          => $cv['ref'] ?? null,
                    'name'         => $cv['name'] ?? null,
                    'headline'     => $cv['headline'] ?? null,
                    'job'          => self::text($data['desired_job'] ?? null),
                    'country'      => \App\Models\CvDestination::namesFor($data['cv_destinations'] ?? null) ?: self::text($data['target_country'] ?? null),
                    'languages'    => self::text($data['languages'] ?? null),
                    'experience'   => self::text($data['experience'] ?? null, 40),
                    'skills'       => self::text($data['skills'] ?? null, 120),
                    // The directory card keeps showing the profile photo; the CV page itself follows the
                    // chosen countries' rules (a country that hides the photo never sends it).
                    'photo'        => $access->user?->avatar_url,
                    // Number of document links staff have checked (shown as a Docs badge).
                    'docs'         => $access->proofs()->whereNotNull('checked_at')->count(),
                    // "checked" when staff have checked at least one answer; otherwise self-reported.
                    'verification' => \App\Models\CvItemCheck::where('cv_access_id', $access->id)->exists() ? 'checked' : 'self_reported',
                ];
            })
            ->values();

        return response()->json(['items' => $items], 200, $headers);
    }

    // Plain text from a form answer (lists are joined). Capped so a long answer
    // cannot bloat the public list.
    private static function text(mixed $value, int $max = 200): ?string
    {
        if (is_array($value)) {
            $value = implode(', ', array_filter(array_map(
                fn ($v) => is_scalar($v) ? trim((string) $v) : '',
                $value
            )));
        }
        $text = is_scalar($value) ? trim((string) $value) : '';

        return $text !== '' ? mb_substr($text, 0, $max) : null;
    }
}
