#!/usr/bin/env node
// Builds an installable Android APK on this machine; no Expo account is needed. The Android project is
// regenerated from app.config.ts (expo prebuild), assembled by Gradle and signed with the key of this
// project (keystores/, created on the first run — keep it: every later APK must be signed with the same key
// to install over this one).
//
//   node tools/build-android.mjs --production                          -> for the phones of customers: the VPS by
//                                                                       its static IP, then by the domain, then the
//                                                                       IP over plain HTTP (see README)
//   node tools/build-android.mjs                                      -> gateway of the VPS domain (https://erp-barang.ir)
//   node tools/build-android.mjs --gateway http://192.168.100.34:8088  -> the gateway running on this machine
//   node tools/build-android.mjs --variant debug                      -> a debug build (loads its JavaScript from the
//                                                                       Metro dev server, so it only works next to
//                                                                       `npx expo start`; not a standalone app)
//   node tools/build-android.mjs --out D:\\downloads\\peyrang.apk      -> where the APK goes
//
//   --primary <url>        second address when the gateway does not answer (default https://erp-barang.ir)
//   --fallback-ip <url>   third address (default https://94.184.41.49)
//
// Needs JDK 17 or 21 (JAVA_HOME) and an Android SDK (ANDROID_HOME, default %LOCALAPPDATA%\Android\Sdk) holding
// platform-tools plus the platform, build-tools, NDK and CMake named in mobile/node_modules/react-native/gradle/libs.versions.toml.
// Where dl.google.com is blocked, install them from a mirror:
//   set SDK_TEST_BASE_URL=https://mirrors.cloud.tencent.com/AndroidSDK/
//   sdkmanager "platform-tools" "platforms;android-37.0" "build-tools;37.0.0" "ndk;27.1.12297006" "cmake;3.22.1"
// The Android libraries then come from the Aliyun mirror too (android/maven-mirror.init.gradle is added automatically).
import { spawnSync } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { homedir } from "node:os";

const here = dirname(fileURLToPath(import.meta.url));
const projectRoot = resolve(here, "..");
const mobileRoot = join(projectRoot, "mobile");
const keystoreDir = join(projectRoot, "keystores");

const args = process.argv.slice(2);
const option = (name, fallback) => {
  const index = args.indexOf(name);
  return index >= 0 && args[index + 1] !== undefined ? args[index + 1] : fallback;
};
// The VPS certificate is issued for the domain only: no phone can complete HTTPS with the static IP until the
// certificate covers it, so the production build keeps the secure domain and a plain-HTTP way to the IP after it.
const PRODUCTION = process.argv.includes("--production");
const VPS_DOMAIN = "https://erp-barang.ir";
const VPS_IP = "94.184.41.49";
const GATEWAY = (option("--gateway", PRODUCTION ? `https://${VPS_IP}` : VPS_DOMAIN) || "").replace(/\/+$/, "");
const VARIANT = option("--variant", "release") === "debug" ? "debug" : "release";
const PRIMARY = option("--primary", VPS_DOMAIN);
const FALLBACK_IP = option("--fallback-ip", PRODUCTION ? `http://${VPS_IP}` : `https://${VPS_IP}`);

const step = (title) => console.log(`\n== ${title}`);
const fail = (message) => {
  console.error(`\nFAILED: ${message}`);
  process.exit(1);
};

function findJavaHome() {
  const candidates = [
    process.env.JAVA_HOME,
    ...["jdk-21", "jdk-17"].flatMap((name) => {
      const base = "C:\\Program Files\\Java";
      return existsSync(base) ? readdirSync(base).filter((entry) => entry.startsWith(name)).map((entry) => join(base, entry)) : [];
    }),
  ].filter(Boolean);
  return candidates.find((home) => existsSync(join(home, "bin", process.platform === "win32" ? "java.exe" : "java")));
}

const javaHome = findJavaHome();
if (!javaHome) fail("JDK 17 or 21 not found; set JAVA_HOME");
const sdkRoot = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT || join(homedir(), "AppData", "Local", "Android", "Sdk");
if (!existsSync(join(sdkRoot, "platform-tools"))) fail(`Android SDK not found at ${sdkRoot}; set ANDROID_HOME`);

const env = {
  ...process.env,
  JAVA_HOME: javaHome,
  ANDROID_HOME: sdkRoot,
  ANDROID_SDK_ROOT: sdkRoot,
  CI: "1",
  EXPO_NO_TELEMETRY: "1",
  EXPO_PUBLIC_API_MODE: "gateway",
  EXPO_PUBLIC_GATEWAY_URL: GATEWAY,
  EXPO_PUBLIC_ERP_PRIMARY_URL: PRIMARY,
  EXPO_PUBLIC_ERP_FALLBACK_IP_URL: FALLBACK_IP,
  EXPO_PUBLIC_COMPANY_ID: option("--company", "42f0e459-6095-45bb-aa13-f38126d91d9c"),
};
delete env.EXPO_WEB_BASE_PATH;

function run(title, command, cwd, extraEnv = {}) {
  step(title);
  const result = spawnSync(command, { cwd, env: { ...env, ...extraEnv }, stdio: "inherit", shell: true });
  if (result.status !== 0) fail(`${title} (exit ${result.status ?? result.signal})`);
}

const version = /version:\s*"([^"]+)"/.exec(readFileSync(join(mobileRoot, "app.config.ts"), "utf8"))?.[1] ?? "0.0.0";
const androidDir = join(mobileRoot, "android");

// The Android libraries come from dl.google.com; on a network that blocks it they come from a mirror instead
// (android/maven-mirror.init.gradle), and Windows needs android/windows-object-paths.init.gradle (see the file).
const googleMavenReachable = (() => {
  const probe = spawnSync(
    "curl",
    ["-s", "-m", "15", "-I", "-o", process.platform === "win32" ? "NUL" : "/dev/null", "-w", "%{http_code}", "https://dl.google.com/dl/android/maven2/master-index.xml"],
    { encoding: "utf8" }
  );
  return probe.stdout?.trim() === "200";
})();
const initScripts = [
  ...(process.platform === "win32" ? ["windows-object-paths.init.gradle"] : []),
  ...(googleMavenReachable ? [] : ["maven-mirror.init.gradle"]),
];
const gradleArgs = "--no-watch-fs" + initScripts.map((name) => ` --init-script "${join(here, "android", name)}"`).join("");

run(`Generating the Android project (${version})`, "npx expo prebuild --platform android --clean --no-install", mobileRoot);

const task = VARIANT === "debug" ? "assembleDebug" : "assembleRelease";

// On Windows a daemon of the previous build now and then keeps a file of that output open, and Gradle then stops
// with "Unable to delete file": the daemons of earlier builds are stopped first and the build is tried once more.
const gradleExit = (command) => spawnSync(command, { cwd: androidDir, env, stdio: "inherit", shell: true }).status;
step(`Gradle ${task} (the first run downloads Gradle and the libraries)`);
gradleExit("gradlew.bat --stop");
let gradleStatus = gradleExit(`gradlew.bat ${task} ${gradleArgs}`);
if (gradleStatus !== 0) {
  step(`Gradle ${task} again (a file of the previous output was still locked)`);
  gradleExit("gradlew.bat --stop");
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 5000);
  gradleStatus = gradleExit(`gradlew.bat ${task} ${gradleArgs}`);
}
if (gradleStatus !== 0) fail(`Gradle ${task} (exit ${gradleStatus})`);

const built = join(androidDir, "app", "build", "outputs", "apk", VARIANT, `app-${VARIANT}.apk`);
if (!existsSync(built)) fail(`Gradle did not produce ${built}`);

const out = resolve(option("--out", join(projectRoot, "dist", `Peyrang-${version}${VARIANT === "debug" ? "-debug" : ""}.apk`)));
mkdirSync(dirname(out), { recursive: true });

if (VARIANT === "release") {
  step("Signing with the key of the project");
  mkdirSync(keystoreDir, { recursive: true });
  const keystore = join(keystoreDir, "peyrang-release.jks");
  const properties = join(keystoreDir, "peyrang-release.properties");
  if (!existsSync(properties)) {
    if (existsSync(keystore)) fail(`${keystore} exists but ${properties} is missing; the APK cannot be signed without that password`);
    const password = randomBytes(18).toString("base64url");
    writeFileSync(properties, `storePassword=${password}\nkeyPassword=${password}\nkeyAlias=peyrang\n`);
    const keytool = join(javaHome, "bin", process.platform === "win32" ? "keytool.exe" : "keytool");
    run("Creating the signing key", `"${keytool}" -genkeypair -keystore "${keystore}" -alias peyrang -keyalg RSA -keysize 4096 -validity 10000 -storepass ${password} -keypass ${password} -dname "CN=Peyrang, O=Peyrang, C=IR"`, projectRoot);
  }
  const credentials = Object.fromEntries(
    readFileSync(properties, "utf8")
      .split(/\r?\n/)
      .filter((line) => line.includes("="))
      .map((line) => [line.slice(0, line.indexOf("=")), line.slice(line.indexOf("=") + 1)])
  );
  const buildTools = readdirSync(join(sdkRoot, "build-tools"))
    .filter((name) => existsSync(join(sdkRoot, "build-tools", name, "apksigner.bat")))
    .sort((a, b) => a.localeCompare(b, "en", { numeric: true }))
    .pop();
  if (!buildTools) fail("no build-tools with apksigner.bat in the Android SDK");
  const apksigner = join(sdkRoot, "build-tools", buildTools, "apksigner.bat");
  run(`apksigner (${buildTools})`, `"${apksigner}" sign --ks "${keystore}" --ks-pass pass:${credentials.storePassword} --key-pass pass:${credentials.keyPassword} --out "${out}" "${built}"`, projectRoot);
  run("Verifying the signature", `"${apksigner}" verify --print-certs "${out}"`, projectRoot);
} else {
  copyFileSync(built, out);
}

const bytes = statSync(out).size;
const sha256 = createHash("sha256").update(readFileSync(out)).digest("hex");
const info = { app: "Peyrang", version, variant: VARIANT, gateway: GATEWAY, primary: PRIMARY, fallbackIp: FALLBACK_IP, builtAt: new Date().toISOString(), file: out, bytes, sha256 };
writeFileSync(out.replace(/\.apk$/i, ".json"), JSON.stringify(info, null, 2) + "\n");
console.log(`\nAPK: ${out}\n     ${(bytes / 1048576).toFixed(1)} MB, sha256 ${sha256}\n     gateway ${GATEWAY} | fallback ${PRIMARY}, ${FALLBACK_IP}`);
