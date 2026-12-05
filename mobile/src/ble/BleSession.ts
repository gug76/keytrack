import { DFROBOT_PROFILE, normalizeUUID } from './adapters';
import type { HardwareProfile } from './adapters';
import type { BleDevice, BleTransport, GattService, Unsubscribe, WriteMode } from './transport';
import { base64ToBytes, bytesToBase64, bytesToHex, bytesToUtf8, hexToBytes, utf8ToBytes } from './protocol/bytes';
import { SerialBuffer } from './protocol/SerialBuffer';

export interface BleLog {
  id: number; timestamp: string; level: 'info' | 'warn' | 'error'; message: string; details?: string;
}
export interface BleScanCallback {
  callback: number; timestamp: string; id: string; rssi: number | null;
}
export interface BleSnapshot {
  bluetoothState: string;
  permission: string;
  status: 'idle' | 'scanning' | 'connecting' | 'connected' | 'disconnecting' | 'reconnecting';
  devices: BleDevice[];
  scanCallbacks: number;
  scanTrace: BleScanCallback[];
  scanTraceDropped: number;
  selectedDevice: BleDevice | null;
  services: GattService[];
  monitored: string | null;
  logs: BleLog[];
  droppedLogs: number;
  error: string | null;
  profile: HardwareProfile;
  reconnectAttempt: number;
}

/** Hardware-neutral diagnostics. There is deliberately no KeyTrack event decoder yet. */
export class BleSession {
  private snapshot: BleSnapshot = {
    bluetoothState: 'Unknown', permission: 'Non richiesti', status: 'idle', devices: [],
    scanCallbacks: 0, scanTrace: [], scanTraceDropped: 0,
    selectedDevice: null, services: [], monitored: null, logs: [], droppedLogs: 0,
    error: null, profile: { ...DFROBOT_PROFILE }, reconnectAttempt: 0,
  };
  private listeners = new Set<() => void>();
  private epoch = 0;
  private logId = 0;
  private operation: Promise<void> | null = null;
  private suspension: Promise<void> | null = null;
  private disposal: Promise<void> | null = null;
  private attachedId: string | null = null;
  private pendingId: string | null = null;
  private disconnected: Unsubscribe | null = null;
  private notification: Unsubscribe | null = null;
  private monitorEpoch = 0;
  private scanTimer: ReturnType<typeof setTimeout> | null = null;
  private scanEpoch = 0;
  private cancelDelay: (() => void) | null = null;
  private disposed = false;
  private buffer = new SerialBuffer(hexToBytes(DFROBOT_PROFILE.delimiterHex));

  constructor(private readonly transport: BleTransport) {}
  getSnapshot = () => this.snapshot;
  subscribe = (listener: () => void) => { this.listeners.add(listener); return () => { this.listeners.delete(listener); }; };
  private update(change: Partial<BleSnapshot>) {
    this.snapshot = { ...this.snapshot, ...change };
    this.listeners.forEach((listener) => listener());
  }
  private log(level: BleLog['level'], message: string, details?: unknown) {
    const serialized = details === undefined ? undefined : (typeof details === 'string' ? details : JSON.stringify(details));
    const entry: BleLog = { id: ++this.logId, timestamp: new Date().toISOString(), level, message,
      details: serialized && serialized.length > 16000
        ? `${serialized.slice(0, 16000)} [DETTAGLI TRONCATI: ${serialized.length} caratteri]` : serialized };
    const logs = [...this.snapshot.logs, entry];
    let size = logs.reduce((sum, item) => sum + item.message.length + (item.details?.length ?? 0) + 120, 0);
    let dropped = this.snapshot.droppedLogs;
    // Bound memory and Android share intent size. Export reports omitted entries.
    while (logs.length > 300 || size > 120000) {
      const removed = logs.shift()!;
      size -= removed.message.length + (removed.details?.length ?? 0) + 120;
      dropped++;
    }
    this.update({ logs, droppedLogs: dropped });
  }
  reportError = (failure: unknown) => {
    const error = failure instanceof Error ? failure.message : String(failure);
    const native = failure as { errorCode?: unknown; attErrorCode?: unknown; androidErrorCode?: unknown; reason?: unknown } | null;
    this.update({ error });
    this.log('error', error, native && typeof native === 'object' ? {
      errorCode: native.errorCode, attErrorCode: native.attErrorCode,
      androidErrorCode: native.androidErrorCode, reason: native.reason,
    } : undefined);
  };
  private current(token: number) { return token === this.epoch && !this.disposed; }
  private check(token: number) { if (!this.current(token)) throw new Error('Operazione BLE annullata.'); }
  private async action(work: (token: number) => Promise<void>) {
    if (this.disposed) throw new Error('Sessione BLE chiusa.');
    if (this.suspension) throw new Error('Attendi il completamento della disconnessione BLE.');
    if (this.operation) throw new Error('Attendi il completamento dell’operazione BLE.');
    const token = this.epoch;
    this.update({ error: null });
    const operation = work(token);
    this.operation = operation;
    try { await operation; }
    catch (error) { if (this.current(token)) this.reportError(error); throw error; }
    finally { if (this.operation === operation) this.operation = null; }
  }
  private async ready(token: number, forScan = false) {
    try { this.update({ permission: await this.transport.requestPermissions(forScan) }); }
    catch (error) { this.update({ permission: 'Negati o non disponibili' }); throw error; }
    this.check(token);
    const state = await this.transport.initialize((bluetoothState) => {
      this.update({ bluetoothState });
      this.log('info', 'Stato Bluetooth', bluetoothState);
      if (bluetoothState !== 'PoweredOn' && bluetoothState !== 'Unknown' && this.snapshot.status !== 'idle') {
        this.log('warn', 'Radio non disponibile: operazioni annullate.');
        void this.suspend().catch(this.reportError);
      }
    });
    this.check(token);
    this.update({ bluetoothState: state });
    this.log('info', 'Permessi', this.snapshot.permission);
    if (state !== 'PoweredOn') throw new Error(`Bluetooth ${state}. Attiva Bluetooth e riprova. Per la scansione attiva anche Posizione.`);
  }
  async startScan() {
    if (this.snapshot.status !== 'idle') throw new Error('Disconnetti o ferma la scansione prima di iniziare.');
    await this.action(async (token) => {
      await this.ready(token, true);
      this.update({ status: 'scanning', devices: [], scanCallbacks: 0, scanTrace: [], scanTraceDropped: 0 });
      const scanToken = ++this.scanEpoch;
      this.log('info', 'Scansione avviata (15 secondi, tutti i dispositivi).');
      try {
        await this.transport.startScan((device) => {
          if (!this.current(token) || scanToken !== this.scanEpoch || this.snapshot.status !== 'scanning') return;
          // Record the unchanged callback ID before deduplication or RSSI ordering.
          // A separate ring keeps repeats useful without flooding the general log.
          const scanCallbacks = this.snapshot.scanCallbacks + 1;
          const scanTrace = [...this.snapshot.scanTrace, { callback: scanCallbacks,
            timestamp: new Date().toISOString(), id: device.id, rssi: device.rssi }].slice(-200);
          const existing = this.snapshot.devices.find((item) => item.id === device.id);
          // An advertisement need not contain a name, even after a named scan response.
          const updated = { ...device, name: device.name?.trim() || existing?.name || null };
          const devices = [...this.snapshot.devices.filter((item) => item.id !== device.id), updated]
            .sort((a, b) => (b.rssi ?? -999) - (a.rssi ?? -999));
          this.update({ devices, scanCallbacks, scanTrace, scanTraceDropped: Math.max(0, scanCallbacks - 200) });
          if (!existing) this.log('info', 'Dispositivo trovato', updated);
          else if (updated.name !== existing.name) this.log('info', 'Nome dispositivo aggiornato', updated);
        }, (error) => {
          if (!this.current(token) || scanToken !== this.scanEpoch) return;
          this.reportError(error);
          void this.stopScan().catch(this.reportError);
        });
        if (!this.current(token) || scanToken !== this.scanEpoch || this.snapshot.status !== 'scanning') { await this.transport.stopScan(); return; }
        this.scanTimer = setTimeout(() => { void this.stopScan().catch(this.reportError); }, 15000);
      } catch (error) { this.update({ status: 'idle' }); throw error; }
    });
  }
  async stopScan() {
    const scanToken = ++this.scanEpoch;
    if (this.scanTimer) clearTimeout(this.scanTimer);
    this.scanTimer = null;
    try { await this.transport.stopScan(); }
    finally {
      if (scanToken === this.scanEpoch && this.snapshot.status === 'scanning') this.update({ status: 'idle' });
    }
    this.log('info', 'Scansione fermata');
  }
  async connect(id: string) {
    if (this.attachedId || this.pendingId) throw new Error('Disconnetti il dispositivo corrente prima di cambiarlo.');
    await this.action(async (token) => {
      await this.stopScan();
      await this.ready(token);
      await this.connectInternal(id, token);
    });
  }
  private async connectInternal(id: string, token: number) {
    this.check(token);
    this.pendingId = id;
    const previous = this.snapshot.devices.find((device) => device.id === id)
      ?? { id, name: null, rssi: null };
    this.update({ status: 'connecting', selectedDevice: previous, services: [] });
    this.log('info', 'Connessione richiesta', { id, attempt: this.snapshot.reconnectAttempt });
    try {
      const device = await this.transport.connect(id);
      if (!this.current(token)) { await this.transport.disconnect(id); return; }
      this.attachedId = id;
      this.disconnected = this.transport.onDisconnected(id, (error) => {
        if (this.attachedId !== id || this.snapshot.status === 'disconnecting') return;
        ++this.epoch;
        this.attachedId = null;
        this.stopMonitor();
        this.disconnected?.(); this.disconnected = null;
        this.update({ status: 'idle', services: [] });
        this.log('warn', 'Disconnessione imprevista. Riconnessione solo su richiesta.', { id });
        if (error) this.reportError(error);
      });
      this.update({ status: 'connected', selectedDevice: device });
      this.log('info', 'Connesso', device);
      await this.discoverInternal(token);
    } catch (error) {
      if (this.current(token)) this.update({ status: this.attachedId ? 'connected' : 'idle' });
      throw error;
    } finally { if (this.pendingId === id) this.pendingId = null; }
  }
  async reconnect() {
    const id = this.snapshot.selectedDevice?.id;
    if (!id || this.snapshot.status !== 'idle') throw new Error('Seleziona prima un dispositivo disconnesso.');
    await this.action(async (token) => {
      await this.ready(token);
      let lastError: unknown;
      for (let attempt = 1; attempt <= 3; attempt++) {
        this.check(token);
        this.update({ reconnectAttempt: attempt, status: 'reconnecting' });
        if (attempt > 1) await new Promise<void>((resolve) => {
          const timer = setTimeout(() => { this.cancelDelay = null; resolve(); }, (attempt - 1) * 1000);
          this.cancelDelay = () => { clearTimeout(timer); this.cancelDelay = null; resolve(); };
        });
        this.check(token);
        try { await this.connectInternal(id, token); return; }
        catch (error) {
          lastError = error;
          if (this.attachedId || !this.current(token)) throw error;
          this.log('warn', 'Tentativo di riconnessione fallito', { attempt, error: String(error) });
        }
      }
      this.update({ status: 'idle' });
      throw lastError;
    });
  }
  async discover() { await this.action((token) => this.discoverInternal(token)); }
  private async discoverInternal(token: number) {
    const id = this.connectedId();
    this.stopMonitor();
    const services = await this.transport.discover(id);
    this.check(token);
    this.update({ services });
    services.forEach((service) => this.log('info', 'Servizio GATT', service));
  }
  private connectedId() {
    if (!this.attachedId || this.snapshot.status !== 'connected') throw new Error('Dispositivo non connesso.');
    return this.attachedId;
  }
  private characteristic(service: string, uuid: string) {
    const match = this.snapshot.services.find((item) => normalizeUUID(item.uuid) === normalizeUUID(service))
      ?.characteristics.find((item) => normalizeUUID(item.uuid) === normalizeUUID(uuid));
    if (!match) throw new Error('Caratteristica non trovata nella discovery corrente.');
    return match;
  }
  async read(service: string, uuid: string) {
    await this.action(async (token) => {
      const id = this.connectedId();
      if (!this.characteristic(service, uuid).isReadable) throw new Error('Caratteristica non leggibile.');
      const value = await this.transport.read(id, service, uuid);
      this.check(token);
      if (value === null) this.log('info', 'Lettura senza valore', { service, uuid });
      else this.received(value, 'READ', service, uuid, false);
    });
  }
  async monitor(service: string, uuid: string) {
    const id = this.connectedId();
    const characteristic = this.characteristic(service, uuid);
    if (!characteristic.isNotifiable && !characteristic.isIndicatable) throw new Error('Notifiche non supportate.');
    this.stopMonitor();
    const token = this.epoch, monitorToken = this.monitorEpoch;
    this.update({ monitored: `${service}/${uuid}` });
    try {
      const subscription = this.transport.monitor(id, service, uuid, (value) => {
      if (this.current(token) && monitorToken === this.monitorEpoch) {
        try { this.received(value, 'RX', service, uuid, true); } catch (error) { this.reportError(error); }
      }
    }, (error) => {
      if (this.current(token) && monitorToken === this.monitorEpoch) { this.stopMonitor(); this.reportError(error); }
    });
      if (monitorToken === this.monitorEpoch) this.notification = subscription;
      else subscription();
    } catch (error) { this.stopMonitor(); throw error; }
    this.log('info', 'Monitor notifiche richiesto', { service, uuid });
  }
  stopMonitor() {
    ++this.monitorEpoch;
    this.notification?.(); this.notification = null;
    this.buffer.reset();
    this.update({ monitored: null });
  }
  private received(base64: string, kind: string, service: string, uuid: string, frame: boolean) {
    const bytes = base64ToBytes(base64);
    this.log('info', kind, { service, uuid, hex: bytesToHex(bytes), utf8: bytesToUtf8(bytes), bytes: bytes.length });
    if (!frame) return;
    const result = this.buffer.push(bytes);
    if (result.overflow) this.log('warn', 'Buffer seriale oltre 4096 byte: messaggio scartato fino al delimitatore.');
    for (const message of result.frames) this.log('info', 'Messaggio seriale (nessun evento KeyTrack interpretato)', {
      hex: bytesToHex(message), utf8: bytesToUtf8(message), bytes: message.length,
    });
  }
  async write(service: string, uuid: string, input: string, encoding: 'hex' | 'utf8', mode: WriteMode) {
    await this.action(async (token) => {
      const id = this.connectedId(), characteristic = this.characteristic(service, uuid);
      if (mode === 'withResponse' ? !characteristic.isWritableWithResponse : !characteristic.isWritableWithoutResponse) {
        throw new Error('Modalità di scrittura non supportata dalla caratteristica.');
      }
      const bytes = encoding === 'hex' ? hexToBytes(input) : utf8ToBytes(input);
      if (!bytes.length || bytes.length > 512) throw new Error('Invia da 1 a 512 byte per test. Nessun delimitatore aggiunto automaticamente.');
      this.log('info', 'TX richiesto', { service, uuid, mode, hex: bytesToHex(bytes), utf8: bytesToUtf8(bytes) });
      // Default ATT MTU 23: 20 payload bytes also work with the Bluetooth 4.0 prototype.
      for (let offset = 0; offset < bytes.length; offset += 20) {
        this.check(token);
        await this.transport.write(id, service, uuid, bytesToBase64(bytes.slice(offset, offset + 20)), mode);
        this.check(token);
        if (mode === 'withoutResponse' && offset + 20 < bytes.length) await new Promise((resolve) => setTimeout(resolve, 35));
      }
      this.log('info', mode === 'withResponse' ? 'TX completato: risposta GATT ricevuta (non ACK firmware).'
        : 'TX consegnato allo stack BLE: ricezione remota non confermata.');
    });
  }
  configure(profile: HardwareProfile) {
    if (this.snapshot.status !== 'idle' || this.operation) throw new Error('Configura il profilo a dispositivo disconnesso.');
    const normalized = { ...profile };
    for (const key of ['serviceUUID', 'notifyUUID', 'writeUUID'] as const) {
      normalized[key] = profile[key].trim() ? normalizeUUID(profile[key]) : '';
    }
    this.buffer = new SerialBuffer(hexToBytes(profile.delimiterHex));
    this.update({ profile: normalized });
    this.log('info', 'Profilo diagnostico configurato', normalized);
  }
  async disconnect() { await this.suspend(); }
  suspend(): Promise<void> {
    if (this.suspension) return this.suspension;
    ++this.epoch;
    this.cancelDelay?.();
    // Set the barrier before native cleanup starts: background and manual stop may overlap.
    const operation = Promise.resolve().then(() => this.suspendInternal());
    this.suspension = operation;
    const release = () => { if (this.suspension === operation) this.suspension = null; };
    void operation.then(release, release);
    return operation;
  }
  private async suspendInternal() {
    this.stopMonitor();
    try { await this.stopScan(); } catch (error) { this.reportError(error); }
    const id = this.attachedId ?? this.pendingId;
    if (id) {
      this.update({ status: 'disconnecting' });
      try { await this.transport.disconnect(id); }
      catch (error) {
        if (this.attachedId) { this.update({ status: 'connected' }); throw error; }
      }
    }
    this.attachedId = null;
    this.disconnected?.(); this.disconnected = null;
    this.buffer.reset();
    this.update({ status: 'idle', services: [], reconnectAttempt: 0 });
    this.log('info', 'Sessione sospesa / disconnessa', { id });
  }
  clearLogs() { this.update({ logs: [], droppedLogs: 0 }); }
  exportLogs(): string {
    return JSON.stringify({ application: 'KeyTrack', exportedAt: new Date().toISOString(),
      platform: 'Android', bluetoothState: this.snapshot.bluetoothState, permission: this.snapshot.permission,
      status: this.snapshot.status, device: this.snapshot.selectedDevice, profile: this.snapshot.profile,
      scan: { callbacks: this.snapshot.scanCallbacks, traceDropped: this.snapshot.scanTraceDropped,
        trace: this.snapshot.scanTrace, devices: this.snapshot.devices },
      protocol: 'Non confermato: nessun evento hardware inoltrato', services: this.snapshot.services,
      droppedLogs: this.snapshot.droppedLogs, logs: this.snapshot.logs }, null, 2);
  }
  dispose(): Promise<void> {
    if (this.disposal) return this.disposal;
    this.disposed = true;
    this.listeners.clear();
    this.disposal = this.disposeInternal();
    return this.disposal;
  }
  private async disposeInternal() {
    try { await this.suspend(); } catch (error) { this.reportError(error); }
    await this.operation?.catch(() => undefined);
    await this.transport.dispose();
  }
}
