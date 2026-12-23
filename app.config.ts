import { ExpoConfig, ConfigContext } from 'expo/config';

const BRAND_NAVY = '#091D35';

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: 'Personal AI OS',
  slug: 'personal-ai-os',
  version: '0.1.0',
  orientation: 'portrait',
  userInterfaceStyle: 'automatic',
  scheme: 'personalaios',
  icon: './assets/icon.png',
  plugins: [
    'expo-router',
    'expo-font',
    './plugins/withAndroidCmakeShortPath',
    './plugins/withAndroidGradleProperties',
    [
      'expo-splash-screen',
      {
        backgroundColor: BRAND_NAVY,
        image: './assets/icon.png',
        imageWidth: 220,
        resizeMode: 'contain',
        dark: {
          image: './assets/icon.png',
          backgroundColor: BRAND_NAVY,
        },
      },
    ],
  ],
  android: {
    package: 'com.aistudio.personalaios.vxkmpq',
    permissions: ['INTERNET'],
    allowBackup: false,
    adaptiveIcon: {
      foregroundImage: './assets/adaptive-icon.png',
      backgroundColor: BRAND_NAVY,
    },
  },
  web: {
    favicon: './assets/icon.png',
  },
});
