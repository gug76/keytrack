const { test, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');

// Exercise the actual TypeScript modules without adding a test framework.
require.extensions['.ts'] = (module, filename) => {
  const code = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS },
  }).outputText;
  module._compile(code, filename);
};
process.env.EXPO_PUBLIC_API_URL = 'http://demo.test/api/';
const { loadDemoDevice, postKeyEvent } = require('../src/api/devices.ts');
const { createSimulatorEvent } = require('../src/simulator/keySimulator.ts');
const originalFetch = global.fetch;
afterEach(() => { global.fetch = originalFetch; });

const device = {
  id: 1, name: 'KeyTrack Demo', hardware_id: 'KT-DEMO-001',
  current_key_count: 4, battery_level: 82, is_connected: true, last_seen_at: null,
};
const event = {
  sequence_id: 6, type: 'INSERT', resulting_count: 4,
  occurred_at: '2026-10-05T10:00:00Z',
};
const json = (data) => new Response(JSON.stringify({ data }), {
  status: 200, headers: { 'Content-Type': 'application/json' },
});

test('loads the demo device and real history from the configured API', async () => {
  const calls = [];
  global.fetch = async (url, options) => {
    calls.push([url, options.method]);
    return url.endsWith('/devices') ? json([{ ...device, id: 2, hardware_id: 'OTHER' }, device])
      : json([{ ...event, sequence_id: 5 }, event]);
  };
  const snapshot = await loadDemoDevice();
  assert.deepEqual(calls, [['http://demo.test/api/devices', 'GET'], ['http://demo.test/api/devices/1/events', 'GET']]);
  assert.equal(snapshot.device.current_key_count, 4);
  assert.equal(snapshot.events[0].sequence_id, 6);
});

test('builds a proposal without changing confirmed state and returns server confirmation', async () => {
  const proposal = createSimulatorEvent(device, [event], 'INSERT', event.occurred_at);
  assert.equal(proposal.sequence_id, 7);
  assert.equal(proposal.resulting_count, 5);
  assert.equal(device.current_key_count, 4);
  global.fetch = async (url, options) => {
    assert.equal(url, 'http://demo.test/api/devices/1/events');
    assert.equal(options.method, 'POST');
    assert.deepEqual(JSON.parse(options.body), proposal);
    assert.equal(options.headers.Accept, 'application/json');
    assert.ok(options.signal instanceof AbortSignal);
    return json({ device: { ...device, current_key_count: 5 }, event: proposal, duplicate: false });
  };
  const confirmed = await postKeyEvent(device.id, proposal);
  assert.equal(confirmed.device.current_key_count, 5);
  assert.equal(device.current_key_count, 4);
});

test('blocks REMOVE at zero and derives sequence from all events', () => {
  assert.throws(() => createSimulatorEvent({ ...device, current_key_count: 0 }, [], 'REMOVE', event.occurred_at));
  const removal = createSimulatorEvent({ ...device, current_key_count: 1 }, [event], 'REMOVE', event.occurred_at);
  assert.equal(removal.resulting_count, 0);
  assert.equal(removal.sequence_id, 7);
});

test('unreachable Laravel rejects GET and POST without changing confirmed count', async () => {
  global.fetch = async () => { throw new TypeError('Network request failed'); };
  await assert.rejects(loadDemoDevice(), /Impossibile raggiungere Laravel/);
  await assert.rejects(postKeyEvent(1, event), /Impossibile raggiungere Laravel/);
  assert.equal(device.current_key_count, 4);
});

test('handles conflicts, validation errors and unavailable backend', async () => {
  for (const status of [409, 422, 500]) {
    global.fetch = async () => new Response('{}', { status });
    await assert.rejects(postKeyEvent(1, event), /ricarica/i);
  }
});

test('missing demo and invalid server responses remain errors', async () => {
  global.fetch = async () => json([]);
  await assert.rejects(loadDemoDevice(), /non trovato/);
  global.fetch = async () => new Response('<html>Unavailable</html>');
  await assert.rejects(loadDemoDevice(), /non leggibile/);
  global.fetch = async () => new Response('{}');
  await assert.rejects(loadDemoDevice(), /non valida/);
});
