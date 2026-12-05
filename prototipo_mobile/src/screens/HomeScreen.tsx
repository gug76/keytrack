import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, SafeAreaView } from 'react-native';
import { useStore } from '../store/useStore';
 
export default function HomeScreen() {
  const { keysCount, isConnected, battery, isSimulatorMode, toggleSimulator, triggerSimulatorEvent } = useStore();
 
  return (
<SafeAreaView style={styles.container}>
<View style={styles.header}>
<Text style={styles.title}>KeyTrack</Text>
<TouchableOpacity style={styles.simButton} onPress={toggleSimulator}>
<Text style={styles.simText}>
            {isSimulatorMode ? 'Simulatore ON' : 'Simulatore OFF'}
</Text>
</TouchableOpacity>
</View>
<View style={styles.statusBox}>
<View style={[styles.indicator, { backgroundColor: isConnected || isSimulatorMode ? '#4ade80' : '#ef4444' }]} />
<Text style={styles.statusText}>
          {isSimulatorMode ? 'Modalità Simulatore' : (isConnected ? 'Connesso' : 'Disconnesso')} | {battery}%
</Text>
</View>
<View style={styles.mainCard}>
<Text style={styles.cardSubtitle}>Le tue chiavi</Text>
<Text style={styles.counterText}>{keysCount}</Text>
</View>
      {isSimulatorMode && (
<View style={styles.simControls}>
<Text style={styles.simLabel}>Controlli Simulatore Elettronico:</Text>
<View style={styles.btnRow}>
<TouchableOpacity style={[styles.btn, styles.btnAdd]} onPress={() => triggerSimulatorEvent('INSERT')}>
<Text style={styles.btnText}>Simula Coil A {'>'} B (+1)</Text>
</TouchableOpacity>
<TouchableOpacity style={[styles.btn, styles.btnSub]} onPress={() => triggerSimulatorEvent('REMOVE')}>
<Text style={styles.btnText}>Simula Coil B {'>'} A (-1)</Text>
</TouchableOpacity>
</View>
</View>
      )}
</SafeAreaView>
  );
}
 
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f4f4f5', padding: 20 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 20 },
  title: { fontSize: 28, fontWeight: 'bold', color: '#18181b' },
  simButton: { padding: 8, backgroundColor: '#e4e4e7', borderRadius: 8 },
  simText: { fontSize: 12, fontWeight: '600' },
  statusBox: { flexDirection: 'row', alignItems: 'center', marginTop: 20, padding: 12, backgroundColor: '#fff', borderRadius: 12 },
  indicator: { width: 10, height: 10, borderRadius: 5, marginRight: 10 },
  statusText: { fontSize: 14, color: '#52525b', fontWeight: '500' },
  mainCard: { backgroundColor: '#fff', padding: 40, borderRadius: 24, alignItems: 'center', marginTop: 40, shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 10, elevation: 3 },
  cardSubtitle: { fontSize: 18, color: '#71717a', textTransform: 'uppercase', letterSpacing: 1 },
  counterText: { fontSize: 96, fontWeight: '800', color: '#18181b', marginTop: 10 },
  simControls: { marginTop: 'auto', padding: 20, backgroundColor: '#fff', borderRadius: 16, borderWidth: 1, borderColor: '#e4e4e7' },
  simLabel: { fontSize: 14, fontWeight: 'bold', marginBottom: 10, color: '#3f3f46' },
  btnRow: { flexDirection: 'row', justifyContent: 'space-between' },
  btn: { flex: 1, padding: 15, borderRadius: 8, alignItems: 'center', marginHorizontal: 5 },
  btnAdd: { backgroundColor: '#3b82f6' },
  btnSub: { backgroundColor: '#ef4444' },
  btnText: { color: '#fff', fontWeight: 'bold' }
});