// Fallback for setups where Docker containers cannot reach a Core API that listens on the host's
// loopback interface only (normally host.docker.internal is enough: Docker Desktop forwards it to the
// services of the host).
//
// 01_CORE/dev-run.ps1 starts the API with `--urls http://localhost:8080`. This bridge listens on one
// address the containers can reach and forwards every TCP connection to 127.0.0.1:<target>. By default
// it binds only to the Hyper-V/WSL virtual adapter (Docker Desktop's network), which no other machine
// on the LAN can reach.
//
//   node tools/dev-core-bridge.mjs                     # listen on the WSL adapter, port 18080 -> 127.0.0.1:8080
//   node tools/dev-core-bridge.mjs --listen 18080 --target 8080 --host 172.23.240.1
//
// Then point the gateway at it:  LOCAL_CORE_API_URL=http://<printed address>  in deploy/.env
// Stop it with Ctrl+C when done.
import { createConnection, createServer } from "node:net";
import os from "node:os";

const args = process.argv.slice(2);
const option = (name, fallback) => {
  const index = args.indexOf(`--${name}`);
  return index === -1 ? fallback : args[index + 1];
};
const TARGET_PORT = Number(option("target", 8080));
const LISTEN_PORT = Number(option("listen", 18080));

function virtualAdapterAddress() {
  for (const [name, addresses] of Object.entries(os.networkInterfaces())) {
    if (!/vEthernet \(WSL/i.test(name)) continue;
    const found = addresses.find((address) => address.family === "IPv4" && !address.internal);
    if (found) return found.address;
  }
  return null;
}

const host = option("host", null) ?? virtualAdapterAddress();
if (!host || !host.trim()) {
  console.error("Could not find the WSL virtual adapter. Pass the address explicitly: --host <ipv4>");
  process.exit(1);
}

const server = createServer({ allowHalfOpen: true }, (client) => {
  const upstream = createConnection({ host: "127.0.0.1", port: TARGET_PORT });
  client.on("error", () => upstream.destroy());
  upstream.on("error", () => client.destroy());
  client.pipe(upstream).pipe(client);
});

server.on("error", (error) => {
  console.error(`Core bridge could not listen on ${host}:${LISTEN_PORT}: ${error.message}`);
  process.exit(1);
});

server.listen(LISTEN_PORT, host, () => {
  console.log(`Core bridge: http://${host}:${LISTEN_PORT}  ->  http://127.0.0.1:${TARGET_PORT}`);
  console.log(`deploy/.env:  LOCAL_CORE_API_URL=http://${host}:${LISTEN_PORT}`);
  console.log("Ctrl+C stops it.");
});
