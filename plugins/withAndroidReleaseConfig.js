/**
 * Expo config plugin: keep release signing and release environment validation
 * in the generated Android project after `expo prebuild` regenerates it.
 *
 * Security rules enforced for release tasks:
 *  - Release signing must use a real release keystore, never debug.keystore.
 *  - Signing credentials come from untracked signing/android/keystore.properties
 *    or PAOS_ANDROID_RELEASE_* environment variables.
 *  - EXPO_PUBLIC_API_BASE_URL is optional at build time (runtime backend URL
 *    configuration is supported). If provided, it must be HTTPS and must not
 *    point at localhost/emulator addresses.
 *  - EXPO_PUBLIC_AUTH_MODE=mock is rejected for release builds.
 */
const { withAppBuildGradle } = require('expo/config-plugins');

const MARKER = 'PAOS_RELEASE_SIGNING_CONFIG';

const CONFIG_SNIPPET = `// ${MARKER}
// Managed by plugins/withAndroidReleaseConfig.js. Do not edit generated android/ files.
def paosReleaseKeystorePropertiesFile = new File(
    System.getenv('PAOS_RELEASE_KEYSTORE_PROPERTIES')?.trim() ?: new File(rootProject.projectDir.parentFile, 'signing/android/keystore.properties').absolutePath
)
def paosReleaseKeystoreProps = new java.util.Properties()
if (paosReleaseKeystorePropertiesFile.isFile()) {
    paosReleaseKeystorePropertiesFile.withInputStream { stream -> paosReleaseKeystoreProps.load(stream) }
}
def paosReleaseValue = { String envName, String propertyName ->
    def fromEnv = System.getenv(envName)
    if (fromEnv != null && fromEnv.trim()) return fromEnv.trim()
    return (paosReleaseKeystoreProps.getProperty(propertyName) ?: '').trim()
}
def paosReleaseStoreFilePath = paosReleaseValue('PAOS_ANDROID_RELEASE_STORE_FILE', 'storeFile')
def paosReleaseStoreFile = paosReleaseStoreFilePath ? new File(paosReleaseStoreFilePath) : null
if (paosReleaseStoreFile != null && !paosReleaseStoreFile.isAbsolute()) {
    paosReleaseStoreFile = new File(rootProject.projectDir.parentFile, paosReleaseStoreFilePath)
}
def paosReleaseStorePassword = paosReleaseValue('PAOS_ANDROID_RELEASE_STORE_PASSWORD', 'storePassword')
def paosReleaseKeyAlias = paosReleaseValue('PAOS_ANDROID_RELEASE_KEY_ALIAS', 'keyAlias')
def paosReleaseKeyPassword = paosReleaseValue('PAOS_ANDROID_RELEASE_KEY_PASSWORD', 'keyPassword')
def paosReleaseSigningErrors = []
if (paosReleaseStoreFile == null || !paosReleaseStoreFile.isFile()) {
    paosReleaseSigningErrors << 'release keystore file is missing (configure signing/android/keystore.properties or PAOS_ANDROID_RELEASE_STORE_FILE)'
}
if (!paosReleaseStorePassword) paosReleaseSigningErrors << 'release keystore storePassword is missing (storePassword or PAOS_ANDROID_RELEASE_STORE_PASSWORD)'
if (!paosReleaseKeyAlias) paosReleaseSigningErrors << 'release keyAlias is missing (keyAlias or PAOS_ANDROID_RELEASE_KEY_ALIAS)'
if (!paosReleaseKeyPassword) paosReleaseSigningErrors << 'release keyPassword is missing (keyPassword or PAOS_ANDROID_RELEASE_KEY_PASSWORD)'
def paosReleaseSigningReady = paosReleaseSigningErrors.isEmpty()
def paosReleaseHostIsForbidden = { String host ->
    if (!host) return false
    def normalized = host.toLowerCase(java.util.Locale.ROOT)
    return normalized in ['localhost', '127.0.0.1', '0.0.0.0', '10.0.2.2', '::1', '[::1]']
}
def paosReleaseValidate = {
    def errors = []
    errors.addAll(paosReleaseSigningErrors)
    if ((System.getenv('EXPO_PUBLIC_AUTH_MODE') ?: '').trim().equalsIgnoreCase('mock')) {
        errors << 'EXPO_PUBLIC_AUTH_MODE=mock is not allowed for release builds'
    }
    def apiBaseUrl = (System.getenv('EXPO_PUBLIC_API_BASE_URL') ?: '').trim()
    if (apiBaseUrl) {
        try {
            def uri = new java.net.URI(apiBaseUrl)
            if (uri.scheme == null || !uri.scheme.equalsIgnoreCase('https')) {
                errors << 'EXPO_PUBLIC_API_BASE_URL must use https:// for release builds'
            } else if (!uri.host || paosReleaseHostIsForbidden(uri.host)) {
                errors << 'EXPO_PUBLIC_API_BASE_URL must target a reachable non-loopback production host'
            }
        } catch (Exception ignored) {
            errors << 'EXPO_PUBLIC_API_BASE_URL is not a valid absolute URL'
        }
    }
    // Missing EXPO_PUBLIC_API_BASE_URL is allowed: the app supports secure runtime backend URL configuration.
    if (!errors.isEmpty()) {
        throw new GradleException('Release configuration is invalid:\\n - ' + errors.join('\\n - '))
    }
}`;

const SIGNING_CONFIGS_ANCHOR = `    signingConfigs {
        debug {
            storeFile file('debug.keystore')
            storePassword 'android'
            keyAlias 'androiddebugkey'
            keyPassword 'android'
        }
    }`;

const RELEASE_SIGNING_ANCHOR = `        release {
            // Caution! In production, you need to generate your own keystore file.
            // see https://reactnative.dev/docs/signed-apk-android.
            signingConfig signingConfigs.debug`;

const ANDROID_BLOCK_ANCHOR = '\nandroid {\n    ndkVersion rootProject.ext.ndkVersion';

const TASK_GRAPH_SNIPPET = `gradle.taskGraph.whenReady { graph ->
    def releaseRequested = graph.allTasks.any { task ->
        task.name ==~ /(?i)^(assemble|bundle|package|install).*release$/
    }
    if (releaseRequested) {
        paosReleaseValidate()
    }
}`;

function applyReleaseConfig(contents) {
  if (contents.includes(MARKER)) {
    return contents;
  }

  if (!contents.includes(SIGNING_CONFIGS_ANCHOR)) {
    throw new Error(
      'withAndroidReleaseConfig could not find the signingConfigs block in android/app/build.gradle'
    );
  }
  if (!contents.includes(RELEASE_SIGNING_ANCHOR)) {
    throw new Error(
      'withAndroidReleaseConfig could not find the release signingConfig line in android/app/build.gradle'
    );
  }
  const androidBlockIndex = contents.indexOf(ANDROID_BLOCK_ANCHOR);
  if (androidBlockIndex === -1) {
    throw new Error(
      'withAndroidReleaseConfig could not find the android block in android/app/build.gradle'
    );
  }

  contents = contents.replace(
    SIGNING_CONFIGS_ANCHOR,
    `${SIGNING_CONFIGS_ANCHOR.slice(0, -('    }'.length))}
        if (paosReleaseSigningReady) {
            release {
                storeFile paosReleaseStoreFile
                storePassword paosReleaseStorePassword
                keyAlias paosReleaseKeyAlias
                keyPassword paosReleaseKeyPassword
            }
        }
    }`
  );

  contents = contents.replace(
    RELEASE_SIGNING_ANCHOR,
    `        release {
            // Release signing is injected from untracked credentials by
            // plugins/withAndroidReleaseConfig.js. Debug signing is never used.
            if (paosReleaseSigningReady) {
                signingConfig signingConfigs.release
            }`
  );

  const refreshedAndroidIndex = contents.indexOf(ANDROID_BLOCK_ANCHOR);
  contents = `${contents.slice(0, refreshedAndroidIndex)}\n${CONFIG_SNIPPET}\n${contents.slice(refreshedAndroidIndex + 1)}`;

  return `${contents.replace(/\s*$/, '')}\n\n${TASK_GRAPH_SNIPPET}\n`;
}

module.exports = function withAndroidReleaseConfig(config) {
  return withAppBuildGradle(config, (cfg) => {
    if (cfg.modResults.language !== 'groovy') {
      throw new Error(
        'withAndroidReleaseConfig only supports Groovy android/app/build.gradle'
      );
    }
    cfg.modResults.contents = applyReleaseConfig(cfg.modResults.contents);
    return cfg;
  });
};

module.exports.MARKER = MARKER;
module.exports.applyReleaseConfig = applyReleaseConfig;
