<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        // Private link to the checked-documents page. Not the CV link: staff create it
        // and send it to one employer; it can be replaced or switched off at any time.
        Schema::table('cv_accesses', function (Blueprint $table) {
            $table->string('docs_token', 40)->nullable()->unique()->after('public_enabled');
        });
    }

    public function down(): void
    {
        Schema::table('cv_accesses', function (Blueprint $table) {
            $table->dropColumn('docs_token');
        });
    }
};
