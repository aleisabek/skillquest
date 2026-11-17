// V3: the React app's pure logic, run straight from its TypeScript under Node (Node strips the types itself).
//   - exam pace (web/src/drill/pace.ts): question 1 is never "behind" inside its own minute; ahead/behind are real
//   - the exam clock is wall-clock time, so a slept tab or a throttled timer cannot drift it
//   - milestones (web/src/motion/milestones.ts): only a RISE celebrates, never a first sighting or a fall
//   - combos: right answers in a row at the end of a run, skipping what is not answered yet
const path = require('path');
const { pathToFileURL } = require('url');
const web = f => pathToFileURL(path.join(__dirname, '..', 'web', 'src', f)).href;

let bad = 0;
const fail = (...a) => { bad++; console.log('FAIL', ...a); };
const eq = (got, want, what) => { if (JSON.stringify(got) !== JSON.stringify(want)) fail(what, 'got', JSON.stringify(got), 'want', JSON.stringify(want)); };

(async () => {
  const { examPace, examLeft } = await import(web('drill/pace.ts'));
  const { risen, trailingRight } = await import(web('motion/milestones.ts'));
  const { biggestGain, focusDomain, RANK_AFTER } = await import(web('jobprep/lever.ts'));
  const ref = await import(web('ref/reference.ts'));

  /* 1. pace on a 20-question, 20-minute exam (60 s a question) */
  eq(examPace(11, 0, 20, 1200), { state: 'on', secs: 0 }, 'Q1 at 0:11 used (the reported bug: it said 0:11 behind)');
  eq(examPace(59, 0, 20, 1200), { state: 'on', secs: 0 }, 'Q1 just inside its minute');
  eq(examPace(75, 0, 20, 1200), { state: 'behind', secs: 15 }, 'Q1 still open at 1:15 is 0:15 behind');
  eq(examPace(30, 1, 20, 1200), { state: 'ahead', secs: 30 }, 'one answered in 30 s is 0:30 ahead');
  eq(examPace(65, 1, 20, 1200), { state: 'on', secs: 0 }, 'one answered, 1:05 used: on pace');
  eq(examPace(300, 10, 20, 1200), { state: 'ahead', secs: 300 }, 'ten answered in five minutes');
  eq(examPace(1300, 20, 20, 1200), { state: 'behind', secs: 100 }, 'all answered but over the clock');
  eq(examPace(0, 0, 0, 0).state, 'on', 'an empty exam never throws');
  eq(examPace(-5, -1, 20, 1200), { state: 'on', secs: 0 }, 'a clock that went backwards reads as the start');
  /* a 45-question exam on 90 minutes (120 s each) uses its own allowance, not a fixed 60 s */
  eq(examPace(100, 0, 45, 5400), { state: 'on', secs: 0 }, '120 s allowance: 1:40 on Q1 is fine');
  eq(examPace(140, 0, 45, 5400), { state: 'behind', secs: 20 }, '120 s allowance: 2:20 on Q1 is behind');

  /* 2. the clock: wall time, never below zero, never above the total */
  eq(examLeft(1000, 1200, 1000 + 61_500), 1139, 'left after 61.5 s');
  eq(examLeft(1000, 1200, 1000 + 3_600_000), 0, 'a tab asleep for an hour reads 0, not negative');
  eq(examLeft(5000, 1200, 1000), 1200, 'a clock set back reads the full time');

  /* 3. milestones */
  const seen = new Map();
  eq(risen(seen, 'today', { learn: 1, all: 0 }), [], 'first sighting is a baseline');
  eq(risen(seen, 'today', { learn: 1, all: 0 }), [], 'no change, nothing');
  eq(risen(seen, 'today', { learn: 1, all: 1 }), ['all'], 'a rise celebrates');
  eq(risen(seen, 'today', { learn: 0, all: 0 }), [], 'a new day falls quietly');
  eq(risen(seen, 'today', { learn: 1, all: 0 }), ['learn'], 'and rises again');
  eq(risen(seen, 'other', { learn: 1 }), [], 'scopes are separate');

  /* 4. combos */
  eq(trailingRight(['right', 'right', 'right', 'now', 'todo']), 3, 'three right, then the open tail');
  eq(trailingRight(['right', 'wrong', 'right', 'right']), 2, 'a miss breaks it');
  eq(trailingRight(['right', 'assisted', 'right']), 1, 'a hint breaks it');
  eq(trailingRight(['right', 'right', undefined, undefined]), 2, 'Study leaves unanswered places undefined');
  eq(trailingRight([]), 0, 'empty');
  eq(trailingRight(['todo', 'now']), 0, 'nothing answered');

  /* 5. the biggest-gain domain: weight x share not retained; unmeasured and finished domains never win */
  const D = (n, weight, fixed, retained, measured = true) => ({ n, weight, fixed, retained, measured });
  eq(biggestGain([D(1, 12, 5, 0), D(2, 22, 9, 0), D(3, 18, 4, 0)]), 2, 'nothing retained: the heaviest domain');
  eq(biggestGain([D(1, 12, 5, 0), D(2, 22, 9, 9), D(3, 18, 4, 0)]), 3, 'a finished domain gives way');
  eq(biggestGain([D(1, 20, 4, 0), D(2, 40, 4, 2)]), 2, 'a tie goes to the heavier domain');
  eq(biggestGain([D(1, 30, 0, 0, false), D(2, 10, 5, 5)]), null, 'nothing left to gain');
  eq(biggestGain([]), null, 'no domains');
  /* the pick's label: ranked by retention only with history; before that, by weight, and a generator-only domain counts */
  const F = (n, weight, fixed, tried, retained, measured = true) => ({ n, weight, fixed, tried, retained, measured });
  eq(focusDomain([F(1, 12, 5, 0, 0), F(5, 20, 0, 0, 0), F(4, 28, 9, 0, 0)]), { n: 4, basis: 'weight' }, 'fresh: the heaviest practice area, by weight');
  eq(focusDomain([F(1, 12, 5, 0, 0), F(4, 28, 0, 0, 0, false)]), { n: 1, basis: 'weight' }, 'fresh: a domain with no practice is never the pick');
  eq(focusDomain([F(1, 12, 5, 5, 0), F(4, 28, 9, RANK_AFTER, 9)]), { n: 1, basis: 'retention' }, 'with history: the gap, not the weight');

  /* 6. the Field kit: real ports in order, no repeats, and the same safety rule as the Offensive Security track */
  const portOk = p => /^\d{1,5}([-/]\d{1,5})?$/.test(p) && p.split(/[-/]/).every(x => Number(x) > 0 && Number(x) < 65536);
  for (const p of ref.PORTS) if (!portOk(p.port)) fail('field kit: not a port', p.port);
  const seenP = new Set(); for (const p of ref.PORTS) { if (seenP.has(p.port)) fail('field kit: repeated port', p.port); seenP.add(p.port); }
  const nums = ref.PORTS.map(p => Number(p.port.split(/[-/]/)[0]));
  if (nums.some((n, i) => i && n < nums[i - 1])) fail('field kit: ports out of order');
  for (const p of ref.PORTS) if (p.insecure && !p.secure) fail('field kit: replaces a plaintext protocol but is not marked encrypted', p.name);
  if (ref.TACTICS.length !== 14 || new Set(ref.TACTICS.map(t => t.id)).size !== 14) fail('field kit: ATT&CK has 14 distinct Enterprise tactics');
  if (ref.RISKS.length !== 10) fail('field kit: OWASP lists 10 risks');
  /* the Offensive Security safety scan's own patterns, read from its test file and applied to every line of the kit.
     eval is safe here: the source is this repo's own test file, and its list holds regex literals, which JSON cannot carry.
     Reading it (not copying it) means the kit can never fall behind a pattern added there. */
  const safety = require('fs').readFileSync(path.join(__dirname, 'feature-offsec-safety.js'), 'utf8');
  const at = safety.indexOf('const BANNED = [');
  const banned = eval('(' + safety.slice(at + 'const BANNED = '.length, safety.indexOf('];', at) + 1) + ')');
  if (!Array.isArray(banned) || banned.length < 10) fail('field kit: could not read the safety scanner list');
  const text = JSON.stringify([ref.PORTS, ref.COMMANDS, ref.TACTICS, ref.RISKS, ref.KEYS]);
  for (const [re, what] of banned) if (re.test(text)) fail('field kit trips the safety scan:', what);
  if (!banned.some(([re]) => re.test('nmap -sV'))) fail('field kit: the borrowed scanner misses an attack tool');
  eq(ref.matches('', 'x'), true, 'an empty search keeps everything');
  eq(ref.matches('LDAP', 'ldaps over tls'), true, 'search ignores case');

  if (bad) { console.log(`${bad} V3 web check(s) failed`); process.exit(1); }
  console.log('✔ V3 web logic: exam pace and clock, milestones, combos, biggest-gain domain, Field kit content and safety');
})().catch(e => { console.log('FAIL', e); process.exit(1); });
