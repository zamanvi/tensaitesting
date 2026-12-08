<?php

namespace App\Filament\Resources\CvInquiryResource\Pages;

use App\Filament\Resources\CvInquiryResource;
use Filament\Resources\Pages\ListRecords;

class ListCvInquiries extends ListRecords
{
    protected static string $resource = CvInquiryResource::class;

    public function getSubheading(): ?string
    {
        return 'Every tap on "Contact via Tensai". The WhatsApp message carries the same inquiry code and CV ID: search it here to see which candidate the employer meant.';
    }
}
