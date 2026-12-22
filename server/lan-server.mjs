// Mini-Server für den Betrieb im lokalen WLAN (ohne Internet, ohne Abhängigkeiten)
// - liefert die gebaute App aus dist/ aus
// - nimmt den öffentlichen Live-Snapshot per PUT /api/live.json entgegen (vom Admin-iPad)
// - liefert ihn per GET /api/live.json an die Handys (QR-Code /live)
// Start: npm run lan   (oder: node server/lan-server.mjs [port])
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist');
const dataFile = path.resolve(path.dirname(fileURLToPath(import.meta.url)), 'live-data.json');
const port = Number(process.argv[2] || process.env.PORT || 8080);
// live.json (Rangliste) und live-assets.json (Logos für die Gäste-Seite)
const store = {};
const fileOf = (name) => (name === 'live.json' ? dataFile : dataFile.replace(/\.json$/, `-${name}`));
for (const n of ['live.json', 'live-assets.json']) if (fs.existsSync(fileOf(n))) store[n] = fs.readFileSync(fileOf(n), 'utf8');

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.json': 'application/json',
  '.woff2': 'font/woff2', '.woff': 'font/woff', '.png': 'image/png', '.jpg': 'image/jpeg', '.webmanifest': 'application/manifest+json' };

http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,PUT,POST,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.end();
  const m = url.pathname.match(/\/api\/(live(?:-assets)?\.json)$/);
  if (m) {
    const name = m[1];
    if (req.method === 'PUT' || req.method === 'POST') {
      let body = '';
      req.on('data', (c) => { body += c; if (body.length > 20e6) req.destroy(); });
      req.on('end', () => {
        try { JSON.parse(body); store[name] = body; fs.writeFile(fileOf(name), body, () => {}); res.end('{"ok":true}'); }
        catch { res.statusCode = 400; res.end('{"ok":false}'); }
      });
      return;
    }
    res.setHeader('Content-Type', 'application/json'); res.setHeader('Cache-Control', 'no-store');
    if (!store[name]) { res.statusCode = 404; return res.end('{}'); }
    return res.end(store[name]);
  }
  let file = path.join(root, decodeURIComponent(url.pathname));
  if (!file.startsWith(root)) { res.statusCode = 403; return res.end(); }
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(root, 'index.html');
  res.setHeader('Content-Type', TYPES[path.extname(file)] || 'application/octet-stream');
  fs.createReadStream(file).pipe(res);
}).listen(port, '0.0.0.0', () => {
  const ips = Object.values(os.networkInterfaces()).flat().filter((i) => i && i.family === 'IPv4' && !i.internal).map((i) => i.address);
  console.log(`\n  Sjoelbak LAN-Server läuft:`);
  console.log(`  ➜ Lokal:  http://localhost:${port}/`);
  ips.forEach((ip) => console.log(`  ➜ WLAN:   http://${ip}:${port}/   (diese Adresse am iPad öffnen)`));
  console.log(`\n  Im Setup → Backup, PDF & Sync → „LAN-Server (WLAN)“ wählen.\n`);
});
