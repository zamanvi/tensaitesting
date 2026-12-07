<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        // One row per verified answer on a CV. Deleted automatically when the candidate changes that answer.
        Schema::create('cv_item_checks', function (Blueprint $table) {
            $table->id();
            $table->foreignId('cv_access_id')->constrained('cv_accesses')->cascadeOnDelete();
            $table->string('field_key', 100);
            $table->foreignId('checked_by_user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('checked_at');
            $table->string('note', 255)->nullable();
            $table->timestamps();
            $table->unique(['cv_access_id', 'field_key']);
        });

        // Proof links the candidate keeps in their own drive. Only the link and title are stored.
        Schema::create('cv_proofs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('cv_access_id')->constrained('cv_accesses')->cascadeOnDelete();
            $table->string('title', 160);
            $table->string('url', 500);
            $table->string('field_key', 100)->nullable();
            $table->foreignId('checked_by_user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('checked_at')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('cv_proofs');
        Schema::dropIfExists('cv_item_checks');
    }
};
