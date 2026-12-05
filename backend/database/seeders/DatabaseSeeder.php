<?php

namespace Database\Seeders;

use App\Models\Device;
use App\Models\KeyEvent;
use App\Models\User;
use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    use WithoutModelEvents;

    /**
     * Seed the application's database.
     */
    public function run(): void
    {
        $user = User::factory()->create([
            'name' => 'Demo User',
            'email' => 'demo@keytrack.local',
        ]);

        $device = Device::create([
            'user_id' => $user->id,
            'name' => 'KeyTrack Demo',
            'hardware_id' => 'KT-DEMO-001',
            'battery_level' => 82,
            'current_key_count' => 4,
            'is_connected' => true,
            'firmware_version' => '1.0.0-demo',
            'last_seen_at' => now(),
        ]);

        $events = [
            [1, KeyEvent::TYPE_INSERT, 1],
            [2, KeyEvent::TYPE_INSERT, 2],
            [3, KeyEvent::TYPE_INSERT, 3],
            [4, KeyEvent::TYPE_INSERT, 4],
            [5, KeyEvent::TYPE_REMOVE, 3],
            [6, KeyEvent::TYPE_INSERT, 4],
        ];

        foreach ($events as [$sequenceId, $type, $resultingCount]) {
            KeyEvent::create([
                'device_id' => $device->id,
                'sequence_id' => $sequenceId,
                'type' => $type,
                'resulting_count' => $resultingCount,
                'occurred_at' => now()->subMinutes(6 - $sequenceId),
            ]);
        }
    }
}
