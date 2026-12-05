<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class KeyEvent extends Model
{
    use HasFactory;

    public const TYPE_INSERT = 'INSERT';

    public const TYPE_REMOVE = 'REMOVE';

    protected $fillable = [
        'device_id',
        'sequence_id',
        'type',
        'resulting_count',
        'occurred_at',
    ];

    protected function casts(): array
    {
        return [
            'sequence_id' => 'integer',
            'resulting_count' => 'integer',
            'occurred_at' => 'datetime',
        ];
    }

    public function device(): BelongsTo
    {
        return $this->belongsTo(Device::class);
    }
}
