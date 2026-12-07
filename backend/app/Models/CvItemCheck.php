<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

// A staff check on one answer of a CV. Only the answers listed in VERIFIABLE can be checked:
// the rest (name, desired trade, country of interest, availability, summary, district) are
// self-reported and never shown with a check.
class CvItemCheck extends Model
{
    public const VERIFIABLE = [
        'date_of_birth',   // age
        'education',
        'work_summary',    // work experience
        'training',        // special skills and certificates
        'skills',
        'languages',       // language certificates
        'licence_type',
    ];

    protected $fillable = ['cv_access_id', 'field_key', 'checked_by_user_id', 'checked_at', 'note'];

    protected $casts = ['checked_at' => 'datetime'];

    public function checker(): BelongsTo
    {
        return $this->belongsTo(User::class, 'checked_by_user_id');
    }
}
