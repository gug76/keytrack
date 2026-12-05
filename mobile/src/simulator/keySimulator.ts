import type { KeyEvent, KeyEventType } from '../types/KeyEvent';
import type { Device } from '../types/Device';

// Build a proposal from confirmed server data; this never updates the count.
export function createSimulatorEvent(
  device: Device,
  events: KeyEvent[],
  type: KeyEventType,
  occurredAt: string,
): KeyEvent {
  if (type === 'REMOVE' && device.current_key_count === 0) {
    throw new Error('Non ci sono chiavi da rimuovere.');
  }
  const sequenceId = events.reduce((max, event) => Math.max(max, event.sequence_id), 0) + 1;
  const resultingCount = device.current_key_count + (type === 'INSERT' ? 1 : -1);
  if (sequenceId > 4294967295 || resultingCount > 4294967295) {
    throw new Error('Limite del dispositivo raggiunto.');
  }
  return {
    sequence_id: sequenceId,
    type,
    resulting_count: resultingCount,
    occurred_at: occurredAt,
  };
}
