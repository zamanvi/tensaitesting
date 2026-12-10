<?php

namespace App\Filament\Pages;

use App\Filament\Resources\CvDestinationResource;
use App\Models\Setting;
use Filament\Actions\Action;
use Filament\Notifications\Notification;
use Filament\Pages\Page;

// "CV Settings" under Skilled Professional Mobility. Rules that apply to every
// candidate's My CV and to staff checks, kept in one place. Stored in the existing
// settings table (key/value). The candidate reads the hold notice through
// /api/settings/public.
class CvSettingsPage extends Page
{
    protected static ?string $navigationIcon  = 'heroicon-o-adjustments-horizontal';
    protected static ?string $navigationLabel = 'CV Settings';
    protected static ?string $navigationGroup = 'Skilled Professional Mobility';
    protected static ?int    $navigationSort  = 4;
    protected static ?string $slug            = 'cv-settings';
    protected static ?string $title           = 'CV Settings';
    protected static string  $view            = 'filament.pages.cv-settings';

    public string $cv_hold_notice_en = '';
    public string $cv_hold_notice_bn = '';
    public string $cv_hold_notice_ja = '';   // optional; empty = Japanese users see the English text

    // WhatsApp number behind "Contact via Tensai" on every public CV (employers).
    // Empty = falls back to the My CV number, then the general support number.
    public string $cv_employer_whatsapp = '';

    // Free-text rules staff maintain. Keys are the setting keys without the prefix.
    public const RULE_FIELDS = [
        'country_formats'     => ['label' => 'Country formats (Japan, US, EU)', 'audience' => 'candidate', 'default' =>
            "Japan: Rirekisho style, photo, date of birth, JLPT/skill test result.\nUS: one-page resume, no photo, no date of birth.\nEU: Europass style, photo optional, languages with levels."],
        'document_checklist'  => ['label' => 'Document checklist', 'audience' => 'candidate', 'default' =>
            "Passport (valid)\nPhoto\nEducation certificate\nWork reference letter\nLanguage or skill test result"],
        'verification_steps'  => ['label' => 'Work-experience verification steps', 'audience' => 'staff', 'default' =>
            "Ask for the employer's letter or payslip.\nCall or message the employer using a number found independently.\nRecord the result in the admin notes."],
    ];

    /** @var array<string,string> */
    public array $rules = [];

    public static function canAccess(): bool
    {
        return (bool) auth()->user()?->hasRole(['super_admin', 'admin'])
            || \App\Filament\Support\ManagerAccess::granted(static::class);
    }

    // A shortcut to the country list. Shown only to people who may open it, so a manager
    // without that grant never sees a link that would lead to "forbidden".
    protected function getHeaderActions(): array
    {
        return [
            // Same as the button at the bottom; the page is long, so it is also here.
            Action::make('save')
                ->label('Save CV settings')
                ->icon('heroicon-o-check')
                ->action(fn () => $this->save()),
            Action::make('countries')
                ->label('CV countries')
                ->icon('heroicon-o-flag')
                ->color('gray')
                ->url(fn () => CvDestinationResource::getUrl('index'))
                ->visible(fn () => CvDestinationResource::canAccess()),
        ];
    }

    public function mount(): void
    {
        $this->cv_hold_notice_en = Setting::get('cv_hold_notice_en', 'Your profile is on hold. Please contact the Tensai admin team.');
        $this->cv_hold_notice_bn = Setting::get('cv_hold_notice_bn', 'আপনার প্রোফাইল হোল্ডে আছে। অনুগ্রহ করে অ্যাডমিনের সঙ্গে যোগাযোগ করুন।');

        $this->cv_hold_notice_ja = Setting::get('cv_hold_notice_ja', '');

        $this->cv_employer_whatsapp = Setting::get('cv_employer_whatsapp', '');

        foreach (self::RULE_FIELDS as $key => $field) {
            $this->rules[$key] = Setting::get('cv_rule_' . $key, $field['default']);
        }
    }

    protected function getViewData(): array
    {
        // The number employers will really reach, after the fallbacks (live, from what is typed).
        $typed   = preg_replace('/\D+/', '', (string) $this->cv_employer_whatsapp);
        $myCv    = preg_replace('/\D+/', '', (string) Setting::get('cv_whatsapp', ''));
        $support = preg_replace('/\D+/', '', (string) Setting::get('support_whatsapp', ''));

        $effective = $typed ?: $myCv ?: $support;
        $source    = $typed ? 'this box' : ($myCv ? 'the My CV number in Settings' : ($support ? 'the general support number in Settings' : ''));

        return [
            'fields'            => self::RULE_FIELDS,
            'effectiveWhatsapp' => $effective,
            'whatsappSource'    => $source,
        ];
    }

    public function save(): void
    {
        $rules = [
            'cv_hold_notice_en'    => 'required|string|max:300',
            'cv_hold_notice_bn'    => 'required|string|max:300',
            'cv_hold_notice_ja'    => 'nullable|string|max:300',
            'cv_employer_whatsapp' => ['nullable', 'string', 'max:25', 'regex:/^\+?[0-9 \-]{8,25}$/'],
        ];
        foreach (array_keys(self::RULE_FIELDS) as $key) {
            $rules['rules.' . $key] = 'nullable|string|max:3000';
        }
        $this->validate($rules);

        Setting::set('cv_hold_notice_en', trim($this->cv_hold_notice_en));
        Setting::set('cv_hold_notice_bn', trim($this->cv_hold_notice_bn));
        Setting::set('cv_hold_notice_ja', trim((string) $this->cv_hold_notice_ja));
        Setting::set('cv_employer_whatsapp', preg_replace('/\D+/', '', (string) $this->cv_employer_whatsapp));
        foreach (array_keys(self::RULE_FIELDS) as $key) {
            Setting::set('cv_rule_' . $key, trim((string) ($this->rules[$key] ?? '')));
        }

        Notification::make()->title('CV settings saved')->success()->send();
    }
}
