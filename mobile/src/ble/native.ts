import { PermissionsAndroid, Platform } from 'react-native';
import type { BleManager, Device } from 'react-native-ble-plx';
import type { BleDevice, BleTransport, Unsubscribe } from './transport';
import { BleSession } from './BleSession';

const describe = (device: Device): BleDevice => ({
  id: device.id, name: device.name?.trim() || device.localName?.trim() || null, rssi: device.rssi,
});

/** Lazy native initialization keeps the simulator usable even in Expo Go. */
export class NativeBleTransport implements BleTransport {
  private manager: BleManager | null = null;
  private stateSubscription: Unsubscribe | null = null;
  private monitorId = 0;
  async requestPermissions(forScan = false) {
    if (Platform.OS !== 'android') throw new Error('Questa prima diagnostica BLE richiede Android.');
    const permissions = Number(Platform.Version) >= 31
      ? [PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN, PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
        ...(forScan ? [PermissionsAndroid.PERMISSIONS.ACCESS_COARSE_LOCATION, PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION] : [])]
      : [PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION];
    const result = await PermissionsAndroid.requestMultiple(permissions);
    if (permissions.some((permission) => result[permission] !== PermissionsAndroid.RESULTS.GRANTED)) {
      const permanent = permissions.some((permission) => result[permission] === PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN);
      throw new Error(permanent ? 'Permessi Bluetooth o Posizione bloccati: abilitali nelle impostazioni Android.'
        : 'Permessi negati. Per la scansione completa consenti Bluetooth e Posizione precisa; attiva anche il servizio Posizione.');
    }
    return forScan ? 'Bluetooth e Posizione precisa autorizzati' : 'Autorizzati';
  }
  async initialize(onState: (state: string) => void) {
    if (!this.manager) {
      try {
        const { BleManager: Manager } = await import('react-native-ble-plx');
        this.manager = new Manager();
      } catch {
        throw new Error('Modulo BLE nativo non disponibile. Installa la APK o una Development Build, poi riapri l’app.');
      }
    }
    this.stateSubscription?.();
    // Read the initial state explicitly below; upstream emitCurrentState uses an uncaught promise.
    const subscription = this.manager.onStateChange(onState, false);
    this.stateSubscription = () => subscription.remove();
    return this.manager.state();
  }
  private radio() {
    if (!this.manager) throw new Error('Trasporto BLE non inizializzato.');
    return this.manager;
  }
  async startScan(onDevice: Parameters<BleTransport['startScan']>[0], onError: (error: unknown) => void) {
    const manager = this.radio();
    try {
      const { ScanMode, ScanCallbackType } = await import('react-native-ble-plx');
      await manager.startDeviceScan(null, { allowDuplicates: true, scanMode: ScanMode.LowLatency,
        callbackType: ScanCallbackType.AllMatches }, (error, device) => {
        if (error) onError(error);
        else if (device) onDevice(describe(device));
      });
    } catch (error) {
      // BleManager installs its JS listener before the native start promise settles.
      // A rejected start must remove that listener before another scan can begin.
      try { await manager.stopDeviceScan(); } catch { /* Preserve the original scan failure. */ }
      throw error;
    }
  }
  async stopScan() { await this.manager?.stopDeviceScan(); }
  async connect(id: string) { return describe(await this.radio().connectToDevice(id, { timeout: 12000, autoConnect: false })); }
  async disconnect(id: string) { await this.radio().cancelDeviceConnection(id); }
  onDisconnected(id: string, listener: (error: unknown) => void) {
    const subscription = this.radio().onDeviceDisconnected(id, (error) => listener(error));
    return () => subscription.remove();
  }
  async discover(id: string) {
    const device = await this.radio().discoverAllServicesAndCharacteristicsForDevice(id);
    const services = await device.services();
    return Promise.all(services.map(async (service) => ({
      uuid: service.uuid,
      characteristics: (await service.characteristics()).map((c) => ({
        uuid: c.uuid, serviceUUID: c.serviceUUID, isReadable: c.isReadable,
        isNotifiable: c.isNotifiable, isIndicatable: c.isIndicatable,
        isWritableWithResponse: c.isWritableWithResponse,
        isWritableWithoutResponse: c.isWritableWithoutResponse,
      })),
    })));
  }
  async read(id: string, service: string, characteristic: string) {
    return (await this.radio().readCharacteristicForDevice(id, service, characteristic)).value;
  }
  monitor(id: string, service: string, characteristic: string, onValue: (base64: string) => void, onError: (error: unknown) => void) {
    const manager = this.radio();
    const transaction = `keytrack-monitor-${++this.monitorId}`;
    let active = true;
    manager.monitorCharacteristicForDevice(id, service, characteristic, (error, value) => {
      if (!active) return;
      if (error) onError(error);
      else if (value?.value !== null && value?.value !== undefined) onValue(value.value);
    }, transaction);
    return () => {
      if (!active) return;
      active = false;
      // Upstream subscription.remove() discards the native cancellation promise.
      // The monitor promise itself removes its listener when cancelled or destroyed.
      void Promise.resolve().then(() => manager.cancelTransaction(transaction)).catch(() => undefined);
    };
  }
  async write(id: string, service: string, characteristic: string, base64: string, mode: 'withResponse' | 'withoutResponse') {
    if (mode === 'withResponse') await this.radio().writeCharacteristicWithResponseForDevice(id, service, characteristic, base64);
    else await this.radio().writeCharacteristicWithoutResponseForDevice(id, service, characteristic, base64);
  }
  async dispose() {
    this.stateSubscription?.(); this.stateSubscription = null;
    const manager = this.manager; this.manager = null;
    await manager?.destroy();
  }
}

export function createBleSession() { return new BleSession(new NativeBleTransport()); }
