/**
 * Expo config plugin: persist the local Android Gradle settings that
 * `expo prebuild` regenerates from the default template.
 *
 * Required on this Windows machine:
 *  - JDK 17 pinning (AGP 9 requires JDK 17; no toolchain auto-download)
 *  - UTF-8 file encoding for Kotlin/Java sources on Windows
 *  - Serialized workers to keep the Skia native build from exhausting RAM
 *  - Bounded Kotlin daemon heap
 */
const fs = require('fs');
const { withGradleProperties } = require('expo/config-plugins');

const DEFAULT_JAVA_HOME = 'D:/Java/jdk-17';

function setGradleProperty(modResults, key, value) {
  const existing = modResults.find(
    (item) => item.type === 'property' && item.key === key
  );
  if (existing) {
    existing.value = value;
  } else {
    modResults.push({ type: 'property', key, value });
  }
}

module.exports = function withAndroidGradleProperties(config) {
  return withGradleProperties(config, (cfg) => {
    const props = cfg.modResults;
    setGradleProperty(
      props,
      'org.gradle.jvmargs',
      '-Xmx2048m -XX:MaxMetaspaceSize=512m -Dfile.encoding=UTF-8'
    );
    setGradleProperty(props, 'org.gradle.parallel', 'false');
    setGradleProperty(props, 'org.gradle.workers.max', '1');
    setGradleProperty(props, 'kotlin.daemon.jvmargs', '-Xmx1024m');

    const javaHome = process.env.PAOS_JAVA_HOME || DEFAULT_JAVA_HOME;
    if (fs.existsSync(javaHome)) {
      setGradleProperty(props, 'org.gradle.java.home', javaHome);
      setGradleProperty(props, 'org.gradle.java.installations.paths', javaHome);
    }
    setGradleProperty(props, 'org.gradle.java.installations.auto-download', 'false');
    return cfg;
  });
};

module.exports.setGradleProperty = setGradleProperty;
