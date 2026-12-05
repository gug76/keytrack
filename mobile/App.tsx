import { StatusBar } from 'expo-status-bar';
import { Slot } from 'expo-router';
import { View } from 'react-native';
import { SafeAreaProvider, initialWindowMetrics } from 'react-native-safe-area-context';
import { KeyTrackProvider, useKeyTrack } from './src/state/KeyTrackProvider';
import { BleProvider, useBle } from './src/state/BleProvider';
import BleDiagnosticsPanel from './src/screens/BleDiagnosticsPanel';

function AppContent() {
  const { diagnosticsOpen, setDiagnosticsOpen, error } = useKeyTrack();
  const { session } = useBle();
  return <View style={{ flex: 1 }}>
    <Slot />
    <BleDiagnosticsPanel session={session} visible={diagnosticsOpen} onClose={() => setDiagnosticsOpen(false)} serverError={error} />
  </View>;
}

export default function App() {
  return (
    <SafeAreaProvider initialMetrics={initialWindowMetrics}>
      <KeyTrackProvider><BleProvider>
        <StatusBar style="light" />
        <AppContent />
      </BleProvider></KeyTrackProvider>
    </SafeAreaProvider>
  );
}
