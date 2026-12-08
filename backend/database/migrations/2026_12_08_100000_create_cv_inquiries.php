<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        // One row each time an employer taps "Contact via Tensai" on a CV. The same short
        // code is put into the WhatsApp message, so staff can find the CV from the message
        // without asking the employer which candidate they mean. No employer data is stored.
        Schema::create('cv_inquiries', function (Blueprint $table) {
            $table->id();
            $table->foreignId('cv_access_id')->constrained('cv_accesses')->cascadeOnDelete();
            $table->string('code', 12)->unique();
            $table->string('lang', 5)->nullable();
            $table->string('format', 40)->nullable();
            $table->timestamps();
            $table->index(['cv_access_id', 'created_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('cv_inquiries');
    }
};
