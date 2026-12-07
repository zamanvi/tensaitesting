<?php

namespace Database\Seeders;

use App\Models\Application;
use App\Models\CvAccess;
use App\Models\CvItemCheck;
use App\Models\CvProof;
use App\Models\MobilityCandidate;
use App\Models\User;
use App\Support\JobCvTemplate;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

// PLACEHOLDER CVs for layout checks only: 10 people, every form field filled, (7 men, 3 women) with drawn portraits,
// staff checks and proof links, so the directory and the CV page look like a live site.
// Each record has a reference that starts with SMP and an e-mail ending in .invalid.
// Nothing here is a real person or a real document.
//
// Remove before go-live:  php artisan mobility:purge-samples --force
// Run once:               php artisan db:seed --class=MobilitySampleCvSeeder
// Safe to run again: records that already exist are skipped. To refresh the sample data,
// purge first and then seed again.
class MobilitySampleCvSeeder extends Seeder
{
    public function run(): void
    {
        $template = JobCvTemplate::ensure();
        $disk = app()->environment('production') ? 'r2' : 'public';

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

            // A portrait file smp01 to smp10 (jpg, jpeg, png or webp, any size) in
            // database/seeders/sample-photos doubles as the account photo, like a real upload.
            // It is resized to the same 400 x 500 portrait the upload endpoint makes.
            $photo = null;
            foreach (['jpg', 'jpeg', 'png', 'webp'] as $ext) {
                $candidatePath = database_path(sprintf('seeders/sample-photos/smp%02d.%s', $index + 1, $ext));
                if (is_file($candidatePath)) {
                    $photo = $candidatePath;
                    break;
                }
            }
            if ($photo) {
                $image = (new \Intervention\Image\ImageManager(new \Intervention\Image\Drivers\Gd\Driver()))
                    ->read($photo)
                    ->cover(400, 500);
                $path = "avatars/{$user->id}/sample-" . ($index + 1) . '.jpg';
                Storage::disk($disk)->put($path, (string) $image->toJpeg(85));
                $user->update(['avatar' => $path]);
            }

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
                    'date_of_birth'  => $sample['dob'],
                    'gender'         => $sample['gender'] === 'Female' ? 'Female / নারী' : 'Male / পুরুষ',
                    'desired_job'    => $sample['job'],
                    'job_category'   => $sample['category'],
                    'cv_destinations' => str_contains($sample['country'], 'US') ? 'usa,canada' : 'japan',
                    'languages'      => $sample['languages'],
                    'experience'     => $sample['experience'],
                    'education'      => $sample['education'],
                    'training'       => $sample['training'],
                    'licence_type'   => $sample['licence'],
                    'skills'         => $sample['skills'],
                    'work_summary'   => $sample['work'],
                    'district'       => $sample['district'],
                    'available_from' => $sample['available'],
                    'has_passport'   => $sample['passport'],
                    'can_visit_office' => 'Yes / হ্যাঁ',
                ],
                'progress'          => 100,
                'status'            => 'draft',
            ]);

            $access->forceFill(['application_id' => $application->id])->save();
            $access->submitForReview();
            $access->approve();
            $access->forceFill(['public_enabled' => true])->save();
            $access->ensureToken();

            foreach ($sample['checks'] as $key) {
                CvItemCheck::updateOrCreate(
                    ['cv_access_id' => $access->id, 'field_key' => $key],
                    ['checked_at' => now()]
                );
            }

            foreach ($sample['proofs'] as $n => $title) {
                CvProof::create([
                    'cv_access_id' => $access->id,
                    'title'        => $title,
                    'url'          => 'https://drive.google.com/sample-proof/' . strtolower($code) . '-' . ($n + 1),
                    // The last proof of each CV is left unchecked, so both states show on the page.
                    'checked_at'   => $n < count($sample['proofs']) - 1 || count($sample['proofs']) === 1 ? now() : null,
                ]);
            }
        }
    }

    private function samples(): array
    {
        return [
            [
                'name' => 'Tanvir Ahmed', 'gender' => 'Male', 'dob' => '1996-03-14',
                'job' => 'Industrial electrician', 'category' => 'Electrician / ইলেকট্রিশিয়ান', 'country' => 'Japan', 'district' => 'Dhaka',
                'experience' => '5 years', 'languages' => 'Bangla (native), Japanese JLPT N4, English (basic)',
                'education' => 'Diploma / ডিপ্লোমা',
                'training' => "Diploma in Electrical Engineering, Dhaka Polytechnic Institute, 2016\nElectrical safety and lockout course, 2020\nPLC basics short course, 2022",
                'licence' => 'Electrical wiring trade certificate (BTEB)',
                'skills' => '3-phase wiring, Control panel and relay logic, Motor and breaker testing, Multimeter and megger diagnostics, Preventive maintenance, PPE and safety rules',
                'work' => "2021 to now: Senior electrician, production line maintenance, garment factory, Gazipur\n2018 to 2021: Electrical technician, new machine installation, Savar\n2016 to 2018: Assistant electrician, building wiring contractor, Dhaka",
                'available' => '1 to 3 months / ১-৩ মাসের মধ্যে', 'passport' => 'Yes / হ্যাঁ',
                'summary' => 'Five years of hands-on electrical maintenance in factories. Works safely, follows checklists and records every repair.',
                'checks' => ['date_of_birth', 'education', 'languages', 'licence_type', 'training'], 'proofs' => ['JLPT N4 certificate', 'Electrical trade certificate'],
            ],
            [
                'name' => 'Nusrat Jahan', 'gender' => 'Female', 'dob' => '1998-07-22',
                'job' => 'Caregiver (Kaigo)', 'category' => 'Caregiver / কেয়ারগিভার', 'country' => 'Japan', 'district' => 'Pabna',
                'experience' => '3 years', 'languages' => 'Bangla (native), Japanese JLPT N4, JFT-Basic A2, English (basic)',
                'education' => 'HSC',
                'training' => "Certificate in Patient Care, 6-month course, Pabna Health Training Centre, 2019\nFirst aid and CPR course, Red Crescent, 2021\nJapanese language course for care workers, 2023",
                'licence' => 'Patient care assistant certificate',
                'skills' => 'Elderly mobility care, Vital sign monitoring, Bathing and hygiene support, Meal and nutrition assistance, Bed transfer and lifting, Daily care records',
                'work' => "2022 to now: Patient care assistant, private clinic ward, Pabna\n2020 to 2022: Home care assistant for elderly clients, Pabna\n2019 to 2020: Care trainee, rehabilitation centre",
                'available' => 'Immediately / এখনই', 'passport' => 'Yes / হ্যাঁ',
                'summary' => 'Three years of elderly and rehabilitation care. Patient, careful with daily routines and records, and comfortable working night shifts.',
                'checks' => ['date_of_birth', 'education', 'languages', 'training'], 'proofs' => ['JFT-Basic A2 score sheet', 'First aid certificate'],
            ],
            [
                'name' => 'Rashedul Islam', 'gender' => 'Male', 'dob' => '1993-11-05',
                'job' => 'TIG / MIG welder', 'category' => 'Welder / ওয়েল্ডার', 'country' => 'US and Canada', 'district' => 'Gazipur',
                'experience' => '7 years', 'languages' => 'Bangla (native), English (basic), Hindi (spoken)',
                'education' => 'SSC',
                'training' => "Welding trade course (3G and 4G positions), Technical Training Centre, Gazipur, 2016\nBlueprint reading short course, 2019\nWorkplace safety training, 2022",
                'licence' => 'Welding trade certificate (BTEB, NSDA level 3)',
                'skills' => 'TIG welding 3G/4G, MIG structural steel, Stick welding, Blueprint reading, Pipe fit-up, Grinding and finishing, Weld inspection by eye',
                'work' => "2020 to now: Senior fabrication welder, steel frames and pipe joints, Gazipur\n2017 to 2020: Welder, machinery fabrication workshop, Tongi\n2016 to 2017: Welder helper, steel structure site",
                'available' => 'Within 1 month / ১ মাসের মধ্যে', 'passport' => 'Yes / হ্যাঁ',
                'summary' => 'Seven years of structural and pipe welding. Reads drawings, keeps a clean finish and works well in a team.',
                'checks' => ['date_of_birth', 'licence_type', 'training', 'work_summary'], 'proofs' => ['Welding trade certificate', 'Safety training certificate'],
            ],
            [
                'name' => 'Mahmudul Hasan', 'gender' => 'Male', 'dob' => '1995-01-30',
                'job' => 'CNC machine operator', 'category' => 'Factory or machine / ফ্যাক্টরি', 'country' => 'Japan', 'district' => 'Narayanganj',
                'experience' => '4 years', 'languages' => 'Bangla (native), Japanese JLPT N4, English (basic)',
                'education' => 'HSC',
                'training' => "Technical vocational course in Machine Tools Operation, Narayanganj Technical School, 2015\nCNC lathe operation course, 2019\nQuality control and measuring tools course, 2021",
                'licence' => 'Machine operator trade certificate (BTEB)',
                'skills' => 'CNC lathe set-up, Tool offset and wear check, Vernier and micrometer use, Quality inspection, 5S workplace habits, Reading simple drawings',
                'work' => "2021 to now: CNC operator, motorcycle component parts, Narayanganj\n2019 to 2021: Quality checker, final inspection line\n2018 to 2019: Machine helper, lathe workshop",
                'available' => '1 to 3 months / ১-৩ মাসের মধ্যে', 'passport' => 'Yes / হ্যাঁ',
                'summary' => 'Four years on CNC lathes. Checks every batch with measuring tools and keeps the line clean and organised.',
                'checks' => ['date_of_birth', 'education', 'work_summary', 'languages', 'licence_type'], 'proofs' => ['JLPT N4 certificate', 'CNC course certificate'],
            ],
            [
                'name' => 'Sabbir Hossain', 'gender' => 'Male', 'dob' => '1994-09-18',
                'job' => 'Heavy vehicle driver', 'category' => 'Driver / ড্রাইভার', 'country' => 'US and Canada', 'district' => 'Bogura',
                'experience' => '7 years', 'languages' => 'Bangla (native), English (conversational), Hindi (spoken)',
                'education' => 'SSC',
                'training' => "Defensive driving course, BRTA-approved driving school, 2018\nLoad securing and cargo handling training, 2020\nBasic vehicle maintenance course, 2021",
                'licence' => 'Heavy vehicle driving licence (BRTA)',
                'skills' => 'Long-haul driving, Load securing, Pre-trip vehicle inspection, Route and fuel planning, Basic repairs and tyre change, Logbook keeping',
                'work' => "2020 to now: Truck driver, intercity cargo routes, Bogura to Dhaka and Chattogram\n2017 to 2020: Pickup driver, construction materials delivery\n2016 to 2017: Driver helper, goods transport company",
                'available' => '1 to 3 months / ১-৩ মাসের মধ্যে', 'passport' => 'Yes / হ্যাঁ',
                'summary' => 'Seven years of heavy vehicle driving with a clean record. Checks the vehicle before every trip and delivers on time.',
                'checks' => ['date_of_birth', 'licence_type', 'work_summary', 'training'], 'proofs' => ['Heavy vehicle driving licence', 'Defensive driving certificate'],
            ],
            [
                'name' => 'Farzana Akter', 'gender' => 'Female', 'dob' => '1997-05-09',
                'job' => 'Food processing line worker', 'category' => 'Factory or machine / ফ্যাক্টরি', 'country' => 'Japan', 'district' => 'Mymensingh',
                'experience' => '3 years', 'languages' => 'Bangla (native), Japanese JLPT N4, JFT-Basic A2',
                'education' => 'HSC',
                'training' => "Food hygiene and safety course, Mymensingh Technical Training Centre, 2019\nHACCP awareness training, 2021\nJapanese language course, 2023",
                'licence' => 'Food handler hygiene certificate',
                'skills' => 'Food hygiene and HACCP basics, Packing and labelling, Weighing and portioning, Sorting and quality check, Cleaning and sanitation, Working on a fast line',
                'work' => "2021 to now: Production line worker, frozen food packing, Mymensingh\n2019 to 2021: Packing assistant, bakery and snacks factory",
                'available' => 'Immediately / এখনই', 'passport' => 'Yes / হ্যাঁ',
                'summary' => 'Three years in food packing and processing. Follows hygiene rules strictly, keeps a steady pace and takes feedback well.',
                'checks' => ['date_of_birth', 'education', 'languages', 'training'], 'proofs' => ['JLPT N4 certificate', 'Food hygiene certificate'],
            ],
            [
                'name' => 'Imran Hossain', 'gender' => 'Male', 'dob' => '1992-12-02',
                'job' => 'Construction carpenter', 'category' => 'Construction / নির্মাণ', 'country' => 'Japan', 'district' => 'Cumilla',
                'experience' => '8 years', 'languages' => 'Bangla (native), Japanese JLPT N5, English (basic)',
                'education' => 'SSC',
                'training' => "Technical course in Carpentry and Joinery, Cumilla Technical Training Centre, 2014\nScaffold and height safety training, 2018\nBuilding drawing reading course, 2021",
                'licence' => 'Carpentry trade certificate (BTEB)',
                'skills' => 'Formwork and shuttering, Door and frame fitting, Reading building plans, Power tool use, Measuring and marking, Site safety rules',
                'work' => "2019 to now: Carpenter, residential building sites, Cumilla and Dhaka\n2016 to 2019: Formwork carpenter, bridge approach works\n2014 to 2016: Carpenter helper, furniture and joinery workshop",
                'available' => '1 to 3 months / ১-৩ মাসের মধ্যে', 'passport' => 'Yes / হ্যাঁ',
                'summary' => 'Eight years on building sites. Reads plans, works neatly, and follows site safety rules every day.',
                'checks' => ['date_of_birth', 'work_summary', 'licence_type'], 'proofs' => ['Height safety training certificate', 'Carpentry trade certificate'],
            ],
            [
                'name' => 'Rakib Hasan', 'gender' => 'Male', 'dob' => '1999-04-25',
                'job' => 'Hotel housekeeping staff', 'category' => 'Other / অন্যান্য', 'country' => 'Japan', 'district' => 'Sylhet',
                'experience' => '2 years', 'languages' => 'Bangla (native), Japanese JLPT N4, English (conversational)',
                'education' => 'Diploma / ডিপ্লোমা',
                'training' => "Diploma in Hotel Management, Sylhet Polytechnic Institute, 2019\nHousekeeping standards course, 2020\nJapanese language course, 2023",
                'licence' => 'Hospitality housekeeping certificate',
                'skills' => 'Room cleaning standards, Bed making, Laundry handling, Guest request handling, Public area cleaning, Time management',
                'work' => "2022 to now: Room attendant, 4-star hotel, Sylhet\n2020 to 2022: Housekeeping trainee, resort, Sreemangal",
                'available' => 'Immediately / এখনই', 'passport' => 'Yes / হ্যাঁ',
                'summary' => 'Two years in hotel housekeeping. Polite with guests, quick with room turnover, and careful with details.',
                'checks' => ['date_of_birth', 'education', 'languages', 'training'], 'proofs' => ['JLPT N4 certificate', 'Hotel management diploma'],
            ],
            [
                'name' => 'Shafiqul Alam', 'gender' => 'Male', 'dob' => '1990-06-11',
                'job' => 'Auto mechanic', 'category' => 'Other / অন্যান্য', 'country' => 'US and Canada', 'district' => 'Rajshahi',
                'experience' => '9 years', 'languages' => 'Bangla (native), English (conversational), Hindi (spoken)',
                'education' => 'Diploma / ডিপ্লোমা',
                'training' => "Diploma in Automobile Engineering, Rajshahi Polytechnic Institute, 2012\nHybrid and EV basics short course, 2021\nOBD scanner and diagnostics training, 2019",
                'licence' => 'Automobile workshop trade certificate (BTEB)',
                'skills' => 'Engine diagnostics, Brake and suspension repair, Oil and filter service, OBD scanner use, Wheel alignment, Basic electrical fault finding',
                'work' => "2018 to now: Senior mechanic, passenger car workshop, Rajshahi\n2014 to 2018: Mechanic, commercial vehicle service centre\n2012 to 2014: Assistant mechanic, local workshop",
                'available' => 'Within 1 month / ১ মাসের মধ্যে', 'passport' => 'Yes / হ্যাঁ',
                'summary' => 'Nine years in car workshops. Diagnoses faults with a scanner and fixes them right the first time.',
                'checks' => ['date_of_birth', 'education', 'licence_type', 'work_summary', 'skills'], 'proofs' => ['Automobile trade certificate', 'Hybrid vehicle course certificate'],
            ],
            [
                'name' => 'Tahmina Khatun', 'gender' => 'Female', 'dob' => '1996-10-16',
                'job' => 'Caregiver (Kaigo)', 'category' => 'Caregiver / কেয়ারগিভার', 'country' => 'Japan', 'district' => 'Khulna',
                'experience' => '4 years', 'languages' => 'Bangla (native), Japanese JLPT N3, JFT-Basic A2, English (good)',
                'education' => 'Bachelor / স্নাতক',
                'training' => "BSc in Nursing, Khulna Nursing Institute, 2018\nDementia care basics, 2021\nBasic life support (BLS), 2022\nJapanese language course for care workers, 2023",
                'licence' => 'Registered nurse licence (BNMC)',
                'skills' => 'Dementia care basics, Safe transfer and lifting, Medication reminders, Meal assistance, Vital sign records, Family communication',
                'work' => "2021 to now: Nursing aide, private hospital ward, Khulna\n2019 to 2021: Home care assistant, elderly clients\n2018 to 2019: Nursing intern, general hospital",
                'available' => '1 to 3 months / ১-৩ মাসের মধ্যে', 'passport' => 'Yes / হ্যাঁ',
                'summary' => 'Four years of ward and home care. Calm with elderly patients, careful with records, and ready to work in Japan.',
                'checks' => ['date_of_birth', 'education', 'languages', 'training', 'work_summary', 'licence_type'], 'proofs' => ['JLPT N3 certificate', 'Basic life support certificate', 'Nursing degree certificate'],
            ],
        ];
    }
}
