import type { ExpoConfig, ConfigContext } from "expo/config";

/** Path prefix the web build is served from ("" = domain root, "/mobile" = https://…/mobile/); set with EXPO_WEB_BASE_PATH. */
const webBasePath = (process.env.EXPO_WEB_BASE_PATH ?? "").trim().replace(/\/+$/, "");

/** Gateway the Android/iOS app talks to; it is given per build (tools/build-android.mjs). */
const gatewayUrl = (process.env.EXPO_PUBLIC_GATEWAY_URL ?? "").trim();

/** The other addresses the app tries when the gateway does not answer (src/api/http.ts). */
const failoverUrls = [process.env.EXPO_PUBLIC_ERP_PRIMARY_URL, process.env.EXPO_PUBLIC_ERP_FALLBACK_IP_URL].map((value) => (value ?? "").trim());

/** Android refuses a plain http:// address unless the app allows cleartext traffic. */
const cleartextPlugin: NonNullable<ExpoConfig["plugins"]> = [["expo-build-properties", { android: { usesCleartextTraffic: true } }]];
const usesPlainHttp = [gatewayUrl, ...failoverUrls].some((url) => /^http:\/\//i.test(url));

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  ...(webBasePath ? { experiments: { ...config?.experiments, baseUrl: webBasePath } } : {}),
  name: "پی‌رنگ | Peyrang",
  slug: "peyrang-mobile",
  version: "1.0.1",
  runtimeVersion: { policy: "appVersion" },
  scheme: "peyrang",
  orientation: "portrait",
  icon: "./assets/icons/icon-512.png",
  userInterfaceStyle: "light",
  ios: {
    supportsTablet: true,
    bundleIdentifier: "ir.barang.peyrang.mobile",
    associatedDomains: ["applinks:erp-barang.ir", "applinks:peyrang.ir"],
    infoPlist: {
      NSPhotoLibraryUsageDescription:
        "دسترسی به گالری برای آپلود طرح اختصاصی روی تیشرت در استودیو طراحی پی‌رنگ.",
      NSCameraUsageDescription:
        "دسترسی به دوربین برای ثبت تصویر طرح اختصاصی در استودیو طراحی پی‌رنگ.",
    },
  },
  android: {
    package: "ir.barang.peyrang.mobile",
    versionCode: 2,
    adaptiveIcon: {
      backgroundColor: "#faf7f2",
      foregroundImage: "./assets/icons/maskable-512.png",
    },
    permissions: ["android.permission.INTERNET", "android.permission.CAMERA"],
    // The Expo template also declares these two for its development tools; the app records no sound and draws no overlay
    blockedPermissions: ["android.permission.RECORD_AUDIO", "android.permission.SYSTEM_ALERT_WINDOW"],
    intentFilters: [
      {
        action: "VIEW",
        autoVerify: true,
        data: [
          { scheme: "https", host: "erp-barang.ir", pathPrefix: "/design" },
          { scheme: "https", host: "peyrang.ir", pathPrefix: "/" },
          { scheme: "peyrang" },
        ],
        category: ["BROWSABLE", "DEFAULT"],
      },
    ],
  },
  web: {
    bundler: "metro",
    output: "single",
    favicon: "./assets/icons/icon-192.png",
    name: "پی‌رنگ — اپلیکیشن فروشگاه طرح‌های چاپی",
    shortName: "پی‌رنگ",
    lang: "fa",
    themeColor: "#f97316",
    backgroundColor: "#faf7f2",
  },
  plugins: [
    "expo-router",
    "expo-secure-store",
    "expo-font",
    "expo-image",
    "expo-sharing",
    [
      "expo-image-picker",
      {
        photosPermission: "اجازه دسترسی به تصاویر برای آپلود طرح اختصاصی در پی‌رنگ.",
        cameraPermission: "اجازه دسترسی به دوربین برای عکاسی از طرح اختصاصی.",
      },
    ],
    ...(usesPlainHttp ? cleartextPlugin : []),
  ],
  extra: {
    erpPrimaryUrl: process.env.EXPO_PUBLIC_ERP_PRIMARY_URL || "https://erp-barang.ir",
    erpFallbackIpUrl: process.env.EXPO_PUBLIC_ERP_FALLBACK_IP_URL || "https://94.184.41.49",
    gatewayUrl: process.env.EXPO_PUBLIC_GATEWAY_URL || "",
    companyId: process.env.EXPO_PUBLIC_COMPANY_ID || "42f0e459-6095-45bb-aa13-f38126d91d9c",
    apiMode: process.env.EXPO_PUBLIC_API_MODE || "gateway",
    localCoreUrl: process.env.EXPO_PUBLIC_LOCAL_CORE_URL || "http://10.0.2.2:8080",
  },
});
