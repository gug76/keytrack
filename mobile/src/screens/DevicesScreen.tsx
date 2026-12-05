import { useEffect, useRef, useState } from 'react';
import { Text, View } from 'react-native';
import { useBle } from '../state/BleProvider';
import { useKeyTrack } from '../state/KeyTrackProvider';
import { Action, Detail, Page, ui } from '../ui/components';
import { bluetoothLabel, connectionLabel } from '../ui/presentation';

export default function DevicesScreen() {
  const { session, snapshot } = useBle();
  const { setDiagnosticsOpen } = useKeyTrack();
  const [busy, setBusy] = useState(false);
  const [visibleScanCount, setVisibleScanCount] = useState(100);
  const pending = useRef(false);
  const mounted = useRef(false);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  const canConnect = snapshot.status === 'idle' || snapshot.status === 'scanning';
  async function run(action: () => Promise<void>) {
    if (pending.current) return;
    pending.current = true; setBusy(true);
    try { await action(); } catch (error) { session.reportError(error); }
    finally { pending.current = false; if (mounted.current) setBusy(false); }
  }
  return <Page title="Dispositivi" subtitle="Collega il tuo KeyTrack via Bluetooth.">
    <View style={ui.panel}>
      <Detail label="Bluetooth" value={bluetoothLabel(snapshot.bluetoothState)} />
      <Detail label="Connessione" value={connectionLabel(snapshot.status)} />
      <Text accessibilityLiveRegion="polite" style={ui.section}>{snapshot.selectedDevice
        ? snapshot.selectedDevice.name ?? 'Dispositivo senza nome' : 'Nessun dispositivo selezionato'}</Text>
      <Text style={ui.body}>{snapshot.status === 'connected' ? 'Il dispositivo è collegato. Puoi esplorarlo nella diagnostica avanzata.' : 'Accendi il dispositivo e assicurati che sia libero da altre connessioni.'}</Text>
      {['connected', 'connecting', 'reconnecting'].includes(snapshot.status) &&
        <Action label="Disconnetti" secondary onPress={() => void session.disconnect().catch(session.reportError)} />}
    </View>
    {snapshot.error && <Text accessibilityRole="alert" style={ui.error}>Operazione Bluetooth non riuscita. Controlla Bluetooth e permessi; i dettagli sono nella diagnostica avanzata.</Text>}
    <Action label={snapshot.status === 'scanning' ? 'Ricerca in corso…' : 'Cerca dispositivi'} disabled={busy || snapshot.status !== 'idle'} onPress={() => void run(() => { setVisibleScanCount(100); return session.startScan(); })} />
    {snapshot.status === 'scanning' && <Action label="Ferma ricerca" secondary onPress={() => void session.stopScan().catch(session.reportError)} />}
    <Text style={ui.section}>Dispositivi rilevati</Text>
    {!snapshot.devices.length && <Text style={ui.body}>{snapshot.status === 'scanning' ? 'Cerco i dispositivi nelle vicinanze. La ricerca termina dopo 15 secondi.' : 'Premi Cerca dispositivi. Consenti Bluetooth e Posizione precisa, e attiva il servizio Posizione per la scansione completa.'}</Text>}
    {snapshot.devices.slice(0, visibleScanCount).map((device) => <View key={device.id} style={[ui.divider, { gap: 10 }]}>
      <Text style={ui.section}>{device.name ?? 'Dispositivo senza nome'}</Text>
      <Text style={ui.body}>Identificativo …{device.id.slice(-5)} · {device.rssi === null ? 'Segnale da verificare'
        : device.rssi >= -60 ? 'Segnale forte' : device.rssi >= -80 ? 'Segnale discreto' : 'Segnale debole'}</Text>
      <Action label={snapshot.status === 'connected' && snapshot.selectedDevice?.id === device.id ? 'Connesso' : 'Connetti'} disabled={busy || !canConnect} onPress={() => void run(() => session.connect(device.id))} secondary />
    </View>)}
    {visibleScanCount < snapshot.devices.length && <Action label="Mostra altri 100 dispositivi" secondary onPress={() => setVisibleScanCount((count) => count + 100)} />}
    {snapshot.selectedDevice && snapshot.status === 'idle' && <Action label="Riconnetti ultimo dispositivo" secondary disabled={busy} onPress={() => void run(() => session.reconnect())} />}
    <View style={{ gap: 10, paddingTop: 6 }}>
      <Text style={ui.section}>Assistenza</Text>
      <Text style={ui.body}>Servizi, notifiche, test di lettura e scrittura, profilo hardware e condivisione dei log.</Text>
      <Action label="Diagnostica avanzata" secondary disabled={busy} onPress={() => setDiagnosticsOpen(true)} />
    </View>
  </Page>;
}
