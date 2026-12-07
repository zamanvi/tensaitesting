<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Collection;

// A country a candidate can choose for their CV. It decides the default paper size and
// which items are left out of that country's format ("hidden_items": 'photo', 'age',
// or any Job CV field key such as 'gender'). Staff manage the list in the admin panel.
class CvDestination extends Model
{
    // Paper sizes the CV page knows how to print. The key is stored; the label is for admin.
    public const PAPERS = [
        'a4'     => 'A4 (210 × 297 mm)',
        'b5'     => 'JIS B5 (182 × 257 mm)',
        'letter' => 'US Letter (8.5 × 11 in)',
        'legal'  => 'US Legal (8.5 × 14 in)',
        'a5'     => 'A5 (148 × 210 mm)',
    ];

    protected $fillable = ['code', 'name_en', 'name_bn', 'name_ja', 'paper', 'hidden_items', 'is_active', 'sort_order', 'note'];

    protected $casts = [
        'hidden_items' => 'array',
        'is_active'    => 'boolean',
        'sort_order'   => 'integer',
    ];

    public static function active(): Collection
    {
        return static::where('is_active', true)->orderBy('sort_order')->orderBy('id')->get();
    }

    // "japan, usa" -> ['japan', 'usa'] (order kept, no repeats)
    public static function codesFrom(?string $value): array
    {
        $codes = array_map('trim', explode(',', (string) $value));

        return array_values(array_unique(array_filter($codes, fn ($c) => $c !== '')));
    }

    // The countries the person chose, in the order they chose them. Nothing chosen (or
    // only countries that were switched off since) means every active country is offered.
    public static function selectedFor(CvAccess $access): array
    {
        $codes  = self::codesFrom($access->application?->form_data['cv_destinations'] ?? null);
        $active = self::active();

        $chosen = collect($codes)
            ->map(fn ($c) => $active->firstWhere('code', $c))
            ->filter()
            ->values();

        return $chosen->isNotEmpty()
            ? ['list' => $chosen, 'chosen' => true]
            : ['list' => $active, 'chosen' => false];
    }

    // English names for the owner's and staff's preview ("Japan, USA").
    public static function namesFor(?string $value): string
    {
        $codes = self::codesFrom($value);
        if (! $codes) {
            return '';
        }
        $byCode = static::whereIn('code', $codes)->pluck('name_en', 'code');

        return collect($codes)->map(fn ($c) => $byCode[$c] ?? $c)->implode(', ');
    }

    public function hides(string $key): bool
    {
        return in_array($key, $this->hidden_items ?? [], true);
    }

    public function toPublic(): array
    {
        return [
            'code'   => $this->code,
            'name'   => [
                'en' => $this->name_en,
                'bn' => $this->name_bn ?: $this->name_en,
                'ja' => $this->name_ja ?: $this->name_en,
            ],
            'paper'  => array_key_exists($this->paper, self::PAPERS) ? $this->paper : 'a4',
            'hidden' => array_values($this->hidden_items ?? []),
        ];
    }
}
