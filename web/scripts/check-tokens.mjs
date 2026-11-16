// Checks every look in src/styles/themes.css. Runs before each build (npm run build) and fails it on a problem.
//   1. contrast floors (WCAG ratio) for text, accents and status colors on the panel surface
//   2. status colors stay apart from each other and from the look's brand colors
//   3. every look stays dark
//   4. the depth ladder holds: stage well < page < card < controls, each step far enough apart to be seen
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../src/styles/themes.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const REQUIRED = ['bg', 'panel', 'raised', 'inset', 'border', 'border-strong', 'text', 'text-muted', 'text-faint',
  'accent', 'accent-2', 'on-accent', 'ok', 'bad', 'warn', 'xp'];

const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
const lum = h => { const [r, g, b] = rgb(h).map(v => v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const hue = h => { const [r, g, b] = rgb(h), mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; if (!d) return 0;
  const x = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; return (x * 60 + 360) % 360; };
const hueGap = (a, b) => { const d = Math.abs(hue(a) - hue(b)); return Math.min(d, 360 - d); };

// [foreground, background, minimum ratio, why]
const FLOORS = [
  ['text', 'panel', 10, 'body text'], ['text', 'raised', 9, 'body text on a raised surface'],
  ['text-muted', 'panel', 5.5, 'secondary text'], ['text-faint', 'panel', 3.6, 'labels and decoration'],
  ['accent', 'panel', 5, 'accent text and outlines'], ['accent-2', 'panel', 5, 'second accent'],
  ['on-accent', 'accent', 6, 'text on the main button'],
  ['ok', 'panel', 5, 'right-answer text'], ['bad', 'panel', 4.5, 'wrong-answer text'], ['warn', 'panel', 5, 'caution text'],
  ['border-strong', 'panel', 3, 'the outline of an answer option'], ['border-strong', 'raised', 3, 'the outline of a control on a card'],
  ['text-muted', 'raised', 5.5, 'secondary text on a control or the answer panel'],
  ['inset', 'ok', 7, 'the glyph on a "right" mark'], ['inset', 'bad', 5, 'the glyph on a "wrong" mark'], ['inset', 'warn', 7, 'the glyph on a "hinted" mark'],
];
// Depth (spec 5.1): [lower surface, higher surface, minimum ratio, why]. Order is checked too: lower must be darker.
const STEPS = [
  ['inset', 'bg', 1.015, 'the stage well is recessed below the page'], ['inset', 'panel', 1.06, 'the focal card stands off the stage well'],
  ['bg', 'panel', 1.04, 'panels stand off the page'], ['panel', 'raised', 1.06, 'controls stand off the card'],
];
// [a, b, minimum hue gap in degrees, why]
const APART = [
  ['accent', 'ok', 35, '"selected" must not look like "right"'], ['accent', 'bad', 30, '"selected" must not look like "wrong"'],
  ['accent-2', 'ok', 25, 'second accent vs right'], ['accent-2', 'bad', 25, 'second accent vs wrong'],
  ['ok', 'bad', 90, 'right vs wrong'], ['xp', 'accent', 15, 'XP has its own color'],
];

let bad = 0, looks = 0;
for (const [, name, body] of css.matchAll(/\[data-theme="([a-z]+)"\]\s*\{([^}]*)\}/g)) {
  looks++;
  const t = Object.fromEntries([...body.matchAll(/--sq-([a-z0-9-]+)\s*:\s*(#[0-9a-fA-F]{6})\b/g)].map(m => [m[1], m[2]]));
  const fail = msg => { bad++; console.log(`FAIL ${name}: ${msg}`); };
  const missing = REQUIRED.filter(k => !t[k]);
  if (missing.length) { fail('missing ' + missing.join(', ')); continue; }
  for (const [fg, bg, min, why] of FLOORS) { const r = ratio(t[fg], t[bg]); if (r < min) fail(`${fg} on ${bg} is ${r.toFixed(2)}:1, needs ${min}:1 (${why})`); }
  for (const [lo, hi, min, why] of STEPS) { const r = ratio(t[lo], t[hi]); if (lum(t[lo]) >= lum(t[hi]) || r < min) fail(`${hi} is only ${r.toFixed(3)}:1 above ${lo}, needs ${min}:1 and to be the lighter one (${why})`); }
  for (const [a, b, min, why] of APART) { const g = hueGap(t[a], t[b]); if (g < min) fail(`${a} and ${b} are ${g.toFixed(0)} degrees apart, need ${min} (${why})`); }
  const split = ratio(t.ok, t.bad);
  if (split < 1.6) fail(`ok and bad differ in brightness by only ${split.toFixed(2)}:1, need 1.6:1 (they must not rely on hue alone)`);
  if (lum(t.bg) > 0.012 || lum(t.panel) > 0.02 || lum(t.raised) > 0.03) fail('surfaces are too bright (every look stays dark)');
  console.log(`ok   ${name.padEnd(10)} text ${ratio(t.text, t.panel).toFixed(1)}  muted ${ratio(t['text-muted'], t.panel).toFixed(1)}  accent ${ratio(t.accent, t.panel).toFixed(1)}  ok/bad ${split.toFixed(2)}`);
}
if (looks < 7) { bad++; console.log(`FAIL expected 7 looks, found ${looks}`); }
if (bad) { console.log(`\n${bad} token problem(s)`); process.exit(1); }
console.log(`\ntokens: ${looks} looks pass`);
