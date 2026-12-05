import { getApiUrl } from '../config/api';
import type { Device } from '../types/Device';
import type { KeyEvent } from '../types/KeyEvent';

export interface DeviceSnapshot {
  device: Device;
  events: KeyEvent[];
}

interface EventConfirmation {
  device: Device;
  event: KeyEvent;
  duplicate: boolean;
}

async function request<T>(path: string, payload?: KeyEvent): Promise<T> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);

  try {
    const response = await fetch(`${getApiUrl()}${path}`, {
      method: payload ? 'POST' : 'GET',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: payload ? JSON.stringify(payload) : undefined,
      signal: controller.signal,
    });
    if (!response.ok) {
      if (response.status === 409) {
        throw new Error('I dati del dispositivo sono cambiati. Ricarica prima di riprovare.');
      }
      if (response.status === 422) {
        throw new Error('Evento non valido: il server ha rifiutato i dati. Ricarica prima di riprovare.');
      }
      throw new Error(`Laravel non ha confermato la richiesta (HTTP ${response.status}). Ricarica i dati.`);
    }

    const result: { data?: T } = await response.json();
    if (result.data === undefined) throw new Error('Risposta del server non valida. Ricarica i dati.');
    return result.data;
  } catch (error) {
    if (controller.signal.aborted) {
      throw new Error('Il server non ha risposto in tempo. Ricarica i dati per verificare il conteggio.');
    }
    if (error instanceof TypeError) {
      throw new Error('Impossibile raggiungere Laravel. Controlla la connessione e ricarica i dati.');
    }
    if (error instanceof SyntaxError) {
      throw new Error('Risposta del server non leggibile. Controlla la configurazione API.');
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

export async function loadDemoDevice(): Promise<DeviceSnapshot> {
  const devices = await request<Device[]>('/devices');
  const device = devices.find((candidate) => candidate.hardware_id === 'KT-DEMO-001');
  if (!device) throw new Error('Dispositivo KeyTrack Demo non trovato nel backend.');
  const events = await request<KeyEvent[]>(`/devices/${device.id}/events`);
  return { device, events: [...events].sort((a, b) => b.sequence_id - a.sequence_id) };
}

export function postKeyEvent(deviceId: number, event: KeyEvent): Promise<EventConfirmation> {
  return request<EventConfirmation>(`/devices/${deviceId}/events`, event);
}
