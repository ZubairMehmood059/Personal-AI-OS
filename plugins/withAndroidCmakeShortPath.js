/**
 * Expo config plugin: keep the Windows CMake short-path workaround in
 * android/build.gradle after `expo prebuild` regenerates the native project.
 *
 * Why: on Windows, module .cxx build dirs under node_modules exceed the
 * 260-char MAX_PATH limit and Ninja fails. Redirecting CMake staging to a
 * short per-repository path fixes it, but a manual edit is wiped by prebuild.
 */
const { withProjectBuildGradle } = require('expo/config-plugins');

const MARKER = 'Shorten CMake .cxx staging path';

const SNIPPET = `// Shorten CMake .cxx staging path on Windows to avoid Ninja 260-char MAX_PATH failures.
// Injected by plugins/withAndroidCmakeShortPath.js so it survives \`expo prebuild\`.
if (System.getProperty('os.name', '').toLowerCase(java.util.Locale.ROOT).contains('windows')) {
  def projectRootPath = rootProject.rootDir.toPath().toAbsolutePath().normalize()
  def driveRoot = projectRootPath.root
  if (driveRoot != null) {
    // Scope staging per checkout so two clones on the same drive never share
    // (and corrupt) each other's CMake cache. Override with -Ppaos.cmakeStagingRoot=<dir>.
    def rootKey = projectRootPath.toString().toLowerCase(java.util.Locale.ROOT)
    def rootHash = java.security.MessageDigest.getInstance('SHA-256')
        .digest(rootKey.getBytes('UTF-8'))
        .collect { String.format('%02x', it & 0xff) }
        .join()
        .substring(0, 8)
    def configuredRoot = findProperty('paos.cmakeStagingRoot')
    def shortCxxRoot = configuredRoot ? file(configuredRoot) : new File(driveRoot.toFile(), "b/paos-cxx/\${rootHash}")
    if (shortCxxRoot.mkdirs() || shortCxxRoot.isDirectory()) {
      gradle.beforeProject { proj ->
        def applyShortCxx = { ext ->
          if (ext.externalNativeBuild?.cmake?.path != null) {
            ext.externalNativeBuild.cmake.buildStagingDirectory = new File(shortCxxRoot, proj.name)
          }
        }
        proj.pluginManager.withPlugin('com.android.library') {
          proj.androidComponents.finalizeDsl { ext -> applyShortCxx(ext) }
        }
        proj.pluginManager.withPlugin('com.android.application') {
          proj.androidComponents.finalizeDsl { ext -> applyShortCxx(ext) }
        }
      }
    } else {
      logger.warn("[cmake-short-path] Cannot use staging dir \${shortCxxRoot}; falling back to default .cxx paths.")
    }
  }
}`;

/**
 * Append the workaround once. Idempotent: prebuild without --clean reuses
 * android/ and must not duplicate the block.
 */
function addCmakeShortPath(contents) {
  if (contents.includes(MARKER)) {
    return contents;
  }
  return `${contents.replace(/\s*$/, '')}\n\n${SNIPPET}\n`;
}

module.exports = function withAndroidCmakeShortPath(config) {
  return withProjectBuildGradle(config, (cfg) => {
    if (cfg.modResults.language !== 'groovy') {
      throw new Error(
        'withAndroidCmakeShortPath only supports Groovy android/build.gradle'
      );
    }
    cfg.modResults.contents = addCmakeShortPath(cfg.modResults.contents);
    return cfg;
  });
};

module.exports.addCmakeShortPath = addCmakeShortPath;
module.exports.MARKER = MARKER;
module.exports.SNIPPET = SNIPPET;
