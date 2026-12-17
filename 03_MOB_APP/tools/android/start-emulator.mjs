#!/usr/bin/env node
// Boots the Android emulator on this machine (creating the virtual phone the first time), installs the newest APK
// of dist/ on it and opens the app. The emulator stays open; close its window to stop it.
//
//   node tools/android/start-emulator.mjs                       # boot, install the newest dist/*.apk, open the app
//   node tools/android/start-emulator.mjs --no-install          # only boot
//   node tools/android/start-emulator.mjs --apk D:\...\x.apk    # a specific APK
//   node tools/android/start-emulator.mjs --screenshot out.png  # also save a screenshot once the app is open
//   node tools/android/start-emulator.mjs --avd name --timeout 300
//
// The emulator and its Android image come from tools/android/install-emulator.mjs. It needs hardware acceleration:
// on Windows the "Windows Hypervisor Platform" feature, which asks for an administrator shell and one restart:
//   Enable-WindowsOptionalFeature -Online -FeatureName HypervisorPlatform -All
import { spawn, spawnSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const option = (name, fallback) => {
  const index = process.argv.indexOf(name);
  return index === -1 ? fallback : (process.argv[index + 1] ?? fallback);
};

const AVD = option("--avd", "peyrang_pixel_6");
const IMAGE = option("--image", "system-images;android-36;default;x86_64");
const TIMEOUT_SECONDS = Number(option("--timeout", "300"));
const INSTALL = !process.argv.includes("--no-install");
const SCREENSHOT = option("--screenshot", "");
const projectRoot = join(fileURLToPath(new URL(".", import.meta.url)), "..", "..");
const sdkRoot = (process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT || join(process.env.LOCALAPPDATA ?? homedir(), "Android", "Sdk")).replace(/[\\/]+$/, "");
const exe = (name) => name + (process.platform === "win32" ? ".exe" : "");
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function fail(message) {
  console.error(`\nFAILED: ${message}`);
  process.exit(1);
}

function run(command, args, extra = {}) {
  const result = spawnSync(command, args, { encoding: "utf8", windowsHide: true, ...extra });
  if (result.error) fail(`${command}: ${result.error.message}`);
  return result;
}

const emulator = join(sdkRoot, "emulator", exe("emulator"));
const adb = join(sdkRoot, "platform-tools", exe("adb"));
if (!existsSync(adb)) fail(`Android SDK not found at ${sdkRoot}; set ANDROID_HOME`);
if (!existsSync(emulator)) fail(`the emulator is not installed in ${sdkRoot}; run: node tools/android/install-emulator.mjs`);

// Without hardware acceleration an x86_64 Android cannot run; the reason is printed rather than a black window.
const acceleration = run(emulator, ["-accel-check"]);
if (acceleration.status !== 0) {
  console.error(acceleration.stdout.trim());
  console.error(acceleration.stderr.trim());
  fail(`no hardware acceleration for the emulator.${process.platform === "win32"
    ? "\nEnable the Windows Hypervisor Platform in an administrator PowerShell, then restart the machine:\n  Enable-WindowsOptionalFeature -Online -FeatureName HypervisorPlatform -All"
    : ""}`);
}

// The virtual phone (AVD) is created once and kept between runs, so the app and its data survive restarts.
const avdHome = process.env.ANDROID_AVD_HOME || join(process.env.ANDROID_SDK_HOME || join(homedir(), ".android"), "avd");
if (!existsSync(join(avdHome, `${AVD}.ini`))) {
  console.log(`creating the virtual phone "${AVD}" (${IMAGE})`);
  const tools = join(sdkRoot, "cmdline-tools");
  const manager = existsSync(tools)
    ? readdirSync(tools).map((name) => join(tools, name, "bin", process.platform === "win32" ? "avdmanager.bat" : "avdmanager")).find(existsSync)
    : undefined;
  if (!manager) fail(`avdmanager not found under ${tools}; install "cmdline-tools" in the Android SDK`);
  const created = run(`"${manager}" create avd --name "${AVD}" --package "${IMAGE}" --device pixel_6 --force`, { input: "no\n", shell: true });
  if (created.status !== 0) {
    fail(`avdmanager could not create the virtual phone:\n${created.stdout}${created.stderr}\nIs ${IMAGE} installed? (node tools/android/install-emulator.mjs)`);
  }
  const config = join(avdHome, `${AVD}.avd`, "config.ini");
  const settings = readFileSync(config, "utf8").split(/\r?\n/).filter((line) => line && !/^(hw\.ramSize|hw\.keyboard|showDeviceFrame)\s*=/.test(line));
  writeFileSync(config, [...settings, "hw.ramSize = 3072", "hw.keyboard = yes", "showDeviceFrame = no", ""].join("\n"));
}

function online() {
  const line = run(adb, ["devices"]).stdout.split(/\r?\n/).find((text) => /^emulator-\d+\s+device$/.test(text.trim()));
  return line?.trim().split(/\s+/)[0] ?? null;
}

async function waitFor(probe, describe) {
  const deadline = Date.now() + TIMEOUT_SECONDS * 1000;
  while (!probe() && Date.now() < deadline) {
    process.stdout.write(".");
    await sleep(2000);
  }
  const value = probe();
  if (!value) fail(`${describe} within ${TIMEOUT_SECONDS} s`);
  console.log();
  return value;
}

let serial = online();
if (serial) {
  console.log(`the emulator is already running (${serial})`);
} else {
  console.log(`starting the emulator (${AVD})`);
  const env = { ...process.env, ANDROID_HOME: sdkRoot, ANDROID_SDK_ROOT: sdkRoot };
  spawn(emulator, ["-avd", AVD, "-netspeed", "full", "-netdelay", "none"], { detached: true, stdio: "ignore", env }).unref();
  serial = await waitFor(online, `the emulator did not appear; start it by hand to see its message:\n  "${emulator}" -avd ${AVD}`);
}

const booted = () => run(adb, ["-s", serial, "shell", "getprop", "sys.boot_completed"], { timeout: 20000 }).stdout.trim();
process.stdout.write("waiting for Android to boot");
await waitFor(() => booted() === "1", "Android did not finish booting");
const android = run(adb, ["-s", serial, "shell", "getprop", "ro.build.version.release"]).stdout.trim();
console.log(`Android ${android} is up (${serial})`);

if (INSTALL) {
  const dist = join(projectRoot, "dist");
  const explicit = option("--apk", "");
  const newest = existsSync(dist)
    ? readdirSync(dist).filter((name) => name.endsWith(".apk")).map((name) => join(dist, name)).sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs)[0]
    : undefined;
  const apk = explicit || newest;
  if (!apk || !existsSync(apk)) fail(`no APK to install${explicit ? ` (${explicit})` : ` in ${dist}`}; build one: node tools/build-android.mjs --gateway http://<this machine>:8088`);
  console.log(`installing ${apk}`);
  const installed = run(adb, ["-s", serial, "install", "-r", apk], { timeout: 300000 });
  if (installed.status !== 0) fail(`adb install failed:\n${installed.stdout}${installed.stderr}`);

  const app = /package:\s*"([^"]+)"/.exec(readFileSync(join(projectRoot, "mobile", "app.config.ts"), "utf8"))?.[1];
  if (!app) fail("package name not found in mobile/app.config.ts");
  console.log(`opening ${app}`);
  run(adb, ["-s", serial, "shell", "monkey", "-p", app, "-c", "android.intent.category.LAUNCHER", "1"]);
}

if (SCREENSHOT) {
  await sleep(8000);
  const image = run(adb, ["-s", serial, "exec-out", "screencap", "-p"], { encoding: "buffer" });
  if (image.status !== 0) fail(`screenshot failed:\n${image.stderr}`);
  writeFileSync(SCREENSHOT, image.stdout);
  console.log(`screenshot: ${SCREENSHOT}`);
}
