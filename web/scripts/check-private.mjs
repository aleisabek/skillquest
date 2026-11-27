// Proves the public build never carries src/private.js (the vanilla app's real job list, git-ignored).
//  1. Isolated copy: web/.tmp/private-check holds a copy of ../src, ../labs/labs and web (node_modules is linked, not
//     copied). A harmless SENTINEL private.js replaces the real one there. The copy is built and its HTML searched.
//  2. The real build: if web/dist/index.html exists, it must not contain the job-list function name or any long line
//     of this machine's real src/private.js.
// Usage (from web/): npm run check:private
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const web = path.join(import.meta.dirname, '..');
const repo = path.join(web, '..');
let failed = false;
const ok = m => console.log('PASS ' + m);
const fail = m => { failed = true; console.log('FAIL ' + m); };

const copy = path.join(web, '.tmp', 'private-check');
const skip = new Set(['node_modules', 'dist', '.tmp', 'tsconfig.tsbuildinfo']);
fs.mkdirSync(copy, { recursive: true });
fs.cpSync(path.join(repo, 'src'), path.join(copy, 'src'), { recursive: true, force: true });
fs.cpSync(path.join(repo, 'labs', 'labs'), path.join(copy, 'labs', 'labs'), { recursive: true, force: true });
fs.cpSync(path.join(repo, 'assets'), path.join(copy, 'assets'), { recursive: true, force: true });   // the app's icons (Beta's is imported by main.tsx)
fs.mkdirSync(path.join(copy, 'web'), { recursive: true });
for (const f of fs.readdirSync(web)) if (!skip.has(f)) fs.cpSync(path.join(web, f), path.join(copy, 'web', f), { recursive: true, force: true });
const link = path.join(copy, 'web', 'node_modules');
// a link left from an older checkout can point at a folder that is gone: existsSync follows it and says no, so
// check the link itself and replace a broken one (unlinking a junction removes the link only, never its target)
let linked = false; try { fs.lstatSync(link); linked = true; } catch {}
if (linked && !fs.existsSync(link)) { fs.unlinkSync(link); linked = false; }
if (!linked) fs.symlinkSync(path.join(web, 'node_modules'), link, 'junction');

const SENTINEL = 'SQ-PRIVATE-SENTINEL-' + Date.now().toString(36);
fs.writeFileSync(path.join(copy, 'src', 'private.js'),
  `/* sentinel for check-private.mjs: harmless */\nfunction privateJobs(R){ return [{ name: '${SENTINEL}', status: '', items: [] }]; }\nvar SQ_PRIVATE_SENTINEL = '${SENTINEL}';\n`);
execFileSync(process.execPath, [path.join(web, 'node_modules', 'vite', 'bin', 'vite.js'), 'build', '--logLevel', 'warn'], { cwd: path.join(copy, 'web'), stdio: 'inherit' });
const html = fs.readFileSync(path.join(copy, 'web', 'dist', 'index.html'), 'utf8');
if (html.length < 100000) fail(`isolated build looks incomplete (${html.length} bytes)`);
else if (html.includes(SENTINEL) || html.includes('SQ_PRIVATE_SENTINEL')) fail('isolated build contains the sentinel private.js');
else ok(`isolated build with a sentinel src/private.js: ${(html.length / 1024).toFixed(0)} KB, no sentinel contents`);

const dist = path.join(web, 'dist', 'index.html');
const real = path.join(repo, 'src', 'private.js');
if (fs.existsSync(dist)) {
  const built = fs.readFileSync(dist, 'utf8');
  const lines = fs.existsSync(real) ? fs.readFileSync(real, 'utf8').split('\n').map(l => l.trim()).filter(l => l.length > 24 && !l.startsWith('/*') && !l.startsWith('*')) : [];
  const hit = lines.find(l => built.includes(l));
  if (/function privateJobs\b/.test(built) || hit) fail('web/dist/index.html contains private.js content' + (hit ? ` (a line ${hit.length} chars long)` : ''));
  else ok(`web/dist/index.html: no private.js content (${lines.length} real lines searched)`);
}
process.exit(failed ? 1 : 0);
