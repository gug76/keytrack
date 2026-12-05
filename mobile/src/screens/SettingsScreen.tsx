import Constants from 'expo-constants';
import { Switch, Text, View } from 'react-native';
import { useKeyTrack } from '../state/KeyTrackProvider';
import { Action, Detail, Page, ui } from '../ui/components';
import { serverMessage } from '../ui/presentation';

export default function SettingsScreen() {
  const { isSimulatorEnabled, isSending, isLoading, setSimulatorEnabled, canInsert, canRemove, handleEvent, error, reload } = useKeyTrack();
  return <Page title="Impostazioni" subtitle="Simulatore e informazioni di KeyTrack.">
    <View style={ui.panel}>
      <View style={ui.detail}>
        <Text style={ui.section}>Simulatore</Text>
        <Switch accessibilityLabel="Attiva simulatore" value={isSimulatorEnabled} disabled={isSending} onValueChange={setSimulatorEnabled} trackColor={{ false: '#31423a', true: '#18c779' }} thumbColor="#ffffff" />
      </View>
      <Text style={ui.body}>Genera eventi di prova usando il flusso esistente. Conteggio e storico cambiano solo dopo la conferma del server.</Text>
      <Text accessibilityLiveRegion="polite" style={ui.status}>{isSending ? 'Invio in corso…' : isSimulatorEnabled ? 'Simulatore attivo' : 'Simulatore in pausa'}</Text>
      <Action label="INSERT (+1)" disabled={!canInsert} onPress={() => void handleEvent('INSERT')} />
      <Action label="REMOVE (-1)" disabled={!canRemove} onPress={() => void handleEvent('REMOVE')} secondary />
    </View>
    {error && <>
      <Text accessibilityRole="alert" style={ui.error}>{serverMessage(error)}</Text>
      <Action label="Ricarica dati per continuare" disabled={isLoading || isSending} onPress={() => void reload()} secondary />
    </>}
    <Text style={ui.section}>Informazioni app</Text>
    <Detail label="Versione" value={Constants.expoConfig?.version ?? 'Non disponibile'} />
    <Text style={ui.body}>KeyTrack per Android. Comunicazioni Bluetooth e simulatore sono separati; i dati confermati provengono dal server.</Text>
    <View style={ui.divider}><Text style={ui.body}>Per il prototipo, i dati Bluetooth restano consultabili in Dispositivi → Diagnostica avanzata. Non vengono interpretati come eventi di conteggio.</Text></View>
  </Page>;
}
