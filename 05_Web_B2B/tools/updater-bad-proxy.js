// A deliberately bad HTTP proxy, for testing the updater the way the live server reaches GitHub (through a proxy).
//
//   node tools/updater-bad-proxy.js serve [port] [bind]      — the proxy (default 18080, 0.0.0.0 so the app container can reach it)
//   node tools/updater-bad-proxy.js plan <file...>           — a download plan (JSON) for the listed files, as the updater writes it
//
// A full run, from the project folder:
//   node tools/updater-bad-proxy.js plan app/Core/Updater.php public/assets/admin/admin.js > storage/update/test/plan.json
//   node tools/updater-bad-proxy.js serve            (in another terminal; its state is in storage/update/test/proxy-mode.json:
//                                                    abort = number of CONNECTs still to close unanswered ("Proxy CONNECT aborted"),
//                                                    cut   = { after: wireBytes, times: n } tunnels to close after that many bytes,
//                                                    block = hosts whose CONNECTs are always closed (what brng.ir's line does to
//                                                            raw.githubusercontent.com: the updater then takes the files from the API))
//   docker compose exec -T -e https_proxy=http://host.docker.internal:18080 app \
//     sh -c 'rm -rf storage/update/staging storage/update/retry.json; php tools/updater-download-test.php'
// Every CONNECT is appended to storage/update/test/proxy.log. Development only; tools/ never goes to the server.
const net = require('net'), fs = require('fs'), path = require('path'), http = require('http'), cp = require('child_process');
const root = path.resolve(__dirname, '..');
const dir = path.join(root, 'storage', 'update', 'test');
const modeFile = path.join(dir, 'proxy-mode.json');
const logFile = path.join(dir, 'proxy.log');
const read = () => { try { return JSON.parse(fs.readFileSync(modeFile, 'utf8')); } catch (e) { return {}; } };
const write = (m) => fs.writeFileSync(modeFile, JSON.stringify(m));
const log = (line) => { fs.mkdirSync(dir, { recursive: true }); fs.appendFileSync(logFile, new Date().toISOString().slice(11, 23) + ' ' + line + '\n'); };

if (process.argv[2] === 'plan') {
  const files = process.argv.slice(3);
  if (!files.length) { console.error('usage: plan <file...>'); process.exit(2); }
  const sha = cp.execSync('git rev-parse HEAD', { cwd: root }).toString().trim();
  const tree = cp.execSync('git ls-tree -l HEAD -- ' + files.map((f) => '"' + f + '"').join(' '), { cwd: root }).toString().trim().split('\n');
  const plan = { sha, date: '', message: 'test', missing: [], changed: [], remove: [], bytes: 0, total: 0, files: {}, managed: [] };
  for (const line of tree) {
    const m = line.match(/^\d+ blob ([0-9a-f]{40})\s+(\d+)\t(.+)$/), p = m[3].replace(/^05_Web_B2B\//, '');
    plan.files[p] = { sha: m[1], size: +m[2] };
    plan.missing.push(p);
    plan.managed.push(p);
    plan.bytes += +m[2];
  }
  plan.total = plan.missing.length;
  process.stdout.write(JSON.stringify(plan, null, 1));
  process.exit(0);
}

const port = Number(process.argv[3] || 18080);
const bind = process.argv[4] || '0.0.0.0';
fs.mkdirSync(dir, { recursive: true });
if (!fs.existsSync(modeFile)) { write({ abort: 0, cut: { after: 0, times: 0 } }); }
let seq = 0;

const server = http.createServer((req, res) => { res.writeHead(502); res.end('no plain http'); });
server.on('connect', (req, clientSocket, head) => {
  const n = ++seq;
  const i = req.url.lastIndexOf(':');
  const host = req.url.slice(0, i), targetPort = Number(req.url.slice(i + 1)) || 443;
  const mode = read();
  if (mode.abort > 0 || (mode.block || []).includes(host)) {
    if (mode.abort > 0) { mode.abort--; write(mode); }
    log(n + ' ABORT ' + req.url + ' (left ' + mode.abort + ')');
    setTimeout(() => clientSocket.destroy(), 30); // like a real one: closed after the request line was read
    return;
  }
  const up = net.connect(targetPort, host, () => {
    clientSocket.write('HTTP/1.1 200 Connection Established\r\n\r\n');
    if (head && head.length) { up.write(head); }
    log(n + ' TUNNEL ' + req.url + (mode.cut && mode.cut.times > 0 ? ' [cut at ' + mode.cut.after + ']' : ''));
  });
  let fromServer = 0, cutDone = false;
  up.on('data', (chunk) => {
    fromServer += chunk.length;
    const cut = read().cut;
    if (!cutDone && cut && cut.times > 0 && fromServer >= cut.after) {
      cutDone = true;
      cut.times--;
      write({ ...read(), cut });
      log(n + ' CUT ' + req.url + ' after ' + fromServer + ' bytes (cuts left ' + cut.times + ')');
      setTimeout(() => { clientSocket.destroy(); up.destroy(); }, 20);
      return;
    }
    if (!clientSocket.destroyed) { clientSocket.write(chunk); }
  });
  clientSocket.on('data', (chunk) => { if (!up.destroyed) { up.write(chunk); } });
  up.on('end', () => clientSocket.end());
  up.on('error', () => { log(n + ' UPSTREAM-ERROR ' + req.url); clientSocket.destroy(); });
  clientSocket.on('error', () => up.destroy());
  clientSocket.on('close', () => up.destroy());
});
server.listen(port, bind, () => log('LISTEN ' + bind + ':' + port));
