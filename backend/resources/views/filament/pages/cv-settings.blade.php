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

        @foreach ($fields as $key => $field)
            <x-filament::section :heading="$field['label']" description="One item per line. Saved for staff and the CV process.">
                <textarea wire:model="rules.{{ $key }}" rows="5" class="w-full rounded-lg border-gray-300 text-sm"></textarea>
                @error('rules.' . $key) <p class="text-xs text-danger-600">{{ $message }}</p> @enderror
            </x-filament::section>
        @endforeach

        <div>
            <x-filament::button wire:click="save">Save CV settings</x-filament::button>
        </div>
    </div>
</x-filament-panels::page>
