<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

// A proof link the candidate keeps in their own drive (certificate, employment letter, ...).
// Staff open the link and mark it checked. Public visitors see only checked proofs.
class CvProof extends Model
{
    protected $fillable = ['cv_access_id', 'title', 'url', 'field_key', 'checked_by_user_id', 'checked_at'];

    protected $casts = ['checked_at' => 'datetime'];

    public function checker(): BelongsTo
    {
        return $this->belongsTo(User::class, 'checked_by_user_id');
    }
}
