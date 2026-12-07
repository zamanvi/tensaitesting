<?php

namespace App\Filament\Resources\MobilityCvResource\Pages;

use App\Filament\Resources\MobilityCvResource;
use Filament\Resources\Pages\ListRecords;

class ListMobilityCvs extends ListRecords
{
    protected static string $resource = MobilityCvResource::class;

    public function getSubheading(): ?string
    {
        return 'Approved CVs and what is shown on the Skilled Worker Mobility page. Public = shown now. On hold = removed by staff. Private = the person has not switched sharing on.';
    }
}
