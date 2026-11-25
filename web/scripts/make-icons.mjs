import fs from 'node:fs';
import path from 'node:path';

// Package the approved Circuit Folio renders for callers that need an icon folder.
const source = path.resolve(import.meta.dirname, '../../assets');
const destination = path.resolve(process.argv[2] ?? path.join(import.meta.dirname, '../.tmp/icons'));
fs.mkdirSync(destination, { recursive: true });
for (const file of ['SkillQuest.ico', 'SkillQuest-icon.png', 'SkillQuest-icon-32.png']) {
  if (source !== destination) fs.copyFileSync(path.join(source, file), path.join(destination, file));
}
console.log('icons written to', destination);
