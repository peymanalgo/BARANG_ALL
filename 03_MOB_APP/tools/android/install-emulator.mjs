// Installs the Android emulator and one system image without dl.google.com (blocked on some networks):
// the packages are downloaded from a mirror with the checksums of Google's own manifests and unpacked into
// the SDK exactly where sdkmanager would have put them.
//
//   node tools/android/install-emulator.mjs                      # emulator + system-images;android-36;default;x86_64
//   node tools/android/install-emulator.mjs --api 35             # another API level
//   node tools/android/install-emulator.mjs --tag google_apis    # image with Google APIs (larger download)
//   node tools/android/install-emulator.mjs --mirror https://…   # another mirror of https://dl.google.com/android/repository/
//   node tools/android/install-emulator.mjs --force              # download again even if installed
//   node tools/android/install-emulator.mjs --dry-run            # only show what would be downloaded from the mirror
import { spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { closeSync, existsSync, mkdirSync, openSync, readFileSync, rmSync, statSync, writeFileSync, writeSync } from "node:fs";
import { homedir, platform, tmpdir } from "node:os";
import { join } from "node:path";

const option = (name, fallback) => {
  const index = process.argv.indexOf(name);
  return index === -1 ? fallback : (process.argv[index + 1] ?? fallback);
};

const MIRROR = option("--mirror", "https://mirrors.cloud.tencent.com/AndroidSDK/").replace(/\/+$/, "") + "/";
const API = option("--api", "36");
const TAG = option("--tag", "default");
const FORCE = process.argv.includes("--force");
const DRY_RUN = process.argv.includes("--dry-run");
const SDK = (process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT || join(process.env.LOCALAPPDATA ?? homedir(), "Android", "Sdk")).replace(/[\\/]+$/, "");
const IMAGE = `system-images;android-${API};${TAG};x86_64`;
const IMAGE_MANIFEST = TAG === "default" ? "sys-img/android/sys-img2-3.xml" : `sys-img/${TAG}/sys-img2-3.xml`;
const LICENSE_ID = "android-sdk-license";

function fail(message) {
  console.error(`\nFAILED: ${message}`);
  process.exit(1);
}

function fetchText(url) {
  const result = spawnSync("curl", ["-sS", "-fL", "-m", "120", url], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  if (result.status !== 0) fail(`download of ${url} failed (${result.stderr?.trim()})`);
  return result.stdout;
}

// prefix -> namespace of the manifest's root element.
function manifestNamespaces(manifest) {
  const root = manifest.replace(/^<\?xml[^>]*>\s*<!--[\s\S]*?-->\s*/, "");
  const attributes = /^<[\w-]+:[\w-]+([^>]*)>/.exec(root)?.[1] ?? "";
  return Object.fromEntries([...attributes.matchAll(/xmlns:([\w-]+)="([^"]+)"/g)].map((match) => [match[1], match[2]]));
}

// One <remotePackage> of a Google repository manifest, for this operating system's archive.
function findPackage(manifest, path) {
  const os = platform() === "win32" ? "windows" : platform() === "darwin" ? "macosx" : "linux";
  for (const block of manifest.split("<remotePackage ").slice(1)) {
    const header = block.slice(0, block.indexOf(">"));
    if (!header.startsWith(`path="${path}"`) || header.includes('obsolete="true"')) continue;
    const archives = block.match(/<archive>[\s\S]*?<\/archive>/g) ?? [];
    const archive = archives.find((text) => text.includes(`<host-os>${os}</host-os>`))
      ?? archives.find((text) => !text.includes("<host-os>"));
    const revision = /<revision>\s*<major>(\d+)<\/major>\s*(?:<minor>(\d+)<\/minor>)?\s*(?:<micro>(\d+)<\/micro>)?/.exec(block);
    const url = /<url>([^<]+)<\/url>/.exec(archive ?? "")?.[1];
    const checksum = /<checksum type="sha1">([0-9a-f]+)/.exec(archive ?? "")?.[1];
    const size = Number(/<size>(\d+)<\/size>/.exec(archive ?? "")?.[1]);
    if (!url || !checksum || !size) fail(`the manifest has no complete ${os} archive for ${path}`);
    // What kind of package it is: "generic", or "sysImg" with the Android version, tag and ABI.
    const type = /<type-details[^>]*?xsi:type="([\w-]+):(\w+)("[^>]*?\/>|[^>]*>([\s\S]*?)<\/type-details>)/.exec(block);
    return {
      path,
      url,
      checksum,
      size,
      revision: revision ? [revision[1], revision[2] ?? "0", revision[3] ?? "0"] : ["1", "0", "0"],
      displayName: /<display-name>([^<]+)<\/display-name>/.exec(block)?.[1] ?? path,
      typePrefix: type?.[1],
      typeName: type?.[2],
      typeInner: type?.[4] ?? "",
    };
  }
  return null;
}

// The mirror resets long-lived connections (and serves one connection slowly), so the file is fetched in
// ranges, several at a time; every range is retried until it has exactly its expected length.
const CHUNK = 16 * 1024 * 1024;
const WORKERS = 4;
const ATTEMPTS = 8;

function curlRange(url, start, end, part) {
  return new Promise((resolve, reject) => {
    const child = spawn("curl", ["-sS", "-fL", "-r", `${start}-${end}`, "-o", part, url], { stdio: ["ignore", "inherit", "inherit"] });
    child.on("error", reject);
    child.on("exit", (code) => (code === 0 ? resolve() : reject(new Error(`curl exit ${code}`))));
  });
}

async function download(url, file, size) {
  if (FORCE && existsSync(file)) rmSync(file);
  if (existsSync(file) && statSync(file).size === size) return;
  console.log(`downloading ${url} (${(size / 1048576).toFixed(0)} MB)`);
  const parts = `${file}.parts`;
  mkdirSync(parts, { recursive: true });
  const chunks = [];
  for (let start = 0, index = 0; start < size; start += CHUNK, index += 1) {
    chunks.push({ start, end: Math.min(start + CHUNK, size) - 1, part: join(parts, String(index).padStart(5, "0")) });
  }
  let next = 0;
  let failure = null;
  const worker = async () => {
    while (!failure && next < chunks.length) {
      const chunk = chunks[next++];
      const length = chunk.end - chunk.start + 1;
      const complete = () => existsSync(chunk.part) && statSync(chunk.part).size === length;
      for (let attempt = 1; ; attempt += 1) {
        if (complete()) break;
        try {
          await curlRange(url, chunk.start, chunk.end, chunk.part);
        } catch (error) {
          console.log(`\n  ${error.message}`);
        }
        if (complete()) break;
        if (existsSync(chunk.part)) rmSync(chunk.part);
        if (attempt >= ATTEMPTS) {
          failure = `${url} (range ${chunk.start}-${chunk.end})`;
          return;
        }
        await new Promise((resolve) => setTimeout(resolve, 2000 * attempt));
      }
      process.stdout.write(".");
    }
  };
  await Promise.all(Array.from({ length: WORKERS }, worker));
  if (failure) fail(`could not download ${failure}`);
  console.log();
  const output = openSync(file, "w");
  for (const chunk of chunks) writeSync(output, readFileSync(chunk.part));
  closeSync(output);
  rmSync(parts, { recursive: true, force: true });
}

function unzip(zip, target) {
  mkdirSync(target, { recursive: true });
  let result = spawnSync("unzip", ["-q", "-o", zip, "-d", target], { stdio: "inherit" });
  if (result.error?.code === "ENOENT") {
    // Windows ships bsdtar as tar.exe, which reads zip archives; no extra tool is needed.
    const tar = platform() === "win32" ? join(process.env.SystemRoot ?? "C:\\Windows", "System32", "tar.exe") : "tar";
    result = spawnSync(tar, ["-x", "-f", zip, "-C", target], { stdio: "inherit" });
  }
  if (result.status !== 0) fail(`unpacking ${zip} failed`);
}

// The description sdkmanager writes for an installed package; without it avdmanager does not see the package.
// Same root element and schema versions as in the packages sdkmanager installed (platform-tools/package.xml).
const COMMON = "http://schemas.android.com/repository/android/common/02";
const NAMESPACES = {
  [COMMON]: "ns2",
  "http://schemas.android.com/repository/android/common/01": "ns3",
  "http://schemas.android.com/repository/android/generic/01": "ns4",
  "http://schemas.android.com/repository/android/generic/02": "ns5",
  "http://schemas.android.com/sdk/android/repo/addon2/01": "ns6",
  "http://schemas.android.com/sdk/android/repo/addon2/02": "ns7",
  "http://schemas.android.com/sdk/android/repo/addon2/03": "ns8",
  "http://schemas.android.com/sdk/android/repo/repository2/01": "ns9",
  "http://schemas.android.com/sdk/android/repo/repository2/02": "ns10",
  "http://schemas.android.com/sdk/android/repo/repository2/03": "ns11",
  "http://schemas.android.com/sdk/android/repo/sys-img2/04": "ns12",
  "http://schemas.android.com/sdk/android/repo/sys-img2/03": "ns13",
  "http://schemas.android.com/sdk/android/repo/sys-img2/02": "ns14",
  "http://schemas.android.com/sdk/android/repo/sys-img2/01": "ns15",
};

function packageXml(pkg, manifest) {
  const namespaces = { ...NAMESPACES };
  const typeUri = pkg.typePrefix ? manifestNamespaces(manifest)[pkg.typePrefix] : undefined;
  if (pkg.typePrefix && !typeUri) fail(`cannot tell the schema of the ${pkg.path} manifest entry`);
  if (typeUri && !namespaces[typeUri]) {
    namespaces[typeUri] = `ns${Object.keys(namespaces).length + 2}`;
  }
  const declared = Object.entries(namespaces).map(([uri, prefix]) => `xmlns:${prefix}="${uri}"`).join(" ");
  const type = pkg.typeName
    ? `<type-details xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:type="${namespaces[typeUri]}:${pkg.typeName}">${pkg.typeInner}</type-details>`
    : "";
  const reference = join(SDK, "platform-tools", "package.xml");
  const license = existsSync(reference)
    ? /<license id="android-sdk-license"[\s\S]*?<\/license>/.exec(readFileSync(reference, "utf8"))?.[0]
    : null;
  const [major, minor, micro] = pkg.revision;
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>`
    + `<ns2:repository ${declared}>`
    + (license ?? "")
    + `<localPackage path="${pkg.path}" obsolete="false">`
    + type
    + `<revision><major>${major}</major><minor>${minor}</minor><micro>${micro}</micro></revision>`
    + `<display-name>${pkg.displayName}</display-name>`
    + (license ? `<uses-license ref="${LICENSE_ID}"/>` : "")
    + `</localPackage>`
    + `</ns2:repository>`;
}

function sourceProperties(pkg) {
  const lines = [`Pkg.Revision = ${pkg.revision.join(".")}`, `Pkg.Desc = ${pkg.displayName}`];
  if (pkg.path.startsWith("system-images;")) {
    lines.push(`AndroidVersion.ApiLevel = ${/android-(\d+)/.exec(pkg.path)[1]}`, "SystemImage.Abi = x86_64", `SystemImage.TagId = ${TAG}`);
  }
  return lines.join("\n") + "\n";
}

if (!existsSync(join(SDK, "platform-tools"))) fail(`Android SDK not found at ${SDK}; set ANDROID_HOME`);

const jobs = [
  { manifest: "repository2-3.xml", path: "emulator", folder: "emulator", marker: "emulator" + (platform() === "win32" ? ".exe" : "") },
  { manifest: IMAGE_MANIFEST, path: IMAGE, folder: join("system-images", `android-${API}`, TAG, "x86_64"), marker: "system.img" },
];
const work = join(tmpdir(), "android-emulator-download");
mkdirSync(work, { recursive: true });

for (const job of jobs) {
  const directory = join(SDK, job.folder);
  const unpacked = existsSync(join(directory, job.marker));
  if (!FORCE && !DRY_RUN && unpacked && existsSync(join(directory, "package.xml"))) {
    console.log(`= ${job.path}: already installed (${directory})`);
    continue;
  }
  console.log(`\n== ${job.path}`);
  const manifest = fetchText(MIRROR + job.manifest);
  const pkg = findPackage(manifest, job.path);
  if (!pkg) fail(`${job.manifest} on the mirror has no ${job.path} package`);
  if (DRY_RUN) {
    console.log(`${pkg.displayName} ${pkg.revision.join(".")}: ${pkg.url}\n  ${pkg.size} bytes, sha1 ${pkg.checksum}\n  -> ${directory}\n${packageXml(pkg, manifest)}`);
    continue;
  }
  if (!FORCE && unpacked) {
    console.log(`already unpacked in ${directory}; writing its description`);
  } else {
    const zip = join(work, pkg.url.split("/").pop());
    // The archive address is relative to the folder of its manifest (sys-img/android/, sys-img/google_apis/, …).
    await download(`${MIRROR}${job.manifest.slice(0, job.manifest.lastIndexOf("/") + 1)}${pkg.url.replace(/^\.\//, "")}`, zip, pkg.size);
    const digest = createHash("sha1").update(readFileSync(zip)).digest("hex");
    if (digest !== pkg.checksum) {
      rmSync(zip, { force: true });
      fail(`checksum mismatch for ${pkg.url} (got ${digest}, expected ${pkg.checksum})`);
    }
    // Each archive carries its own top-level folder ("emulator/", "x86_64/"), so it is unpacked one level up.
    rmSync(directory, { recursive: true, force: true });
    unzip(zip, join(directory, ".."));
    rmSync(zip, { force: true });
    if (!existsSync(join(directory, job.marker))) fail(`${job.marker} was not unpacked into ${directory}`);
    if (!existsSync(join(directory, "source.properties"))) writeFileSync(join(directory, "source.properties"), sourceProperties(pkg));
  }
  writeFileSync(join(directory, "package.xml"), packageXml(pkg, manifest));
  console.log(`installed ${pkg.displayName} ${pkg.revision.join(".")} in ${directory}`);
}

rmSync(work, { recursive: true, force: true });
console.log(`\nDone. SDK: ${SDK}`);
