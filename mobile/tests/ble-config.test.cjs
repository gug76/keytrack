const { test } = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');
const app = require('../app.json').expo;
const originalLoad = Module._load;
Module._load = function (name, ...args) {
  if (name === 'expo/config-plugins') return { withAndroidManifest: (config, action) => action(config) };
  return originalLoad.call(this, name, ...args);
};
const completeScan = require('../plugins/withCompleteBleScan.js');
Module._load = originalLoad;

test('complete scan config removes old native filtering flags and location SDK caps idempotently', () => {
  const blePlugin = app.plugins.find(plugin => Array.isArray(plugin) && plugin[0] === 'react-native-ble-plx');
  assert.equal(blePlugin[1].neverForLocation, false);
  assert.ok(app.plugins.includes('./plugins/withCompleteBleScan'));
  const manifest = {
    'uses-permission': [
      { $: { 'android:name': 'android.permission.BLUETOOTH_SCAN', 'android:usesPermissionFlags': 'neverForLocation' } },
      { $: { 'android:name': 'android.permission.BLUETOOTH', 'android:maxSdkVersion': '30' } },
      { $: { 'android:name': 'android.permission.ACCESS_FINE_LOCATION', 'android:maxSdkVersion': '30' } },
    ],
    'uses-permission-sdk-23': [
      { $: { 'android:name': 'android.permission.ACCESS_COARSE_LOCATION', 'android:maxSdkVersion': '30' } },
    ],
  };
  const config = { modResults: { manifest } };
  completeScan(config);
  assert.equal(manifest['uses-permission'][0].$['android:usesPermissionFlags'], undefined);
  assert.equal(manifest['uses-permission'][1].$['android:maxSdkVersion'], '30');
  assert.equal(manifest['uses-permission'][2].$['android:maxSdkVersion'], undefined);
  assert.equal(manifest['uses-permission-sdk-23'][0].$['android:maxSdkVersion'], undefined);
  const once = JSON.stringify(manifest);
  completeScan(config);
  assert.equal(JSON.stringify(manifest), once);
});
