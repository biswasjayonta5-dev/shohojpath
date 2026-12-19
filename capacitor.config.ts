import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "app.shohojpath.ssc",
  appName: "ShohojPath",
  webDir: "public",
  server: {
    url: "https://shohojpath.vercel.app",
    cleartext: false,
  },
  android: {
    backgroundColor: "#176B45",
  },
};

export default config;
