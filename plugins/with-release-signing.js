// Signs Android release builds with the app's own key instead of the debug key, so every
// new APK installs over the old one and keeps the player's data.
//
// The key itself never goes into the repo. Gradle reads these from
// ~/.gradle/gradle.properties on the machine that builds the APK:
//   UNO_UPLOAD_STORE_FILE, UNO_UPLOAD_KEY_ALIAS, UNO_UPLOAD_STORE_PASSWORD, UNO_UPLOAD_KEY_PASSWORD
// Without them, release builds fall back to the debug key.
const { withAppBuildGradle } = require('expo/config-plugins');

const RELEASE_CONFIG = `
        release {
            if (project.hasProperty('UNO_UPLOAD_STORE_FILE')) {
                storeFile file(UNO_UPLOAD_STORE_FILE)
                storePassword UNO_UPLOAD_STORE_PASSWORD
                keyAlias UNO_UPLOAD_KEY_ALIAS
                keyPassword UNO_UPLOAD_KEY_PASSWORD
            }
        }`;

module.exports = function withReleaseSigning(config) {
  return withAppBuildGradle(config, (cfg) => {
    let gradle = cfg.modResults.contents;
    if (gradle.includes('UNO_UPLOAD_STORE_FILE')) return cfg;

    // Add a release signing config next to the debug one.
    gradle = gradle.replace(/signingConfigs\s*\{/, (m) => `${m}${RELEASE_CONFIG}`);

    // Use it for release builds when the key is available.
    gradle = gradle.replace(
      /(buildTypes\s*\{[\s\S]*?release\s*\{[\s\S]*?)signingConfig\s+signingConfigs\.debug/,
      `$1signingConfig project.hasProperty('UNO_UPLOAD_STORE_FILE') ? signingConfigs.release : signingConfigs.debug`,
    );
    cfg.modResults.contents = gradle;
    return cfg;
  });
};
