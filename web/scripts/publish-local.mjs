// Publishes the built React SkillQuest to its own folder on this computer, where the desktop shortcut opens it:
//   C:\Users\<you>\Documents\SkillQuest New\SkillQuest.html   (+ SkillQuest.ico, the shortcut's icon)
// The folder is separate from the repository, so rebuilding or running the layout checks (which rewrite web/dist)
// never changes the copy you study in. Run after npm run build; the previous copy is kept as SkillQuest.previous.html,
// so one rename undoes an update. The old (classic) SkillQuest and its shortcut are never touched.
// Saved progress is in the browser (localStorage, keys skillquest-web-*), not in this folder: replacing the file keeps it.
// Usage: npm run publish:local   (or node scripts/publish-local.mjs [folder])
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const web = path.join(import.meta.dirname, '..');
const dest = path.resolve(process.argv[2] ?? path.join(os.homedir(), 'Documents', 'SkillQuest New'));
const built = path.join(web, 'dist', 'index.html');
if (!fs.existsSync(built)) { console.log('FAIL web/dist/index.html not found: run npm run build first'); process.exit(1); }
fs.mkdirSync(dest, { recursive: true });
const app = path.join(dest, 'SkillQuest.html');
if (fs.existsSync(app)) fs.copyFileSync(app, path.join(dest, 'SkillQuest.previous.html'));
fs.copyFileSync(built, app);
for (const f of ['SkillQuest.ico', 'SkillQuest-icon.png', 'SkillQuest-Beta.ico']) {   // Beta's icon is the SkillQuest Beta shortcut's (Nov 27)
  const icon = path.join(web, '..', 'assets', f);
  fs.copyFileSync(icon, path.join(dest, f));
}
console.log(`published ${(fs.statSync(app).size / 1024).toFixed(0)} KB to ${app}`);
// every publish is also kept as a dated version on the shelf (OneDrive\SkillQuest Versions) and tagged in git
if (!process.argv[2]) await import('./snapshot.mjs');
