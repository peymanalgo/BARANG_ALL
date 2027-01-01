// A stand-in for GitHub on plain HTTP, for the updater's "GitHub says no" paths that the real API cannot be asked to show.
//
//   node tools/updater-api-stub.js [port]        (default 18081; state in storage/update/test/stub-mode.json: { limit: true | false })
//     GET /raw/<repo>/<sha>/<path>              → the connection is closed (raw.githubusercontent.com unreachable from the server)
//     GET /api/repos/<repo>/git/blobs/<sha>     → the blob's bytes from git (git cat-file) — or 403 with x-ratelimit-* while limit is on
//     GET /api/repos/<repo>/<anything else>     → 403 with x-ratelimit-* while limit is on, else 200 {}
//   Used through a copy of Updater.php whose API/RAW constants point here: php tools/updater-download-test.php --probe
// Development only; tools/ never goes to the server.
const http = require('http'), fs = require('fs'), path = require('path'), cp = require('child_process');
const root = path.resolve(__dirname, '..');
const state = path.join(root, 'storage', 'update', 'test', 'stub-mode.json');
const mode = () => { try { return JSON.parse(fs.readFileSync(state, 'utf8')); } catch (e) { return { limit: false }; } };
const log = (line) => { fs.mkdirSync(path.dirname(state), { recursive: true }); fs.appendFileSync(path.join(path.dirname(state), 'stub.log'), new Date().toISOString().slice(11, 23) + ' ' + line + '\n'); };

http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  log(req.method + ' ' + req.url + (mode().limit ? ' [limit]' : ''));
  if (url.pathname.startsWith('/raw/')) {
    req.socket.destroy();
    return;
  }
  if (!url.pathname.startsWith('/api/')) {
    res.writeHead(404);
    res.end();
    return;
  }
  if (mode().limit) {
    res.writeHead(403, { 'content-type': 'application/json; charset=utf-8', 'x-ratelimit-limit': '60', 'x-ratelimit-remaining': '0', 'x-ratelimit-reset': String(Math.floor(Date.now() / 1000) + 1800) });
    res.end(JSON.stringify({ message: 'API rate limit exceeded for 203.0.113.7. (But here\'s the good news: Authenticated requests get a higher rate limit. Check out the documentation for more details.)' }));
    return;
  }
  const blob = url.pathname.match(/\/git\/blobs\/([0-9a-f]{40})$/);
  if (blob) {
    const body = cp.execSync('git cat-file blob ' + blob[1], { cwd: root, maxBuffer: 64 * 1024 * 1024 });
    res.writeHead(200, { 'content-type': 'application/octet-stream', 'content-length': String(body.length), 'x-ratelimit-limit': '60', 'x-ratelimit-remaining': '3', 'x-ratelimit-reset': String(Math.floor(Date.now() / 1000) + 600) });
    res.end(body);
    return;
  }
  res.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'x-ratelimit-limit': '60', 'x-ratelimit-remaining': '55' });
  res.end('{}');
}).listen(Number(process.argv[2] || 18081), '0.0.0.0', () => log('LISTEN ' + (process.argv[2] || 18081)));
