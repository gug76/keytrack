<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Device extends Model
{
    use HasFactory;

    protected $fillable = [
        'user_id',
        'name',
        'hardware_id',
        'battery_level',
        'current_key_count',
        'is_connected',
        'firmware_version',
        'last_seen_at',
    ];

    protected function casts(): array
    {
        return [
            'battery_level' => 'integer',
            'current_key_count' => 'integer',
            'is_connected' => 'boolean',
            'last_seen_at' => 'datetime',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function keyEvents(): HasMany
    {
        return $this->hasMany(KeyEvent::class);
    }
}
