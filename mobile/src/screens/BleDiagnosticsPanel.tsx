import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { KeyboardAvoidingView, Linking, Modal, Platform, Pressable, ScrollView, Share, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import type { BleSession } from '../ble/BleSession';
import { DFROBOT_PROFILE, NRF52832_PROFILE } from '../ble/adapters';
import type { HardwareProfile } from '../ble/adapters';
import type { GattCharacteristic } from '../ble/transport';

function Button({ label, onPress, disabled = false }: { label: string; onPress: () => void; disabled?: boolean }) {
  return <Pressable accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled}
    onPress={onPress} style={({ pressed }) => [styles.button, (disabled || pressed) && styles.dim]}>
    <Text style={styles.buttonText}>{label}</Text>
  </Pressable>;
}

/** Permanent support tool. Opens inside the existing app; no routing migration. */
export default function BleDiagnosticsPanel({ visible, onClose, session, serverError }: {
  visible: boolean; onClose: () => void; session: BleSession; serverError?: string | null;
}) {
  const snapshot = useSyncExternalStore(session.subscribe, session.getSnapshot, session.getSnapshot);
  const [profile, setProfile] = useState<HardwareProfile>({ ...DFROBOT_PROFILE });
  const [selectedWriteTarget, setWriteTarget] = useState<GattCharacteristic | null>(null);
  const [input, setInput] = useState('');
  const [encoding, setEncoding] = useState<'hex' | 'utf8'>('hex');
  const [busy, setBusy] = useState(false);
  const [visibleScanCount, setVisibleScanCount] = useState(100);
  const mounted = useRef(false);
  const busyRef = useRef(false);
  const connected = snapshot.status === 'connected';
  const writeTarget = connected && snapshot.services.some((service) => service.characteristics.includes(selectedWriteTarget!))
    ? selectedWriteTarget : null;
  const profileWriteTarget = snapshot.services.find((service) => service.uuid === snapshot.profile.serviceUUID)
    ?.characteristics.find((characteristic) => characteristic.uuid === snapshot.profile.writeUUID);
  const idle = snapshot.status === 'idle';

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, [session]);

  async function run(action: () => Promise<unknown> | unknown) {
    if (busyRef.current || !mounted.current) return;
    busyRef.current = true;
    setBusy(true);
    try { await action(); } catch (error) { session.reportError(error); }
    finally { busyRef.current = false; if (mounted.current) setBusy(false); }
  }
  const close = () => { void run(async () => { await session.suspend(); if (mounted.current) onClose(); }); };
  const chooseProfile = (next: HardwareProfile) => { setProfile({ ...next }); setWriteTarget(null); };
  const share = () => { void run(() => Share.share({ title: 'KeyTrack — Diagnostica BLE',
    message: JSON.stringify({ ...JSON.parse(session.exportLogs()), serverError: serverError ?? null }, null, 2) })); };

  return <Modal visible={visible} animationType="slide" onRequestClose={close}>
    <SafeAreaProvider><SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text accessibilityRole="header" style={styles.title}>Diagnostica avanzata</Text>
        <Button label="Chiudi" onPress={close} disabled={busy} />
      </View>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
        {serverError && <View style={styles.card}><Text style={styles.section}>Diagnostica server</Text><Text selectable style={styles.error}>{serverError}</Text></View>}
        <Text style={styles.text}>Comunicazione BLE reale. Il protocollo KeyTrack è da confermare: i dati ricevuti non modificano il conteggio Laravel. Il simulatore rimane separato.</Text>
        <Text style={styles.text}>Bluetooth: {snapshot.bluetoothState} · Permessi: {snapshot.permission}</Text>
        <Text accessibilityLiveRegion="polite" style={styles.text}>Stato: {snapshot.status}{snapshot.reconnectAttempt ? ` · tentativo ${snapshot.reconnectAttempt}/3` : ''}</Text>
        {snapshot.error && <Text accessibilityRole="alert" style={styles.error}>{snapshot.error}</Text>}
        <View style={styles.row}>
          <Button label="Scansiona 15 s" disabled={busy || !idle} onPress={() => void run(() => { setVisibleScanCount(100); return session.startScan(); })} />
          <Button label="Ferma / Disconnetti" onPress={() => void session.disconnect().catch(session.reportError)} />
          <Button label="Riconnetti (max 3)" disabled={busy || !idle || !snapshot.selectedDevice} onPress={() => void run(() => session.reconnect())} />
          <Button label="Permessi Android" onPress={() => void run(() => Linking.openSettings())} />
        </View>
        {snapshot.selectedDevice && <Text selectable style={styles.text}>Ultimo selezionato: {snapshot.selectedDevice.name ?? 'Senza nome'}{ '\n' }{snapshot.selectedDevice.id}</Text>}

        <Text accessibilityRole="header" style={styles.section}>Dispositivi ({snapshot.devices.length})</Text>
        <Text style={styles.text}>Scansione LowLatency di 15 secondi, senza filtri di nome, indirizzo o servizio. Tutti i dispositivi ricevuti sono conservati, anche senza nome. Visualizzati {Math.min(visibleScanCount, snapshot.devices.length)} di {snapshot.devices.length}.</Text>
        <Text style={styles.text}>La scansione completa Android richiede Posizione precisa e servizio Posizione attivo, oltre ai permessi Bluetooth. KeyTrack non legge coordinate GPS.</Text>
        {!snapshot.devices.length && <Text style={styles.text}>Avvia la scansione con Bluetooth attivo. Il dispositivo deve essere libero da altre connessioni.</Text>}
        {snapshot.devices.slice(0, visibleScanCount).map((device) => <View key={device.id} style={styles.card}>
          <Text selectable style={styles.text}>{device.name ?? 'Senza nome'}{ '\n' }{device.id}{ '\n' }RSSI: {device.rssi ?? 'n/d'} dBm</Text>
          <Button label="Connetti" disabled={busy || !(idle || snapshot.status === 'scanning')}
            onPress={() => void run(() => session.connect(device.id))} />
        </View>)}
        {visibleScanCount < snapshot.devices.length && <Button label="Mostra altri 100 dispositivi" onPress={() => setVisibleScanCount((count) => count + 100)} />}

        <Text accessibilityRole="header" style={styles.section}>Callback scan grezzi</Text>
        <Text style={styles.text}>Ricevuti: {snapshot.scanCallbacks}. Conservati: {snapshot.scanTrace.length}/200; omessi: {snapshot.scanTraceDropped}. ID registrati prima di deduplicazione e ordinamento. Qui gli ultimi 20; la condivisione include la traccia e tutti i dispositivi dell’ultima scansione.</Text>
        {snapshot.scanTrace.slice(-20).reverse().map((entry) => <Text key={entry.callback} selectable style={styles.code}>{entry.timestamp} · #{entry.callback} · {entry.id} · RSSI {entry.rssi ?? 'n/d'}</Text>)}

        <Text accessibilityRole="header" style={styles.section}>Profilo hardware</Text>
        <View style={styles.row}>
          <Button label="DFRobot TEL0073" disabled={!idle || busy} onPress={() => chooseProfile(DFROBOT_PROFILE)} />
          <Button label="Futuro nRF52832" disabled={!idle || busy} onPress={() => chooseProfile(NRF52832_PROFILE)} />
        </View>
        <Text style={styles.text}>{profile.name}. UUID configurabili; verifica i valori tramite discovery. Per nRF52832 nessun UUID o protocollo firmware è già definito.</Text>
        {(['serviceUUID', 'notifyUUID', 'writeUUID', 'delimiterHex'] as const).map((key) => <View key={key}>
          <Text style={styles.label}>{key === 'delimiterHex' ? 'Delimitatore seriale HEX (default 0A / LF, solo diagnostica)' : key}</Text>
          <TextInput accessibilityLabel={key} editable={idle && !busy} value={profile[key]} autoCapitalize="none" autoCorrect={false}
            onChangeText={(value) => setProfile((previous) => ({ ...previous, [key]: value }))} style={styles.input} />
        </View>)}
        <Button label="Applica profilo" disabled={!idle || busy} onPress={() => void run(() => session.configure(profile))} />
        <Text style={styles.text}>Profilo applicato: {snapshot.profile.name}. Configurazione e ultimo dispositivo conservati solo durante questa apertura dell’app.</Text>

        <Text accessibilityRole="header" style={styles.section}>Servizi e caratteristiche GATT</Text>
        <View style={styles.row}>
          <Button label="Esplora GATT" disabled={!connected || busy} onPress={() => void run(() => session.discover())} />
          <Button label="Notifiche profilo" disabled={!connected || busy || !snapshot.profile.notifyUUID || !snapshot.profile.serviceUUID}
            onPress={() => void run(() => session.monitor(snapshot.profile.serviceUUID, snapshot.profile.notifyUUID))} />
          <Button label="Ferma notifiche" disabled={!snapshot.monitored} onPress={() => session.stopMonitor()} />
          <Button label="Seleziona TX profilo" disabled={!connected || busy || !profileWriteTarget
            || !(profileWriteTarget.isWritableWithResponse || profileWriteTarget.isWritableWithoutResponse)}
            onPress={() => setWriteTarget(profileWriteTarget!)} />
        </View>
        <Text selectable style={styles.text}>Monitor: {snapshot.monitored ?? 'Nessuno'}</Text>
        {snapshot.services.map((service) => <View key={service.uuid} style={styles.card}>
          <Text selectable style={styles.label}>Servizio {service.uuid}</Text>
          {service.characteristics.map((c) => <View key={c.uuid} style={styles.characteristic}>
            <Text selectable style={styles.text}>{c.uuid}{ '\n' }{[
              c.isReadable && 'Read', c.isNotifiable && 'Notify', c.isIndicatable && 'Indicate',
              c.isWritableWithResponse && 'Write response', c.isWritableWithoutResponse && 'Write no response',
            ].filter(Boolean).join(' · ') || 'Nessuna operazione disponibile'}</Text>
            <View style={styles.row}>
              {c.isReadable && <Button label="Leggi" disabled={!connected || busy} onPress={() => void run(() => session.read(service.uuid, c.uuid))} />}
              {(c.isNotifiable || c.isIndicatable) && <Button label="Notifiche" disabled={!connected || busy} onPress={() => void run(() => session.monitor(service.uuid, c.uuid))} />}
              {(c.isWritableWithResponse || c.isWritableWithoutResponse) && <Button label="Seleziona TX" disabled={!connected || busy} onPress={() => setWriteTarget(c)} />}
            </View>
          </View>)}
        </View>)}

        <Text accessibilityRole="header" style={styles.section}>Invio test</Text>
        <Text selectable style={styles.text}>Caratteristica: {writeTarget?.uuid ?? 'Seleziona TX nella discovery'}</Text>
        <View style={styles.row}>
          <Button label={encoding === 'hex' ? 'HEX ✓' : 'HEX'} onPress={() => setEncoding('hex')} disabled={busy} />
          <Button label={encoding === 'utf8' ? 'UTF-8 ✓' : 'UTF-8'} onPress={() => setEncoding('utf8')} disabled={busy} />
        </View>
        <TextInput accessibilityLabel="Dati di test" placeholder={encoding === 'hex' ? '48 65 6C 6C 6F 0A' : 'Test seriale'} placeholderTextColor="#96a79e"
          value={input} multiline maxLength={1536} onChangeText={setInput} autoCorrect={false} autoCapitalize="none" style={styles.input} />
        <Text style={styles.text}>1–512 byte; invio in blocchi da 20 byte. Nessun terminatore aggiunto. Una risposta GATT non conferma l’elaborazione firmware.</Text>
        <View style={styles.row}>
          <Button label="Write with response" disabled={busy || !connected || !writeTarget?.isWritableWithResponse}
            onPress={() => void run(() => session.write(writeTarget!.serviceUUID, writeTarget!.uuid, input, encoding, 'withResponse'))} />
          <Button label="Write without response" disabled={busy || !connected || !writeTarget?.isWritableWithoutResponse}
            onPress={() => void run(() => session.write(writeTarget!.serviceUUID, writeTarget!.uuid, input, encoding, 'withoutResponse'))} />
        </View>

        <Text accessibilityRole="header" style={styles.section}>Log, HEX e UTF-8</Text>
        <Text style={styles.text}>Timestamp ISO. Log temporanei e limitati; esporta prima di chiudere l’app. Voci precedenti omesse: {snapshot.droppedLogs}. Andando in background la connessione viene chiusa.</Text>
        <View style={styles.row}>
          <Button label="Esporta / Condividi log" onPress={share} disabled={busy} />
          <Button label="Pulisci log" onPress={() => session.clearLogs()} />
        </View>
        {snapshot.logs.slice(-100).reverse().map((entry) => <View key={entry.id} style={styles.log}>
          <Text selectable style={entry.level === 'error' ? styles.error : styles.text}>{entry.timestamp} [{entry.level}] {entry.message}</Text>
          {entry.details && <Text selectable style={styles.code}>{entry.details}</Text>}
        </View>)}
        <Text style={styles.text}>Vista: ultimi 100 log. La condivisione include tutte le voci ancora conservate.</Text>
      </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView></SafeAreaProvider>
  </Modal>;
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#07150e' },
  header: { paddingHorizontal: 16, paddingBottom: 10, flexDirection: 'row', alignItems: 'center', gap: 12 },
  title: { flex: 1, color: '#effff4', fontSize: 20, fontWeight: '700' },
  content: { padding: 16, paddingBottom: 48, gap: 12 },
  text: { color: '#d2e0d7', fontSize: 14, lineHeight: 21 },
  label: { color: '#f4fff7', fontSize: 14, fontWeight: '600', marginBottom: 6 },
  section: { color: '#f4fff7', fontSize: 19, fontWeight: '700', marginTop: 16 },
  error: { color: '#ffb2b2', fontSize: 14, lineHeight: 21 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  button: { backgroundColor: '#235b3b', minHeight: 44, padding: 12, borderRadius: 6, justifyContent: 'center' },
  buttonText: { color: '#ffffff', fontSize: 14, fontWeight: '600' },
  dim: { opacity: 0.45 },
  card: { padding: 12, gap: 10, borderWidth: 1, borderColor: '#345141', borderRadius: 6 },
  characteristic: { paddingTop: 10, borderTopWidth: 1, borderColor: '#345141', gap: 8 },
  input: { color: '#ffffff', borderWidth: 1, borderColor: '#668472', borderRadius: 6, padding: 12, minHeight: 48, fontSize: 14 },
  log: { borderTopWidth: 1, borderColor: '#345141', paddingTop: 8, gap: 4 },
  code: { color: '#bddbc8', fontSize: 12, lineHeight: 18, fontFamily: Platform.OS === 'android' ? 'monospace' : 'Menlo' },
});
