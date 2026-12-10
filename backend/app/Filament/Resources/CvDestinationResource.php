<?php

namespace App\Filament\Resources;

use App\Filament\Resources\CvDestinationResource\Pages;
use App\Models\CvDestination;
use App\Models\FormTemplate;
use App\Models\FormTemplateField;
use Filament\Forms;
use Filament\Forms\Form;
use Filament\Resources\Resource;
use Filament\Tables;
use Filament\Tables\Table;

// The countries a candidate can pick for their CV. Each country sets the paper size and
// lists what is left out of that country's CV format. Adding a country needs no code.
class CvDestinationResource extends Resource
{
    protected static ?string $model            = CvDestination::class;
    protected static ?string $modelLabel       = 'CV country';
    protected static ?string $pluralModelLabel = 'CV countries';
    protected static ?string $navigationIcon   = 'heroicon-o-flag';
    protected static ?string $navigationLabel  = 'CV countries';
    protected static ?string $navigationGroup  = 'Skilled Professional Mobility';
    protected static ?int    $navigationSort   = 4;

    // The country list is reached from the "CV countries" button on CV Settings, so staff see one
    // menu line instead of two. Someone who may open this list but NOT CV Settings still gets the
    // menu line, otherwise they would have no way to it. shouldRegisterNavigation() stays true on
    // purpose: the Managers form and the manager panel build their grantable sections from it.
    public static function getNavigationItems(): array
    {
        return \App\Filament\Pages\CvSettingsPage::canAccess() ? [] : parent::getNavigationItems();
    }

    public static function canAccess(): bool
    {
        return (bool) auth()->user()?->hasRole(['super_admin', 'admin'])
            || \App\Filament\Support\ManagerAccess::granted(static::class);
    }

    // Items an admin can leave out of a country's format: photo, age and every question of the Job CV form.
    public static function hideOptions(): array
    {
        $options = ['photo' => 'Photo', 'age' => 'Age (from date of birth)'];

        $template = FormTemplate::where(['country' => 'Job CV', 'visa_type' => 'Job CV', 'name' => 'Job CV'])->first();
        if ($template) {
            $fields = FormTemplateField::where('form_template_id', $template->id)
                ->where('is_active', true)
                ->whereNotIn('field_key', ['date_of_birth', 'desired_job', 'cv_destinations'])
                ->where('field_type', '!=', 'file')
                ->orderBy('sort_order')
                ->get();
            foreach ($fields as $f) {
                $options[$f->field_key] = trim(explode(' / ', $f->label)[0]);
            }
        }

        return $options;
    }

    public static function form(Form $form): Form
    {
        return $form->schema([
            Forms\Components\Section::make('Country')->schema([
                Forms\Components\TextInput::make('code')
                    ->label('Code')
                    ->helperText('Short, lowercase, no spaces (for example ghana). It cannot be changed later, because CVs keep it.')
                    ->required()
                    ->maxLength(40)
                    ->regex('/^[a-z0-9_-]+$/')
                    ->unique(ignoreRecord: true)
                    ->disabledOn('edit')
                    ->dehydrated(fn ($livewire) => $livewire instanceof Pages\CreateCvDestination),
                Forms\Components\TextInput::make('name_en')->label('Name (English)')->required()->maxLength(80),
                Forms\Components\TextInput::make('name_bn')->label('Name (Bangla)')->maxLength(80),
                Forms\Components\TextInput::make('name_ja')->label('Name (Japanese)')->maxLength(80),
            ])->columns(2),

            Forms\Components\Section::make('CV format')->schema([
                Forms\Components\Select::make('paper')
                    ->label('Paper size')
                    ->options(CvDestination::PAPERS)
                    ->required()
                    ->default('a4')
                    ->helperText('The employer can still print on another size; this is only the starting size.'),
                Forms\Components\CheckboxList::make('hidden_items')
                    ->label('Do NOT show in this country')
                    ->options(fn () => self::hideOptions())
                    ->columns(2)
                    ->helperText('Tick what must be left out. Decide photo, age and similar items from the country\'s employment rules. A ticked item is not even sent to the employer\'s browser.'),
            ]),

            Forms\Components\Section::make('List')->schema([
                Forms\Components\Toggle::make('is_active')
                    ->label('Offer this country to candidates')
                    ->default(true)
                    ->helperText('Switch off to stop offering it. CVs that already chose it fall back to the other countries they chose.'),
                Forms\Components\TextInput::make('sort_order')->numeric()->default(10)->label('Order (small first)'),
                Forms\Components\TextInput::make('note')->label('Internal note')->maxLength(255),
            ])->columns(3),
        ]);
    }

    public static function table(Table $table): Table
    {
        return $table
            ->defaultSort('sort_order')
            ->columns([
                Tables\Columns\TextColumn::make('name_en')->label('Country')->searchable()->weight('bold'),
                Tables\Columns\TextColumn::make('code')->badge()->color('gray'),
                Tables\Columns\TextColumn::make('paper')
                    ->formatStateUsing(fn (string $state) => CvDestination::PAPERS[$state] ?? $state),
                Tables\Columns\TextColumn::make('hidden_items')
                    ->label('Not shown')
                    ->formatStateUsing(fn ($state) => collect((array) $state)->map(fn ($k) => self::hideOptions()[$k] ?? $k)->implode(', ') ?: 'Nothing left out'),
                Tables\Columns\ToggleColumn::make('is_active')->label('Offered'),
                Tables\Columns\TextColumn::make('sort_order')->label('Order'),
            ])
            ->actions([Tables\Actions\EditAction::make()])
            ->bulkActions([]);
    }

    public static function getPages(): array
    {
        return [
            'index'  => Pages\ListCvDestinations::route('/'),
            'create' => Pages\CreateCvDestination::route('/create'),
            'edit'   => Pages\EditCvDestination::route('/{record}/edit'),
        ];
    }
}
