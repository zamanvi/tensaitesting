<?php

namespace App\Filament\Resources;

use App\Filament\Resources\MobilityCvResource\Pages;
use App\Models\CvAccess;
use App\Models\Setting;
use Filament\Forms;
use Filament\Notifications\Notification;
use Filament\Resources\Resource;
use Filament\Tables;
use Filament\Tables\Table;
use Illuminate\Support\HtmlString;
use Illuminate\Database\Eloquent\Builder;

// "Mobility CVs": the review queue and the list behind the public Skilled Worker
// Mobility page. Staff see CVs that the student sent for review (waiting) and
// approved CVs. Approving sets sent_at; the CV appears on /mobility only when the
// person has also chosen Public, has consented, and staff have not placed a hold.
// The rule is CvAccess::publicLinkIsLive(), so this list and the public page agree.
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

    // Country filter: label => words that may appear in the target_country answer.
    public const COUNTRY_FILTERS = [
        'japan' => ['label' => 'Japan', 'match' => ['Japan'], 'codes' => ['japan']],
        'us'    => ['label' => 'US', 'match' => ['US', 'USA', 'United States'], 'codes' => ['usa', 'canada']],
        'eu'    => ['label' => 'EU', 'match' => ['EU', 'Europe'], 'codes' => ['europe']],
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
        $query = parent::getEloquentQuery()
            ->where(fn (Builder $q) => $q->whereNotNull('sent_at')->orWhereNotNull('cv_submitted_at'))
            ->with(['candidate', 'application']);

        // The inquiry count needs the cv_inquiries table. If that migration has not run yet,
        // the list still opens (the Inquiries column is just empty) instead of showing a 500.
        return \Illuminate\Support\Facades\Schema::hasTable('cv_inquiries') ? $query->withCount('inquiries') : $query;
    }

    private static function answer(CvAccess $record, string $key, ?string $fallback = null): ?string
    {
        $value = $record->application?->form_data[$key] ?? null;
        $value = is_scalar($value) ? trim((string) $value) : '';

        return $value !== '' ? $value : ($fallback ?: null);
    }

    private static function log(CvAccess $record, string $line): void
    {
        $record->forceFill([
            'admin_notes' => trim(($record->admin_notes ? $record->admin_notes . "\n" : '') . $line),
        ])->save();
    }

    private static function stamp(): string
    {
        return now('Asia/Dhaka')->format('d M Y, h:i A');
    }

    // Waiting = sent for review, not approved yet. Otherwise what /mobility shows.
    private static function visibilityLabel(CvAccess $record): string
    {
        if ($record->sent_at === null) {
            return 'Waiting review';
        }
        if ($record->status === 'paused') {
            return 'On hold';
        }

        return $record->publicLinkIsLive() ? 'Public' : 'Private';
    }

    public static function table(Table $table): Table
    {
        return $table
            ->columns([
                Tables\Columns\TextColumn::make('inquiries_count')
                    ->label('Inquiries')
                    ->badge()
                    ->color(fn ($state) => $state > 0 ? 'success' : 'gray')
                    ->sortable()
                    ->toggleable(),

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
                    ->getStateUsing(fn (CvAccess $r) => \App\Models\CvDestination::namesFor($r->application?->form_data['cv_destinations'] ?? null)
                        ?: static::answer($r, 'target_country', $r->candidate?->target_country))
                    ->placeholder('Not told')
                    ->toggleable(),

                Tables\Columns\TextColumn::make('visibility')
                    ->label('Status')
                    ->badge()
                    ->getStateUsing(fn (CvAccess $r) => static::visibilityLabel($r))
                    ->color(fn (string $state) => match ($state) {
                        'Public'         => 'success',
                        'On hold'        => 'warning',
                        'Waiting review' => 'info',
                        default          => 'gray',
                    }),

                Tables\Columns\TextColumn::make('cv_submitted_at')
                    ->label('Sent for review')
                    ->since()
                    ->sortable()
                    ->toggleable(),

                Tables\Columns\TextColumn::make('sent_at')
                    ->label('Approved')
                    ->since()
                    ->placeholder('Not yet')
                    ->tooltip(fn (CvAccess $r) => $r->sent_at?->setTimezone('Asia/Dhaka')->format('d M Y, h:i A') . ' (Dhaka)')
                    ->sortable(),
            ])
            ->defaultSort('cv_submitted_at', 'desc')
            ->emptyStateIcon('heroicon-o-globe-alt')
            ->emptyStateHeading('No mobility CVs yet')
            ->emptyStateDescription('A CV appears here when a student sends it for review. Approve it to show it on /mobility once the student also chooses Public.')
            ->filters([
                Tables\Filters\SelectFilter::make('stage')
                    ->label('Stage')
                    ->placeholder('All')
                    ->options(['review' => 'Waiting review', 'approved' => 'Approved'])
                    ->query(function (Builder $query, array $data) {
                        return match ($data['value'] ?? null) {
                            'review'   => $query->whereNull('sent_at')->whereNotNull('cv_submitted_at'),
                            'approved' => $query->whereNotNull('sent_at'),
                            default    => $query,
                        };
                    }),

                Tables\Filters\SelectFilter::make('visibility')
                    ->label('Visibility')
                    ->placeholder('All')
                    ->options(['public' => 'Public', 'on_hold' => 'On hold', 'private' => 'Private'])
                    ->query(function (Builder $query, array $data) {
                        return match ($data['value'] ?? null) {
                            'public'  => $query->where('status', 'active')->where('public_enabled', true)
                                ->whereNotNull('sent_at')
                                ->whereNotNull('share_consent_at')->whereNotNull('public_token'),
                            'on_hold' => $query->where('status', 'paused'),
                            'private' => $query->whereNotNull('sent_at')->where('status', 'active')
                                ->where(fn ($w) => $w->where('public_enabled', false)
                                    ->orWhereNull('share_consent_at')->orWhereNull('public_token')),
                            default   => $query,
                        };
                    }),

                Tables\Filters\SelectFilter::make('country')
                    ->label('Country')
                    ->placeholder('All')
                    ->options(collect(self::COUNTRY_FILTERS)->map(fn ($c) => $c['label'])->all())
                    ->query(function (Builder $query, array $data) {
                        $key = $data['value'] ?? null;
                        if (! isset(self::COUNTRY_FILTERS[$key])) {
                            return $query;
                        }

                        return $query->whereHas('application', fn (Builder $a) => $a->where(function (Builder $w) use ($key) {
                            foreach (self::COUNTRY_FILTERS[$key]['codes'] as $code) {
                                $w->orWhere('form_data->cv_destinations', 'like', '%' . $code . '%');
                            }
                            // Older CVs that still carry the free-text answer.
                            foreach (self::COUNTRY_FILTERS[$key]['match'] as $word) {
                                $w->orWhere('form_data->target_country', 'like', '%' . $word . '%');
                            }
                        }));
                    }),
            ])
            ->actions([
                Tables\Actions\Action::make('preview_cv')
                    ->label('View CV')
                    ->icon('heroicon-o-eye')
                    ->modalHeading('CV preview')
                    ->modalDescription(fn () => new HtmlString('<strong>Verification steps:</strong><br>'
                        . nl2br(e(Setting::get('cv_rule_verification_steps', '')))))
                    ->modalContent(fn (CvAccess $record) => view('filament.cv-preview', [
                        'preview' => \App\Support\CvPreview::build($record->load(['application', 'candidate'])),
                    ]))
                    ->modalSubmitAction(false)
                    ->modalCancelActionLabel('Close'),

                // Checked by staff: the CV is approved (sent_at). Visible on /mobility
                // only if the student also chooses Public and it is not on hold.
                Tables\Actions\Action::make('approve')
                    ->label('Approve')
                    ->icon('heroicon-o-check-badge')
                    ->color('success')
                    ->visible(fn (CvAccess $r) => $r->sent_at === null && $r->cv_submitted_at !== null)
                    ->requiresConfirmation()
                    ->modalHeading('Approve this CV?')
                    ->modalDescription('Approved CVs can appear on /mobility when the student chooses Public and the CV is not on hold.')
                    ->action(function (CvAccess $record) {
                        $record->approve();
                        self::log($record, self::stamp() . ' — APPROVED by ' . (auth()->user()?->name ?? 'staff'));

                        Notification::make()->title('CV approved')->success()->send();
                    }),

                // Found something to correct: back to review and off /mobility at once.
                Tables\Actions\Action::make('unapprove')
                    ->label('Send back')
                    ->icon('heroicon-o-arrow-uturn-left')
                    ->color('gray')
                    ->visible(fn (CvAccess $r) => $r->sent_at !== null)
                    ->requiresConfirmation()
                    ->modalHeading('Send this CV back for review?')
                    ->modalDescription('It is removed from /mobility at once and the public link stops working until it is approved again.')
                    ->action(function (CvAccess $record) {
                        $record->unapprove();
                        self::log($record, self::stamp() . ' — SENT BACK by ' . (auth()->user()?->name ?? 'staff'));

                        Notification::make()->title('CV sent back for review')->warning()->send();
                    }),

                // Private documents link. Not on the public CV or /mobility: staff copy it and
                // send it by WhatsApp or e-mail when an employer asks. Created on first open.
                Tables\Actions\Action::make('docs_link')
                    ->label('Documents link')
                    ->icon('heroicon-o-link')
                    ->color('gray')
                    ->visible(fn (CvAccess $r) => $r->canShare())
                    ->modalHeading('Documents link')
                    ->modalDescription('Copy this link and send it to the employer yourself. It shows only the proofs you have checked, and is not shown anywhere on the public site.')
                    ->fillForm(function (CvAccess $record) {
                        $record->ensureDocsToken();

                        return ['link' => $record->docsUrl()];
                    })
                    ->form([
                        Forms\Components\TextInput::make('link')
                            ->label('Link')
                            ->readOnly()
                            // The form TextInput has no copy button in this Filament version, so a
                            // click selects the whole link and Ctrl+C (or long-press > Copy) copies it.
                            ->extraInputAttributes(['onclick' => 'this.select()'])
                            ->helperText('Click the link to select it, then copy it.'),
                    ])
                    ->modalSubmitAction(false)
                    ->modalCancelActionLabel('Close'),

                // Check the verifiable answers and the proof links. Only checked items show
                // a Checked badge and checked proofs reach the employer documents page.
                Tables\Actions\Action::make('verify')
                    ->label('Verify')
                    ->icon('heroicon-o-shield-check')
                    ->color('info')
                    ->visible(fn (CvAccess $r) => $r->application_id !== null)
                    ->modalHeading('Verify this CV')
                    ->modalDescription('Tick only what you have checked. A changed answer loses its tick by itself. The note under each item is only a quick pre-check: Fast-Track Ready means nothing odd was found, Check Needed means look closer.')
                    ->modalWidth('3xl')
                    ->form(function (CvAccess $record) {
                        $checks = $record->itemChecks()->pluck('field_key')->all();
                        $labels = collect($record->application?->form_data ?? []);
                        $fields = [];
                        $template = $record->application ? \App\Models\FormTemplate::with('activeFieldGroups.activeBoxes.activeFields')->find($record->application->form_template_id) : null;
                        $questions = [];
                        foreach ($template?->activeFieldGroups ?? [] as $group) {
                            foreach ($group->activeBoxes as $box) {
                                foreach ($box->activeFields as $field) {
                                    $questions[$field->field_key] = $field->label;
                                }
                            }
                        }
                        foreach (\App\Models\CvItemCheck::VERIFIABLE as $key) {
                            if (! $labels->has($key) || trim((string) $labels->get($key)) === '') {
                                continue;
                            }
                            [$flag, $why] = \App\Support\CvPreCheck::answer((string) $labels->get($key));
                            $fields[] = Forms\Components\Toggle::make('item_' . $key)
                                ->label(($questions[$key] ?? $key) . ': ' . \Illuminate\Support\Str::limit((string) $labels->get($key), 90))
                                ->helperText(\App\Support\CvPreCheck::label($flag, $why))
                                ->default(in_array($key, $checks, true));
                        }
                        $allUrls = $record->proofs->pluck('url')->map(fn ($u) => trim((string) $u))->all();
                        foreach ($record->proofs as $proof) {
                            [$flag, $why] = \App\Support\CvPreCheck::proof($proof, $allUrls);
                            $fields[] = Forms\Components\Placeholder::make('proof_link_' . $proof->id)
                                ->label($proof->title)
                                ->content(new HtmlString('<a href="' . e($proof->url) . '" target="_blank" rel="noopener" class="underline text-primary-600">Open link</a>'));
                            $fields[] = Forms\Components\Toggle::make('proof_' . $proof->id)
                                ->label('Checked: ' . $proof->title)
                                ->helperText(\App\Support\CvPreCheck::label($flag, $why))
                                ->default($proof->checked_at !== null);
                        }

                        return $fields ?: [Forms\Components\Placeholder::make('none')->content('Nothing to check yet.')];
                    })
                    ->action(function (CvAccess $record, array $data) {
                        $by = auth()->id();
                        $now = now();
                        foreach (\App\Models\CvItemCheck::VERIFIABLE as $key) {
                            if (! array_key_exists('item_' . $key, $data)) {
                                continue;
                            }
                            $existing = $record->itemChecks()->where('field_key', $key)->first();
                            if ($data['item_' . $key] && ! $existing) {
                                $record->itemChecks()->create(['field_key' => $key, 'checked_by_user_id' => $by, 'checked_at' => $now]);
                            } elseif (! $data['item_' . $key] && $existing) {
                                $existing->delete();
                            }
                        }
                        foreach ($record->proofs as $proof) {
                            $on = (bool) ($data['proof_' . $proof->id] ?? false);
                            if ($on && $proof->checked_at === null) {
                                $proof->forceFill(['checked_at' => $now, 'checked_by_user_id' => $by])->save();
                            } elseif (! $on && $proof->checked_at !== null) {
                                $proof->forceFill(['checked_at' => null, 'checked_by_user_id' => null])->save();
                            }
                        }
                        self::log($record, self::stamp() . ' — VERIFY updated by ' . (auth()->user()?->name ?? 'staff'));

                        Notification::make()->title('Verification saved')->success()->send();
                    }),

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
                        $record->forceFill(['status' => 'paused'])->save();
                        self::log($record, self::stamp() . ' — HOLD by ' . (auth()->user()?->name ?? 'staff')
                            . ': ' . $label . (filled($data['note'] ?? null) ? ' (' . $data['note'] . ')' : ''));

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
                        $record->forceFill(['status' => 'active'])->save();
                        self::log($record, self::stamp() . ' — RELEASED by ' . (auth()->user()?->name ?? 'staff'));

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
