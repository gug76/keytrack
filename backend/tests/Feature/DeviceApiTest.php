<?php

namespace Tests\Feature;

use App\Models\Device;
use App\Models\KeyEvent;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class DeviceApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_devices_endpoint_returns_devices(): void
    {
        $user = User::factory()->create();

        Device::forceCreate([
            'MAC_address' => 'TEST-DEVICE-LIST',
            'user_id' => $user->id,
            'name' => 'KeyTrack Demo',
            'hardware_id' => 'KT-DEMO-TEST',
            'battery_level' => 82,
            'current_key_count' => 4,
            'is_connected' => true,
            'firmware_version' => '1.0.0-demo',
            'last_seen_at' => now(),
        ]);

        $this->getJson('/api/devices')
            ->assertOk()
            ->assertJsonPath('data.0.name', 'KeyTrack Demo')
            ->assertJsonPath('data.0.hardware_id', 'KT-DEMO-TEST')
            ->assertJsonPath('data.0.battery_level', 82)
            ->assertJsonPath('data.0.current_key_count', 4)
            ->assertJsonPath('data.0.is_connected', true);
    }

    public function test_device_events_endpoint_returns_events_ordered_by_sequence(): void
    {
        $device = Device::forceCreate([
            'MAC_address' => 'TEST-DEVICE-EVENTS',
            'name' => 'KeyTrack Demo',
            'hardware_id' => 'KT-DEMO-EVENTS',
            'current_key_count' => 1,
        ]);

        KeyEvent::create([
            'device_id' => $device->id,
            'sequence_id' => 2,
            'type' => KeyEvent::TYPE_REMOVE,
            'resulting_count' => 1,
            'occurred_at' => now(),
        ]);

        KeyEvent::create([
            'device_id' => $device->id,
            'sequence_id' => 1,
            'type' => KeyEvent::TYPE_INSERT,
            'resulting_count' => 2,
            'occurred_at' => now()->subMinute(),
        ]);

        $this->getJson("/api/devices/{$device->id}/events")
            ->assertOk()
            ->assertJsonPath('data.0.sequence_id', 1)
            ->assertJsonPath('data.0.type', KeyEvent::TYPE_INSERT)
            ->assertJsonPath('data.0.resulting_count', 2)
            ->assertJsonPath('data.1.sequence_id', 2)
            ->assertJsonPath('data.1.type', KeyEvent::TYPE_REMOVE)
            ->assertJsonPath('data.1.resulting_count', 1);
    }
}
