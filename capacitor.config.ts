import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.zsgbl8510.sandboxrpg",
  appName: "Aventura Sem Sol",
  webDir: "dist/public",
  backgroundColor: "#0a0a0f",
  server: {
    url: "https://rpg--zsgbl8510.replit.app",
    androidScheme: "https",
    cleartext: false,
  },
  android: {
    allowMixedContent: false,
    webContentsDebuggingEnabled: false,
  },
};

export default config;
