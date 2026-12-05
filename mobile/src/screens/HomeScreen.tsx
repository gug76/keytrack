import { useState } from 'react';
import { Image, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useKeyTrack } from '../state/KeyTrackProvider';
import { useBle } from '../state/BleProvider';
import { Action, colors, Detail, ui } from '../ui/components';
import { connectionLabel, counterArtwork, serverMessage } from '../ui/presentation';

export default function HomeScreen() {
  const { snapshot, isLoading, isSending, error, isSimulatorEnabled, reload } = useKeyTrack();
  const { snapshot: ble } = useBle();
  const [stage, setStage] = useState({ width: 320, height: 300 });
  const art = counterArtwork(stage.width, stage.height);
  const device = snapshot?.device;
  const status = isLoading ? 'Caricamento dati…' : isSending ? 'Aggiornamento in corso…' : error ? 'Dati da verificare' : 'Conteggio confermato';

  return <SafeAreaView edges={['top', 'left', 'right']} style={ui.page}>
    <View style={styles.layout}>
      <View style={styles.header}>
        <Text accessibilityRole="header" style={styles.brand}>Key<Text style={styles.brandAccent}>Track</Text></Text>
        <Text style={styles.deviceName} numberOfLines={2}>{device?.name ?? 'Il tuo KeyTrack'}</Text>
        <View style={styles.statusRow}>
          <View style={[styles.dot, (isLoading || !!error) && styles.mutedDot]} />
          <Text accessibilityLiveRegion="polite" style={styles.status}>{status}</Text>
        </View>
      </View>
      {/* Fixed sibling of the ScrollView: scrolling never moves image or count. */}
      <View style={styles.stage} onLayout={({ nativeEvent }) => setStage(nativeEvent.layout)}>
        <Image source={require('../../assets/background_home.png')} accessibilityIgnoresInvertColors accessible={false}
          resizeMode="stretch" style={[styles.artwork, { width: art.width, height: art.height, left: art.left, top: art.top }]} />
        <View style={[styles.counter, { width: art.diameter, height: art.diameter, left: (stage.width - art.diameter) / 2, top: (stage.height - art.diameter) / 2 }]}>
          <Text accessibilityLabel={device ? `${device.current_key_count} chiavi presenti` : 'Conteggio non disponibile'}
            accessibilityLiveRegion="polite" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.35} maxFontSizeMultiplier={1.4}
            style={[styles.count, { fontSize: art.diameter * 0.44 }]}>{device?.current_key_count ?? '--'}</Text>
          <Text maxFontSizeMultiplier={1.4} style={styles.countLabel}>chiavi</Text>
        </View>
      </View>
      <ScrollView style={styles.secondary} contentContainerStyle={styles.secondaryContent}>
        {error && <Text accessibilityRole="alert" style={ui.error}>{serverMessage(error)}</Text>}
        <View style={ui.panel}>
          <Detail label="Batteria" value={device ? `${device.battery_level}%` : 'Non disponibile'} />
          <View accessibilityRole="progressbar" accessibilityLabel="Batteria del dispositivo" accessibilityValue={{ min: 0, max: 100, now: device?.battery_level }} style={styles.batteryTrack}>
            <View style={[styles.batteryFill, { width: `${device?.battery_level ?? 0}%` }]} />
          </View>
          <Detail label="Bluetooth" value={connectionLabel(ble.status)} />
          <Detail label="Ultimo aggiornamento" value={device?.last_seen_at ? new Date(device.last_seen_at).toLocaleString('it-IT', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : 'Non disponibile'} />
        </View>
        <Action label={isLoading ? 'Caricamento…' : 'Ricarica dati'} disabled={isLoading || isSending} onPress={() => void reload()} secondary />
        <Text style={ui.body}>Il conteggio proviene dal server. {isSimulatorEnabled ? 'Il simulatore è attivo in Impostazioni.' : 'Il simulatore è in pausa.'}</Text>
      </ScrollView>
    </View>
  </SafeAreaView>;
}
const styles = StyleSheet.create({
  layout: { flex: 1, width: '100%', maxWidth: 600, alignSelf: 'center' },
  header: { paddingTop: 14, paddingHorizontal: 22, alignItems: 'center', gap: 6 },
  brand: { color: colors.text, fontSize: 27, fontWeight: '800' }, brandAccent: { color: colors.accent },
  deviceName: { color: colors.text, fontSize: 17, fontWeight: '600', textAlign: 'center' },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  status: { color: colors.muted, fontSize: 13, flexShrink: 1, textAlign: 'center' },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.accent }, mutedDot: { backgroundColor: colors.muted },
  stage: { flex: 1.25, minHeight: 100, maxHeight: 420, overflow: 'hidden' }, artwork: { position: 'absolute' },
  counter: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  count: { color: '#f7fff9', fontWeight: '800', fontVariant: ['tabular-nums'], textAlign: 'center', width: '88%' },
  countLabel: { fontSize: 10, color: colors.text, textAlign: 'center' },
  secondary: { flex: 1, minHeight: 56 }, secondaryContent: { padding: 22, paddingTop: 8, paddingBottom: 26, gap: 16 },
  batteryTrack: { height: 5, borderRadius: 3, backgroundColor: '#284335', overflow: 'hidden' }, batteryFill: { height: '100%', backgroundColor: colors.accent },
});
