<?php

namespace Database\Seeders;

use App\Models\Application;
use App\Models\CvAccess;
use App\Models\MobilityCandidate;
use App\Models\User;
use App\Support\JobCvTemplate;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

// PLACEHOLDER CVs for layout checks only. Each record has a reference that starts
// with SMP and an e-mail ending in .invalid, so staff can find and delete them in
// admin before go-live. Nothing here is a real person or a real document.
//
// Run once:  php artisan db:seed --class=MobilitySampleCvSeeder
// Safe to run again: records that already exist are skipped.
class MobilitySampleCvSeeder extends Seeder
{
    public function run(): void
    {
        $template = JobCvTemplate::ensure();

        foreach ($this->samples() as $index => $sample) {
            $code = 'SMP' . str_pad((string) ($index + 1), 5, '0', STR_PAD_LEFT);

            if (MobilityCandidate::withTrashed()->where('code', $code)->exists()) {
                continue;
            }

            $email = strtolower($code) . '@sample.tensai.invalid';

            $user = User::firstOrCreate(
                ['email' => $email],
                [
                    'name'         => $sample['name'],
                    'password'     => Hash::make(Str::random(40)),
                    'gateway_type' => 'student',
                    'status'       => 'active',
                ]
            );

            $candidate = MobilityCandidate::create([
                'code'           => $code,
                'status'         => 'new',
                'source'         => 'account',
                'lang'           => 'en',
                'full_name'      => $sample['name'],
                'role'           => $sample['job'],
                'experience'     => $sample['experience'],
                'languages'      => $sample['languages'],
                'target_country' => $sample['country'],
                'district'       => $sample['district'],
                'summary'        => $sample['summary'],
            ]);

            $access = CvAccess::activateFor($user, null, $candidate);

            $application = Application::create([
                'form_template_id'  => $template->id,
                'user_id'           => $user->id,
                'submitted_by_role' => 'student',
                'student_name'      => $sample['name'],
                'student_email'     => $email,
                'form_data'         => [
                    'desired_job'      => $sample['job'],
                    'job_category'     => $sample['category'],
                    'target_country'   => $sample['country'],
                    'languages'        => $sample['languages'],
                    'experience'       => $sample['experience'],
                    'education'        => $sample['education'],
                    'training'         => $sample['training'],
                    'licence_type'     => $sample['licence'],
                    'skills'           => $sample['skills'],
                    'work_summary'     => $sample['work'],
                    'district'         => $sample['district'],
                    'available_from'   => $sample['available'],
                ],
                'progress'          => 100,
                'status'            => 'draft',
            ]);

            $access->forceFill(['application_id' => $application->id])->save();
            $access->submitForReview();
            $access->approve();
            $access->forceFill(['public_enabled' => true])->save();
            $access->ensureToken();
        }
    }

    private function samples(): array
    {
        return [
            [
                'name'       => 'Tanvir Ahmed',
                'job'        => 'Industrial electrician',
                'category'   => 'Technical',
                'country'    => 'Japan',
                'district'   => 'Dhaka',
                'experience' => '5+ years',
                'languages'  => 'JLPT N4, Basic English',
                'education'  => 'Diploma in electrical engineering',
                'training'   => 'Electrical safety course (sample)',
                'licence'    => 'Electrical wiring trade certificate (sample)',
                'skills'     => "3-phase wiring, Control panel and relay, Motor and breaker check, Multimeter diagnostics, PPE and safety",
                'work'       => "Senior electrician, production line maintenance (sample)\nElectrical technician, new machine installation (sample)",
                'available'  => 'Within 2 months',
                'summary'    => 'Five years of hands-on electrical maintenance in factories. Works safely and follows checklists. (Sample text.)',
            ],
            [
                'name'       => 'Nusrat Jahan',
                'job'        => 'Caregiver (Kaigo)',
                'category'   => 'Care',
                'country'    => 'Japan',
                'district'   => 'Pabna',
                'experience' => '3+ years',
                'languages'  => 'JLPT N4, JFT Basic A2',
                'education'  => 'Diploma in patient care',
                'training'   => 'First aid course (sample)',
                'licence'    => '',
                'skills'     => 'Elderly mobility care, Vital sign monitoring, Hygiene and nutrition, First aid',
                'work'       => 'Patient care assistant, daily care and vital sign logs (sample)',
                'available'  => 'Immediately',
                'summary'    => 'Three years of elderly and rehabilitation care. Careful with daily routines. (Sample text.)',
            ],
            [
                'name'       => 'Rashedul Islam',
                'job'        => 'TIG / MIG welder',
                'category'   => 'Technical',
                'country'    => 'US and Canada',
                'district'   => 'Gazipur',
                'experience' => '6+ years',
                'languages'  => 'JLPT N5',
                'education'  => 'Technical welding trade course',
                'training'   => '',
                'licence'    => 'Welding trade certificate (sample)',
                'skills'     => 'TIG welding 3G/4G, MIG structural steel, Blueprint reading, Grinding and finishing',
                'work'       => 'Senior fabrication welder, steel frames and pipe joints (sample)',
                'available'  => 'Within 1 month',
                'summary'    => 'Six years of structural and pipe welding. Reads drawings and keeps a clean finish. (Sample text.)',
            ],
        ];
    }
}
