<?php

namespace App\Filament\Resources;

use App\Filament\Resources\MobilityCvResource\Pages;
use App\Models\CvAccess;
use Filament\Forms;
use Filament\Notifications\Notification;
use Filament\Resources\Resource;
use Filament\Tables;
use Filament\Tables\Table;
use Illuminate\Database\Eloquent\Builder;

// "Mobility CVs": the list behind the public Skilled Worker Mobility page.
// It shows approved CVs (sent_at is set) and lets staff hold or release them.
// A CV is visible on /mobility only when the person has switched their link on,
// has consented, My CV is active (not on hold) and staff approved it. The rule is
// CvAccess::publicLinkIsLive(), so this list and the public page cannot disagree.
// Holding a CV sets status = paused and records the reason in admin notes.
class MobilityCvResource extends Resource
{
    protected static ?string $model            = CvAccess::class;
    protected static ?string $modelLabel       = 'Mobility CV';
    protected static ?string $pluralModelLabel = 'Mobility CVs';
    protected static ?string $navigationIcon   = 'heroicon-o-globe-alt';
    protected static ?string $navigationLabel  = 'Mobility CVs';
    protected static ?string $navigationGroup  = 'Skilled Professional Mobility';
    protected static ?int    $navigationSort   = 3;
    protected static ?string $slug             = 'mobility-cvs';

    // Reasons offered when staff put a CV on hold.
    public const HOLD_REASONS = [
        'candidate_request' => 'Candidate request',
        'info_review'       => 'Info under review',
        'security_check'    => 'Security check',
        'other'             => 'Other (note)',
    ];

    public static function canAccess(): bool
    {
        return (bool) auth()->user()?->hasRole(['super_admin', 'admin'])
            || \App\Filament\Support\ManagerAccess::granted(static::class);
    }

    public static function canCreate(): bool
    {
        return false;
    }

    public static function getEloquentQuery(): Builder
    {
        return parent::getEloquentQuery()
            ->whereNotNull('sent_at')
            ->with(['candidate', 'application']);
    }

    private static function answer(CvAccess $record, string $key, ?string $fallback = null): ?string
    {
        $value = $record->application?->form_data[$key] ?? null;
        $value = is_scalar($value) ? trim((string) $value) : '';

        return $value !== '' ? $value : ($fallback ?: null);
    }

    // Public = would be shown on /mobility right now. On hold = staff paused it.
    private static function visibilityLabel(CvAccess $record): string
    {
        if ($record->status === 'paused') {
            return 'On hold';
        }

        return $record->publicLinkIsLive() ? 'Public' : 'Private';
    }

    public static function table(Table $table): Table
    {
        return $table
            ->columns([
                Tables\Columns\TextColumn::make('candidate.code')
                    ->label('Ref')
                    ->searchable()
                    ->copyable()
                    ->copyMessage('Reference copied')
                    ->fontFamily('mono'),

                Tables\Columns\TextColumn::make('candidate.full_name')
                    ->label('Name')
                    ->searchable()
                    ->weight('bold')
                    ->placeholder('No name'),

                Tables\Columns\TextColumn::make('job')
                    ->label('Job')
                    ->getStateUsing(fn (CvAccess $r) => static::answer($r, 'desired_job', $r->candidate?->role))
                    ->placeholder('Not told'),

                Tables\Columns\TextColumn::make('country')
                    ->label('Country')
                    ->getStateUsing(fn (CvAccess $r) => static::answer($r, 'target_country', $r->candidate?->target_country))
                    ->placeholder('Not told')
                    ->toggleable(),

                Tables\Columns\TextColumn::make('visibility')
                    ->label('Visibility')
                    ->badge()
                    ->getStateUsing(fn (CvAccess $r) => static::visibilityLabel($r))
                    ->color(fn (string $state) => match ($state) {
                        'Public'  => 'success',
                        'On hold' => 'warning',
                        default   => 'gray',
                    }),

                Tables\Columns\TextColumn::make('sent_at')
                    ->label('Approved')
                    ->since()
                    ->tooltip(fn (CvAccess $r) => $r->sent_at?->setTimezone('Asia/Dhaka')->format('d M Y, h:i A') . ' (Dhaka)')
                    ->sortable(),
            ])
            ->defaultSort('sent_at', 'desc')
            ->emptyStateIcon('heroicon-o-globe-alt')
            ->emptyStateHeading('No mobility CVs yet')
            ->emptyStateDescription('A CV appears here after staff approve it in Skilled Professionals.')
            ->filters([
                Tables\Filters\SelectFilter::make('visibility')
                    ->label('Visibility')
                    ->placeholder('All')
                    ->options(['public' => 'Public', 'on_hold' => 'On hold', 'private' => 'Private'])
                    ->query(function (Builder $q, array $data) {
                        return match ($data['value'] ?? null) {
                            'public'  => $q->where('status', 'active')->where('public_enabled', true)
                                ->whereNotNull('share_consent_at')->whereNotNull('public_token'),
                            'on_hold' => $q->where('status', 'paused'),
                            'private' => $q->where('status', 'active')->where(fn ($w) => $w
                                ->where('public_enabled', false)->orWhereNull('share_consent_at')->orWhereNull('public_token')),
                            default   => $q,
                        };
                    }),
            ])
            ->actions([
                Tables\Actions\Action::make('preview_cv')
                    ->label('View CV')
                    ->icon('heroicon-o-eye')
                    ->modalHeading('CV preview')
                    ->modalContent(fn (CvAccess $record) => view('filament.cv-preview', [
                        'preview' => \App\Support\CvPreview::build($record->load(['application', 'candidate'])),
                    ]))
                    ->modalSubmitAction(false)
                    ->modalCancelActionLabel('Close'),

                // Hide from /mobility. Requires a reason; logged in admin notes.
                Tables\Actions\Action::make('hold')
                    ->label('Place on hold')
                    ->icon('heroicon-o-pause-circle')
                    ->color('warning')
                    ->visible(fn (CvAccess $r) => $r->status !== 'paused')
                    ->form([
                        Forms\Components\Select::make('reason')
                            ->label('Reason')
                            ->options(self::HOLD_REASONS)
                            ->required(),
                        Forms\Components\Textarea::make('note')
                            ->label('Note (optional)')
                            ->rows(2),
                    ])
                    ->modalHeading('Place this CV on hold?')
                    ->modalDescription('It is removed from /mobility at once and the public CV link stops working. The candidate sees the hold notice in My CV.')
                    ->action(function (CvAccess $record, array $data) {
                        $label = self::HOLD_REASONS[$data['reason']] ?? $data['reason'];
                        $line  = now('Asia/Dhaka')->format('d M Y, h:i A') . ' — HOLD by ' . (auth()->user()?->name ?? 'staff')
                            . ': ' . $label . (filled($data['note'] ?? null) ? ' (' . $data['note'] . ')' : '');

                        $record->forceFill([
                            'status'      => 'paused',
                            'admin_notes' => trim(($record->admin_notes ? $record->admin_notes . "\n" : '') . $line),
                        ])->save();

                        Notification::make()->title('CV is on hold')->warning()->send();
                    }),

                // Show again on /mobility, if the person has also switched their link on.
                Tables\Actions\Action::make('release')
                    ->label('Release')
                    ->icon('heroicon-o-play-circle')
                    ->color('success')
                    ->visible(fn (CvAccess $r) => $r->status === 'paused')
                    ->requiresConfirmation()
                    ->modalHeading('Release this CV from hold?')
                    ->modalDescription('It appears on /mobility again only if the person has switched their share link on.')
                    ->action(function (CvAccess $record) {
                        $line = now('Asia/Dhaka')->format('d M Y, h:i A') . ' — RELEASED by ' . (auth()->user()?->name ?? 'staff');

                        $record->forceFill([
                            'status'      => 'active',
                            'admin_notes' => trim(($record->admin_notes ? $record->admin_notes . "\n" : '') . $line),
                        ])->save();

                        Notification::make()->title('CV released')->success()->send();
                    }),
            ]);
    }

    public static function getPages(): array
    {
        return [
            'index' => Pages\ListMobilityCvs::route('/'),
        ];
    }
}
