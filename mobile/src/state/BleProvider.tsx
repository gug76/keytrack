import { createContext, useContext, useEffect, useState, useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import { AppState } from 'react-native';
import { createBleSession } from '../ble/native';
import type { BleSession } from '../ble/BleSession';
const Context = createContext<BleSession | null>(null);

/** Sole session owner; identical foreground cleanup, independent of tab/modal lifetimes. */
export function BleProvider({ children }: { children: ReactNode }) {
  const [session] = useState(createBleSession);
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active') void session.suspend().catch(session.reportError);
    });
    return () => { subscription.remove(); void session.dispose().catch(session.reportError); };
  }, [session]);
  return <Context.Provider value={session}>{children}</Context.Provider>;
}
export function useBle() {
  const session = useContext(Context);
  if (!session) throw new Error('BleProvider mancante.');
  const snapshot = useSyncExternalStore(session.subscribe, session.getSnapshot, session.getSnapshot);
  return { session, snapshot };
}
