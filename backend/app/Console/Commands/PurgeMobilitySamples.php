<?php

namespace App\Console\Commands;

use App\Models\Application;
use App\Models\CvAccess;
use App\Models\MobilityCandidate;
use App\Models\User;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

// Removes the placeholder CVs made by MobilitySampleCvSeeder (reference SMP#####, e-mail
// ending @sample.tensai.invalid). Real records are never matched. Run without --force first:
// it only lists what would be removed.
class PurgeMobilitySamples extends Command
{
    protected $signature = 'mobility:purge-samples {--force : Actually delete (default is a dry run)}';
    protected $description = 'Delete the SMP sample CVs before go-live (dry run unless --force).';

    public function handle(): int
    {
        $users = User::withTrashed()->where('email', 'like', '%@sample.tensai.invalid')->get();
        $userIds = $users->pluck('id');
        $candidates = MobilityCandidate::withTrashed()->where('code', 'like', 'SMP%')->get();

        $this->info("Sample users: {$users->count()}  Sample candidates: {$candidates->count()}");
        foreach ($candidates as $c) {
            $this->line(" - {$c->code}  {$c->full_name}");
        }

        if (! $this->option('force')) {
            $this->warn('Dry run only. Re-run with --force to delete.');
            return self::SUCCESS;
        }

        DB::transaction(function () use ($users, $userIds, $candidates) {
            $accessIds = CvAccess::whereIn('user_id', $userIds)->pluck('id');
            DB::table('cv_item_checks')->whereIn('cv_access_id', $accessIds)->delete();
            DB::table('cv_proofs')->whereIn('cv_access_id', $accessIds)->delete();
            CvAccess::whereIn('id', $accessIds)->delete();
            Application::whereIn('user_id', $userIds)->delete();
            foreach ($candidates as $c) {
                $c->forceDelete();
            }
            foreach ($users as $u) {
                $u->forceDelete();
            }
        });

        $this->info('Sample CVs deleted.');
        return self::SUCCESS;
    }
}
