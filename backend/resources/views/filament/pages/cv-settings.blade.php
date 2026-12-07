<x-filament-panels::page>
    <div class="space-y-6">
        <x-filament::section heading="Hold notice (shown to the candidate in My CV)"
            description="Shown when staff place a CV on hold. No time limit. Staff set and release holds in Mobility CVs.">
            <div class="grid gap-4 md:grid-cols-2">
                <div>
                    <label class="text-sm font-medium">English</label>
                    <textarea wire:model="cv_hold_notice_en" rows="3" class="mt-1 w-full rounded-lg border-gray-300 text-sm"></textarea>
                    @error('cv_hold_notice_en') <p class="text-xs text-danger-600">{{ $message }}</p> @enderror
                </div>
                <div>
                    <label class="text-sm font-medium">বাংলা</label>
                    <textarea wire:model="cv_hold_notice_bn" rows="3" class="mt-1 w-full rounded-lg border-gray-300 text-sm"></textarea>
                    @error('cv_hold_notice_bn') <p class="text-xs text-danger-600">{{ $message }}</p> @enderror
                </div>
            </div>
        </x-filament::section>

        <x-filament::section heading="Defaults (fixed rules)"
            description="These apply to every new profile. They are part of the system, not editable here.">
            <ul class="list-disc pl-5 text-sm space-y-1">
                <li>New profiles start as Draft.</li>
                <li>Phone and e-mail are never shown on the public list or the public CV.</li>
                <li>Public CV pages are not indexed by search engines.</li>
                <li>A CV appears on /mobility only after staff approve it and the candidate chooses Public.</li>
            </ul>
        </x-filament::section>

        <div>
            <x-filament::button wire:click="save">Save CV settings</x-filament::button>
        </div>
    </div>
</x-filament-panels::page>
