const { withAndroidManifest } = require('expo/config-plugins');

// The BLE plugin adds permissions but doesn't remove old flags/maxSdk on an existing manifest.
// Keep foreground scan permissions consistent after switching off neverForLocation.
module.exports = (config) => withAndroidManifest(config, (result) => {
  const manifest = result.modResults.manifest;
  manifest.$ ??= {};
  manifest.$['xmlns:tools'] = 'http://schemas.android.com/tools';
  const isScan = (permission) => permission.$['android:name'] === 'android.permission.BLUETOOTH_SCAN';
  const permissions = manifest['uses-permission'] ?? [];
  const sdkPermissions = manifest['uses-permission-sdk-23'] ?? [];
  const scan = permissions.find(isScan) ?? sdkPermissions.find(isScan)
    ?? { $: { 'android:name': 'android.permission.BLUETOOTH_SCAN' } };
  // This mod can run before the BLE mod. Create SCAN now so its later permission helper
  // preserves our merger rule; normalize only SCAN to one ordinary declaration.
  const scanIndex = Math.max(0, permissions.findIndex(isScan));
  manifest['uses-permission'] = permissions.filter((permission) => !isScan(permission));
  manifest['uses-permission'].splice(scanIndex, 0, scan);
  if (manifest['uses-permission-sdk-23']) {
    manifest['uses-permission-sdk-23'] = sdkPermissions.filter((permission) => !isScan(permission));
  }
  for (const group of ['uses-permission', 'uses-permission-sdk-23']) {
    for (const permission of result.modResults.manifest[group] ?? []) {
      const attributes = permission.$;
      if (attributes['android:name'] === 'android.permission.BLUETOOTH_SCAN') {
        const flags = (attributes['android:usesPermissionFlags'] ?? '').split('|')
          .filter((flag) => flag !== 'neverForLocation').join('|');
        if (flags) attributes['android:usesPermissionFlags'] = flags;
        else delete attributes['android:usesPermissionFlags'];
        // Remove inherited flags too: deleting only the local attribute lets library manifests restore it.
        const removed = new Set((attributes['tools:remove'] ?? '').split(',').map((item) => item.trim()).filter(Boolean));
        removed.add('android:usesPermissionFlags');
        attributes['tools:remove'] = [...removed].join(',');
      }
      if (['android.permission.ACCESS_COARSE_LOCATION', 'android.permission.ACCESS_FINE_LOCATION']
        .includes(attributes['android:name'])) delete attributes['android:maxSdkVersion'];
    }
  }
  return result;
});
