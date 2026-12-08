<?php

namespace App\Support;

use App\Models\CvProof;

// A quick rule-based pre-check shown to staff in the Verify window. It never ticks anything and
// never reaches the public page or the candidate: "Fast-Track Ready" only means nothing odd was
// found, so staff can check it quickly. "Check Needed" means look at it more carefully.
class CvPreCheck
{
    public const READY = 'ready';
    public const CHECK = 'check';

    private const KNOWN_HOSTS = [
        'drive.google.com', 'docs.google.com', 'dropbox.com', 'onedrive.live.com', '1drv.ms',
        'sharepoint.com', 'icloud.com', 'box.com', 'mega.nz', 'wetransfer.com',
    ];

    /** @return array{0:string,1:string[]} [flag, reasons] */
    public static function proof(CvProof $proof, array $allUrls = []): array
    {
        $reasons = [];
        $url   = trim((string) $proof->url);
        $parts = parse_url($url);
        $host  = strtolower((string) ($parts['host'] ?? ''));

        if (($parts['scheme'] ?? '') !== 'https') {
            $reasons[] = 'link is not https';
        }
        if ($host === '' || filter_var($host, FILTER_VALIDATE_IP) || $host === 'localhost') {
            $reasons[] = 'link has no normal website name';
        } elseif (! self::knownHost($host)) {
            $reasons[] = 'unfamiliar website (' . $host . ')';
        }
        if (mb_strlen(trim((string) $proof->title)) < 3) {
            $reasons[] = 'title is too short';
        }
        if (count(array_keys($allUrls, $url, true)) > 1) {
            $reasons[] = 'same link used more than once';
        }

        return [$reasons ? self::CHECK : self::READY, $reasons];
    }

    /** @return array{0:string,1:string[]} */
    public static function answer(string $value): array
    {
        $v = trim($value);
        $reasons = [];
        if (mb_strlen($v) < 3) {
            $reasons[] = 'answer is very short';
        }
        if ($v !== '' && preg_match('/^(.)\1+$/u', $v)) {
            $reasons[] = 'repeated characters';
        }
        if (preg_match('/https?:\/\/|www\./i', $v)) {
            $reasons[] = 'contains a web link';
        }
        if (preg_match('/\+?\d[\d\s\-]{8,}\d/', $v)) {
            $reasons[] = 'contains a phone number';
        }

        return [$reasons ? self::CHECK : self::READY, $reasons];
    }

    public static function label(string $flag, array $reasons = []): string
    {
        return $flag === self::READY
            ? 'Fast-Track Ready'
            : 'Check Needed' . ($reasons ? ': ' . implode(', ', $reasons) : '');
    }

    private static function knownHost(string $host): bool
    {
        foreach (self::KNOWN_HOSTS as $known) {
            if ($host === $known || str_ends_with($host, '.' . $known)) {
                return true;
            }
        }

        return false;
    }
}
