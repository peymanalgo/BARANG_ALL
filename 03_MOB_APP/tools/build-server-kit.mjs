// Builds the server kit for the VPS: everything needed to run the mobile gateway there, in one zip file.
//
//   node tools/build-server-kit.mjs         -> dist/barang-mobile-server-kit.zip
//
// Contents (folder barang-mobile-server-kit/):
//   gateway/            the gateway, built and with its runtime dependencies (needs nothing installed)
//   node/node.exe       Node.js, portable: the server needs no installation (deploy/install-gateway-service.ps1 -SkipBuild)
//   deploy/             compose files for the Docker way, nginx snippets, the installer, the reachability check
//   VPS-PROMPT-FA.md    the instructions for the agent on the server
// The gateway is built and its tests run first; a failing test stops the kit.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const kitName = "barang-mobile-server-kit";
const stageRoot = path.join(projectRoot, "dist", "server-kit");
const stage = path.join(stageRoot, kitName);
const zipPath = path.join(projectRoot, "dist", `${kitName}.zip`);
const gatewaySource = path.join(projectRoot, "gateway");

const DEPLOY_FILES = [
  ".env.example",
  "check-public-api.ps1",
  "docker-compose.host.yml",
  "docker-compose.vps.yml",
  "docker-compose.yml",
  "install-gateway-service.ps1",
  "nginx-gateway.snippet.conf",
  "nginx-ip-http.snippet.conf",
  "nginx-vps.snippet.conf",
  "VPS-PROMPT-FA.md",
  "VPS-UPDATE-GATEWAY-FA.md",
  "web.Dockerfile",
];

function runNode(args, cwd) {
  console.log(`> node ${args.join(" ")}`);
  execFileSync(process.execPath, args, { cwd, stdio: "inherit" });
}

function npm(args, cwd) {
  // npm that ships with the running node, so the result does not depend on what PATH holds
  const npmCli = path.join(path.dirname(process.execPath), "node_modules", "npm", "bin", "npm-cli.js");
  if (fs.existsSync(npmCli)) return runNode([npmCli, ...args], cwd);
  console.log(`> npm ${args.join(" ")}`);
  execFileSync(process.platform === "win32" ? "npm.cmd" : "npm", args, { cwd, stdio: "inherit", shell: process.platform === "win32" });
}

function copy(source, target) {
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.cpSync(source, target, { recursive: true });
}

function requireFile(file) {
  if (!fs.existsSync(file)) throw new Error(`missing from the kit: ${file}`);
}

let commit = "unknown";
try {
  commit = execFileSync("git", ["rev-parse", "--short", "HEAD"], { cwd: projectRoot, encoding: "utf8" }).trim();
} catch {
  // a copy without git
}

console.log("==> building and testing the gateway");
runNode([path.join(gatewaySource, "node_modules", "typescript", "bin", "tsc"), "-p", gatewaySource], gatewaySource);
runNode(["--test", "test/server.test.mjs"], gatewaySource);

console.log(`==> staging ${stage}`);
fs.rmSync(stageRoot, { recursive: true, force: true });

// Gateway: the sources (for the Docker build and for reference), dist and the runtime dependencies to run it as it is
for (const entry of ["src", "test", "dist", "package.json", "package-lock.json", "tsconfig.json", "Dockerfile"]) {
  copy(path.join(gatewaySource, entry), path.join(stage, "gateway", entry));
}
npm(["ci", "--omit=dev", "--no-audit", "--no-fund", "--ignore-scripts"], path.join(stage, "gateway"));

// Node.js itself, so the server needs no installation
const nodeTarget = path.join(stage, "node", path.basename(process.execPath));
copy(process.execPath, nodeTarget);

// The deploy folder and the prompt
copy(path.join(projectRoot, "deploy", "nginx"), path.join(stage, "deploy", "nginx"));
for (const name of DEPLOY_FILES) {
  const file = path.join(projectRoot, "deploy", name);
  requireFile(file);
  copy(file, path.join(stage, "deploy", name));
}
copy(path.join(projectRoot, "deploy", "VPS-PROMPT-FA.md"), path.join(stage, "VPS-PROMPT-FA.md"));

const versionFile = path.join(stage, "KIT.txt");
fs.writeFileSync(
  versionFile,
  [
    "Peyrang (BARANG) mobile app - server kit",
    `built:    ${new Date().toISOString()}`,
    `commit:   ${commit}`,
    `node:     ${process.version} (${path.basename(process.execPath)} is in the node folder)`,
    "",
    "Start with VPS-PROMPT-FA.md. Short form, PowerShell as Administrator, in the deploy folder of this kit:",
    "  ./install-gateway-service.ps1 -SkipBuild        gateway as a startup task on http://127.0.0.1:8090",
    "  (nginx: the two locations of nginx-gateway.snippet.conf)",
    "  ./check-public-api.ps1                          is the app reachable from the Internet",
    "",
    "With Docker instead: see the header of docker-compose.host.yml.",
    "The web build of the app (compose profile \"web\") is not part of the kit: the native app does not need it.",
    "",
  ].join("\n"),
  "utf8"
);

for (const file of [
  path.join(stage, "gateway", "dist", "server.js"),
  path.join(stage, "gateway", "node_modules", "express", "package.json"),
  nodeTarget,
  path.join(stage, "deploy", "install-gateway-service.ps1"),
  path.join(stage, "VPS-PROMPT-FA.md"),
]) {
  requireFile(file);
}

console.log("==> packing");
fs.rmSync(zipPath, { force: true });
const tar = path.join(process.env.SystemRoot || "C:\\Windows", "System32", "tar.exe");
execFileSync(tar, ["-a", "-c", "-f", zipPath, "-C", stageRoot, kitName], { stdio: "inherit" });
const entries = execFileSync(tar, ["-t", "-f", zipPath], { encoding: "utf8" })
  .split(/\r?\n/)
  .filter((line) => line && !line.endsWith("/"));
for (const expected of ["deploy/install-gateway-service.ps1", "deploy/check-public-api.ps1", "gateway/dist/server.js", "VPS-PROMPT-FA.md"]) {
  if (!entries.includes(`${kitName}/${expected}`)) throw new Error(`not in the zip: ${expected}`);
}

const bytes = fs.readFileSync(zipPath);
const sha256 = createHash("sha256").update(bytes).digest("hex");
fs.writeFileSync(`${zipPath}.sha256`, `${sha256}  ${path.basename(zipPath)}\n`, "utf8");
console.log(`${zipPath}  (${(bytes.length / 1048576).toFixed(1)} MB, ${entries.length} files)`);
console.log(`sha256 ${sha256}`);
