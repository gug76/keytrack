export interface HardwareProfile {
  id: 'dfrobot' | 'nrf52832';
  name: string;
  serviceUUID: string;
  notifyUUID: string;
  writeUUID: string;
  delimiterHex: string;
}

// DFRobot's BlunoBasicDemo documents this serial GATT family used by BLE-LINK.
// Confirm these configurable defaults against discovery on the actual TEL0073.
// https://github.com/DFRobot/BlunoBasicDemo
export const DFROBOT_PROFILE: HardwareProfile = {
  id: 'dfrobot', name: 'DFRobot BLE-LINK TEL0073',
  serviceUUID: '0000dfb0-0000-1000-8000-00805f9b34fb',
  notifyUUID: '0000dfb1-0000-1000-8000-00805f9b34fb',
  writeUUID: '0000dfb1-0000-1000-8000-00805f9b34fb',
  delimiterHex: '0A', // Diagnostic framing only; not a KeyTrack firmware specification.
};

export const NRF52832_PROFILE: HardwareProfile = {
  id: 'nrf52832', name: 'nRF52832 — GATT da concordare',
  serviceUUID: '', notifyUUID: '', writeUUID: '', delimiterHex: '0A',
};

export function normalizeUUID(uuid: string): string {
  const value = uuid.trim().toLowerCase();
  if (/^[0-9a-f]{4}$/.test(value)) return `0000${value}-0000-1000-8000-00805f9b34fb`;
  if (/^[0-9a-f]{8}$/.test(value)) return `${value}-0000-1000-8000-00805f9b34fb`;
  if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(value)) {
    throw new Error('UUID non valido: usa 4, 8 oppure 32 cifre HEX con trattini.');
  }
  return value;
}
