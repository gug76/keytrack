<?php

namespace App\Http\Controllers;

use App\Http\Resources\DeviceResource;
use App\Http\Resources\KeyEventResource;
use App\Models\Device;
use App\Models\KeyEvent;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class StoreKeyEventController extends Controller
{
    public function __invoke(Request $request, Device $device): JsonResponse
    {
        $data = $request->validate([
            'sequence_id' => ['required', 'integer', 'min:0', 'max:4294967295'],
            'type' => ['required', Rule::in([KeyEvent::TYPE_INSERT, KeyEvent::TYPE_REMOVE])],
            'resulting_count' => ['required', 'integer', 'min:0', 'max:4294967295'],
            'occurred_at' => ['required', 'string', 'date',
                'regex:/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?(?:Z|[+-]\d{2}:\d{2})$/'],
        ]);
        $occurredAt = Carbon::parse($data['occurred_at'])->utc()->startOfSecond();

        return DB::transaction(function () use ($request, $device, $data, $occurredAt) {
            // Serialize all writes for a device, including retries of the same event.
            $lockedDevice = Device::query()->lockForUpdate()->findOrFail($device->id);
            $event = $lockedDevice->keyEvents()->where('sequence_id', $data['sequence_id'])->first();
            $duplicate = $event !== null;

            if ($duplicate) {
                abort_unless(
                    $event->type === $data['type']
                    && $event->resulting_count === (int) $data['resulting_count']
                    && $event->occurred_at->equalTo($occurredAt),
                    409, 'La sequenza appartiene a un evento diverso. Ricarica i dati.'
                );
            } else {
                $latestSequence = $lockedDevice->keyEvents()->max('sequence_id');
                abort_if($latestSequence !== null && $data['sequence_id'] <= $latestSequence,
                    409, 'Sequenza non aggiornata. Ricarica i dati.');

                $expectedCount = $lockedDevice->current_key_count
                    + ($data['type'] === KeyEvent::TYPE_INSERT ? 1 : -1);
                abort_unless($expectedCount >= 0 && $expectedCount === (int) $data['resulting_count'],
                    409, 'Conteggio non coerente con il dispositivo. Ricarica i dati.');

                $event = $lockedDevice->keyEvents()->create([
                    'sequence_id' => $data['sequence_id'],
                    'type' => $data['type'],
                    'resulting_count' => $expectedCount,
                    'occurred_at' => $occurredAt,
                ]);
                $lockedDevice->update([
                    'current_key_count' => $expectedCount,
                    'last_seen_at' => now(),
                ]);
            }

            return response()->json(['data' => [
                'device' => (new DeviceResource($lockedDevice))->resolve($request),
                'event' => (new KeyEventResource($event))->resolve($request),
                'duplicate' => $duplicate,
            ]], $duplicate ? 200 : 201);
        }, 3);
    }
}
