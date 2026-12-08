<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

// "An employer tapped Contact on this CV." See the create_cv_inquiries migration.
class CvInquiry extends Model
{
    protected $fillable = ['cv_access_id', 'code', 'lang', 'format'];

    public function cvAccess(): BelongsTo
    {
        return $this->belongsTo(CvAccess::class, 'cv_access_id');
    }
}
