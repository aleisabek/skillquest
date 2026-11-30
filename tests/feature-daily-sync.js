// Nov 30 (Alei): two devices showed different lessons for today. The course path record (S.course) now goes into the
// sync file and merges both ways, so the curriculum position, finished lessons and finished days agree on every device.
// Also: finishing a lesson moves Today to the next one, and today's lessons are in curriculum order, first one first.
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
  'function toast(){} function header(){} function save(){} function addXP(n){ if(courseBehind()) n = Math.max(1, Math.round(n/2)); S.xp += n; }',
  line('function dayStr(').replace('d = d || new Date();', 'if(!d) return TODAY;'), line('function addDays('), line('function dayNum('), line('function esc('),
  line('function cardId('), line('function quizId('), line('function cardDue('), grab('quizStatus'), line('function fadingQuiz('),
  app.slice(app.indexOf('const PATH'), app.indexOf('};', app.indexOf('const PATH')) + 2), line('const isGated'), grab('trackOpen'),
  'function track(id){ return TRACKS.find(t=>t.id===id); }', line('const PRACTICE_N'), line('const PLAN_RUN'), line('const restDays'), line('function pathSkills('), line('const skillLevel'), grab('trackL1Avg'), line('function hashStr('),
  grab('dailyPlan'), line('const SCEN_TRACK'), grab('applyRep'), grab('lessonNeeded'), grab('todaySteps'), grab('syncPlanFlags'), line('function afterStep('), line('const COURSE_PER_DAY'), grab('courseOrder'), line('function courseDays('), line('function courseRec('), line('function courseCurrent('), line('const courseStudied'), grab('courseTick'), grab('courseStart'), line('function courseView('), line('function courseSelect('), grab('courseLesson'), line('function courseLate('), grab('courseStatus'), line('function courseBehind('), grab('courseSync'), grab('courseInfo'), line('const DATE_RE'), line('const isObj'), line('const clampNum'), line('const okDate'), grab('cleanMap'), grab('mergeCourse'), grab('cleanCourse'),
  grab('finishMission'), grab('completeMission'), line('function afterStepOn('), grab('settlePastDay'), line('const REVIEW_CAP'), line('const STEP_KEYS'), grab('isFullDay'),
  line('function dueReviewCount('), line('const reviewsOk'), grab('checkReviews'), grab('noteReview'), grab('checkFullDay'),
  'globalThis.T = { mergeCourse, cleanCourse, courseCurrent, courseStart, courseInfo, courseSelect, courseDays, courseBehind, dailyPlan, todaySteps, completeMission, finishMission, noteReview, recordSkill, skillScore, lessonNeeded, addDays, restDays, PLAN_RUN, DEFAULT,',
  '  get S(){ return S; }, set S(v){ S = v; }, set today(v){ TODAY = v; } };'
].join('\n'), ctx);
const T = ctx.T;
let bad = 0; const fail = (...a) => { bad++; console.log('FAIL', ...a); };
const D = n => T.addDays('2026-11-20', n);
const clone = x => structuredClone(x);
// The parts of mergeProgress this check needs (the rest is covered by feature-merge): days, lessons and skills union, then the course.
const merge = (a, b) => {
  const m = clone(a); m.days = clone(a.days || {});
  for (const [d, v] of Object.entries(b.days || {})) { const o = m.days[d] = Object.assign({}, m.days[d] || {}); for (const [k, x] of Object.entries(v)) o[k] = o[k] === true || x === true ? true : o[k] ?? x; }
  m.lessons = Object.assign({}, a.lessons); for (const [k, v] of Object.entries(b.lessons || {})) if (!m.lessons[k] || v > m.lessons[k]) m.lessons[k] = v;
  m.mastery = Object.assign({}, a.mastery); for (const [k, v] of Object.entries(b.mastery || {})) { const o = m.mastery[k]; if (!o || (v.last || '') > (o.last || '')) m.mastery[k] = v; }
  T.mergeCourse(m, a, b); return m;
};
const on = (S, f) => { T.S = S; f(); return T.S; };
const finishLesson = (id, slot) => { T.S.lessons[id] = TODAY_(); for (let n = 0; n < 6; n++) T.recordSkill(id, true, true); T.S.days[TODAY_()] = T.S.days[TODAY_()] || {}; T.completeMission('p' + slot); };
let today = D(0); const TODAY_ = () => today; const setDay = d => { today = d; T.today = d; };
setDay(D(0));
const days0 = (() => { T.S = Object.assign(clone(T.DEFAULT), { journal: [] }); T.courseStart(); return T.courseDays(); })();

// 1. Order: today's lessons are the curriculum's, in its order; the first one shown is the first one.
let laptop = on(Object.assign(clone(T.DEFAULT), { journal: [] }), () => T.courseStart());
on(laptop, () => {
  const st = T.todaySteps();
  if (JSON.stringify(st.plan.ids) !== JSON.stringify(days0[0])) fail("today's lessons should be day 1 of the curriculum, in order");
  if (st.lessons[0].id !== days0[0][0] || st.lessons[0].state !== 'todo') fail('the first lesson to do should be the first of the three');
});
// 2. Finishing a lesson moves Today on to the next one; finishing the day moves to the next day's lessons.
on(laptop, () => {
  finishLesson(days0[0][0], 0);
  let st = T.todaySteps(), next = st.lessons.find(l => l.state === 'todo');
  if (!next || next.id !== days0[0][1]) fail('after lesson 1, the next lesson should be lesson 2, got', next && next.id);
  finishLesson(days0[0][1], 1); finishLesson(days0[0][2], 2);
  if (T.courseCurrent() !== 1) fail('after all three, the path should move to day 2');
  setDay(D(1)); st = T.todaySteps();
  if (JSON.stringify(st.plan.ids) !== JSON.stringify(days0[1])) fail("the next study day should show day 2's lessons, got", st.plan.ids);
});
// 3. Two devices: the Mac started its own path; it never saw the laptop's finished day. After a sync both ways they agree.
setDay(D(0));
let mac = on(Object.assign(clone(T.DEFAULT), { journal: [] }), () => T.courseStart());
setDay(D(1));
const macIn = merge(mac, laptop), lapIn = merge(laptop, mac);
on(macIn, () => { if (T.courseCurrent() !== 1) fail('the Mac should be on day 2 after syncing, got day', T.courseCurrent() + 1); });
on(lapIn, () => { if (T.courseCurrent() !== 1) fail('the laptop should stay on day 2 after syncing'); });
{ let pm, pl; on(clone(macIn), () => { pm = T.todaySteps().plan.ids; }); on(clone(lapIn), () => { pl = T.todaySteps().plan.ids; }); if (JSON.stringify(pm) !== JSON.stringify(pl)) fail('both devices should show the same lessons today', pm, pl); }
// 4. The other way: the Mac finishes lesson 1 of day 2; the laptop sees it done and moves on to lesson 2.
mac = on(clone(macIn), () => finishLesson(days0[1][0], 0));
laptop = merge(lapIn, mac);
on(laptop, () => {
  const st = T.todaySteps(), next = st.lessons.find(l => l.state === 'todo');
  if (st.lessons[0].state === 'todo') fail('a lesson finished on the Mac should show as done on the laptop');
  if (!next || next.id !== days0[1][1]) fail('the laptop should move on to lesson 2 of day 2');
  if (!(T.S.course.days[1] || {}).p[days0[1][0]]) fail("the Mac's practice tick should reach the laptop");
});
// 5. Practice split across devices: lessons 2 and 3 on the laptop finish the day even though the Mac did lesson 1.
on(laptop, () => { finishLesson(days0[1][1], 1); finishLesson(days0[1][2], 2); if (T.courseCurrent() !== 2) fail('day 2 should finish from ticks made on both devices'); });
mac = merge(mac, laptop);
on(mac, () => { if (T.courseCurrent() !== 2) fail('the Mac should also move to day 3'); });
// 6. Merging is order-free and nothing is lost: a missed date is dropped when the other device studied that day.
const A = { days: { [D(-2)]: { learn: true } }, course: { start: D(-5), days: { 0: { opened: D(-5), p: { x: true }, done: null } }, missed: [{ day: D(-3), k: 0 }], last: D(-2), view: 2 } };
const B = { days: { [D(-3)]: { p0: true } }, course: { start: D(-4), days: { 0: { opened: D(-4), p: { y: true }, done: D(-1), late: true } }, missed: [{ day: D(-2), k: 0 }], last: D(-1), view: null } };
const ab = merge(clone(A), B).course, ba = merge(clone(B), A).course;
const strip = c => JSON.stringify(Object.assign({}, c, { view: null }));
if (strip(ab) !== strip(ba)) fail('merging should give the same course whichever way round', strip(ab), strip(ba));
if (ab.start !== D(-5) || ab.days[0].opened !== D(-5) || ab.days[0].done !== D(-1) || !ab.days[0].p.x || !ab.days[0].p.y) fail('earliest start/open, the finish and both ticks should be kept', JSON.stringify(ab));
if (ab.missed.length) fail('dates studied on the other device are not missed', JSON.stringify(ab.missed));
if (ab.view !== 2 || ba.view !== null) fail('the day being looked at stays with each device');
// 7. The sync file keeps the course (cleaned): before the fix it was dropped on read.
const cc = T.cleanCourse(JSON.parse(JSON.stringify(B.course)));
if (!cc || cc.days[0].done !== D(-1) || !cc.days[0].p.y || cc.view !== null) fail('the course should survive a sync file read', JSON.stringify(cc));
if (T.cleanCourse({ start: 'x' }) !== null || T.cleanCourse({ start: D(0), days: { __proto__x: 1, '0': { p: { a: 'yes' } } } }).days[0].p.a) fail('a damaged course record should be cleaned');
console.log('   daily plan + sync checks | problems ' + bad); process.exit(bad ? 1 : 0);
