<x-filament-panels::page>
    <div class="space-y-6">
        <x-filament::section heading="WhatsApp for employers (Contact via Tensai)"
            description="This number is behind the Contact via Tensai button on every public CV. The message that opens already carries the CV link, CV ID and an inquiry code, so you can see which candidate the employer meant.">
            <div class="grid gap-4 md:grid-cols-2">
                <div>
                    <label class="text-sm font-medium">WhatsApp number</label>
                    <input type="text" wire:model="cv_employer_whatsapp" placeholder="8801711222333"
                        class="mt-1 w-full rounded-lg border-gray-300 text-sm" />
                    <p class="mt-1 text-xs text-gray-500">Country code first, digits only, no + sign. Example: 8801711222333. Leave empty to use the My CV number, then the general support number (Settings).</p>
                    @error('cv_employer_whatsapp') <p class="text-xs text-danger-600">{{ $message }}</p> @enderror
                </div>
                <div class="text-sm">
                    <p class="font-medium">Number employers reach now (saved)</p>
                    @if ($effectiveWhatsapp)
                        <p class="mt-1 font-mono">+{{ $effectiveWhatsapp }}</p>
                        <a href="https://wa.me/{{ $effectiveWhatsapp }}" target="_blank" rel="noopener noreferrer"
                            class="mt-1 inline-block text-xs text-primary-600 underline">Open in WhatsApp to test</a>
                    @else
                        <p class="mt-1 text-danger-600">No number set. The Contact button will not show on CVs.</p>
                    @endif
                </div>
            </div>
        </x-filament::section>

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
