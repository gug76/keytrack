import { Text, View } from 'react-native';
import { useKeyTrack } from '../state/KeyTrackProvider';
import { Action, colors, Page, ui } from '../ui/components';
import { serverMessage } from '../ui/presentation';

export default function EventsScreen() {
  const { snapshot, isLoading, isSending, error, reload } = useKeyTrack();
  return <Page title="Eventi" subtitle="Lo storico confermato dal server.">
    {error && <Text accessibilityRole="alert" style={ui.error}>{serverMessage(error)}{snapshot ? ' Lo storico visibile contiene gli ultimi dati caricati.' : ''}</Text>}
    <Action label={isLoading ? 'Caricamento…' : 'Ricarica storico'} disabled={isLoading || isSending} onPress={() => void reload()} secondary />
    {!snapshot ? <Text style={ui.body}>{isLoading ? 'Caricamento degli eventi…' : 'Storico non disponibile. Ricarica quando il server è raggiungibile.'}</Text>
      : snapshot.events.length === 0 ? <Text style={ui.body}>Nessun evento ricevuto per questo dispositivo.</Text>
      : snapshot.events.map((event) => <View key={event.sequence_id} style={[ui.divider, { gap: 7 }]}>
        <View style={ui.detail}>
          <Text style={[ui.section, { color: event.type === 'INSERT' ? colors.accent : colors.danger, flexShrink: 1 }]}>{event.type === 'INSERT' ? '+ Chiave aggiunta' : '− Chiave rimossa'}</Text>
          <Text style={ui.value}>{event.resulting_count} chiavi</Text>
        </View>
        <Text style={ui.body}>#{event.sequence_id} · {new Date(event.occurred_at).toLocaleString('it-IT', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' })}</Text>
      </View>)}
  </Page>;
}
