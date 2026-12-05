import AsyncStorage from '@react-native-async-storage/async-storage';

import { supabase } from './supabase';

import { useStore, KeyEvent } from '../store/useStore';
 
export const syncEventsToCloud = async () => {

  console.log("--- INIZIO SYNC ---");

  try {

    const storedEventsStr = await AsyncStorage.getItem('offline_events');

    if (!storedEventsStr) {

      console.log("1. Nessun evento in locale.");

      return;

    }
 
    let events: KeyEvent[] = JSON.parse(storedEventsStr);

    const pendingEvents = events.filter(e => !e.synced);

    console.log(`2. Eventi da inviare: ${pendingEvents.length}`);

    if (pendingEvents.length === 0) return;
 
    console.log(`3. Cerco il MAC Address: ${pendingEvents[0].mac_address}`);

    const { data: device, error: deviceError } = await supabase

      .from('devices')

      .select('id')

      .eq('mac_address', pendingEvents[0].mac_address)

      .single();
 
    if (deviceError || !device) {

      console.log("ERRORE BLOCCANTE (Dispositivo):", JSON.stringify(deviceError, null, 2));

      return;

    }

    console.log(`4. Trovato ID Dispositivo: ${device.id}`);
 
    const insertPayload = pendingEvents.map(e => ({

      device_id: device.id,

      sequence_id: e.sequence_id,

      event_type: e.event_type,

      resulting_count: e.resulting_count,

      device_timestamp: e.timestamp

    }));
 
    console.log("5. Tento la scrittura in key_events...");

    const { error: upsertError } = await supabase

      .from('key_events')

      .upsert(insertPayload, { onConflict: 'device_id, sequence_id' });
 
    if (upsertError) {

      console.log("ERRORE BLOCCANTE (Scrittura Dati):", JSON.stringify(upsertError, null, 2));

      return;

    }
 
    console.log("6. Dati salvati! Aggiorno il contatore...");

    const { error: updateError } = await supabase

      .from('devices')

      .update({ total_keys: pendingEvents[0].resulting_count })

      .eq('id', device.id);
 
    if (updateError) {

      console.log("ERRORE BLOCCANTE (Aggiornamento Contatore):", JSON.stringify(updateError, null, 2));

      return;

    }
 
    events = events.map(e => ({ ...e, synced: true }));

    await AsyncStorage.setItem('offline_events', JSON.stringify(events));

    console.log("7. SYNC COMPLETATA CON SUCCESSO!");

  } catch (error) {

    console.error("ERRORE DI SISTEMA:", error);

  }

};
 