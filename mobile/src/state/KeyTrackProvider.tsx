import { createContext, useContext, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { loadDemoDevice, postKeyEvent } from '../api/devices';
import type { DeviceSnapshot } from '../api/devices';
import { createSimulatorEvent } from '../simulator/keySimulator';
import type { KeyEventType } from '../types/KeyEvent';

interface KeyTrackState {
  snapshot: DeviceSnapshot | null; isLoading: boolean; isSending: boolean; error: string | null;
  isSimulatorEnabled: boolean; diagnosticsOpen: boolean; canInsert: boolean; canRemove: boolean;
  setSimulatorEnabled: (enabled: boolean) => void; setDiagnosticsOpen: (open: boolean) => void;
  reload: () => Promise<void>; handleEvent: (type: KeyEventType) => Promise<void>;
}
const Context = createContext<KeyTrackState | null>(null);

/** Existing Home data flow moved intact above tabs so navigation cannot reset it. */
export function KeyTrackProvider({ children }: { children: ReactNode }) {
  const [snapshot, setSnapshot] = useState<DeviceSnapshot | null>(null);
  const [isLoading, setLoading] = useState(true);
  const [isSending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSimulatorEnabled, setSimulatorEnabled] = useState(true);
  const [diagnosticsOpen, setDiagnosticsOpen] = useState(false);
  const busy = useRef(false);
  const mounted = useRef(false);
  const device = snapshot?.device;
  const canInsert = !!snapshot && isSimulatorEnabled && !diagnosticsOpen && !isLoading && !isSending && !error;
  const canRemove = canInsert && (device?.current_key_count ?? 0) > 0;

  async function reload() {
    if (busy.current) return;
    busy.current = true;
    setLoading(true);
    try {
      const confirmed = await loadDemoDevice();
      if (mounted.current) {
        setSnapshot(confirmed);
        setError(null);
      }
    } catch (failure) {
      if (mounted.current) setError(failure instanceof Error ? failure.message : 'Caricamento non riuscito.');
    } finally {
      busy.current = false;
      if (mounted.current) setLoading(false);
    }
  }
  useEffect(() => {
    mounted.current = true;
    // Preserve the existing initial Laravel fetch and its loading state.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void reload();
    return () => { mounted.current = false; };
  }, []);

  async function handleEvent(type: KeyEventType) {
    if (!snapshot || !canInsert || busy.current || (type === 'REMOVE' && !canRemove)) return;
    busy.current = true;
    setSending(true);
    try {
      const proposal = createSimulatorEvent(snapshot.device, snapshot.events, type, new Date().toISOString());
      const confirmed = await postKeyEvent(snapshot.device.id, proposal);
      if (mounted.current) {
        setSnapshot({
          device: confirmed.device,
          events: [confirmed.event, ...snapshot.events.filter((event) => event.sequence_id !== confirmed.event.sequence_id)]
            .sort((a, b) => b.sequence_id - a.sequence_id),
        });
      }
    } catch (failure) {
      if (mounted.current) setError(failure instanceof Error ? failure.message : 'Invio non riuscito. Ricarica i dati.');
    } finally {
      busy.current = false;
      if (mounted.current) setSending(false);
    }
  }
  return <Context.Provider value={{ snapshot, isLoading, isSending, error, isSimulatorEnabled, diagnosticsOpen,
    canInsert, canRemove, setSimulatorEnabled, setDiagnosticsOpen, reload, handleEvent }}>{children}</Context.Provider>;
}
export function useKeyTrack() {
  const state = useContext(Context);
  if (!state) throw new Error('KeyTrackProvider mancante.');
  return state;
}
