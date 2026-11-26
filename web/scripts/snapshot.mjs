// Keeps a copy of every published SkillQuest, so the progress and changes over time are documented and each version
// can still be opened with one click (on the laptop and, through OneDrive, on the Mac):
//   OneDrive\SkillQuest Versions\
//     index.html                              the version shelf: every version, newest first, with what changed
//     SkillQuest-2026-11-26-651727c.html      one file per version (the full app, opens on its own, with its own
//                                             empty storage: see ISOLATED below)
//     versions.json                           the list the shelf is drawn from
// Each snapshot also gets a git tag (app/2026-11-26-651727c) on the commit it was built from, so its source is one
// `git checkout` away. Tags stay local: the GitHub repo is public and SkillQuest is private for now.
// Run by publish-local.mjs after each publish; on its own: node scripts/snapshot.mjs [--label "what this version is"]
// (without --label the headline is the latest commit's subject)
// Add an older build by hand: node scripts/snapshot.mjs --file <path.html> --date 2026-11-25T04:08 --label "what it was"
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const web = path.join(import.meta.dirname, '..');
const shelf = path.join(os.homedir(), 'OneDrive', 'SkillQuest Versions');
const arg = (name) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : undefined; };
const git = (...a) => { try { return execFileSync('git', a, { cwd: web, encoding: 'utf8' }).trim(); } catch { return ''; } };

fs.mkdirSync(shelf, { recursive: true });
const listFile = path.join(shelf, 'versions.json');
const versions = fs.existsSync(listFile) ? JSON.parse(fs.readFileSync(listFile, 'utf8')) : [];

const manual = arg('--file');
const source = manual ? path.resolve(manual) : path.join(web, 'dist', 'index.html');
if (!fs.existsSync(source)) { console.log(`FAIL ${source} not found`); process.exit(1); }

let entry;
if (manual) {
  const date = arg('--date') ?? fs.statSync(source).mtime.toISOString();
  entry = { date, hash: arg('--hash') ?? '', branch: '', title: arg('--label') ?? 'Older build', changes: [], note: arg('--note') ?? '' };
} else {
  const hash = git('rev-parse', '--short', 'HEAD');
  const last = versions.filter((v) => v.hash).sort((a, b) => b.date.localeCompare(a.date))[0];
  const range = arg('--since') ? `${arg('--since')}..HEAD` : last ? `${last.hash}..HEAD` : 'HEAD~10..HEAD';
  const changes = git('log', '--format=%s', '-n', '40', range).split('\n').filter(Boolean);
  entry = { date: new Date().toISOString(), hash, branch: git('rev-parse', '--abbrev-ref', 'HEAD'), title: arg('--label') ?? git('log', '-1', '--format=%s'), changes };
  if (git('status', '--porcelain', '--untracked-files=no')) entry.title += ' (with uncommitted changes)';
}
const day = entry.date.slice(0, 10);
entry.file = `SkillQuest-${day}${entry.hash ? '-' + entry.hash : '-' + entry.date.slice(11, 16).replace(':', '')}.html`;
/* ISOLATED: every place the app saves (progress, settings, labs, audio, the sync file, backups) is renamed from
   skillquest-… to sqhist-<version>-…, so a snapshot starts empty and can never read or overwrite the real progress
   (all file:// pages share one browser storage). Same scheme as the Nov 24 History shelf. */
const slug = entry.file.replace(/^SkillQuest-|\.html$/g, '');
const html = fs.readFileSync(source, 'utf8').replaceAll('skillquest-', `sqhist-${slug}-`);
if (html.includes('skillquest-')) { console.log('FAIL a storage name was left unrenamed'); process.exit(1); }
fs.writeFileSync(path.join(shelf, entry.file), html);
entry.kb = Math.round(Buffer.byteLength(html) / 1024);

const kept = versions.filter((v) => v.file !== entry.file);
kept.push(entry);
kept.sort((a, b) => b.date.localeCompare(a.date));
fs.writeFileSync(listFile, JSON.stringify(kept, null, 2));

if (entry.hash) {
  const tag = `app/${day}-${entry.hash}`;
  if (!git('tag', '--list', tag)) git('tag', '-a', tag, '-m', `Published SkillQuest ${day}: ${entry.title}`);
}

/* the shelf page: drawn from the list, no network, opens straight from disk */
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const when = (iso) => new Date(iso).toLocaleString('en-US', { year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
const cards = kept.map((v, i) => `
  <article${i === 0 ? ' class="now"' : ''}>
    <header><time datetime="${esc(v.date)}">${esc(when(v.date))}</time>${i === 0 ? '<span class="tag">current</span>' : ''}${v.hash ? `<code>${esc(v.hash)}</code>` : ''}</header>
    <h2>${esc(v.title)}</h2>
    ${v.note ? `<p>${esc(v.note)}</p>` : ''}
    ${v.changes.length > 1 ? `<details><summary>${v.changes.length} changes in this version</summary><ul>${v.changes.map((c) => `<li>${esc(c)}</li>`).join('')}</ul></details>` : ''}
    <a href="${encodeURI(v.file)}">Open this version</a> <small>${v.kb} KB${v.branch ? ' · ' + esc(v.branch) : ''}</small>
  </article>`).join('');
fs.writeFileSync(path.join(shelf, 'index.html'), `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>SkillQuest versions</title>
<style>
  :root { color-scheme: dark; --bg: #0b1210; --panel: #121c19; --line: #24332e; --text: #dfe8e4; --mute: #8fa39b; --brass: #c9a45c; }
  body { margin: 0; background: var(--bg); color: var(--text); font: 15px/1.5 system-ui, sans-serif; }
  main { max-width: 760px; margin: 0 auto; padding: 40px 16px 64px; }
  h1 { font: 600 13px/1 ui-monospace, monospace; letter-spacing: .3em; text-transform: uppercase; color: var(--mute); margin: 0 0 6px; }
  .lede { color: var(--mute); margin: 0 0 28px; }
  article { background: var(--panel); border: 1px solid var(--line); border-radius: 12px; padding: 16px 18px; margin: 0 0 12px; }
  article.now { border-color: color-mix(in srgb, var(--brass) 55%, var(--line)); }
  header { display: flex; gap: 10px; align-items: center; color: var(--mute); font-size: 13px; }
  .tag { color: var(--brass); font: 600 11px ui-monospace, monospace; letter-spacing: .12em; text-transform: uppercase; }
  code { margin-left: auto; font: 12px ui-monospace, monospace; color: var(--mute); }
  h2 { font-size: 16px; font-weight: 600; margin: 6px 0 8px; }
  article p { color: var(--mute); margin: 0 0 10px; }
  details { color: var(--mute); margin: 0 0 10px; } summary { cursor: pointer; } ul { margin: 6px 0 0; padding-left: 20px; }
  a { color: var(--brass); font-weight: 600; text-decoration: none; } a:hover { text-decoration: underline; }
  small { color: var(--mute); margin-left: 8px; }
</style></head>
<body><main>
  <h1>SkillQuest versions</h1>
  <p class="lede">Every published version, newest first. Each opens on its own and starts empty: none of them can see or change your real progress, so explore freely.</p>
  ${cards}
</main></body></html>
`);
console.log(`snapshot ${entry.file} (${entry.kb} KB) saved to ${shelf}; ${kept.length} version(s) on the shelf`);
