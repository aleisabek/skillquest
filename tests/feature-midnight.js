// Midnight and rotation. (1) Work begun before midnight and finished after it counts for the day it started; the
// new day's Today always starts fresh. (2) Today rotates: a skill holds a slot at most PLAN_RUN days in a row, then
// rests (longer the stronger it is), so a learner stuck at a middling score no longer gets the same lessons every day.
// The clock is faked: TODAY is the date dayStr() returns.
const fs = require('fs');
const vm = require('vm');
const js = fs.readFileSync(__dirname + '/.tmp/script.js', 'utf8');
const [before, app] = js.split('/* ===================== STATE');
const grab = n => { const i = app.indexOf('function ' + n + '('); if (i < 0) throw new Error('missing ' + n); return app.slice(i, app.indexOf('\n}', i) + 2); };
const line = n => { const i = app.indexOf(n); if (i < 0) throw new Error('missing ' + n); return app.slice(i, app.indexOf('\n', i)); };

const ctx = { console, structuredClone };
vm.createContext(ctx);
vm.runInContext(before + '\n' + [
  'var TODAY = "2026-11-20"; var S;',
  line('const KEY'), line('const DEFAULT'), line('let saveBlocked'), line('const QUIZ_FADE'), line('const QUIZ_DAYS'),
  'function toast(){} function header(){} function save(){} function addXP(n){ S.xp += n; }',
  line('function dayStr(').replace('d = d || new Date();', 'if(!d) return TODAY;'), line('function addDays('), line('function dayNum('), line('function esc('),
  line('function cardId('), line('function quizId('), line('function cardDue('), grab('quizStatus'), line('function fadingQuiz('),
  app.slice(app.indexOf('const PATH'), app.indexOf('};', app.indexOf('const PATH')) + 2), line('const isGated'), grab('trackOpen'),
  'function track(id){ return TRACKS.find(t=>t.id===id); }', line('const PRACTICE_N'), line('const PLAN_RUN'), line('const restDays'), line('function pathSkills('), line('const skillLevel'), grab('trackL1Avg'), line('function hashStr('),
  grab('dailyPlan'), line('const SCEN_TRACK'), grab('applyRep'), grab('lessonNeeded'), grab('todaySteps'), grab('syncPlanFlags'), line('function afterStep('),
  grab('finishMission'), grab('completeMission'), line('function afterStepOn('), grab('settlePastDay'), line('const REVIEW_CAP'), line('const STEP_KEYS'), grab('isFullDay'),
  line('function dueReviewCount('), line('const reviewsOk'), grab('checkReviews'), grab('noteReview'), grab('checkFullDay'),
  'globalThis.T = { dailyPlan, todaySteps, completeMission, finishMission, noteReview, recordSkill, skillScore, lessonNeeded, addDays, restDays, PLAN_RUN, DEFAULT,',
  '  get S(){ return S; }, set S(v){ S = v; }, set today(v){ TODAY = v; } };'
].join('\n'), ctx);
const T = ctx.T;
let bad = 0; const fail = (...a) => { bad++; console.log('FAIL', ...a); };
const X = '2026-11-20', NEXT = '2026-11-21';
const fresh = extra => { T.today = X; T.S = Object.assign(structuredClone(T.DEFAULT), { journal: [] }, extra || {}); };
const readAll = (plan, day) => plan.ids.forEach(id => { T.S.lessons[id] = day; });

/* 1. the whole loop started at 11:50 pm and finished after midnight counts for that day, not the new one */
fresh();
const p1 = T.dailyPlan(); readAll(p1, X);
T.completeMission('p0', X); T.completeMission('p1', X);
T.today = NEXT;   /* the clock passes midnight mid-session */
T.finishMission({ mission: 'p2', right: 1, day: X });
T.completeMission('apply', X);
const d1 = T.S.days[X] || {};
if (!(d1.p0 && d1.p1 && d1.p2 && d1.apply)) fail('steps begun before midnight should be recorded on that day', JSON.stringify(d1));
if (!d1.practice || !d1.learn) fail('the earlier day\'s Learn and Practice flags should settle after midnight', JSON.stringify(d1));
if (T.S.lastFull !== X || T.S.streak !== 1) fail('the earlier day should become a full day with nothing due', T.S.lastFull, T.S.streak);
const n1 = T.S.days[NEXT] || {};
if (['p0', 'p1', 'p2', 'apply', 'learn', 'practice', 'rev'].some(k => n1[k])) fail('nothing may be ticked on the new day', JSON.stringify(n1));
const st1 = T.todaySteps();
if (st1.plan.day !== NEXT) fail('the new day must get its own plan', st1.plan.day);
if (st1.practiced || st1.applied || st1.practice.some(Boolean)) fail('the new day\'s Today must start fresh', JSON.stringify(st1.practice), st1.applied);
if (st1.lessons.some(l => l.state === 'read')) fail('no lesson may count as read on the new day', JSON.stringify(st1.lessons));
if (!st1.plan.prev || st1.plan.prev.day !== X) fail('the new plan should keep the day before as prev');

/* 2. the earlier day settles even after the new day's plan has replaced it (S.plan.prev) */
fresh();
const p2 = T.dailyPlan(); readAll(p2, X); T.completeMission('p0', X); T.completeMission('p1', X);
T.today = NEXT; T.dailyPlan();   /* Today was opened on the new day first */
T.completeMission('p2', X); T.completeMission('apply', X);
if (T.S.lastFull !== X) fail('an earlier day should still settle through plan.prev', T.S.lastFull);
if (T.todaySteps().practice.some(Boolean)) fail('the new day stays fresh');

/* 3. a streak carries across: a full day before X, X finished after midnight, so the streak is 2 and shows as live */
fresh({ days: { '2026-11-19': { learn: true, practice: true, apply: true, rev: true } }, lastFull: '2026-11-19', streak: 1 });
const p3 = T.dailyPlan(); readAll(p3, X); ['p0', 'p1'].forEach(k => T.completeMission(k, X));
T.today = NEXT; T.completeMission('p2', X); T.completeMission('apply', X);
if (T.S.streak !== 2 || T.S.lastFull !== X) fail('finishing after midnight keeps the streak going', T.S.streak, T.S.lastFull);

/* 4. reviews from a session begun before midnight count for that day */
fresh(); T.today = NEXT;
T.noteReview(X);
if (!(T.S.days[X] && T.S.days[X].reviews === 1)) fail('a review begun before midnight counts for that day', JSON.stringify(T.S.days));
if (T.S.days[NEXT] && T.S.days[NEXT].reviews) fail('it must not count for the new day');

/* 5. without a day (anything begun after midnight), work counts for today as before */
fresh(); T.dailyPlan(); T.completeMission('apply');
if (!T.S.days[X].apply) fail('a step with no start day counts for today');

/* 6. a newer full day is never undone by settling an older one */
fresh({ lastFull: NEXT, streak: 5, days: { [NEXT]: { learn: true, practice: true, apply: true, rev: true } } });
const p6 = T.dailyPlan(); readAll(p6, X); T.today = NEXT; ['p0', 'p1', 'p2', 'apply'].forEach(k => T.completeMission(k, X));
if (T.S.lastFull !== NEXT || T.S.streak !== 5) fail('settling an older day must not move lastFull back', T.S.lastFull, T.S.streak);

/* 7. rotation: 28 days at ~50% accuracy. Before the fix the same ~9 skills came back for weeks (one held a slot 9 days
   running). Now no skill holds a slot more than PLAN_RUN days in a row, it rests for restDays before returning, and
   far more skills come through Today. */
const simulate = (acc, days) => {
  fresh(); const held = {}, streakOf = {}, last = {}, problems = [];
  for (let k = 0; k < days; k++) {
    const day = T.addDays(X, k); T.today = day;
    const p = T.dailyPlan();
    if (new Set(p.ids).size !== p.ids.length) problems.push(day + ': a skill twice in one plan');
    for (const id of p.ids) {
      streakOf[id] = last[id] === T.addDays(day, -1) ? streakOf[id] + 1 : 1;
      if (streakOf[id] > T.PLAN_RUN) problems.push(day + ': ' + id + ' held a slot ' + streakOf[id] + ' days running');
      last[id] = day; held[id] = (held[id] || 0) + 1;
      if (T.lessonNeeded(id)) T.S.lessons[id] = day;
      for (let i = 0; i < 4; i++) T.recordSkill(id, acc.charAt(i) === '1', true);
    }
    if (T.dailyPlan() !== p) problems.push(day + ': the plan changed within the day');
  }
  if (process.env.SHOW) console.log(acc, JSON.stringify(held));
  return { held, problems };
};
for (const acc of ['1010', '0110', '1011', '1111']) {
  const r = simulate(acc, 28);
  r.problems.slice(0, 3).forEach(m => fail('rotation (' + acc + '): ' + m));
  const distinct = Object.keys(r.held).length;
  if (distinct < 20) fail('rotation (' + acc + '): only ' + distinct + ' different skills in 28 days');
  const most = Math.max(...Object.values(r.held));
  if (most > 12) fail('rotation (' + acc + '): one skill took ' + most + ' of 28 days');
}

/* 8. a skill that has rested long enough comes back (spacing, not dropping): the weak skill returns within a week */
fresh();
const r8 = simulate('1010', 28), firstIds = Object.keys(r8.held).slice(0, 3);
if (firstIds.some(id => r8.held[id] < 3)) fail('weak early skills should keep coming back after resting', JSON.stringify(firstIds.map(id => r8.held[id])));

/* 9. rest grows with the score */
if (!(T.restDays(10) < T.restDays(45) && T.restDays(45) < T.restDays(75) && T.restDays(75) < T.restDays(95))) fail('stronger skills should rest longer');

/* 10. saves from before this change: a plan with no seen/prev still works, and its skills count as held that day */
fresh(); const A = T.dailyPlan().ids[0];
fresh({ plan: { day: '2026-11-19', ids: [A], runs: { [A]: 2 } }, mastery: { [A]: { s: 40, n: 4, right: 2, last: '2026-11-19' } } });
const p10 = T.dailyPlan();
if (p10.day !== X || p10.ids.length !== 3) fail('an old plan should be replaced by a full new one', JSON.stringify(p10));
if (p10.ids.includes(A)) fail('a skill that just held a slot 2 days running should rest', p10.ids);
if (!p10.seen || p10.seen[A] !== '2026-11-19') fail('the old plan\'s skills should be remembered as seen', JSON.stringify(p10.seen));

/* 11. the study day starts at 4 a.m.: the real dayStr, with the clock faked (local times) */
const realDayStr = line('function dayStr(');
const dayAt = (iso, arg) => { const c = { R: Date }; vm.createContext(c);
  vm.runInContext('const Date = class extends R { constructor(...a){ super(...(a.length ? a : [' + JSON.stringify(iso) + '])); } };\n' + realDayStr +
    '\nglobalThis.r = ' + (arg ? 'dayStr(new Date(' + JSON.stringify(arg) + '))' : 'dayStr()') + ';', c); return c.r; };
[['2026-11-20T23:30:00', '2026-11-20'], ['2026-11-21T00:10:00', '2026-11-20'], ['2026-11-21T03:59:00', '2026-11-20'], ['2026-11-21T04:00:00', '2026-11-21'], ['2026-11-21T12:00:00', '2026-11-21']]
  .forEach(([now, want]) => { const got = dayAt(now); if (got !== want) fail('at ' + now + ' the study day should be ' + want + ', got ' + got); });
if (dayAt('2026-11-21T01:00:00', '2026-11-21T01:00:00') !== '2026-11-21') fail('a date passed in must not be shifted');

console.log(bad ? bad + ' midnight/rotation check(s) FAILED' : '✔ midnight rollover and Today rotation OK');
process.exit(bad ? 1 : 0);
