const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');
require.extensions['.ts'] = (module, filename) => module._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText, filename);
const { BleSession } = require('../src/ble/BleSession.ts');
const { SerialBuffer } = require('../src/ble/protocol/SerialBuffer.ts');
const bytes = require('../src/ble/protocol/bytes.ts');
const { DFROBOT_PROFILE } = require('../src/ble/adapters.ts');

function fixture() {
  const calls = [];
  let rx, disconnected;
  const characteristic = { uuid: DFROBOT_PROFILE.notifyUUID, serviceUUID: DFROBOT_PROFILE.serviceUUID,
    isReadable: true, isNotifiable: true, isIndicatable: false, isWritableWithResponse: true, isWritableWithoutResponse: false };
  const transport = {
    requestPermissions: async () => 'Autorizzati',
    initialize: async () => 'PoweredOn',
    startScan: async (onDevice) => { onDevice({ id: 'A', name: 'BLE-LINK', rssi: -60 }); onDevice({ id: 'A', name: 'BLE-LINK', rssi: -55 }); },
    stopScan: async () => {},
    connect: async (id) => ({ id, name: 'BLE-LINK', rssi: -55 }),
    disconnect: async () => { calls.push('disconnect'); },
    onDisconnected: (_, callback) => { disconnected = callback; return () => {}; },
    discover: async () => [{ uuid: DFROBOT_PROFILE.serviceUUID, characteristics: [characteristic] }],
    read: async () => bytes.bytesToBase64(bytes.utf8ToBytes('read')),
    monitor: (_, __, ___, callback) => { rx = callback; return () => calls.push('unsubscribe'); },
    write: async (_, __, ___, value, mode) => calls.push({ value, mode }),
    dispose: async () => calls.push('dispose'),
  };
  return { session: new BleSession(transport), transport, calls, characteristic,
    rx: (value) => rx(value), disconnect: () => disconnected(new Error('link lost')) };
}

test('codecs preserve binary and UTF-8 and reject malformed HEX/Base64', () => {
  const binary = Uint8Array.from({ length: 256 }, (_, i) => i);
  assert.deepEqual(bytes.base64ToBytes(bytes.bytesToBase64(binary)), binary);
  assert.equal(bytes.bytesToUtf8(bytes.utf8ToBytes('caffè 🔑')), 'caffè 🔑');
  assert.equal(bytes.bytesToUtf8(Uint8Array.of(0xff)), '\uFFFD');
  assert.throws(() => bytes.hexToBytes('0aQZ'));
  assert.throws(() => bytes.base64ToBytes('???'));
});
test('serial fragments, multiple frames, overflow recovery and reset', () => {
  const buffer = new SerialBuffer(bytes.hexToBytes('0D0A'), 4);
  assert.equal(buffer.push(bytes.utf8ToBytes('ab\r')).frames.length, 0);
  assert.deepEqual(buffer.push(bytes.utf8ToBytes('\ncd\r\n')).frames.map(bytes.bytesToUtf8), ['ab', 'cd']);
  assert.equal(buffer.push(bytes.utf8ToBytes('toolong')).overflow, 1);
  assert.deepEqual(buffer.push(bytes.utf8ToBytes('\r\nok\r\n')).frames.map(bytes.bytesToUtf8), ['ok']);
  buffer.push(bytes.utf8ToBytes('old')); buffer.reset();
  assert.deepEqual(buffer.push(bytes.utf8ToBytes('new\r\n')).frames.map(bytes.bytesToUtf8), ['new']);
});
test('scan deduplicates, discovery/notifications/read log raw data without creating events', async () => {
  const f = fixture(), p = DFROBOT_PROFILE;
  await f.session.startScan();
  assert.equal(f.session.getSnapshot().devices.length, 1);
  assert.equal(f.session.getSnapshot().devices[0].rssi, -55);
  await f.session.connect('A');
  await f.session.monitor(p.serviceUUID, p.notifyUUID);
  f.rx(bytes.bytesToBase64(bytes.utf8ToBytes('INSERT\n')));
  await f.session.read(p.serviceUUID, p.notifyUUID);
  const exported = JSON.parse(f.session.exportLogs());
  assert.ok(exported.logs.some((item) => item.message === 'RX'));
  assert.match(exported.protocol, /nessun evento hardware inoltrato/);
  assert.equal(f.session.getSnapshot().status, 'connected');
  f.disconnect();
  assert.equal(f.session.getSnapshot().status, 'idle');
  const logsAfterDisconnect = f.session.getSnapshot().logs.length;
  f.rx(bytes.bytesToBase64(bytes.utf8ToBytes('stale\n')));
  assert.equal(f.session.getSnapshot().logs.length, logsAfterDisconnect);
  assert.ok(f.calls.includes('unsubscribe'));
  await f.session.dispose();
});

test('scan keeps the last known name across incomplete advertisements and logs a late name', async () => {
  const f = fixture();
  let found;
  f.transport.startScan = async (onDevice) => { found = onDevice; };
  try {
    await f.session.startScan();
    found({ id: 'temporary-id', name: null, rssi: -55 });
    assert.equal(f.session.getSnapshot().devices[0].name, null);
    found({ id: 'temporary-id', name: 'BLE-Link', rssi: -50 });
    found({ id: 'temporary-id', name: null, rssi: -48 });
    found({ id: 'temporary-id', name: '', rssi: -49 });
    assert.deepEqual(f.session.getSnapshot().devices, [{ id: 'temporary-id', name: 'BLE-Link', rssi: -49 }]);
    const exported = JSON.parse(f.session.exportLogs());
    assert.ok(exported.logs.some((log) => log.message === 'Nome dispositivo aggiornato'
      && JSON.parse(log.details).name === 'BLE-Link'));
    await f.session.stopScan();
    const stopped = f.session.getSnapshot().devices;
    found({ id: 'stale-id', name: 'Old callback', rssi: -20 });
    assert.equal(f.session.getSnapshot().devices, stopped);
    await f.session.startScan();
    assert.deepEqual(f.session.getSnapshot().devices, []);
  } finally { await f.session.dispose(); }
});

test('weak BLE-Link beyond the first 100 devices remains retained, connectable and exported', async () => {
  const f = fixture();
  f.transport.startScan = async (found) => {
    for (let index = 0; index < 125; index++) found({ id: `strong-${index}`, name: null, rssi: -20 });
    found({ id: 'temporary-BLE-Link-id', name: 'BLE-Link', rssi: -110 });
  };
  try {
    await f.session.startScan();
    const snapshot = f.session.getSnapshot();
    assert.equal(snapshot.devices.length, 126);
    assert.equal(snapshot.devices[125].id, 'temporary-BLE-Link-id');
    assert.ok(JSON.parse(f.session.exportLogs()).scan.devices.some(device => device.id === 'temporary-BLE-Link-id'));
    await f.session.connect('temporary-BLE-Link-id');
    assert.equal(f.session.getSnapshot().selectedDevice.id, 'temporary-BLE-Link-id');
  } finally { await f.session.dispose(); }
});

test('raw callback trace preserves unchanged IDs and duplicates, is bounded and resets each scan', async () => {
  const f = fixture();
  let found;
  f.transport.startScan = async (callback) => { found = callback; };
  try {
    await f.session.startScan();
    const rawId = 'Mixed-Case:temporary-ID';
    for (let index = 0; index < 1000; index++) found({ id: rawId, name: null, rssi: -60 - index % 5 });
    const snapshot = f.session.getSnapshot();
    assert.equal(snapshot.devices.length, 1);
    assert.equal(snapshot.scanCallbacks, 1000);
    assert.equal(snapshot.scanTrace.length, 200);
    assert.equal(snapshot.scanTraceDropped, 800);
    assert.equal(snapshot.scanTrace[0].callback, 801);
    assert.ok(snapshot.scanTrace.every(entry => entry.id === rawId && entry.timestamp));
    assert.ok(snapshot.logs.length <= 300);
    const exported = JSON.parse(f.session.exportLogs());
    assert.equal(exported.scan.trace.length, 200);
    assert.equal(exported.scan.traceDropped, 800);
    await f.session.stopScan();
    const previous = found;
    await f.session.startScan();
    previous({ id: 'obsolete', name: null, rssi: -10 });
    assert.equal(f.session.getSnapshot().scanCallbacks, 0);
    assert.deepEqual(f.session.getSnapshot().scanTrace, []);
  } finally { await f.session.dispose(); }
});

test('precise location is requested for scan without changing connection permission requests', async () => {
  const f = fixture(), requested = [];
  f.transport.requestPermissions = async (forScan) => { requested.push(forScan); return 'Autorizzati'; };
  try {
    await f.session.startScan();
    await f.session.connect('A');
    assert.deepEqual(requested, [true, false]);
  } finally { await f.session.dispose(); }
});
test('writes check capabilities and split at ATT 20 bytes, manual reconnect is bounded', async () => {
  const f = fixture(), p = DFROBOT_PROFILE;
  await f.session.connect('A');
  await assert.rejects(f.session.write(p.serviceUUID, p.writeUUID, '01', 'hex', 'withoutResponse'), /non supportata/);
  await f.session.write(p.serviceUUID, p.writeUUID, 'a'.repeat(45), 'utf8', 'withResponse');
  assert.deepEqual(f.calls.filter((item) => item.value).map((item) => bytes.base64ToBytes(item.value).length), [20, 20, 5]);
  await f.session.disconnect();
  let attempts = 0;
  f.transport.connect = async () => { attempts++; throw new Error('unavailable'); };
  await assert.rejects(f.session.reconnect(), /unavailable/);
  assert.equal(attempts, 3);
  assert.equal(f.session.getSnapshot().status, 'idle');
  await f.session.dispose();
});
test('manual cancellation discards a late connection and stale notifications', async () => {
  const f = fixture();
  let finish;
  f.transport.connect = () => new Promise((resolve) => { finish = resolve; });
  const connect = f.session.connect('A');
  while (!finish) await new Promise((resolve) => setImmediate(resolve));
  await f.session.disconnect();
  finish({ id: 'A', name: 'late', rssi: null });
  await connect;
  assert.equal(f.session.getSnapshot().status, 'idle');
  assert.equal(f.session.getSnapshot().services.length, 0);
  assert.ok(f.calls.filter((call) => call === 'disconnect').length >= 2);
  await f.session.dispose();
});
test('permission failure prevents native connection; background cleanup is explicit', async () => {
  const f = fixture();
  let connects = 0;
  f.transport.requestPermissions = async () => { throw new Error('denied'); };
  f.transport.connect = async () => { connects++; };
  await assert.rejects(f.session.connect('A'), /denied/);
  assert.equal(connects, 0);
  assert.equal(f.session.getSnapshot().status, 'idle');
  await f.session.dispose();
});

test('concurrent background/manual suspension shares one native disconnect and blocks new operations', async () => {
  const f = fixture();
  await f.session.connect('A');
  let cancels = 0;
  const finishes = [];
  f.transport.disconnect = () => { cancels++; return new Promise((resolve) => { finishes.push(resolve); }); };
  const first = f.session.suspend(), second = f.session.suspend();
  while (!finishes.length) await new Promise((resolve) => setImmediate(resolve));
  try { assert.equal(cancels, 1); }
  finally { finishes.forEach((finish) => finish()); }
  await Promise.all([first, second]);
  f.transport.disconnect = async () => {};
  let finishStop;
  f.transport.stopScan = () => new Promise((resolve) => { finishStop = resolve; });
  const stopping = f.session.suspend();
  while (!finishStop) await new Promise((resolve) => setImmediate(resolve));
  try { await assert.rejects(f.session.startScan(), /disconnessione/); }
  finally { finishStop(); await stopping; f.transport.stopScan = async () => {}; await f.session.dispose(); }
});

test('failed scan stop restores idle and failed monitor setup leaves no active monitor', async () => {
  const f = fixture();
  await f.session.startScan();
  f.transport.stopScan = async () => { throw new Error('stop failed'); };
  try { await assert.rejects(f.session.stopScan(), /stop failed/); assert.equal(f.session.getSnapshot().status, 'idle'); }
  finally { f.transport.stopScan = async () => {}; await f.session.stopScan(); }
  await f.session.connect('A');
  f.transport.monitor = () => { throw new Error('monitor failed'); };
  try {
    await assert.rejects(f.session.monitor(DFROBOT_PROFILE.serviceUUID, DFROBOT_PROFILE.notifyUUID), /monitor failed/);
    assert.equal(f.session.getSnapshot().monitored, null);
  } finally { await f.session.dispose(); }
});

test('disposing blocks new operations immediately and native destruction is idempotent', async () => {
  const f = fixture();
  let finishStop;
  f.transport.stopScan = () => new Promise((resolve) => { finishStop = resolve; });
  const first = f.session.dispose();
  while (!finishStop) await new Promise((resolve) => setImmediate(resolve));
  try { await assert.rejects(f.session.startScan(), /chiusa/); }
  finally { finishStop(); f.transport.stopScan = async () => {}; await first; }
  await f.session.dispose();
  assert.equal(f.calls.filter((call) => call === 'dispose').length, 1);
});
