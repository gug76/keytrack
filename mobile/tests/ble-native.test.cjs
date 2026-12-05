const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const Module = require('node:module');
const ts = require('typescript');
require.extensions['.ts'] = (module, filename) => module._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText, filename);
const platform = { OS: 'android', Version: 31 };
let result = 'granted', requested, overrides = {};
const reactNative = {
  Platform: platform,
  PermissionsAndroid: {
    PERMISSIONS: { BLUETOOTH_SCAN: 'scan', BLUETOOTH_CONNECT: 'connect', ACCESS_FINE_LOCATION: 'location', ACCESS_COARSE_LOCATION: 'coarse' },
    RESULTS: { GRANTED: 'granted', NEVER_ASK_AGAIN: 'never_ask_again' },
    requestMultiple: async (permissions) => { requested = permissions; return Object.fromEntries(permissions.map((p) => [p, overrides[p] ?? result])); },
  },
};
const originalLoad = Module._load;
Module._load = function (name, ...args) {
  if (name === 'react-native') return reactNative;
  if (name === 'react-native-ble-plx') return { ScanMode: { LowLatency: 2 }, ScanCallbackType: { AllMatches: 1 } };
  return originalLoad.call(this, name, ...args);
};
const { NativeBleTransport } = require('../src/ble/native.ts');
after(() => { Module._load = originalLoad; });

test('Android complete scans request precise location while API31+ connections keep nearby permissions', async () => {
  const native = new NativeBleTransport();
  for (const version of [24, 30, 31, 36]) {
    platform.Version = version;
    await native.requestPermissions();
    assert.deepEqual(requested, version < 31 ? ['location'] : ['scan', 'connect']);
    await native.requestPermissions(true);
    assert.deepEqual(requested, version < 31 ? ['location'] : ['scan', 'connect', 'coarse', 'location']);
  }
  result = 'never_ask_again';
  try { await assert.rejects(native.requestPermissions(), /impostazioni Android/); }
  finally { result = 'granted'; }
});

test('approximate location alone rejects a complete scan before radio initialization', async () => {
  const native = new NativeBleTransport();
  platform.Version = 31;
  overrides = { location: 'denied' };
  try { await assert.rejects(native.requestPermissions(true), /Posizione precisa/); }
  finally { overrides = {}; }
});

test('initial Bluetooth state rejection is awaited, not emitted through an uncaught promise', async () => {
  const native = new NativeBleTransport();
  let emitCurrentState;
  native.manager = {
    onStateChange: (_, emit) => { emitCurrentState = emit; return { remove() {} }; },
    state: async () => { throw new Error('state failed'); },
    destroy: async () => {},
  };
  await assert.rejects(native.initialize(() => {}), /state failed/);
  assert.equal(emitCurrentState, false);
  await native.dispose();
});

test('monitor cancellation handles native rejection and ignores values after unsubscribe', async () => {
  const native = new NativeBleTransport();
  let callback, transaction, cancelled, values = 0;
  native.manager = {
    monitorCharacteristicForDevice: (_, __, ___, listener, id) => {
      callback = listener; transaction = id;
      return { remove: () => { throw new Error('upstream unsafe remove must not be called'); } };
    },
    cancelTransaction: async (id) => { cancelled = id; throw new Error('already destroyed'); },
    destroy: async () => {},
  };
  const unsubscribe = native.monitor('A', 'service', 'char', () => { values++; }, () => { values++; });
  callback(null, { value: 'AQ==' });
  unsubscribe(); unsubscribe();
  await new Promise((resolve) => setImmediate(resolve));
  callback(new Error('cancelled'), null);
  callback(null, { value: 'Ag==' });
  assert.equal(cancelled, transaction);
  assert.equal(values, 1);
  await native.dispose();
});

test('unfiltered scan includes unnamed devices and falls back to localName when name is empty', async () => {
  const native = new NativeBleTransport(), devices = [];
  native.manager = {
    startDeviceScan: async (uuids, options, listener) => {
      assert.equal(uuids, null);
      assert.equal(options.allowDuplicates, true);
      assert.equal(options.scanMode, 2);
      assert.equal(options.callbackType, 1);
      listener(null, { id: 'temporary-id', name: null, localName: null, rssi: -55 });
      listener(null, { id: 'temporary-id', name: '', localName: 'BLE-Link', rssi: -50 });
      listener(null, { id: 'other-id', name: '  ', localName: 'Other device', rssi: -60 });
      listener(null, { id: 'named-id', name: 'Known name', localName: null, rssi: -45 });
    },
    stopDeviceScan: async () => {},
    destroy: async () => {},
  };
  try {
    await native.startScan((device) => devices.push(device), (error) => { throw error; });
    assert.deepEqual(devices.map((device) => device.name), [null, 'BLE-Link', 'Other device', 'Known name']);
    assert.deepEqual(devices.map((device) => device.id), ['temporary-id', 'temporary-id', 'other-id', 'named-id']);
  } finally { await native.dispose(); }
});

test('rejected native scan removes its listener without masking the original error', async () => {
  const native = new NativeBleTransport();
  const failure = new Error('native scan rejected');
  let listener = null;
  native.manager = {
    startDeviceScan: async (_, __, callback) => { listener = callback; throw failure; },
    // BleManager removes the JS listener before making the native stop call.
    stopDeviceScan: () => { listener = null; throw new Error('stop also failed'); },
    destroy: async () => {},
  };
  try {
    await assert.rejects(native.startScan(() => {}, () => {}), (error) => error === failure);
    assert.equal(listener, null);
  } finally { await native.dispose(); }
});
