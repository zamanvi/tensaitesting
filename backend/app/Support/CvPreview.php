<?php

namespace App\Support;

use App\Models\CvAccess;
use App\Models\FormTemplate;

// The CV as a reader sees it: header, summary, then one section per form group
// with only the answered rows. Built from the same Job CV application the
// person fills in, so the user's preview and the admin's preview are always
// identical. It never contains phone, e-mail, WhatsApp, address or passport.
class CvPreview
{
    public static function build(CvAccess $access): array
    {
        $application = $access->application;
        $data        = $application?->form_data ?? [];

        $template = $application
            ? FormTemplate::with('activeFieldGroups.activeBoxes.activeFields')->find($application->form_template_id)
            : null;

        $sections = [];
        foreach ($template?->activeFieldGroups ?? [] as $group) {
            $items = [];
            foreach ($group->activeBoxes as $box) {
                foreach ($box->activeFields as $field) {
                    if ($field->field_type === 'file') {
                        continue;
                    }
                    $value = $data[$field->field_key] ?? null;
                    if ($value === null || trim((string) $value) === '') {
                        continue;
                    }
                    $items[] = [
                        'key'   => $field->field_key,
                        'label' => $field->label,
                        'value' => $field->field_key === 'cv_destinations'
                            ? \App\Models\CvDestination::namesFor((string) $value)
                            : (string) $value,
                        'type'  => $field->field_type,
                    ];
                }
            }
            if ($items) {
                $sections[] = ['title' => $group->label, 'items' => $items];
            }
        }

        // Staff text wins over the generated one, so a correction is never
        // overwritten by pressing the assistant button again.
        $summary = trim((string) ($access->candidate?->summary ?? ''))
            ?: trim((string) (($access->chat_log['ai_summary'] ?? '')));

        return [
            'name'     => $application?->student_name,
            'headline' => $data['desired_job'] ?? null,
            'summary'  => $summary !== '' ? $summary : null,
            'sections' => $sections,
            'progress' => (int) ($application?->progress ?? 0),
        ];
    }

    // What the shareable link shows to anyone who holds it. Compared with the
    // owner's preview:
    //   * name is "First L." — contact always goes through staff, using `ref`
    //   * date of birth becomes an age
    //   * "can visit the office" (internal) is left out
    public static function publicVersion(CvAccess $access): array
    {
        $full    = self::build($access);
        $checked = \App\Models\CvItemCheck::where('cv_access_id', $access->id)->pluck('field_key')->all();

        // The countries the person chose. An item is sent at all only if at least one of
        // those countries shows it, so a photo or age that every chosen country hides
        // never leaves the server.
        $selected = \App\Models\CvDestination::selectedFor($access);
        $dests    = $selected['list'];
        $hiddenEverywhere = fn (string $key) => $dests->isNotEmpty()
            && $dests->every(fn ($d) => $d->hides($key));

        $sections = [];
        foreach ($full['sections'] as $section) {
            $items = [];
            foreach ($section['items'] as $item) {
                if (in_array($item['key'], ['can_visit_office', 'cv_destinations'], true)) {
                    continue;
                }
                if ($item['key'] === 'date_of_birth') {
                    if ($hiddenEverywhere('age')) {
                        continue;
                    }
                    try {
                        $items[] = [
                            'key'     => 'age',
                            'label'   => 'Age / বয়স',
                            'value'   => (string) \Carbon\Carbon::parse($item['value'])->age,
                            'type'    => 'text',
                            'checked' => in_array('date_of_birth', $checked, true),
                        ];
                    } catch (\Throwable) {
                        // An unreadable date is simply not shown.
                    }
                    continue;
                }
                if ($hiddenEverywhere($item['key'])) {
                    continue;
                }
                $items[] = $item + ['checked' => in_array($item['key'], $checked, true)];
            }
            if ($items) {
                $sections[] = ['title' => $section['title'], 'items' => $items];
            }
        }

        return [
            'ref'                  => $access->candidate?->code,
            'name'                 => self::shortName($full['name']),
            'headline'             => $full['headline'],
            'summary'              => $full['summary'],
            'photo'                => $hiddenEverywhere('photo') ? null : $access->user?->avatar_url,
            'destinations'         => $dests->map->toPublic()->values(),
            'destinations_chosen'  => $selected['chosen'],
            'sections'             => $sections,
        ];
    }

    private static function shortName(?string $name): ?string
    {
        $parts = preg_split('/\s+/u', trim((string) $name), -1, PREG_SPLIT_NO_EMPTY) ?: [];
        if (count($parts) < 2) {
            return $parts[0] ?? null;
        }

        return $parts[0] . ' ' . mb_substr(end($parts), 0, 1) . '.';
    }
}
