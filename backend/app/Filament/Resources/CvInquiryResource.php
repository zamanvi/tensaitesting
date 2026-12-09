<?php

namespace App\Filament\Resources;

use App\Filament\Resources\CvInquiryResource\Pages;
use App\Models\CvInquiry;
use Filament\Resources\Resource;
use Filament\Tables;
use Filament\Tables\Table;

// Each time an employer taps "Contact via Tensai" the CV page logs a short code and puts the
// same code in the WhatsApp message. Staff paste the code (or the CV ID) here to see which
// candidate the employer meant, without asking.
class CvInquiryResource extends Resource
{
    protected static ?string $model            = CvInquiry::class;
    protected static ?string $modelLabel       = 'CV inquiry';
    protected static ?string $pluralModelLabel = 'CV inquiries';
    protected static ?string $navigationIcon   = 'heroicon-o-chat-bubble-left-right';
    protected static ?string $navigationLabel  = 'CV inquiries';
    protected static ?string $navigationGroup  = 'Skilled Professional Mobility';
    protected static ?int    $navigationSort   = 5;

    public static function canAccess(): bool
    {
        // Hidden (not a 500) until the cv_inquiries migration has run on this server.
        if (! \Illuminate\Support\Facades\Schema::hasTable('cv_inquiries')) {
            return false;
        }

        return (bool) auth()->user()?->hasRole(['super_admin', 'admin'])
            || \App\Filament\Support\ManagerAccess::granted(static::class);
    }

    public static function canCreate(): bool
    {
        return false;
    }

    public static function table(Table $table): Table
    {
        return $table
            ->modifyQueryUsing(fn ($query) => $query->with(['cvAccess.candidate', 'cvAccess.application']))
            ->defaultSort('created_at', 'desc')
            ->columns([
                Tables\Columns\TextColumn::make('code')
                    ->label('Inquiry code')
                    ->searchable()
                    ->copyable()
                    ->weight('bold'),
                Tables\Columns\TextColumn::make('cvAccess.candidate.code')
                    ->label('CV ID')
                    ->searchable()
                    ->badge(),
                Tables\Columns\TextColumn::make('job')
                    ->label('Job')
                    ->getStateUsing(fn (CvInquiry $r) => $r->cvAccess?->application?->form_data['desired_job'] ?? '—'),
                Tables\Columns\TextColumn::make('cvAccess.application.student_name')
                    ->label('Candidate')
                    ->searchable(),
                Tables\Columns\TextColumn::make('format')->label('Country format')->placeholder('—')->toggleable()
                    ->getStateUsing(fn (CvInquiry $r) => $r->format ? (\App\Models\CvDestination::namesFor($r->format) ?: $r->format) : null),
                Tables\Columns\TextColumn::make('lang')->label('Language')->placeholder('—')->toggleable()
                    ->getStateUsing(fn (CvInquiry $r) => $r->lang ? (['en' => 'English', 'bn' => 'Bangla', 'ja' => 'Japanese'][$r->lang] ?? $r->lang) : null),
                Tables\Columns\TextColumn::make('created_at')->label('Tapped')->since()->sortable()
                    ->tooltip(fn (CvInquiry $r) => $r->created_at?->format('d M Y H:i')),
            ])
            ->actions([
                Tables\Actions\Action::make('open_cv')
                    ->label('Open CV')
                    ->icon('heroicon-o-arrow-top-right-on-square')
                    ->url(fn (CvInquiry $r) => MobilityCvResource::getUrl('index', [
                        'tableSearch' => $r->cvAccess?->candidate?->code,
                    ])),
            ])
            ->bulkActions([]);
    }

    public static function getPages(): array
    {
        return ['index' => Pages\ListCvInquiries::route('/')];
    }
}
