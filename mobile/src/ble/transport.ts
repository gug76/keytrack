/** Radio operations only. No KeyTrack protocol or backend knowledge here. */
export interface BleDevice {
  id: string;
  name: string | null;
  rssi: number | null;
}

export interface GattCharacteristic {
  uuid: string;
  serviceUUID: string;
  isReadable: boolean;
  isNotifiable: boolean;
  isIndicatable: boolean;
  isWritableWithResponse: boolean;
  isWritableWithoutResponse: boolean;
}

export interface GattService {
  uuid: string;
  characteristics: GattCharacteristic[];
}

export type WriteMode = 'withResponse' | 'withoutResponse';
export type Unsubscribe = () => void;

export interface BleTransport {
  requestPermissions(forScan?: boolean): Promise<string>;
  initialize(onState: (state: string) => void): Promise<string>;
  startScan(onDevice: (device: BleDevice) => void, onError: (error: unknown) => void): Promise<void>;
  stopScan(): Promise<void>;
  connect(id: string): Promise<BleDevice>;
  disconnect(id: string): Promise<void>;
  onDisconnected(id: string, listener: (error: unknown) => void): Unsubscribe;
  discover(id: string): Promise<GattService[]>;
  read(id: string, service: string, characteristic: string): Promise<string | null>;
  monitor(id: string, service: string, characteristic: string,
    onValue: (base64: string) => void, onError: (error: unknown) => void): Unsubscribe;
  write(id: string, service: string, characteristic: string, base64: string, mode: WriteMode): Promise<void>;
  dispose(): Promise<void>;
}
