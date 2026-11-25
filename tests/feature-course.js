// (setup copied from feature-midnight.js) (1) Work begun before midnight and finished after it counts for the day it started; the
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
  'function toast(){} function header(){} function save(){} function addXP(n){ if(courseBehind()) n = Math.max(1, Math.round(n/2)); S.xp += n; }',
  line('function dayStr(').replace('d = d || new Date();', 'if(!d) return TODAY;'), line('function addDays('), line('function dayNum('), line('function esc('),
  line('function cardId('), line('function quizId('), line('function cardDue('), grab('quizStatus'), line('function fadingQuiz('),
  app.slice(app.indexOf('const PATH'), app.indexOf('};', app.indexOf('const PATH')) + 2), line('const isGated'), grab('trackOpen'),
  'function track(id){ return TRACKS.find(t=>t.id===id); }', line('const PRACTICE_N'), line('const PLAN_RUN'), line('const restDays'), line('function pathSkills('), line('const skillLevel'), grab('trackL1Avg'), line('function hashStr('),
  grab('dailyPlan'), line('const SCEN_TRACK'), grab('applyRep'), grab('lessonNeeded'), grab('todaySteps'), grab('syncPlanFlags'), line('function afterStep('), line('const COURSE_PER_DAY'), grab('courseOrder'), line('function courseDays('), line('function courseRec('), line('function courseCurrent('), line('const courseStudied'), grab('courseTick'), grab('courseStart'), line('function courseView('), line('function courseSelect('), grab('courseLesson'), line('function courseLate('), grab('courseStatus'), line('function courseBehind('), grab('courseSync'), grab('courseInfo'),
  grab('finishMission'), grab('completeMission'), line('function afterStepOn('), grab('settlePastDay'), line('const REVIEW_CAP'), line('const STEP_KEYS'), grab('isFullDay'),
  line('function dueReviewCount('), line('const reviewsOk'), grab('checkReviews'), grab('noteReview'), grab('checkFullDay'),
  'globalThis.T = { courseStart, courseInfo, courseSelect, courseDays, courseBehind, dailyPlan, todaySteps, completeMission, finishMission, noteReview, recordSkill, skillScore, lessonNeeded, addDays, restDays, PLAN_RUN, DEFAULT,',
  '  get S(){ return S; }, set S(v){ S = v; }, set today(v){ TODAY = v; } };'
].join('\n'), ctx);
const T = ctx.T;
let bad = 0; const fail = (...a) => { bad++; console.log('FAIL', ...a); };
const D = n => T.addDays('2026-11-20', n);
const fresh = () => { T.today = D(0); T.S = Object.assign(structuredClone(T.DEFAULT), { journal: [] }); T.courseStart(); };
// 1. A fixed path: days of 3, the same order every time, every path lesson exactly once
fresh();
const days = T.courseDays(), flat = days.flat();
if (days.length < 10 || days.some(d => d.length < 1 || d.length > 3)) fail('path should be many days of up to 3 lessons');
if (new Set(flat).size !== flat.length) fail('a lesson appears twice on the path');
if (JSON.stringify(T.courseDays()) !== JSON.stringify(days)) fail('the path should be the same every time');
let info = T.courseInfo();
if (info.current !== 0 || info.days[0].status !== 'today' || info.days[1].status !== 'locked') fail('day 1 is today, day 2 locked', info.days[0].status, info.days[1].status);
if (JSON.stringify(T.dailyPlan().ids) !== JSON.stringify(days[0])) fail("Today's plan should be day 1's lessons");
if (!T.courseSelect(1) || T.courseInfo().view !== 1 || T.courseInfo().current !== 0) fail('a future day opens to work ahead, and the current day stays day 1');
T.courseSelect(0);

// 2. Partly done: read but not practiced. The path waits.
const day0 = days[0];
day0.forEach(id => { T.S.lessons[id] = D(0); }); T.completeMission('p0');
info = T.courseInfo();
if (info.days[0].status !== 'partly done') fail('read + one practice slot = partly done, got', info.days[0].status);
T.today = D(1); T.dailyPlan(); info = T.courseInfo();
if (info.current !== 0) fail('the path should wait on day 1');
if (!info.behind || !info.days[0].late) fail('day 1 still open the next date should be late');
// 3. Missed dates: skip D(2) entirely, come back D(3)
T.S.days[D(1)] = {}; T.today = D(3); T.dailyPlan(); info = T.courseInfo();
if (!info.missed.some(m => m.day === D(1)) || !info.missed.some(m => m.day === D(2))) fail('dates with no study should be recorded as missed', JSON.stringify(info.missed));
// 4. Finish it late: half XP, marked late, day 2 opens today
const xp0 = T.S.xp; T.S.xp += 0;
day0.forEach((id, i) => { for (let n = 0; n < 6; n++) T.recordSkill(id, true, true); T.S.days[D(3)] = T.S.days[D(3)] || {}; T.completeMission('p' + i); });
info = T.courseInfo();
if (!info.days[0].done || !info.days[0].late) fail('day 1 should be done and late', JSON.stringify(info.days[0]));
if (info.current !== 1 || info.days[1].opened !== D(3)) fail('day 2 should open the day day 1 finished');
if (T.courseBehind()) fail('not behind once the late day is done');
// 5. Partly learned: practiced with a weak score still finishes the day, flagged for work
T.today = D(3); T.S.lessons = T.S.lessons || {};
days[1].forEach((id, i) => { T.S.lessons[id] = D(3); T.recordSkill(id, false); T.completeMission('p' + i); });
info = T.courseInfo();
if (info.days[1].status !== 'partly learned') fail('weak practice should finish as partly learned, got', info.days[1].status);
if (!info.needsWork.length) fail('partly learned lessons should be listed as needing work');
// 6. Switching back to an earlier day works; Today then shows that day's lessons
if (!T.courseSelect(0) || JSON.stringify(T.dailyPlan().ids) !== JSON.stringify(days[0])) fail('switching back to day 1 should show its lessons');
if (!T.courseSelect(2) || JSON.stringify(T.dailyPlan().ids) !== JSON.stringify(days[2])) fail('switching to the current day should show it');
// 8. Starting with progress: days already learned are done (not late) and the path starts after them
T.today = D(0); T.S = Object.assign(structuredClone(T.DEFAULT), { journal: [] });
days[0].concat(days[1][0]).forEach(id => { T.S.lessons[id] = D(-5); for (let n = 0; n < 6; n++) T.recordSkill(id, true, true); });
T.courseStart(); info = T.courseInfo();
if (info.current !== 1 || info.days[0].late || info.days[1].lessons[0].state !== 'learned') fail('known lessons should be credited, not redone', info.current, JSON.stringify(info.days[1].lessons));
// 7. Half XP while behind
fresh(); T.today = D(1); T.dailyPlan(); const a = T.S.xp; ctx.addXP(10); if (T.S.xp - a !== 5) fail('XP should be halved while behind, got', T.S.xp - a);
console.log('   course path checks | days ' + days.length + ' | problems ' + bad); process.exit(bad ? 1 : 0);
