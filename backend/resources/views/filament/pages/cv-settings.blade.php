<x-filament-panels::page>
    <div class="space-y-8">

        {{-- ===== 1. Employer contact ===== --}}
        <div class="space-y-4">
            <h2 class="text-lg font-semibold">Employer contact</h2>

            <x-filament::section heading="WhatsApp for employers (Contact via Tensai)"
                description="This number is behind the Contact via Tensai button on every public CV. The message that opens already carries the CV link, CV ID and an inquiry code, so you can see which candidate the employer meant.">
                <div class="grid gap-4 md:grid-cols-2">
                    <div>
                        <label class="text-sm font-medium">WhatsApp number</label>
                        <input type="text" wire:model.live.debounce.500ms="cv_employer_whatsapp" placeholder="8801711222333"
                            class="mt-1 w-full rounded-lg border-gray-300 text-sm" />
                        <p class="mt-1 text-xs text-gray-500">Country code first, digits only, no + sign. Example: 8801711222333. Leave empty to use the My CV number, then the general support number (both in Settings).</p>
                        @error('cv_employer_whatsapp') <p class="text-xs text-danger-600">{{ $message }}</p> @enderror
                    </div>
                    <div class="text-sm">
                        <p class="font-medium">Employers will reach</p>
                        @if ($effectiveWhatsapp)
                            <p class="mt-1 font-mono">+{{ $effectiveWhatsapp }}</p>
                            <p class="mt-1 text-xs text-gray-500">Taken from {{ $whatsappSource }}. Changes only after you press Save.</p>
                            <a href="https://wa.me/{{ $effectiveWhatsapp }}" target="_blank" rel="noopener noreferrer"
                                class="mt-1 inline-block text-xs text-primary-600 underline">Open in WhatsApp to test</a>
                        @else
                            <p class="mt-1 text-danger-600">No number set. The Contact button will not show on CVs.</p>
                        @endif
                    </div>
                </div>
            </x-filament::section>
        </div>

        {{-- ===== 2. Candidate sees ===== --}}
        <div class="space-y-4">
            <h2 class="text-lg font-semibold">Candidates see this in My CV</h2>

            <x-filament::section heading="Hold notice"
                description="Shown to the candidate when staff place a CV on hold. No time limit. Staff set and release holds in Mobility CVs.">
                <div class="grid gap-4 md:grid-cols-3">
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
                    <div>
                        <label class="text-sm font-medium">日本語 <span class="text-xs font-normal text-gray-500">(optional, empty = English)</span></label>
                        <textarea wire:model="cv_hold_notice_ja" rows="3" class="mt-1 w-full rounded-lg border-gray-300 text-sm"></textarea>
                        @error('cv_hold_notice_ja') <p class="text-xs text-danger-600">{{ $message }}</p> @enderror
                    </div>
                </div>
            </x-filament::section>

            @foreach ($fields as $key => $field)
                @if ($field['audience'] === 'candidate')
                    <x-filament::section :heading="$field['label']"
                        description="One item per line. Candidates read this in My CV under &quot;Guidance from Tensai&quot; (English only). You may leave it empty to hide it.">
                        <textarea wire:model="rules.{{ $key }}" rows="5" class="w-full rounded-lg border-gray-300 text-sm"></textarea>
                        @error('rules.' . $key) <p class="text-xs text-danger-600">{{ $message }}</p> @enderror
                    </x-filament::section>
                @endif
            @endforeach
        </div>

        {{-- ===== 3. Staff only ===== --}}
        <div class="space-y-4">
            <h2 class="text-lg font-semibold">Staff only</h2>

            @foreach ($fields as $key => $field)
                @if ($field['audience'] === 'staff')
                    <x-filament::section :heading="$field['label']"
                        description="One item per line. Candidates never see this. Staff see it in the View CV window in Mobility CVs.">
                        <textarea wire:model="rules.{{ $key }}" rows="4" class="w-full rounded-lg border-gray-300 text-sm"></textarea>
                        @error('rules.' . $key) <p class="text-xs text-danger-600">{{ $message }}</p> @enderror
                    </x-filament::section>
                @endif
            @endforeach

            <x-filament::section heading="Fixed rules (cannot be changed here)"
                description="These are built into the system. Listed so nobody looks for a setting that does not exist.">
                <ul class="list-disc space-y-1 pl-5 text-sm text-gray-700 dark:text-gray-300">
                    <li>New profiles start as Draft.</li>
                    <li>Phone and e-mail are never shown on the public list or the public CV.</li>
                    <li>Public CV pages are not indexed by search engines.</li>
                    <li>A CV appears on /mobility only after staff approve it and the candidate chooses Public.</li>
                </ul>
            </x-filament::section>
        </div>

        <div>
            <x-filament::button wire:click="save">Save CV settings</x-filament::button>
        </div>
    </div>
</x-filament-panels::page>
