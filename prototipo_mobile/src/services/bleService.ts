import { BleManager , Device } from 'react-native-ble-plx';
import { useStore } from '../store/useStore';
import { Buffer } from 'buffer ';

export const bleManager = new BleManager ();

// UUID definiti nell 'architettura
const SERVICE_UUID = '0000KT01 -0000 -1000 -8000 -00805 F9B34FB';
const EVENT_CHAR_UUID = '0000KT02 -0000 -1000 -8000 -00805 F9B34FB';

export const connectAndMonitor = async (macAddress: string) => {
try {
const device = await bleManager.connectToDevice(macAddress);
 await device.discoverAllServicesAndCharacteristics ();
 useStore.getState ().setConnectionStatus(true);

 device.monitorCharacteristicForService(
 SERVICE_UUID ,
 EVENT_CHAR_UUID ,
 (error , characteristic) => {
 if (error || !characteristic ?. value) {
 useStore.getState ().setConnectionStatus(false);
 return;
 }

 // Decodifica Base64 del pacchetto BLE
 const buffer = Buffer.from(characteristic.value , 'base64');

 // Parsing byte array come definito in specifica
 const seqId = buffer.readUInt16LE (1);
 const eventType = buffer.readUInt8 (3) === 0x00 ? 'INSERT' : 'REMOVE';
 const totalKeys = buffer.readUInt8 (4);

 useStore.getState ().addEvent ({
 mac_address: macAddress ,
 sequence_id: seqId ,
 event_type: eventType ,
 resulting_count: totalKeys ,
 timestamp: new Date().toISOString ()
 });
 }
 );
 } catch (e) {
 useStore.getState ().setConnectionStatus(false);
 }
 };