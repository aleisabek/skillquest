// The learning engine (src/engine.js) must load and run with no page at all: no document, no localStorage, no app.js.
// The React build in web/ loads it exactly this way (the content files, engine.js and a small prelude), so this check
// fails as soon as engine.js starts to depend on the page, or the build stops placing it directly before app.js.
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const js = fs.readFileSync(__dirname + '/.tmp/script.js', 'utf8');
const src = f => fs.readFileSync(path.join(__dirname, '..', 'src', f), 'utf8');
const MARK = '/* ===================== STATE';
const engine = src('engine.js'), app = src('app.js');
let bad = 0, n = 0;
const expect = (ok, what) => { n++; if (!ok) { bad++; console.log('FAIL', what); } };

/* 1. where it sits */
expect(engine.startsWith(MARK), 'engine.js starts with the STATE marker (the other checks split the built script on it)');
expect(!app.includes(MARK), 'app.js no longer carries the STATE marker');
expect(js.split(MARK).length === 2, 'the built script has the STATE marker exactly once');
expect(js.endsWith(engine + app), 'the built script ends with engine.js directly followed by app.js');

/* 2. it never names the page (comments aside) */
const code = engine.replace(/\/\*[\s\S]*?\*\//g, '');
for (const w of ['document', 'localStorage', 'sessionStorage', 'window', 'navigator', 'indexedDB', 'matchMedia'])
  expect(!new RegExp('\\b' + w + '\\b').test(code), 'engine.js does not mention ' + w);

/* 3. it runs with nothing but the content files and the five names the page supplies */
const ctx = { console, structuredClone };
vm.createContext(ctx);
vm.runInContext(js.split(MARK)[0] + '\n' + [
  'var S, saveBlocked = false, saves = 0, toasts = 0;',
  'function save(){ saves++; return true; } function toast(){ toasts++; } function header(){}',
  engine,
  'S = structuredClone(DEFAULT);',
  'globalThis.E = { DEFAULT, BOX_DAYS, dayStr, addDays, rateCard, cardDue, cardStatus, quizRight, quizStatus, dailyPlan, todaySteps, isFullDay, recountStreak,',
  '  mergeProgress, stableStr, sanitizeBackup, levelStats, mastery, addXP, rankOf, termNorm, sqlNorm, tableHTML, skillById,',
  '  get S(){ return S; }, set S(v){ S = v; }, get saves(){ return saves; } };',
].join('\n'), ctx);
const E = ctx.E, today = E.dayStr();

const first = E.rateCard(undefined, true);
expect(first && first.box === 1 && first.seen === today && first.due === E.addDays(today, E.BOX_DAYS[1]), 'a new card rated "got it" goes to box 1 and is due after that box\'s gap');
expect(E.rateCard({ box: 2, due: E.addDays(today, 2) }, true) === null, 'a card that is not due yet is practice only (no new record)');
expect(E.rateCard({ box: 4, due: today }, false).box === 1, 'a missed card goes back to box 1');
expect(E.cardDue(0) === true && E.cardStatus(0) === 'new', 'a card never seen is due and New');

expect(E.quizStatus(0) === 'new', 'a question never answered is New');
E.quizRight('q0');
expect(E.quizStatus(0) === 'learning', 'right once is still Learning (two different days are needed)');
E.S.qfirst.q0 = E.addDays(today, -1);
expect(E.quizStatus(0) === 'retained', 'right on two different days is Retained');

const plan = E.dailyPlan();
expect(plan.day === today && plan.ids.length === 3 && plan.ids.every(id => E.skillById(id)), 'a fresh start gets a daily plan of three real skills');
expect(E.saves > 0, 'the plan was saved through the page\'s save()');
expect(E.todaySteps().lessons.length === 3, 'today\'s steps list one lesson per planned skill');

expect(E.isFullDay({ learn: true, practice: true, apply: true, rev: true }) && !E.isFullDay({ learn: true, practice: true, apply: true, rev: false }), 'a day is full only with the loop done and reviews handled');
const days = { [E.addDays(today, -1)]: { learn: true, practice: true, apply: true, rev: true }, [today]: { learn: true, practice: true, apply: true, rev: true } };
expect(E.recountStreak({ days, streak: 0, best: 0, lastFull: null }).streak === 2, 'two full days in a row recount to a streak of 2');

const a = Object.assign(structuredClone(E.DEFAULT), { xp: 5, cards: { c0: { box: 3, due: today } } });
const b = Object.assign(structuredClone(E.DEFAULT), { xp: 9, cards: { c1: { box: 1, due: today } } });
const m1 = E.mergeProgress(a, b), m2 = E.mergeProgress(b, a);
expect(m1.xp === 9 && m1.cards.c0 && m1.cards.c1, 'a merge keeps the higher XP and both devices\' cards');
expect(E.stableStr(m1) === E.stableStr(m2), 'a merge gives the same progress whichever device is merged into the other');

expect(E.sanitizeBackup({ hello: 1 }) === null, 'a file that is not a backup is refused');
const clean = E.sanitizeBackup({ xp: '7', cards: { c0: { box: 99, due: today }, c1: { box: 2, due: 'soon' } }, notes: { x: '<b>hi</b>' }, __proto__: { evil: 1 } });
expect(clean && clean.xp === 7 && clean.cards.c0.box === 5 && !clean.cards.c1, 'a backup is cleaned: numbers clamped, records with a bad date dropped');

E.S = structuredClone(E.DEFAULT); E.addXP(10);
expect(E.S.xp === 10 && Array.isArray(E.rankOf(10).r), 'XP is added and has a rank');
expect(E.termNorm('ls   -la') === 'ls -la' && E.termNorm("'ls -la'") === null, 'the terminal checker is here: spacing is ignored, a quoted whole command is not the command');
expect(E.sqlNorm('SELECT  *  FROM tickets ;') === 'select*from tickets', 'the SQL checker is here');
expect(E.tableHTML(['a'], [[null]]).includes('NULL'), 'the result table builder is here (the generators need it)');

console.log('engine checks ' + n + ' | no page needed | problems ' + bad);
process.exit(bad ? 1 : 0);
