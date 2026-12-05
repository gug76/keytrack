const { withAndroidManifest } = require('expo/config-plugins');

// Opt-in only for testing the existing Laravel API over HTTP on a trusted LAN.
// Use KEYTRACK_ALLOW_HTTP_API=true at prebuild/build time; production defaults to HTTPS.
module.exports = (config) => withAndroidManifest(config, (result) => {
  const application = result.modResults.manifest.application?.[0];
  if (application) application.$['android:usesCleartextTraffic'] = process.env.KEYTRACK_ALLOW_HTTP_API === 'true' ? 'true' : 'false';
  return result;
});
