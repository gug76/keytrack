import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { syncEventsToCloud } from '../services/syncService';
 
export interface KeyEvent {
  id: string;
  mac_address: string;
  sequence_id: number;
  event_type: 'INSERT' | 'REMOVE';
  resulting_count: number;
  timestamp: string;
  synced: boolean;
}
 
interface AppState {
  keysCount: number;
  battery: number;
  events: KeyEvent[];
  isConnected: boolean;
  isSimulatorMode: boolean;
  setConnectionStatus: (status: boolean) => void;
  addEvent: (event: Omit<KeyEvent, 'id' | 'synced'>) => Promise<void>;
  toggleSimulator: () => void;
  triggerSimulatorEvent: (type: 'INSERT' | 'REMOVE') => void;
}
 
export const useStore = create<AppState>((set, get) => ({
  keysCount: 0,
  battery: 100,
  events: [],
  isConnected: false,
  isSimulatorMode: false,
  setConnectionStatus: (status) => set({ isConnected: status }),
  toggleSimulator: () => set((state) => ({ isSimulatorMode: !state.isSimulatorMode })),
  addEvent: async (newEventData) => {
    const newEvent: KeyEvent = {
      ...newEventData,
      id: Math.random().toString(36).substring(7),
      synced: false
    };
    const newCount = newEvent.resulting_count;
    set((state) => {
      const updatedEvents = [newEvent, ...state.events];
      AsyncStorage.setItem('offline_events', JSON.stringify(updatedEvents));
      AsyncStorage.setItem('current_count', newCount.toString());
      return { events: updatedEvents, keysCount: newCount };
    });
    await syncEventsToCloud();
  },
  triggerSimulatorEvent: (type) => {
    const state = get();
    const newCount = type === 'INSERT' ? state.keysCount + 1 : Math.max(0, state.keysCount - 1);
    get().addEvent({
      mac_address: 'SIM-00:11:22',
      sequence_id: Date.now(),
      event_type: type,
      resulting_count: newCount,
      timestamp: new Date().toISOString()
    });
  }
}));