<?php

namespace App\Filament\Resources\CvDestinationResource\Pages;

use App\Filament\Pages\CvSettingsPage;
use App\Filament\Resources\CvDestinationResource;
use Filament\Actions;
use Filament\Resources\Pages\ListRecords;

class ListCvDestinations extends ListRecords
{
    protected static string $resource = CvDestinationResource::class;

    protected function getHeaderActions(): array
    {
        return [
            Actions\Action::make('settings')
                ->label('CV settings')
                ->icon('heroicon-o-adjustments-horizontal')
                ->color('gray')
                ->url(fn () => CvSettingsPage::getUrl())
                ->visible(fn () => CvSettingsPage::canAccess()),
            Actions\CreateAction::make()->label('Add country'),
        ];
    }

    public function getSubheading(): ?string
    {
        return 'Candidates choose from this list on My CV. Each country sets the starting paper size and what is left out of its CV format.';
    }
}
