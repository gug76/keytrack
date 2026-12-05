<?php

namespace Tests\Feature;

use App\Models\Device;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class StoreKeyEventTest extends TestCase
{
    use RefreshDatabase;

    private function device(int $count = 4): Device
    {
        return Device::forceCreate([
            'name' => 'KeyTrack Demo', 'hardware_id' => 'KT-POST-TEST',
            'MAC_address' => 'TEST-POST', 'current_key_count' => $count,
        ]);
    }

    private function payload(array $overrides = []): array
    {
        return array_replace([
            'sequence_id' => 1, 'type' => 'INSERT', 'resulting_count' => 5,
            'occurred_at' => '2026-10-05T10:00:00.123Z',
        ], $overrides);
    }

    public function test_creates_event_and_updates_device(): void
    {
        $device = $this->device();
        $this->postJson("/api/devices/{$device->id}/events", $this->payload())
            ->assertCreated()->assertJsonPath('data.device.current_key_count', 5)
            ->assertJsonPath('data.event.sequence_id', 1)->assertJsonPath('data.duplicate', false);
        $this->assertDatabaseHas('key_events', ['device_id' => $device->id, 'resulting_count' => 5]);
        $this->assertSame(5, $device->fresh()->current_key_count);
        $this->assertNotNull($device->fresh()->last_seen_at);
    }

    public function test_duplicate_does_not_revert_count_after_newer_event(): void
    {
        $device = $this->device();
        $url = "/api/devices/{$device->id}/events";
        $this->postJson($url, $this->payload())->assertCreated();
        $this->postJson($url, $this->payload(['sequence_id' => 2, 'resulting_count' => 6]))->assertCreated();
        $lastSeen = $device->fresh()->last_seen_at->toISOString();
        $this->postJson($url, $this->payload())->assertOk()
            ->assertJsonPath('data.duplicate', true)->assertJsonPath('data.device.current_key_count', 6);
        $this->assertDatabaseCount('key_events', 2);
        $this->assertSame($lastSeen, $device->fresh()->last_seen_at->toISOString());
        $this->postJson($url, $this->payload(['type' => 'REMOVE']))->assertStatus(409);
        $this->assertDatabaseCount('key_events', 2);
    }

    public function test_remove_reaches_zero_and_cannot_go_below(): void
    {
        $device = $this->device(1);
        $url = "/api/devices/{$device->id}/events";
        $this->postJson($url, $this->payload(['type' => 'REMOVE', 'resulting_count' => 0]))
            ->assertCreated()->assertJsonPath('data.device.current_key_count', 0);
        $this->postJson($url, $this->payload(['sequence_id' => 2, 'type' => 'REMOVE', 'resulting_count' => 0]))
            ->assertStatus(409);
        $this->assertDatabaseCount('key_events', 1);
        $this->assertSame(0, $device->fresh()->current_key_count);
    }

    public function test_rejects_stale_sequences_and_inconsistent_counts(): void
    {
        $device = $this->device();
        $url = "/api/devices/{$device->id}/events";
        $this->postJson($url, $this->payload(['sequence_id' => 3]))->assertCreated();
        $this->postJson($url, $this->payload(['sequence_id' => 2, 'resulting_count' => 6]))->assertStatus(409);
        $this->postJson($url, $this->payload(['sequence_id' => 4, 'resulting_count' => 99]))->assertStatus(409);
        $this->assertDatabaseCount('key_events', 1);
        $this->assertSame(5, $device->fresh()->current_key_count);
    }

    public function test_validates_all_fields_without_writing(): void
    {
        $device = $this->device();
        $url = "/api/devices/{$device->id}/events";
        $this->postJson($url, [])->assertUnprocessable()
            ->assertJsonValidationErrors(['sequence_id', 'type', 'resulting_count', 'occurred_at']);
        foreach ([
            ['sequence_id' => -1], ['sequence_id' => 1.5], ['sequence_id' => 4294967296],
            ['type' => 'OTHER'], ['resulting_count' => -1], ['resulting_count' => 2.5],
            ['resulting_count' => 4294967296], ['occurred_at' => 'tomorrow'],
            ['occurred_at' => '2026-02-30T10:00:00Z'],
        ] as $invalid) {
            $this->postJson($url, $this->payload($invalid))->assertUnprocessable();
        }
        $this->assertDatabaseCount('key_events', 0);
        $this->assertSame(4, $device->fresh()->current_key_count);
        $this->assertNull($device->fresh()->last_seen_at);
        $this->postJson('/api/devices/99999/events', $this->payload())->assertNotFound();
    }

    public function test_rolls_back_event_when_device_update_fails(): void
    {
        $device = $this->device();
        Device::updating(function () {
            throw new \RuntimeException('Simulated update failure');
        });
        try {
            $this->postJson("/api/devices/{$device->id}/events", $this->payload())->assertStatus(500);
            $this->assertDatabaseCount('key_events', 0);
            $this->assertSame(4, $device->fresh()->current_key_count);
        } finally {
            Device::flushEventListeners();
        }
    }
}
