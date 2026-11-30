/* ===================== STATE ===================== */

/* THE LEARNING ENGINE: dates, flashcard scheduling, honest mastery, the daily plan, the streak, merging two devices,
   cleaning an imported backup, and the answer checkers. Moved out of app.js on 2026-11-16, cut and paste only.
   Nothing in this file touches the page (document, localStorage) when it loads. It expects the page to supply:
   S (the progress), saveBlocked, save(), toast(), header(). app.js does that for the app; the React build in web/
   supplies its own. build.js places this file directly before app.js, and the first line above must stay the first
   line: the tests split the built script on it. */

const DEFAULT = {xp:0, streak:0, best:0, lastFull:null, days:{}, cards:{}, quiz:{}, miss:{}, term:{}, iv:{}, notes:{}, tickets:{}, sql:{}, gen:{}, mastery:{}, lessons:{}, recent:{}};

const QUIZ_FADE = 30;   /* days a right quiz answer stays retained (load's migration uses it, so it lives up here) */

function hasProgress(st){ st = st || S; return st.xp > 0 || Object.keys(st.mastery||{}).length > 0 || Object.keys(st.cards||{}).length > 0; }
/* 2026-10-27: Terminal skills were renamed to match the flashcard deck's topics. Progress under an old name
   moves to the new skill(s); where two old skills land on one new skill, the record with more practice wins.
   Safe to run any number of times (old backups are migrated when merged or restored). */
function migrateTerm(st){
  const TERM_RENAME = {'Reading files':['Reading & identifying'], 'Files & folders':['Files & names'], 'Searching':['Finding','Filtering text'],
    'Permissions & ownership':['Users, processes & privilege'], 'Services & logs':['Admin','Filtering text'], 'Disk & archives':['Archives','Admin'], 'Scheduling (cron)':['Admin']};
  const better = (a, b)=>!a || b.n > a.n || (b.n === a.n && (b.last||'') > (a.last||''));
  for(const [old, news] of Object.entries(TERM_RENAME)){
    const oid = 'term:linux:'+old;
    const m = st.mastery && st.mastery[oid];
    if(m){ news.forEach(n=>{ const nid = 'term:linux:'+n; if(better(st.mastery[nid], m)) st.mastery[nid] = Object.assign({}, m); }); delete st.mastery[oid]; }
    const l = st.lessons && st.lessons[oid];
    if(l){ news.forEach(n=>{ const nid = 'term:linux:'+n; if((st.lessons[nid]||'') < l) st.lessons[nid] = l; }); delete st.lessons[oid]; }
    (st.journal||[]).forEach(e=>{ if(e.sid === oid) e.sid = 'term:linux:'+news[0]; });
  }
  return st;
}

/* The study day starts at 4 a.m., not midnight: anything done before then counts for the evening before, so a late
   session never uses up the next day's loop. Only "now" shifts; a date passed in is read as it is. */
function dayStr(d){ const now = !d; d = d || new Date(); if(now) d.setHours(d.getHours() - 4); return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); }
function addDays(str, n){ const d = new Date(str+'T12:00:00'); d.setDate(d.getDate()+n); return dayStr(d); }
function dayNum(){ return Math.floor(new Date(dayStr()+'T12:00:00').getTime()/86400000); }
function shuffle(a){ a = a.slice(); for(let i=a.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; } return a; }
function track(id){ return TRACKS.find(t=>t.id===id); }
function esc(s){ return String(s).replace(/[&<>"]/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])); }
function rankOf(xp){ let r = RANKS[0], next = null; for(let i=0;i<RANKS.length;i++){ if(xp>=RANKS[i][0]){ r=RANKS[i]; next=RANKS[i+1]||null; } } return {r, next}; }

function addXP(n, why){
  if(typeof courseBehind === 'function' && courseBehind() && n > 0){ n = Math.max(1, Math.round(n/2)); why = why && why+' (half: catching up)'; }
  const before = rankOf(S.xp).r[1];
  S.xp += n; save(); header();
  const after = rankOf(S.xp).r[1];
  if(after !== before) toast('🎉 Rank up: ' + after + '!'); else if(why) toast('+' + n + ' XP · ' + why);
}

/* Combine progress from two devices (e.g. phone + PC) instead of overwriting one with the other.
   For each kind of data, keep the most progress: higher scores, later dates, and both sets of entries.
   Order doesn't matter: merging phone into PC gives the same progress as PC into phone, because every conflict is
   settled by a rule that looks only at the two values, and a full tie falls back to stableStr (never "whichever came
   first"). Only this device's own view state (today's plan, recently shown items) stays with the device you merge into. */
const stableStr = x=>JSON.stringify(x, (k, v)=>v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.keys(v).sort().map(j=>[j, v[j]])) : v);
const tieLow = (x, y)=>stableStr(x) <= stableStr(y) ? x : y;   /* same answer whichever way round */
function mergeProgress(a, b){
  /* rename old skill names on both sides first, so a conflict between devices always goes through the rules below
     (migrateTerm's own "most practised" choice is only for renamed skills within one device) */
  a = migrateTerm(structuredClone(a)); b = migrateTerm(structuredClone(b));
  const m = Object.assign(structuredClone(DEFAULT), structuredClone(a));
  const maxNum = k=>{ m[k] = Math.max(a[k]||0, b[k]||0); };
  ['xp','best'].forEach(maxNum);
  const later = (x,y)=>(x||'') >= (y||'') ? x : y;
  /* streak: take it from whichever device had a full day most recently (the longer streak on the same day), then
     recount it from the combined days (after days are merged below), so days done on different devices add up */
  if((b.lastFull||'') > (a.lastFull||'')){ m.streak = b.streak; m.lastFull = b.lastFull; }
  else if((b.lastFull||'') === (a.lastFull||'')) m.streak = Math.max(a.streak||0, b.streak||0);
  m.lastBackup = later(a.lastBackup, b.lastBackup);
  /* simple maps: union; on conflict keep the "more done" value */
  for(const k of ['quiz','term','sql','lessons','labs','practice','notes']){
    m[k] = Object.assign({}, a[k]||{});
    for(const [x,v] of Object.entries(b[k]||{})){
      const o = m[k][x];
      if(o === undefined) m[k][x] = v;
      else if(k === 'notes') m[k][x] = String(v).length !== String(o).length ? (String(v).length > String(o).length ? v : o) : tieLow(o, v);   /* keep the longer note */
      else if(typeof o === 'string' && typeof v === 'string') m[k][x] = later(o, v);   /* dates: keep the latest */
      else if(o === true && typeof v === 'string') m[k][x] = v;   /* a real date beats an old "done" flag */
    }
  }
  for(const k of ['iv','tickets']){ m[k] = Object.assign({}, a[k]||{}); for(const [x,v] of Object.entries(b[k]||{})) m[k][x] = Math.max(m[k][x]||0, v); }
  /* misses: keep a miss from either device. S.quiz stays true once a question was ever right, so it can't clear a miss;
     the miss clears when the question is answered right again. */
  m.miss = Object.assign({}, a.miss||{}, b.miss||{});
  /* a dated miss is dropped when the kept right answer is from a later day (newer results win); an undated (older build)
     miss is kept, so a miss is never lost on a guess */
  m.missAt = {};
  for(const x of Object.keys(m.miss)){
    const ds = [[a, a.missAt], [b, b.missAt]].filter(([s])=>(s.miss||{})[x]).map(([, at])=>(at||{})[x] || null);
    const when = ds.filter(Boolean).sort().pop();
    if(ds.every(Boolean) && typeof m.quiz[x] === 'string' && m.quiz[x] > when){ delete m.miss[x]; continue; }
    if(when) m.missAt[x] = when;
  }
  if(!Object.keys(m.missAt).length) delete m.missAt;
  /* first day of each question's run of right answers: take it from the device whose latest right answer was kept
     (both, if the same day: the earlier start); a miss on either device still sends the question back to Learning */
  m.qfirst = {};
  const qa = a.quiz||{}, qb = b.quiz||{}, fa = a.qfirst||{}, fb = b.qfirst||{};
  for(const x of new Set([...Object.keys(fa), ...Object.keys(fb)])){
    const pick = m.quiz[x] === qa[x] && m.quiz[x] === qb[x] ? [fa[x], fb[x]].filter(Boolean).sort()[0] : m.quiz[x] === qb[x] ? fb[x] : fa[x];
    if(pick) m.qfirst[x] = pick;
  }
  /* days: union of completed steps (a flag set on either device stays set) */
  const bareRev = v=>{ v = Object.assign({}, v||{}); if(v.rev === true && !v.reviews && !['learn','p0','p1','p2','apply','quiz','skill','iv'].some(k=>v[k])) delete v.rev; return v; };
  m.days = Object.fromEntries(Object.entries(a.days||{}).map(([d, v])=>[d, bareRev(v)]));
  for(const [d,v0] of Object.entries(b.days||{})){ const v = bareRev(v0), md = m.days[d] = Object.assign({}, m.days[d]||{});
    for(const [k,x] of Object.entries(v||{})) md[k] = (md[k] === true || x === true) ? true : md[k] === undefined ? x
      : typeof x === 'number' && typeof md[k] === 'number' ? Math.max(md[k], x) : tieLow(md[k], x); }
  /* flashcards: keep the most recently reviewed record (review day = due minus its gap), so a lapse on one device
     isn't erased by an older, higher box from the other; on a tie keep the higher box */
  const reviewed = c=>addDays(c.due, -(BOX_DAYS[c.box] || 0));
  m.cards = Object.assign({}, a.cards||{});
  for(const [x,v] of Object.entries(b.cards||{})){ const o = m.cards[x];
    m.cards[x] = !o ? v : reviewed(v) !== reviewed(o) ? (reviewed(v) > reviewed(o) ? v : o) : v.box !== o.box ? (v.box > o.box ? v : o) : tieLow(o, v); }
  /* skill mastery: the newer record wins (Alei, 2026-11-04), so a recent lapse can't be erased by an older record
     that simply had more practice; on the same day the lower score wins, because a tie shouldn't claim more skill.
     This is for progress records from two devices. (A future pilot attempt with one ID finished differently on two
     devices is a different case: keep both, flag it unresolved, and give no credit until it's resolved.) */
  const newerSkill = (o, v)=>{
    if((v.last||'') !== (o.last||'')) return (v.last||'') > (o.last||'') ? v : o;
    if((v.s||0) !== (o.s||0)) return (v.s||0) < (o.s||0) ? v : o;
    return tieLow(o, v);
  };
  m.mastery = Object.assign({}, a.mastery||{}); for(const [x,v] of Object.entries(b.mastery||{})){ const o = m.mastery[x]; m.mastery[x] = o ? newerSkill(o, v) : v; }
  /* generated-problem counters: keep the larger totals */
  m.gen = Object.assign({}, a.gen||{}); for(const [x,v] of Object.entries(b.gen||{})){ const o = m.gen[x];
    m.gen[x] = !o ? v : v.total !== o.total ? (v.total > o.total ? v : o) : tieLow(o, v); }
  /* journal: union by question; a mistake cleared on either device stays cleared */
  /* the same entry from both devices: a cleared one beats an open one, then more retries, then a fixed tie-break */
  const journalPick = (o, e)=>!!e.done !== !!o.done ? (e.done ? e : o) : (e.hits||[]).length !== (o.hits||[]).length ? ((e.hits||[]).length > (o.hits||[]).length ? e : o) : tieLow(o, e);
  const J = new Map(); for(const e of [...(a.journal||[]), ...(b.journal||[])]){ const k = e.key+'|'+e.at, o = J.get(k); J.set(k, o ? journalPick(o, e) : e); }
  const byKeyThen = (x,y)=>(y.at||'').localeCompare(x.at||'') || stableStr(x).localeCompare(stableStr(y));
  m.journal = oneJournalPerId([...J.values()]).sort(byKeyThen).slice(0, JOURNAL_MAX);
  /* exam history: union, newest first */
  const E = new Map(); for(const e of [...(a.exams||[]), ...(b.exams||[])]){ const k = e.cert+e.date+e.pct+e.n+e.secs, o = E.get(k); E.set(k, o ? tieLow(o, e) : e); }
  m.exams = [...E.values()].sort((x,y)=>y.date.localeCompare(x.date) || stableStr(x).localeCompare(stableStr(y))).slice(0, 50);
  /* exam date (S.goal = {exam, set}): the one set most recently wins, a same-day tie uses the fixed tie-break */
  { const obj = v=>v && typeof v === 'object' && !Array.isArray(v) ? v : null, ga = obj(a.goal), gb = obj(b.goal);
    if(ga || gb){ m.goal = !ga ? gb : !gb ? ga : (ga.set||'') !== (gb.set||'') ? ((ga.set||'') > (gb.set||'') ? ga : gb) : tieLow(ga, gb); } else delete m.goal; }
  if(a.typed === false && b.typed === false) m.typed = false; else delete m.typed;
  mergePilot(m, a, b);
  mergeCourse(m, a, b);
  return recountStreak(migrateQuiz(migrateTerm(m)));
}
/* THE COURSE PATH across devices (Nov 30, Alei: the laptop and the Mac showed different lessons for today). The path
   itself (which lessons are on day k) is fixed by the content, so both devices already agree on it; what differs is
   the record of progress along it: per day, when it opened, which lessons were practiced, when it was finished. Before
   this, S.course was neither in the backup nor merged, so each device kept its own and one never saw the other's
   finished days. The rule is "nothing done is lost": a day is opened and finished at the earliest date either device
   has, a practice tick on either side stays, a missed date is kept unless the other device studied that day. Only
   which day you chose to look at (view) stays with the device. Order does not matter (merging a into b = b into a). */
function mergeCourse(m, a, b){
  const obj = v=>!!v && typeof v === 'object' && !Array.isArray(v), ca = obj(a.course) ? a.course : null, cb = obj(b.course) ? b.course : null;
  if(!ca && !cb){ delete m.course; return; }
  if(!ca || !cb){ m.course = structuredClone(ca || cb); if(!ca) m.course.view = null; return; }
  const early = (x, y)=>x && y ? (x <= y ? x : y) : x || y || null;
  const c = {start:early(ca.start, cb.start), days:{}, missed:[], last:[ca.last, cb.last].filter(Boolean).sort().pop() || null, view:ca.view != null ? ca.view : null};
  for(const k of new Set([...Object.keys(ca.days||{}), ...Object.keys(cb.days||{})])){
    const x = (ca.days||{})[k] || {}, y = (cb.days||{})[k] || {};
    const p = Object.assign({}, x.p||{}, y.p||{});
    const r = {opened:early(x.opened, y.opened), p:Object.fromEntries(Object.keys(p).sort().map(i=>[i, p[i]])), done:early(x.done, y.done)};
    if(r.done) r.late = !!(x.done === r.done && y.done === r.done ? x.late && y.late : x.done === r.done ? x.late : y.late);
    c.days[k] = r;
  }
  /* studied: any step flag or review that day (a bare 'rev' check mark is not study) */
  const studied = d=>!!m.days[d] && Object.entries(m.days[d]).some(([k, v])=>k !== 'rev' && (v === true || (k === 'reviews' && v > 0)));
  const M = new Map(); for(const e of [...(ca.missed||[]), ...(cb.missed||[])]) if(!studied(e.day)){ const o = M.get(e.day); M.set(e.day, o && o.k <= e.k ? o : e); }
  c.missed = [...M.values()].sort((x, y)=>x.day.localeCompare(y.day));
  m.course = c;
}
/* a course record from a backup or sync file: only day indexes, dates, practice flags and the missed list */
function cleanCourse(v){
  if(!isObj(v)) return null;
  const c = {start:okDate(v.start), days:{}, missed:[], last:okDate(v.last), view:null};
  if(!c.start) return null;
  c.days = cleanMap(v.days, (r, k)=>{ if(!/^\d{1,4}$/.test(k) || !isObj(r)) return;
    const o = {opened:okDate(r.opened), p:cleanMap(r.p, x=>x === true ? true : undefined), done:okDate(r.done)}; if(o.done) o.late = r.late === true; return o; });
  c.missed = (Array.isArray(v.missed) ? v.missed : []).filter(e=>isObj(e) && okDate(e.day)).map(e=>({day:e.day, k:Math.round(clampNum(e.k, 0, 1e4))})).slice(-400);
  return c;
}
/* Imported backups are untrusted text: keep only known fields with the right types, so a damaged or tampered file
   can't break a tab or inject markup. Older backups (missing newer fields) still restore. null = not a SkillQuest backup. */
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const isObj = v=>!!v && typeof v === 'object' && !Array.isArray(v);
const clampNum = (v, lo, hi)=>{ v = Number(v); return Number.isFinite(v) ? Math.min(Math.max(v, lo), hi) : lo; };
const okDate = v=>typeof v === 'string' && DATE_RE.test(v) ? v : null;
function cleanMap(v, fix){
  const o = {};
  if(isObj(v)) for(const [k, x] of Object.entries(v)){
    if(k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
    const y = fix(x, k); if(y !== undefined && y !== null) o[k] = y;
  }
  return o;
}
function sanitizeBackup(b){
  if(!isObj(b) || !('xp' in b)) return null;
  const flag = x=>x === true ? true : undefined;
  const s = {xp:clampNum(b.xp, 0, 1e9), best:clampNum(b.best, 0, 1e5), streak:clampNum(b.streak, 0, 1e5), lastFull:okDate(b.lastFull)};
  if(okDate(b.lastBackup)) s.lastBackup = b.lastBackup;
  s.days = cleanMap(b.days, (v, k)=>DATE_RE.test(k) ? cleanMap(v, (x, f)=>f === 'reviews' ? clampNum(x, 0, 1e5) : (x === true || x === false) ? x : undefined) : undefined);
  s.cards = cleanMap(b.cards, v=>{ if(!isObj(v) || !okDate(v.due)) return; const c = {box:Math.round(clampNum(v.box, 1, 5)), due:v.due}; if(okDate(v.seen)) c.seen = v.seen; return c; });
  s.quiz = cleanMap(b.quiz, v=>v === true || okDate(v) ? v : undefined);
  if(isObj(b.qfirst)) s.qfirst = cleanMap(b.qfirst, okDate);
  for(const k of ['miss','term','sql']) s[k] = cleanMap(b[k], flag);
  if(isObj(b.missAt)) s.missAt = cleanMap(b.missAt, okDate);
  s.iv = cleanMap(b.iv, v=>clampNum(v, 0, 3));
  s.tickets = cleanMap(b.tickets, v=>clampNum(v, 0, 100));
  s.notes = cleanMap(b.notes, v=>typeof v === 'string' ? v.slice(0, 20000) : undefined);
  for(const k of ['lessons','labs','practice']) s[k] = cleanMap(b[k], okDate);
  s.gen = cleanMap(b.gen, v=>isObj(v) ? {right:clampNum(v.right, 0, 1e7), total:clampNum(v.total, 0, 1e7)} : undefined);
  s.mastery = cleanMap(b.mastery, v=>{ if(!isObj(v)) return;
    const m = {s:clampNum(v.s, 0, 100), n:clampNum(v.n, 0, 1e7), right:clampNum(v.right, 0, 1e7), last:okDate(v.last)};
    if(v.rd !== undefined){ m.rd = Math.round(clampNum(v.rd, 0, 1e5)); m.lr = okDate(v.lr); }
    return m; });
  s.recent = cleanMap(b.recent, v=>Array.isArray(v) ? v.filter(x=>typeof x === 'string').slice(-80) : undefined);
  s.journal = (Array.isArray(b.journal) ? b.journal : []).map(cleanEntry).filter(Boolean).slice(0, JOURNAL_MAX);
  const certs = CERTS.map(c=>c.id);
  s.exams = (Array.isArray(b.exams) ? b.exams : []).filter(e=>isObj(e) && certs.includes(e.cert) && okDate(e.date))
    .map(e=>({cert:e.cert, date:e.date, n:clampNum(e.n, 0, 1000), pct:clampNum(e.pct, 0, 100), secs:clampNum(e.secs, 0, 1e6), doms:cleanMap(e.doms, v=>clampNum(v, 0, 100)),
      ...(isObj(e.qn) ? {qn:cleanMap(e.qn, v=>Math.round(clampNum(v, 0, 1000)))} : {})})).slice(0, 50);
  /* pilot lab reports: each one validated in full; a damaged or newer-version report is refused, never half-kept */
  const ev = cleanEvidence(b.evidence); s.evidence = ev.list; EV_REJECTED = ev.bad.length;
  s.evres = cleanResolutions(b.evres);
  if(isObj(b.pilot) && okDate(b.pilot.worked)) s.pilot = {worked:b.pilot.worked};
  if(isObj(b.goal) && okDate(b.goal.set)) s.goal = {exam:okDate(b.goal.exam) || '', set:b.goal.set};
  if(b.typed === false) s.typed = false;
  const course = cleanCourse(b.course); if(course) s.course = course;
  return s;
}
let EV_REJECTED = 0;   /* pilot reports refused by the last backup read; shown with the restore/merge message */
const evNote = ()=>EV_REJECTED ? ' '+EV_REJECTED+' pilot lab report'+(EV_REJECTED === 1 ? ' was' : 's were')+' refused (damaged, or from a newer version) and not imported.' : '';
/* Journal entries from a backup: fixed questions are re-read from QUIZ (never trusted from the file); generated ones keep only safe markup. */
function cleanEntry(e){
  if(!isObj(e) || !['quiz','term','sql','lab'].includes(e.kind)) return null;
  const x = {id:/^[\w-]{1,40}$/.test(e.id) ? e.id : 'm'+Math.random().toString(36).slice(2, 10), kind:e.kind, key:String(e.key||'').slice(0, 2000),
    at:okDate(e.at) || dayStr(), count:Math.round(clampNum(e.count, 1, 1e4)), hits:(Array.isArray(e.hits) ? e.hits : []).filter(okDate).slice(0, 10),
    done:e.done === true, why:WHY.some(w=>w[0]===e.why) ? e.why : null, your:typeof e.your === 'string' ? e.your.slice(0, 2000) : '', sid:typeof e.sid === 'string' ? e.sid.slice(0, 200) : null};
  if(okDate(e.doneAt)) x.doneAt = e.doneAt;
  if(okDate(e.tried)) x.tried = e.tried;
  if(e.kind === 'lab') x.wait = Math.round(clampNum(e.wait, 0, 30));
  if(e.kind !== 'quiz'){ x.task = String(e.task||'').slice(0, 2000); x.model = String(e.model||'').slice(0, 2000); return x; }
  if(Number.isInteger(e.qi) && QUIZ[e.qi]){ x.qi = e.qi; x.d = QUIZ[e.qi].slice(0, 6); }
  else {
    const d = e.d;
    if(!Array.isArray(d) || !TRACKS.some(t=>t.id===d[0]) || !Array.isArray(d[3]) || !d[3].length) return null;
    const opts = d[3].slice(0, 8).map(safeHTML);
    x.qi = null; x.d = [d[0], Math.round(clampNum(d[1], 1, 4)), safeHTML(d[2]), opts, Math.round(clampNum(d[4], 0, opts.length-1)), safeHTML(d[5])];
  }
  x.key = 'quiz|'+x.d[2];
  return x;
}
/* Keep only harmless formatting tags (attributes dropped, except a plain class) from imported HTML; escape everything else. */
const SAFE_TAGS = /^(code|b|i|em|strong|br|p|ul|ol|li|span|div|table|thead|tbody|tr|td|th|pre|sub|sup)$/;
function safeHTML(h){
  return String(h == null ? '' : h).slice(0, 20000).replace(/<(\/?)([a-z][a-z0-9]*)([^<>]*)>|[<>]/gi, (m, close, tag, attrs)=>{
    if(!tag) return m === '<' ? '&lt;' : '&gt;';
    tag = tag.toLowerCase();
    if(!SAFE_TAGS.test(tag)) return esc(m);
    const cls = !close && /^\s*class="([\w -]*)"\s*\/?\s*$/.exec(attrs);
    return '<'+close+tag+(cls ? ' class="'+cls[1]+'"' : '')+'>';
  });
}
/* Quiz answers store the day they were answered right (they used to be true). An old true gets today's date once,
   so nothing you know drops at the switch; it starts fading QUIZ_FADE days later unless you answer it again. */
function migrateQuiz(st){
  for(const k of Object.keys(st.quiz||{})) if(st.quiz[k] === true){
    /* spread over the fade window by key, so old answers don't all fade on the same day */
    let h = 0; for(const c of k) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    st.quiz[k] = addDays(dayStr(), -(h % QUIZ_FADE));
  }
  /* Two-day rule (qfirst = first day of the current run of right answers): an answer recorded before the rule, or from a
     backup without it, counts as one proven day, so one more right answer on a later day proves it. */
  st.qfirst = st.qfirst || {};
  for(const [k, v] of Object.entries(st.quiz||{})) if(!st.qfirst[k] && typeof v === 'string') st.qfirst[k] = v;
  /* Same for skills: rd = days with a right answer, lr = the last such day. Older records count as one day. */
  for(const m of Object.values(st.mastery||{})) if(m && m.rd === undefined && m.right > 0){ m.rd = 1; m.lr = m.last || null; }
  return st;
}
/* Retained needs right answers on two different days: once is a good sign, twice on separate days is learning. */
const QUIZ_DAYS = 2;
function provenTwice(id){ const v = S.quiz[id], f = (S.qfirst||{})[id]; return typeof v === 'string' && !!f && v > f; }
function quizRight(id, firstDay){
  S.qfirst = S.qfirst || {};
  if(S.miss[id] || !S.qfirst[id]) S.qfirst[id] = firstDay || dayStr();   /* a miss restarts the run */
  S.quiz[id] = dayStr(); delete S.miss[id]; if(S.missAt) delete S.missAt[id];
}
/* Rebuild streak and best from the full days themselves (see isFullDay). Only ever raises them,
   or moves lastFull to a later full day, so it is safe on load and after merges. */
function recountStreak(st){
  const full = Object.keys(st.days||{}).filter(d=>/^\d{4}-\d{2}-\d{2}$/.test(d) && isFullDay(st.days[d])).sort();
  if(!full.length) return st;
  let run = 1, best = 1;
  for(let i=1;i<full.length;i++){ run = full[i-1] === addDays(full[i], -1) ? run+1 : 1; best = Math.max(best, run); }
  const last = full[full.length-1];
  if(last > (st.lastFull||'')){ st.lastFull = last; st.streak = run; }
  else if(last === st.lastFull) st.streak = Math.max(st.streak||0, run);
  st.best = Math.max(st.best||0, best, st.streak||0);
  return st;
}
function backupDue(){
  if(!hasProgress()) return false;
  if(!S.lastBackup) return true;
  return (new Date(dayStr()+'T12:00:00') - new Date(S.lastBackup+'T12:00:00')) / 86400000 > 7;
}
function cardId(i){ return 'c'+i; }
function quizId(i){ return 'q'+i; }
function cardDue(i){ const c = S.cards[cardId(i)]; return !c || c.due <= dayStr(); }
/* Honest mastery: a card counts only while it is proven (box 3+) and not overdue by more than its own review gap;
   a quiz question counts only if your latest answer to it was right and under QUIZ_FADE days old (see quizStatus). */
function cardStatus(i){
  const c = S.cards[cardId(i)];
  if(!c) return 'new';
  if(c.box < 3) return 'learning';
  return addDays(c.due, BOX_DAYS[c.box]) < dayStr() ? 'fading' : 'retained';
}
/* A quiz question counts while your latest answer was right and that answer is under QUIZ_FADE days old (defined
   at the top); after that it shows as Fading until you answer it right again (Review → Fading quiz questions). */
function quizStatus(i){
  const id = quizId(i), v = S.quiz[id];
  if(S.miss[id]) return 'learning';
  if(!v) return 'new';
  if(typeof v === 'string' && !provenTwice(id)) return 'learning';
  return typeof v === 'string' && addDays(v, QUIZ_FADE) < dayStr() ? 'fading' : 'retained';
}
function fadingQuiz(){ return QUIZ.map((q,i)=>i).filter(i=>quizStatus(i)==='fading'); }
function levelStats(tid, lv){
  const st = {retained:0, fading:0, learning:0, new:0, total:0};
  QUIZ.forEach((q,i)=>{ if(q[0]===tid && q[1]===lv){ st[quizStatus(i)]++; st.total++; } });
  CARDS.forEach((c,i)=>{ if(c[0]===tid && c[1]===lv){ st[cardStatus(i)]++; st.total++; } });
  return st;
}
const STATUS = {retained:'Retained', fading:'Fading', learning:'Learning', new:'New'};

/* ===================== DAILY LEARNING LOOP =====================
   Every day: LEARN 3 lessons → PRACTICE them in one mixed set (4 exercises from each, plus older skills; mix.js) → APPLY one ticket or interview rep
   in the same area → REVIEWS. The lessons are the input, the exercises and the rep are the output.

   Career path: cloud security and red team, foundations first. Every beginner skill stays; the path only orders them.
   Per track, Level 1 skills come first and its Level 2 skills open once the Level 1 ones average PATH.solid.
   Weights say how central a track is to both paths (Software Testing is not on it; it stays in Study).
   Cloud Security and Offensive Security are the later stages (gated below). */
const PATH = {name:'Cloud security + Red team', weights:{linux:3, net:3, sec:3, code:2, sql:2, support:1, cloud:2, offsec:2}, solid:70,
  /* later-stage tracks open only when these tracks' Level 1 skills each average PATH.solid; together they take at most
     gatedMax of the day's slots */
  after:{cloud:['sec','net'], offsec:['sec','net','linux','code']}, gatedMax:1};
const isGated = tid=>!!PATH.after[tid];
function previewLesson(tid){ const s = allSkills().find(x=>x.tid===tid && lessonFor(x.id)); return s && s.id; }
/* Once a gated track is started it stays open: foundation scores decay between sessions, and a short break
   shouldn't hide progress already made. Locked tracks can't be practiced anywhere, so a mastery record means it was open. */
function trackOpen(tid){
  if(!isGated(tid)) return true;
  const M = S.mastery || {};
  return allSkills().some(s=>s.tid===tid && M[s.id]) || PATH.after[tid].every(t=>trackL1Avg(t) >= PATH.solid);
}
/* "Security L1 54/70 · Networking L1 41/70": the honest distance to unlocking a gated track (floored, so 69.6 never reads 70/70) */
function unlockText(tid){ return (PATH.after[tid] || []).map(t=>track(t).name+' L1 '+Math.floor(trackL1Avg(t))+'/'+PATH.solid).join(' · '); }
const PRACTICE_N = 4;
/* Today's rotation (dailyPlan): days in a row a skill may hold a slot, then days off before it returns */
const PLAN_RUN = 2;
const restDays = v=>1 + Math.min(3, Math.floor(v / 30));
function pathSkills(){ return allSkills().filter(s=>PATH.weights[s.tid] && lessonFor(s.id)); }
const skillLevel = s=>Math.min(...s.lvs);
function trackL1Avg(tid){
  const l1 = pathSkills().filter(s=>s.tid===tid && skillLevel(s)===1);
  return l1.length ? l1.reduce((a,s)=>a+skillScore(s.id),0) / l1.length : 100;
}
function hashStr(t){ let h = 0; for(const c of t) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; }
/* Today's 3 skills, fixed for the day: two path skills from different tracks (started-but-weak first, then new ones by
   track weight and level), plus one "weakest" slot for a started path skill that is slipping. */
function dailyPlan(){
  const d = dayStr();
  if(S.course){ courseTick(); const k = courseView(), ids = courseDays()[k] || [], o = S.plan;
    if(!(o && o.day === d && o.course === k && o.ids.join() === ids.join())){
      const prev = o && o.day < d ? {day:o.day, ids:o.ids} : o && o.prev;
      S.plan = {day:d, ids, course:k, apply:applyRep(ids[0] || ''), prev:prev || null}; save();
    }
    return S.plan; }
  if(S.plan && S.plan.day === d && S.plan.ids.length && S.plan.ids.every(skillById)) return S.plan;
  /* how many days in a row each skill has held a slot; a skill that has held one 3 days running steps aside for a new one */
  const prev = S.plan && S.plan.day === addDays(d, -1) ? S.plan : null, runs0 = (prev && prev.runs) || {};
  const run = s=>prev && prev.ids.includes(s.id) ? (runs0[s.id] || 1) : 0;
  /* seen: the last day each skill held a slot, carried from plan to plan (plans saved before this have none: those
     skills simply count as not seen) */
  const old = S.plan && S.plan.day < d ? S.plan : null, seen = Object.assign({}, (S.plan && S.plan.seen) || {});
  if(old) old.ids.forEach(id=>{ if(!(seen[id] >= old.day)) seen[id] = old.day; });
  const M = S.mastery||{}, tie = s=>hashStr(s.id+d);
  /* Rotation: a skill holds a slot at most PLAN_RUN days in a row, then rests before Today brings it back: 1 day off
     under 30%, 2 under 60%, 3 under 90%, else 4, so a skill stuck at a middling score no longer comes back every day.
     It still turns up in mixed practice (mixOlder) while it rests. Among skills free to return, the one away longest
     goes first. When everything is resting, the fill-up below still uses them. */
  const ago = s=>seen[s.id] ? daysSince(seen[s.id]) : 1e4;
  const resting = s=>run(s) ? run(s) >= PLAN_RUN : !!seen[s.id] && ago(s) <= restDays(skillScore(s.id));
  /* a later-stage track is taught in its own order: only its first unstarted skill is offered (Scoping before anything offensive) */
  const firstNew = tid=>pathSkills().find(x=>x.tid===tid && !M[x.id]);
  const pool = pathSkills().filter(s=>trackOpen(s.tid) && (skillLevel(s)===1 || trackL1Avg(s.tid) >= PATH.solid) && (!isGated(s.tid) || M[s.id] || firstNew(s.tid) === s));
  /* at most PATH.gatedMax of the day's skills may come from a gated (later-stage) track */
  const room = s=>!isGated(s.tid) || ids.filter(id=>isGated(skillById(id).tid)).length < PATH.gatedMax;
  /* started skills: yesterday's (finishing their run) first, then the weakest, the longest away breaking ties; then new ones */
  const key = s=>M[s.id] ? [0, run(s) ? 0 : 1, skillScore(s.id), -ago(s), tie(s)] : [1, -PATH.weights[s.tid], skillLevel(s), 0, tie(s)];
  const cmp = (a,b)=>{ const x = key(a), y = key(b); for(let i=0;i<5;i++) if(x[i] !== y[i]) return x[i] - y[i]; return 0; };
  const need = pool.filter(s=>skillScore(s.id) < PATH.solid && !resting(s)).sort(cmp);
  const ids = [], other = s=>!ids.some(id=>skillById(id).tid === s.tid);
  /* slot 1: the started skill most in need (yesterday's new skill finishing its run, else the weakest one free to
     return); slot 2: a new skill from another track, so new material keeps arriving while older skills are still weak
     (they come back in slot 1 and the third slot as their rest ends); then need order */
  const first = need.find(room); if(first) ids.push(first.id);
  const newOne = need.find(s=>!M[s.id] && room(s) && !ids.includes(s.id) && other(s)); if(newOne) ids.push(newOne.id);
  for(const s of need){ if(ids.length < 2 && room(s) && !ids.includes(s.id) && other(s)) ids.push(s.id); }
  for(const s of need){ if(ids.length < 2 && room(s) && !ids.includes(s.id)) ids.push(s.id); }
  /* any started skill can come back here, including Level 2 skills whose track foundations have since dipped */
  const slipping = pathSkills().filter(s=>trackOpen(s.tid) && M[s.id] && !ids.includes(s.id) && room(s) && !resting(s)).sort((a,b)=>skillScore(a.id)-skillScore(b.id) || ago(b)-ago(a) || tie(a)-tie(b));
  const tracksSoFar = ids.map(id=>skillById(id).tid);
  /* third slot: a skill that has really slipped (under PATH.solid) first; then an opened later-stage track, so
     later-stage tracks don't wait behind every half-learned skill once unlocked; then a mildly slipping skill; then a new skill elsewhere.
     A later-stage track with nothing practiced in 3 days goes ahead of the slipped skill, so none starves mid-path. */
  const gatedFree = need.filter(s=>isGated(s.tid) && room(s) && !ids.includes(s.id)), gatedNext = gatedFree[0];
  const practicedLately = tid=>pathSkills().some(s=>s.tid===tid && M[s.id] && M[s.id].last && daysSince(M[s.id].last) < 3);
  const gatedStale = gatedFree.find(s=>!practicedLately(s.tid));
  /* a skill introduced yesterday gets its second day (its run) here when slot 1 went to another */
  const third = gatedStale || slipping.find(s=>run(s) === 1 && skillScore(s.id) < 85) || slipping.find(s=>skillScore(s.id) < PATH.solid) || gatedNext
    || slipping.find(s=>skillScore(s.id) < 85)
    || need.find(s=>room(s) && !ids.includes(s.id) && !tracksSoFar.includes(s.tid)) || need.find(s=>room(s) && !ids.includes(s.id)) || slipping[0];
  if(third) ids.push(third.id);
  /* everything solid: keep it fresh with the weakest path skills, different tracks first */
  const rest = pool.slice().sort((a,b)=>resting(a)-resting(b) || skillScore(a.id)-skillScore(b.id) || ago(b)-ago(a) || tie(a)-tie(b));
  for(const s of rest) if(ids.length < 3 && room(s) && !ids.includes(s.id) && !ids.some(id=>skillById(id).tid === s.tid)) ids.push(s.id);
  for(const s of rest) if(ids.length < 3 && room(s) && !ids.includes(s.id)) ids.push(s.id);
  const runs = {}; ids.slice(0, 3).forEach(id=>{ runs[id] = prev && prev.ids.includes(id) ? (runs0[id] || 1) + 1 : 1; });
  /* prev: the plan this one replaces, so a session that crossed midnight can still settle that day (settlePastDay) */
  S.plan = {day:d, ids:ids.slice(0, 3), runs, apply:applyRep(ids[0]), seen, prev:old ? {day:old.day, ids:old.ids.slice()} : null};
  save();
  return S.plan;
}
/* The rep for today: a ticket scenario in the main skill's area while its best score is under 90, otherwise an interview question. */
const SCEN_TRACK = {disk:'linux', noc:'net', pos:'support', lockout:'support', regression:'qa', phish:'sec', leakedkey:'cloud', scope:'offsec'};
function applyRep(id){
  const s = id && skillById(id), tid = s ? s.tid : 'linux';
  const sc = SCEN.findIndex(x=>SCEN_TRACK[x.id] === tid && ((S.tickets||{})[x.id]||0) < 90);
  if(sc >= 0) return {kind:'ticket', i:sc};
  const qs = IV.map((q,i)=>i).filter(i=>IV[i].c==='technical' || IV[i].c==='jobready');
  const open = qs.filter(i=>((S.iv||{})['i'+i]||0) < 3), list = open.length ? open : qs;
  return {kind:'iv', i:list[dayNum() % list.length]};
}
/* A lesson is needed if never read, or (read before today) the skill dropped under 50% or you missed 2+ of its exercises today. */
function lessonNeeded(id){
  if(!lessonFor(id)) return false;
  const read = (S.lessons||{})[id], m = (S.mastery||{})[id], slip = (S.slip||{})[id];
  if(!read) return true;
  if(read === dayStr()) return false;
  /* slipped = it was once solid (60%+) and is now under 50%, or it's still under 50% three days after the lesson,
     or you missed 2+ of its exercises on a day after reading it. A weak skill isn't re-assigned its lesson every day. */
  const v = skillScore(id), slipped = !!m && m.s >= 60 && v < 50, stuck = !!m && v < 50 && read <= addDays(dayStr(), -3);
  return slipped || stuck || (!!slip && slip.n >= 2 && slip.day > read);
}
/* ===== THE COURSE PATH (Nov 22, Alei). A fixed path of numbered days, COURSE_PER_DAY lessons each, in path order:
   each level is dealt round-robin across the tracks (heaviest PATH weight first), later-stage (gated) tracks after the
   rest. The path WAITS: the current day is the first one not done, and nothing after it unlocks until it is. A date that
   passes with no study while a day is open is recorded as missed. A day finished after the date it opened is LATE, and
   while you are behind, XP is halved (the small catch-up cost). Future days can be looked at, not worked on.
   A day is done when every lesson is read and practiced (one right answer in its slot). Per lesson: 'learned' (read,
   practiced, score 60+), 'partly learned' (practiced but under 60: it comes back in mixed practice and is listed
   under Needs work), 'partly done' (read, not practiced), 'todo'. Everything lives in S.course; with no S.course the
   adaptive daily plan below runs exactly as before. */
const COURSE_PER_DAY = 3, COURSE_LEARNED = 60;
function courseOrder(){
  const all = pathSkills(), out = [];
  for(const lv of [1, 2]) for(const gated of [false, true]){
    const tids = Object.keys(PATH.weights).filter(t=>isGated(t) === gated).sort((a, b)=>PATH.weights[b] - PATH.weights[a]);
    const q = tids.map(t=>all.filter(x=>x.tid === t && skillLevel(x) === lv && !out.includes(x.id)).map(x=>x.id));
    while(q.some(l=>l.length)) for(const l of q) if(l.length) out.push(l.shift());
  }
  return out;
}
function courseDays(){ const ids = courseOrder(), out = []; for(let i=0; i<ids.length; i+=COURSE_PER_DAY) out.push(ids.slice(i, i+COURSE_PER_DAY)); return out; }
function courseRec(k){ const c = S.course; c.days[k] = c.days[k] || {opened:null, p:{}, done:null}; return c.days[k]; }
function courseCurrent(){ const n = courseDays().length; for(let k=0; k<n; k++) if(!(S.course.days[k] || {}).done) return k; return n; }
const courseStudied = x=>!!S.days[x] && (STEP_KEYS.some(k=>S.days[x][k]) || (S.days[x].reviews || 0) > 0);
/* once per day (and on start): dates since the last visit with no study while a day was open are missed */
function courseTick(){
  const c = S.course, d = dayStr(); if(!c || c.last === d) return;
  const k = courseCurrent();
  if(c.last) for(let x=c.last; x<d; x=addDays(x, 1)) if(!courseStudied(x) && !c.missed.some(m=>m.day === x)) c.missed.push({day:x, k});
  if(k < courseDays().length && !courseRec(k).opened) courseRec(k).opened = d;
  c.last = d; c.view = null; save();
}
/* Starting the path credits what you already know: a lesson already read whose skill is 60+ counts as practiced, and
   days fully covered that way are done on the start date (not late), so nothing already learned is redone. */
function courseStart(){
  if(S.course) return;
  const d = dayStr(); S.course = {start:d, days:{}, missed:[], last:null, view:null};
  courseDays().forEach((ids, k)=>ids.forEach(id=>{ if(((S.lessons||{})[id] || !lessonFor(id)) && skillScore(id) >= COURSE_LEARNED) courseRec(k).p[id] = true; }));
  for(let k=0; k<courseDays().length; k++){ const ids = courseDays()[k]; if(!ids.every(id=>courseLesson(k, id) === 'learned')) break; Object.assign(courseRec(k), {opened:d, done:d, late:false}); }
  courseTick(); save();
}
function courseView(){ const cur = courseCurrent(), v = S.course.view; return v != null && v < courseDays().length ? v : cur; }
/* pick any day to work on: an earlier one (to catch up or redo) or a later one (to work ahead); the current day is still the first one not done */
function courseSelect(k){ if(!S.course) return false; if(k < 0 || k >= courseDays().length) return false; S.course.view = k === courseCurrent() ? null : k; save(); return true; }
function courseLesson(k, id){
  const r = (S.course.days[k] || {p:{}}), read = !!(S.lessons||{})[id] || !lessonFor(id), pr = !!r.p[id];
  if(pr && read) return skillScore(id) >= COURSE_LEARNED || isStrong(id) ? 'learned' : 'partly learned';
  return read || pr ? 'partly done' : 'todo';
}
function courseLate(k){ const r = S.course.days[k]; return !!r && !!r.opened && (r.done ? r.done > r.opened : dayStr() > r.opened); }
function courseStatus(k){
  const cur = courseCurrent(), r = S.course.days[k];
  if(k > cur && !(r && r.done) && !Object.keys((r||{}).p||{}).length) return 'locked';
  const ids = courseDays()[k] || [], st = ids.map(id=>courseLesson(k, id));
  if(r && r.done) return st.includes('partly learned') ? 'partly learned' : 'done';
  return st.some(x=>x !== 'todo') ? 'partly done' : k === cur && !courseLate(k) ? 'today' : 'todo';
}
function courseBehind(){ return !!S.course && courseLate(courseCurrent()); }
/* after any step: tick practice for the day being worked on, then finish it when every lesson is read and practiced */
function courseSync(){
  if(!S.course) return;
  const k = courseView(), ids = courseDays()[k]; if(!ids) return;
  const r = courseRec(k);
  if(!r.done && ids.every(id=>courseLesson(k, id) !== 'todo' && courseLesson(k, id) !== 'partly done')){
    r.done = dayStr(); r.late = courseLate(k);
    if(k === courseCurrent() - 1){ const nx = courseCurrent(); if(nx < courseDays().length) courseRec(nx).opened = dayStr(); S.course.view = null; }
    toast(r.late ? '📅 Day '+(k+1)+' made up (late: half XP).' : '📅 Day '+(k+1)+' done.');
  }
}
/* the calendar for the views: every day with its lessons and status, the missed dates, the lessons that need work */
function courseInfo(){
  if(!S.course) return null;
  const days = courseDays(), cur = courseCurrent(), view = courseView();
  return {start:S.course.start, current:cur, view, total:days.length, behind:courseBehind(), missed:S.course.missed.slice(),
    days:days.map((ids, k)=>{ const r = S.course.days[k] || {}; return {k, ids, status:courseStatus(k), opened:r.opened || null, done:r.done || null, late:courseLate(k),
      lessons:ids.map(id=>({id, state:courseLesson(k, id)}))}; }),
    needsWork:days.slice(0, cur).flatMap((ids, k)=>ids.filter(id=>courseLesson(k, id) === 'partly learned'))};
}
function todaySteps(){
  const plan = dailyPlan(), d = dayStr(), day = S.days[d] || {};
  const lessons = plan.ids.map(id=>({id, state:(S.lessons||{})[id] === d ? 'read' : plan.course != null ? ((S.lessons||{})[id] || !lessonFor(id) ? 'skip' : 'todo') : lessonNeeded(id) ? 'todo' : 'skip'}));
  const practice = plan.ids.map((id,i)=>!!day['p'+i] || (plan.course != null && !!((S.course.days[plan.course] || {}).p || {})[id]));
  return {plan, day, lessons, practice, learn:lessons.every(l=>l.state !== 'todo'), practiced:practice.every(Boolean), applied:!!day.apply, reviewed:reviewsOk(day)};
}
/* Store the step flags a full day needs (learn, practice) once they're earned. Learn counts once a lesson was read or
   practice started, so a day where every lesson is skipped for being healthy isn't "started" by just opening Today. */
function syncPlanFlags(){
  const day = S.days[dayStr()]; if(!day) return;
  const st = todaySteps();
  if(st.practiced) day.practice = true;
  if(st.learn && (st.lessons.some(l=>l.state === 'read') || st.practice.some(Boolean) || day.apply)) day.learn = true;
}
function afterStep(){ syncPlanFlags(); if(typeof courseSync === 'function') courseSync(); checkReviews(); checkFullDay(); }
/* End of a practice session: a plan slot (p0-p2) counts only with at least one right answer (revealed answers and skips
   don't count), so a slot can't be ticked by skipping through it. Other missions complete as before. */
function finishMission(s){
  if(/^p[0-2]$/.test(s.mission) && !(s.right >= 1)){ toast('Not counted for today: get at least one right without revealing it. Try a fresh set.', 5000); return false; }
  completeMission(s.mission, s.day); return true;
}
/* Midnight rule: a Today step belongs to the day its session started (day = that date; sessions record it when they
   open). Work begun before midnight and finished after it completes that earlier day's loop, never the new day's, so
   a new calendar day always opens a fresh Today. Without a day it is today, as before. */
function completeMission(key, day){
  const d = typeof day === 'string' && day ? day : dayStr(); S.days[d] = S.days[d] || {};
  /* course path: a practice slot counts for the course day being worked on, even if that slot was already ticked today for another day */
  if(S.course && /^p[0-2]$/.test(key) && d === dayStr()){ const k = courseView(), id = (courseDays()[k] || [])[+key[1]]; if(id && !courseRec(k).p[id]){ courseRec(k).p[id] = true; if(S.days[d][key]) { afterStep(); return; } } }
  if(S.days[d][key]) return;
  S.days[d][key] = true;
  afterStepOn(d);
}
function afterStepOn(d){ if(typeof d !== 'string' || !d || d === dayStr()) afterStep(); else settlePastDay(d); }
/* The step flags and full-day check for an earlier day (a session that crossed midnight), using the plan that day
   had: S.plan until the new day's plan replaces it, then S.plan.prev. */
function settlePastDay(d){
  const day = S.days[d]; if(!day || saveBlocked) return;
  const plan = [S.plan, S.plan && S.plan.prev].find(p=>p && p.day === d && Array.isArray(p.ids));
  if(plan){
    if(plan.ids.every((id, i)=>day['p'+i])) day.practice = true;
    const began = plan.ids.some(id=>(S.lessons||{})[id] === d) || plan.ids.some((id, i)=>day['p'+i]) || day.apply;
    if(began && plan.ids.every(id=>(S.lessons||{})[id] === d || !lessonNeeded(id))) day.learn = true;
  }
  if(day.rev !== true && (STEP_KEYS.some(k=>day[k]) || day.reviews) && ((day.reviews||0) >= REVIEW_CAP || dueReviewCount() === 0)) day.rev = true;
  checkFullDay(d);
}
/* A day is full when the loop is done (learn, practice, apply) AND reviews are handled: nothing due (cards, mistakes,
   fading quiz questions) or REVIEW_CAP reviewed that day, so a backlog can't block it. day.rev: true = handled,
   false = not yet. Days from before the loop used three missions (quiz, skill, iv); those still count (and days saved
   before the review rule have no rev at all). A function declaration, because load() uses it via recountStreak. */
const REVIEW_CAP = 20;
const STEP_KEYS = ['learn','p0','p1','p2','apply','quiz','skill','iv'];
function isFullDay(day){
  if(!day || day.rev === false) return false;
  return (!!day.learn && !!day.practice && !!day.apply && day.rev === true) || ['quiz','skill','iv'].every(k=>day[k]);
}
function dueReviewCount(){ return CARDS.filter((c,i)=>S.cards[cardId(i)] && cardDue(i)).length + journal().filter(isDue).length + fadingQuiz().length; }
const reviewsOk = day=>!!(day && day.rev === true) || dueReviewCount() === 0 || ((day||{}).reviews||0) >= REVIEW_CAP;
function checkReviews(){
  if(saveBlocked) return;
  const d = dayStr(), day = S.days[d];
  if(day && day.rev === true) return;
  if(reviewsOk(day)){ if(!day || !(STEP_KEYS.some(k=>day[k]) || day.reviews)) return; day.rev = true; checkFullDay(); }
  else if(day && STEP_KEYS.some(k=>day[k])) day.rev = false;   /* "not yet" is only stored once a step is done */
}
/* one due item reviewed (a due card, a mistake retry or a fading quiz question) */
/* day: the date the review session started (see the midnight rule at completeMission) */
function noteReview(day){
  const d = typeof day === 'string' && day ? day : dayStr(), rec = S.days[d] = S.days[d] || {}; rec.reviews = (rec.reviews||0) + 1;
  if(d === dayStr()) checkReviews(); else settlePastDay(d);
  save();
}
/* day: an earlier day being settled after midnight (settlePastDay); a newer full day already counted is never undone */
function checkFullDay(day){
  const d = day || dayStr();
  if(S.lastFull !== d && !(day && (S.lastFull||'') > d) && isFullDay(S.days[d])){
    S.streak = (S.lastFull === addDays(d,-1)) ? S.streak+1 : 1;
    S.best = Math.max(S.best||0, S.streak);
    S.lastFull = d; save();
    addXP(50, 'Full day: learned, practiced, applied and reviewed! Streak ' + S.streak);
  } else save();
  header();
}

const dateNum = d=>Math.floor(new Date(d+'T12:00:00').getTime()/86400000);
function examDays(){ const g = S.goal; if(!g || !g.exam) return null; return dateNum(g.exam) - dateNum(dayStr()); }

/* Mastery = share of a level's questions and cards that are retained right now (see cardStatus / quizStatus) */
function mastery(tid, lv){ const st = levelStats(tid, lv || 1); return st.total ? Math.round(st.retained / st.total * 100) : 0; }
/* Suggest Level 2 once 60% of Level 1 is retained */
function levelFor(tid){ return mastery(tid,1) >= 60 && QUIZ.some(q=>q[0]===tid && q[1]===2) ? 2 : 1; }

/* At most this many never-seen cards a day (all tracks), so reviews don't pile up faster than you can learn them. */
const NEW_PER_DAY = 10;
function newToday(){ const d = dayStr(); return Object.values(S.cards).filter(c=>c.seen===d).length; }
/* The card's next record after a rating, or null when it isn't due yet: early review is practice only,
   so extra same-day runs can't push a card up the boxes (and count it as retained) without real spacing. */
function rateCard(cur, good){
  if(cur && cur.due > dayStr()) return null;
  const box = good ? Math.min((cur ? cur.box : 0)+1, 5) : 1;
  return {box, due:addDays(dayStr(), BOX_DAYS[box]), seen:(cur && cur.seen) || dayStr()};
}

function norm(x){ return x.trim().replace(/\s+/g,' ').replace(/["']/g,''); }
/* What a typed command is checked against: norm(x), which the answer patterns are written for, but only when its quotes
   don't change the words the shell sees. 'ls -la' is one word (a command named "ls -la"), and '-l -a' is one argument
   rather than two flags, so both return null; so does a quote left open. Quotes around an argument are fine
   (grep "failed login" f, cut -d' ', alias ll='ls -la'), and a backslash escapes one character (it\'s, -exec ... \;). */
function termNorm(x){
  let quote = '', tok = '', inTok = false, opened = false, cmd = true, wrap = false, bad = false;
  const end = ()=>{
    if(!inTok) return;
    if(cmd && /\s/.test(tok)) bad = true;                 /* the command name itself contains a space */
    if(opened && /^-\S*\s/.test(tok)) bad = true;         /* a quoted group of flags is a single argument */
    /* sudo, time, env... run the next word as a command, so it is a command name too (their own flags aside) */
    const runs = cmd && (/^(sudo|time|env|nohup|watch|xargs)$/.test(tok) || (wrap && tok[0] === '-'));
    tok = ''; inTok = false; opened = false; cmd = wrap = runs;
  };
  for(let i=0; i<x.length; i++){
    const c = x[i];
    if(quote === "'"){ if(c === "'") quote = ''; else tok += c; continue; }
    if(quote === '"'){
      if(c === '\\' && /["\\$`]/.test(x[i+1] || '')) tok += x[++i];
      else if(c === '"') quote = ''; else tok += c;
      continue;
    }
    if(c === '\\'){ tok += x[i+1] || ''; i++; inTok = true; }
    else if(c === "'" || c === '"'){ if(!inTok) opened = true; inTok = true; quote = c; }
    else if(/\s/.test(c)) end();
    else if(/[|;&]/.test(c)){ end(); cmd = true; }       /* the next word starts a new command */
    else { tok += c; inTok = true; }
  }
  if(quote) return null;
  end();
  return bad ? null : norm(x);
}
/* A friendlier note for a near miss: typed is termNorm's result (never null here), pats the task's answer patterns,
   model its model answer. Each check only fires when fixing that one slip would make the answer right (or, for the
   last three, match the model answer), so the note never points at the wrong problem. '' means no slip was found. */
function termSlip(typed, pats, model){
  const ok = s=>pats.some(re=>re.test(s)), m = norm(model);
  const flat = s=>s.replace(/\s+/g, ''), words = s=>s.split(' ').sort().join(' ');
  /* try each look-alike one at a time, since the answer may have real i's elsewhere (ln -s ... site) */
  const swap1 = (re, to)=>[...typed].some((c, i)=>re.test(c) && ok(typed.slice(0, i) + to(c) + typed.slice(i + 1)));
  if(swap1(/[Ii]/, ()=>'l')) return '✘ Close: that letter is a lowercase L, not an i or a capital I (for example ln, short for "link").';
  if(swap1(/[O0]/, c=>c === 'O' ? '0' : 'O')) return '✘ Close: check the zeros and capital Os, they are different characters.';
  if(pats.some(re=>new RegExp(re.source, re.flags.replace('i', '') + 'i').test(typed))) return '✘ Close: check upper and lowercase. Linux treats them as different (ls works, LS does not).';
  if(typed.includes('\\') && ok(typed.replace(/\\/g, '/'))) return '✘ Close: Linux paths use forward slashes (/), not backslashes (\\).';
  if(typed !== m && flat(typed) === flat(m)) return '✘ Close: check the spaces. Each part of the command needs a space between it and the next.';
  if(typed !== m && typed.includes(' ') && words(typed) === words(m)) return '✘ Right pieces, wrong order: check which part goes first.';
  /* a typo: exactly one word differs, it is a command name, path or file (not a flag or a number, where a different
     value is a different answer, not a typo), and it is one or two letters off */
  const ta = typed.split(' '), tb = m.split(' '), diff = tb.map((w, i)=>i).filter(i=>ta[i] !== tb[i]);
  if(ta.length === tb.length && diff.length === 1){
    const a = ta[diff[0]], b = tb[diff[0]];
    if(b.length >= (diff[0] === 0 ? 2 : 3) && !/^-/.test(b) && !/^\d+$/.test(b) && Math.abs(a.length - b.length) <= 2){
      let prev = Array.from({length:b.length + 1}, (_, j)=>j);
      for(let i=1; i<=a.length; i++){
        const cur = [i];
        for(let j=1; j<=b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j-1] + 1, prev[j-1] + (a[i-1] === b[j-1] ? 0 : 1));
        prev = cur;
      }
      if(prev[b.length] <= 2) return '✘ Very close: check the spelling of '+(diff[0] === 0 ? 'the command name' : '"'+a+'"')+'.';
    }
  }
  return '';
}

function tableHTML(cols, rows){
  return '<div class="tw"><table class="res"><tr>'+cols.map(c=>'<th>'+esc(c)+'</th>').join('')+'</tr>'+
    rows.map(r=>'<tr>'+r.map(v=>v===null?'<td class="null">NULL</td>':'<td>'+esc(v)+'</td>').join('')+'</tr>').join('')+'</table></div>';
}

/* Spacing, keyword case and a final semicolon don't matter; the case of text inside quotes does, because
   WHERE department = 'it' finds no rows when the data says 'IT'. Text right after LIKE is lowercased, since SQLite's
   LIKE ignores case (for these plain ASCII values). Double quotes count as single quotes, as before. */
function sqlNorm(x){
  const parts = x.trim().replace(/;+\s*$/,'').replace(/"/g,"'").split("'");   /* odd parts are the quoted text */
  for(let i=0; i<parts.length; i+=2) parts[i] = parts[i].toLowerCase().replace(/\s+/g,' ').replace(/\s*([,=()<>*])\s*/g,'$1');
  for(let i=1; i<parts.length; i+=2) if(/\blike ?$/.test(parts[i-1])) parts[i] = parts[i].toLowerCase();
  return parts.join("'").trim();
}
