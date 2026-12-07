<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\Schema;

// The Answer Library was removed from the site (My CV, /mobility). Its tables are
// no longer read or written by any code. Dropping them deletes their data for good.
// Rolling back recreates the empty tables only; the old answers are not restored.
return new class extends Migration
{
    public function up(): void
    {
        Schema::dropIfExists('answer_library_questions');
        Schema::dropIfExists('answer_library_items');
    }

    public function down(): void
    {
        (include __DIR__ . '/2026_10_14_000002_create_answer_library_tables.php')->up();
    }
};
