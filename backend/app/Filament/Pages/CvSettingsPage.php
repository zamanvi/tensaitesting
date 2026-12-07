<?php

namespace App\Filament\Pages;

use App\Models\Setting;
use Filament\Notifications\Notification;
use Filament\Pages\Page;

// "CV Settings" under Skilled Professional Mobility. Rules that apply to every
// candidate's My CV, kept in one place so they are not edited profile by profile.
// Stored in the existing settings table (key/value). The candidate reads the
// hold notice through /api/settings/public.
class CvSettingsPage extends Page
{
    protected static ?string $navigationIcon  = 'heroicon-o-adjustments-horizontal';
    protected static ?string $navigationLabel = 'CV Settings';
    protected static ?string $navigationGroup = 'Skilled Professional Mobility';
    protected static ?int    $navigationSort  = 4;
    protected static ?string $slug            = 'cv-settings';
    protected static string  $view            = 'filament.pages.cv-settings';

    public string $cv_hold_notice_en = '';
    public string $cv_hold_notice_bn = '';

    public static function canAccess(): bool
    {
        return (bool) auth()->user()?->hasRole(['super_admin', 'admin'])
            || \App\Filament\Support\ManagerAccess::granted(static::class);
    }

    public function mount(): void
    {
        $this->cv_hold_notice_en = Setting::get('cv_hold_notice_en', 'Your profile is on hold. Please contact the Tensai admin team.');
        $this->cv_hold_notice_bn = Setting::get('cv_hold_notice_bn', 'আপনার প্রোফাইল হোল্ডে আছে। অনুগ্রহ করে অ্যাডমিনের সঙ্গে যোগাযোগ করুন।');
    }

    public function save(): void
    {
        $this->validate([
            'cv_hold_notice_en' => 'required|string|max:300',
            'cv_hold_notice_bn' => 'required|string|max:300',
        ]);

        Setting::set('cv_hold_notice_en', trim($this->cv_hold_notice_en));
        Setting::set('cv_hold_notice_bn', trim($this->cv_hold_notice_bn));

        Notification::make()->title('CV settings saved')->success()->send();
    }
}
