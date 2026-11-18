// Makes the desktop icon for the React SkillQuest: SkillQuest.ico (16-256px) and SkillQuest-icon.png (256px).
// The same reticle as the favicon in index.html: three strokes and a dot, so it reads at 16px. From 48px up it
// gains a faint outer ring and a gradient. Rendered by headless Edge (or Chrome) from SVG, so no image library is needed.
// Usage: node scripts/make-icons.mjs <output folder>
import { spawn, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const outDir = path.resolve(process.argv[2] ?? path.join(import.meta.dirname, '..', '.tmp', 'icons'));
fs.mkdirSync(outDir, { recursive: true });
const SIZES = [16, 24, 32, 48, 64, 128, 256];

const small = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'><rect width='32' height='32' rx='7' fill='#0d1620'/><circle cx='16' cy='16' r='8.5' fill='none' stroke='#5fd4c4' stroke-width='2.6'/><path d='M16 3.5v6M16 22.5v6M3.5 16h6M22.5 16h6' stroke='#5fd4c4' stroke-width='2.6' stroke-linecap='round'/><circle cx='16' cy='16' r='2.6' fill='#e8f3f1'/></svg>`;
const large = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 256 256'>
  <defs><linearGradient id='g' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='#16273a'/><stop offset='1' stop-color='#0a1219'/></linearGradient>
  <radialGradient id='h' cx='.5' cy='.42' r='.6'><stop offset='0' stop-color='#5fd4c4' stop-opacity='.16'/><stop offset='1' stop-color='#5fd4c4' stop-opacity='0'/></radialGradient></defs>
  <rect width='256' height='256' rx='56' fill='url(#g)'/><rect width='256' height='256' rx='56' fill='url(#h)'/>
  <rect x='3' y='3' width='250' height='250' rx='53' fill='none' stroke='#5fd4c4' stroke-opacity='.22' stroke-width='3'/>
  <circle cx='128' cy='128' r='96' fill='none' stroke='#5fd4c4' stroke-opacity='.28' stroke-width='5' stroke-dasharray='14 12'/>
  <circle cx='128' cy='128' r='66' fill='none' stroke='#5fd4c4' stroke-width='18'/>
  <path d='M128 26v52M128 178v52M26 128h52M178 128h52' stroke='#5fd4c4' stroke-width='18' stroke-linecap='round'/>
  <circle cx='128' cy='128' r='19' fill='#e8f3f1'/></svg>`;

function findBrowser() {
  for (const r of [process.env['ProgramFiles(x86)'], process.env.ProgramFiles, process.env.LOCALAPPDATA].filter(Boolean))
    for (const p of ['Microsoft/Edge/Application/msedge.exe', 'Google/Chrome/Application/chrome.exe'])
      if (fs.existsSync(path.join(r, p))) return path.join(r, p);
  return null;
}
const profile = path.join(import.meta.dirname, '..', '.tmp', 'icon-profile');
fs.mkdirSync(profile, { recursive: true });
const portFile = path.join(profile, 'DevToolsActivePort');
if (fs.existsSync(portFile)) fs.unlinkSync(portFile);
const proc = spawn(findBrowser(), ['--headless=new', '--disable-gpu', '--no-first-run', '--remote-debugging-port=0', '--user-data-dir=' + profile, 'about:blank'], { stdio: 'ignore' });
try {
  for (let i = 0; i < 150 && !fs.existsSync(portFile); i++) await new Promise(r => setTimeout(r, 100));
  const port = fs.readFileSync(portFile, 'utf8').split('\n')[0];
  const target = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(t => t.type === 'page');
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((y, n) => { ws.onopen = y; ws.onerror = n; });
  let id = 0; const waiting = new Map();
  ws.onmessage = e => { const m = JSON.parse(e.data); if (waiting.has(m.id)) { waiting.get(m.id)(m); waiting.delete(m.id); } };
  const send = (method, params) => new Promise(y => { const k = ++id; waiting.set(k, y); ws.send(JSON.stringify({ id: k, method, params })); });
  const expr = `(async () => { const out = {};
    for (const n of ${JSON.stringify(SIZES)}) {
      const img = new Image(); img.src = 'data:image/svg+xml,' + encodeURIComponent(n >= 48 ? ${JSON.stringify(large)} : ${JSON.stringify(small)});
      await img.decode();
      const c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d');
      x.imageSmoothingQuality = 'high'; x.drawImage(img, 0, 0, n, n); out[n] = c.toDataURL('image/png').split(',')[1];
    } return out; })()`;
  const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
  const pngs = Object.fromEntries(Object.entries(r.result.result.value).map(([n, b]) => [n, Buffer.from(b, 'base64')]));
  // ICO with PNG entries (Windows Vista and later): a 6-byte header, a 16-byte entry per size, then the PNGs
  const head = Buffer.alloc(6); head.writeUInt16LE(0, 0); head.writeUInt16LE(1, 2); head.writeUInt16LE(SIZES.length, 4);
  let offset = 6 + 16 * SIZES.length; const entries = [], data = [];
  for (const n of SIZES) {
    const png = pngs[n], e = Buffer.alloc(16);
    e.writeUInt8(n >= 256 ? 0 : n, 0); e.writeUInt8(n >= 256 ? 0 : n, 1); e.writeUInt8(0, 2); e.writeUInt8(0, 3);
    e.writeUInt16LE(1, 4); e.writeUInt16LE(32, 6); e.writeUInt32LE(png.length, 8); e.writeUInt32LE(offset, 12);
    offset += png.length; entries.push(e); data.push(png);
  }
  fs.writeFileSync(path.join(outDir, 'SkillQuest.ico'), Buffer.concat([head, ...entries, ...data]));
  fs.writeFileSync(path.join(outDir, 'SkillQuest-icon.png'), pngs[256]);
  fs.writeFileSync(path.join(outDir, 'SkillQuest-icon-32.png'), pngs[32]);
  console.log('icons written to', outDir);
  ws.close();
} finally { try { execFileSync('taskkill', ['/PID', String(proc.pid), '/T', '/F'], { stdio: 'ignore' }); } catch { /* gone */ } }
