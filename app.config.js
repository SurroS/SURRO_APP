// Dynamic Expo config for single-branch staging/production
// Switch via APP_ENV env var: APP_ENV=staging -> staging config, otherwise production

const IS_STAGING = process.env.APP_ENV === 'staging';

// Fallback backend URL when neither extra nor EXPO_PUBLIC_API_URL is set
const FALLBACK_API_URL = 'https://surroserver-production.up.railway.app/api/v1';

// Resolved API base URL - same for both envs for now, configurable via EXPO_PUBLIC_API_URL
const API_BASE_URL = process.env.EXPO_PUBLIC_API_URL || FALLBACK_API_URL;

// Production identifiers (current live app)
const PROD = {
  name: 'Surro',
  slug: 'surro',
  bundleIdentifier: 'com.surrosantara.mobile',
  package: 'com.surrosantara.mobile',
  projectId: '14e7d0ff-8bf2-46de-88f0-fd3bf12debda',
};

// Staging identifiers - distinct bundle ID/package + Expo project
const STAGING = {
  name: 'Surro Staging',
  slug: 'surro-staging',
  bundleIdentifier: 'com.surrosantara.mobile.staging',
  package: 'com.surrosantara.mobile.staging',
  projectId: '0fd38432-6af4-40b8-bbf2-c0fac7215ad3',
};

const ACTIVE = IS_STAGING ? STAGING : PROD;

module.exports = {
  expo: {
    name: ACTIVE.name,
    slug: ACTIVE.slug,
    version: '1.0.1',
    orientation: 'portrait',
    icon: './assets/images/icon1.png',
    splash: {
      image: './assets/images/adaptive-icon.png',
      resizeMode: 'contain',
      backgroundColor: '#0E0E55',
    },
    scheme: 'surro',
    userInterfaceStyle: 'automatic',
    newArchEnabled: true,
    ios: {
      supportsTablet: true,
      bundleIdentifier: ACTIVE.bundleIdentifier,
      usesAppleSignIn: true,
      associatedDomains: ['applinks:surro.app', 'applinks:surrosantara.com'],
      infoPlist: {
        NSAppTransportSecurity: {
          NSExceptionDomains: {
            localhost: { NSIncludesSubdomains: true },
            '10.0.2.2': { NSIncludesSubdomains: true },
          },
        },
        NSFaceIDUsageDescription: 'Sign in with Apple requires FaceID to confirm your identity.',
      },
    },
    android: {
      package: ACTIVE.package,
      googleServicesFile: './google-services.json',
      // Referral universal links: https://surrosantara.com/invite/<code>
      intentFilters: [
        {
          action: 'VIEW',
          autoVerify: true,
          data: [
            { scheme: 'https', host: 'surrosantara.com', pathPrefix: '/invite' },
            { scheme: 'https', host: 'surro.app', pathPrefix: '/invite' },
          ],
          category: ['BROWSABLE', 'DEFAULT'],
        },
      ],
      permissions: [
        'android.permission.USE_BIOMETRIC',
        'android.permission.USE_FINGERPRINT',
        'android.permission.RECORD_AUDIO',
        'android.permission.INTERNET',
        'android.permission.READ_CONTACTS',
        'android.permission.WRITE_CONTACTS',
        'android.permission.READ_EXTERNAL_STORAGE',
        'android.permission.WRITE_EXTERNAL_STORAGE',
      ],
    },
    plugins: [
      [
        'expo-build-properties',
        {
          ios: { newArchEnabled: true },
          android: { newArchEnabled: true, enableProguardInReleaseBuilds: false },
        },
      ],
      'expo-router',
      'expo-font',
      [
        '@react-native-google-signin/google-signin',
        { iosUrlScheme: 'com.googleusercontent.apps.321354387399-u4qsn500nvnj8738hnr3imnpp7rkg7t4' },
      ],
      'expo-secure-store',
      ['expo-local-authentication', { faceIDPermission: 'Allow Surro to use Face ID.' }],
      ['expo-image-picker', { photosPermission: 'Allow Surro to access your photos', cameraPermission: 'Allow Surro to access your camera' }],
      ['expo-contacts', { contactsPermission: 'Allow Surro to access your contacts.' }],
      ['expo-document-picker', { iCloudContainerEnvironment: 'Production' }],
      ['expo-notifications', { androidMode: 'production', androidCollapsedTitle: 'Surro' }],
    ],
    extra: {
      eas: {
        projectId: ACTIVE.projectId,
      },
      router: {},
      // Canonical API base URL - used as Constants.expoConfig.extra.apiBaseUrl at runtime
      apiBaseUrl: API_BASE_URL,
      // Mirror env for runtime checks (e.g. storage layer)
      appEnv: process.env.APP_ENV || (IS_STAGING ? 'staging' : 'production'),
    },
    updates: {
      // Separate OTA channel per environment via projectId
      url: `https://u.expo.dev/${ACTIVE.projectId}`,
    },
    runtimeVersion: {
      policy: 'appVersion',
    },
  },
};
