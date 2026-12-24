/**
 * Expo config plugin: remove optional permissions that Expo's Android
 * manifest template or dependency manifests add, but Personal AI OS does not
 * need. Uses manifest-merger `tools:node="remove"` markers so transitive
 * library manifests cannot re-add them.
 *
 * - SYSTEM_ALERT_WINDOW is unnecessary for this app and sensitive in release.
 * - READ/WRITE_EXTERNAL_STORAGE are not required: workspace upload uses the
 *   system document picker (SAF) and download/share uses app cache/content URIs.
 */
const { withAndroidManifest } = require('expo/config-plugins');

const REPO_NAMESPACE = 'http://schemas.android.com/tools';
const REMOVED_PERMISSIONS = [
  'android.permission.SYSTEM_ALERT_WINDOW',
  'android.permission.READ_EXTERNAL_STORAGE',
  'android.permission.WRITE_EXTERNAL_STORAGE',
];

function removePermissions(androidManifest) {
  const manifest = androidManifest.manifest;
  manifest.$ = manifest.$ || {};
  if (!manifest.$['xmlns:tools']) {
    manifest.$['xmlns:tools'] = REPO_NAMESPACE;
  }

  const permissions = Array.isArray(manifest['uses-permission'])
    ? manifest['uses-permission']
    : [];
  const kept = permissions.filter(
    (permission) => !REMOVED_PERMISSIONS.includes(permission?.$?.['android:name'])
  );
  const removals = REMOVED_PERMISSIONS.map((name) => ({
    $: {
      'android:name': name,
      'tools:node': 'remove',
    },
  }));

  manifest['uses-permission'] = [...kept, ...removals].sort((a, b) =>
    (a?.$?.['android:name'] || '').localeCompare(b?.$?.['android:name'] || '')
  );
  return androidManifest;
}

module.exports = function withAndroidPermissions(config) {
  return withAndroidManifest(config, (cfg) => {
    cfg.modResults = removePermissions(cfg.modResults);
    return cfg;
  });
};

module.exports.REMOVED_PERMISSIONS = REMOVED_PERMISSIONS;
module.exports.removePermissions = removePermissions;
