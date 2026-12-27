import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.gympulse.manager',
  appName: 'GymPulse',
  webDir: 'dist',
  android: {
    allowMixedContent: true,
  },
};

export default config;

