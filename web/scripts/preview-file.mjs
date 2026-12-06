// THE WORKSHOP (Dec 6): builds the current code as "SkillQuest Preview", a copy to try before anything reaches the
// Study app. It is the full app with both editions (Stable and Beta, so the Version switch is there) and its own empty
// storage: every skillquest- name is renamed to sqpreview- (the shelf's sqhist- scheme, see snapshot.mjs), so a
// Preview can never read or change the real progress, settings or sync file. Previews share that storage with each
// other, so trying build after build keeps your test progress.
//   Documents\SkillQuest Preview\SkillQuest-Preview.html   (desktop: Workshop\SkillQuest Preview, opens in Chrome)
// It never touches web/dist, the installed Study app, OneDrive or git tags. Releasing is still build + publish:local.
// Usage: npm run preview:file   (or node scripts/preview-file.mjs [folder])
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const web = path.join(import.meta.dirname, '..');
const out = path.join(web, '.tmp', 'preview-build');
const dest = path.resolve(process.argv[2] ?? path.join(os.homedir(), 'Documents', 'SkillQuest Preview'));

execFileSync(process.execPath, [path.join(web, 'node_modules', 'vite', 'bin', 'vite.js'), 'build', '--outDir', out, '--emptyOutDir', '--logLevel', 'warn'],
  { cwd: web, stdio: 'inherit', env: { ...process.env, VITE_SQ_LANE: 'workshop' } });

const built = path.join(out, 'index.html');
if (!fs.existsSync(built)) { console.log('FAIL the Preview build wrote no index.html'); process.exit(1); }
const html = fs.readFileSync(built, 'utf8')
  .replaceAll('skillquest-', 'sqpreview-')
  .replace('<title>SkillQuest</title>', '<title>SkillQuest Preview</title>')
  // both editions retitle the tab per page (document.title=`SkillQuest · Today`); keep "Preview" in it
  .replaceAll('document.title=`SkillQuest · ', 'document.title=`SkillQuest Preview · ');
if (html.includes('skillquest-')) { console.log('FAIL a storage name was left unrenamed'); process.exit(1); }
if (!html.includes('<title>SkillQuest Preview</title>') || !html.includes('document.title=`SkillQuest Preview · ')) {
  console.log('FAIL the page title was not marked Preview'); process.exit(1);
}

fs.mkdirSync(dest, { recursive: true });
const file = path.join(dest, 'SkillQuest-Preview.html');
fs.writeFileSync(file, html);
console.log(`preview ${(Buffer.byteLength(html) / 1024).toFixed(0)} KB to ${file}`);
