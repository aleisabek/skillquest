/* ===================== STATE ===================== */
/* The build sets this to true for the phone version (published as a private artifact),
   where file downloads and the microphone aren't available. */
const PHONE = false;
const KEY = 'skillquest-v1';
const DEFAULT = {xp:0, streak:0, best:0, lastFull:null, days:{}, cards:{}, quiz:{}, miss:{}, term:{}, iv:{}, notes:{}, tickets:{}, sql:{}, gen:{}, mastery:{}, lessons:{}, recent:{}};
/* Progress safety: saved data that can't be read is copied aside and never saved over (saveBlocked) until you decide
   what to do on Today; a save the browser refuses (storage full or blocked) is reported instead of silently lost. */
let saveBlocked = false, saveFailed = false, saveWarned = false;
const QUIZ_FADE = 30;   /* days a right quiz answer stays retained (load's migration uses it, so it lives up here) */
let S = load();
if(!saveBlocked) save();   /* store upgrades made while loading (quiz dates, streak recount) right away */
function load(){
  let raw = null;
  try{ raw = localStorage.getItem(KEY); }catch(e){ saveFailed = true; }
  if(!raw) return structuredClone(DEFAULT);
  let st;
  try{ st = migrateTerm(Object.assign(structuredClone(DEFAULT), JSON.parse(raw))); }
  catch(e){
    /* keep one copy of the unreadable save: reloading must not fill storage with identical copies */
    try{ let have = false; for(let i = 0; i < localStorage.length; i++){ const k = localStorage.key(i); if(k && k.startsWith(KEY+'.corrupt-') && localStorage.getItem(k) === raw){ have = true; break; } }
      if(!have) localStorage.setItem(KEY+'.corrupt-'+Date.now(), raw); }catch(e2){}
    saveBlocked = true;
    return structuredClone(DEFAULT);
  }
  try{ migrateQuiz(st); recountStreak(st); if(Array.isArray(st.journal)) st.journal = oneJournalPerId(st.journal); }catch(e){}   /* upgrades old quiz answers and repairs a streak shortened by an older merge; never blocks loading */
  return st;
}
/* true when progress reached storage */
function save(){
  if(saveBlocked){ warnSave('Not saved: your earlier progress could not be read. Open Today to choose what to do.'); return false; }
  try{ localStorage.setItem(KEY, JSON.stringify(S)); saveFailed = false; }
  catch(e){ saveFailed = true; warnSave('Progress NOT saved: browser storage is full or blocked. Download a backup from How to use → Backup now.'); return false; }
  try{ syncSoon(); }catch(e){}   /* the sync file is extra: a problem there never counts as a failed save */
  return true;
}
/* warned only once the toast really showed: at startup toast isn't defined yet, so the first real save failure still warns */
function warnSave(msg){ if(saveWarned) return; try{ toast(msg); saveWarned = true; }catch(e){} }
/* Before anything that replaces progress (restore, merge, erase), keep the current state so it can be undone once. */
const PREV = KEY+'.prev';
function snapshot(what){ try{ localStorage.setItem(PREV, JSON.stringify({at:dayStr(), what, S})); return true; }catch(e){ return false; } }
function prevSnapshot(){ try{ const p = JSON.parse(localStorage.getItem(PREV)); return p && p.S ? p : null; }catch(e){ return null; } }
const UNDO_DAYS = 3;   /* the undo button is offered for this many days after a merge, restore or reset */
function prevRaw(){ try{ return localStorage.getItem(PREV); }catch(e){ return null; } }
function putPrevRaw(raw){ try{ if(raw == null) localStorage.removeItem(PREV); else localStorage.setItem(PREV, raw); }catch(e){} }
/* The undo copy is used up only once the restored progress has actually saved; otherwise nothing changes. */
function undoLast(){
  const p = prevSnapshot();
  if(!p){ toast('Nothing to undo'); return false; }
  const before = S, blocked = saveBlocked;
  S = recountStreak(migrateQuiz(migrateTerm(Object.assign(structuredClone(DEFAULT), p.S)))); saveBlocked = false;
  if(!save()){
    S = before; saveBlocked = blocked;
    toast('Not undone: browser storage refused to save it. The undo is still here; free some space and try again.');
    return false;
  }
  try{ localStorage.removeItem(PREV); }catch(e){}
  header(); toast('Undone: progress is back to how it was before the '+p.what);
  return true;
}
/* Replace progress (restore, merge, erase) with next(): keep the undo copy first, and keep the change only if it saves.
   'ok'; 'nosnap' = the undo copy couldn't be stored, so nothing changed (unless force); 'nosave' = storage refused the
   new progress, so the old progress and the earlier undo copy are put back; 'noundo' = saved, but you chose to go on
   without an undo copy (an older one is removed, so Undo can't bring back something unrelated); 'session' = storage
   isn't working at all, so the change lasts until the page closes. */
function replaceProgress(what, next, force){
  const before = structuredClone(S), blocked = saveBlocked, oldPrev = prevRaw(), storageDown = saveFailed;
  const snapped = snapshot(what);
  if(!snapped && !force) return 'nosnap';
  if(!snapped) putPrevRaw(null);
  S = next(); saveBlocked = false;
  if(save()) return snapped ? 'ok' : 'noundo';
  if(!snapped || storageDown){ if(!snapped) putPrevRaw(oldPrev); return 'session'; }   /* nothing new was stored, so the earlier undo still fits */
  S = before; saveBlocked = blocked; putPrevRaw(oldPrev);
  return 'nosave';
}
/* Storage is blocked outright (some private windows and embedded viewers) when it can't be used at all: even a tiny
   write fails and either nothing is stored or the refusal isn't about space. A browser that is merely full (a quota
   error while data is stored) is not blocked: freeing space fixes it, so no "go ahead without undo" is offered there. */
function storageBlocked(){
  try{ localStorage.setItem(KEY+'.probe', '1'); localStorage.removeItem(KEY+'.probe'); return false; }
  catch(e){ try{ return localStorage.length === 0 || !/quota/i.test((e && e.name || '')+' '+(e && e.message || '')); }catch(e2){ return true; } }
}
/* Say what really happened. If the undo copy couldn't be kept, nothing changes; only where storage is blocked
   outright (so restoring could never work otherwise) is going ahead offered, and Cancel stays the default. */
function replaceDone(r, done, retry){
  header();
  if(r === 'nosnap'){
    if(!storageBlocked()) return toast('Nothing changed: browser storage refused the undo copy (it may be full). Free some space or download a backup, then try again.');
    return askConfirm('This browser blocks storage, so no undo copy can be kept. If you go ahead, this cannot be undone, and it only lasts until you close the page. Go ahead?', 'Go ahead, no undo', ()=>replaceDone(retry(), done, retry));
  }
  vBackup();
  if(r === 'ok') toast(done+' Undo is on this page if it looks wrong.');
  else if(r === 'noundo') toast(done+' There is no undo for this one.');
  else if(r === 'session') toast(done+' Browser storage isn\'t saving, so this lasts until you close the page. Download a backup to keep it.');
  else if(r === 'nosave') toast('Nothing changed: browser storage refused to save it. Free some space or download a backup, then try again.');
}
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

/* ===================== HELPERS ===================== */
const $ = s => document.querySelector(s);
const view = $('#view');
function dayStr(d){ d = d || new Date(); return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); }
function addDays(str, n){ const d = new Date(str+'T12:00:00'); d.setDate(d.getDate()+n); return dayStr(d); }
function dayNum(){ return Math.floor(new Date(dayStr()+'T12:00:00').getTime()/86400000); }
function shuffle(a){ a = a.slice(); for(let i=a.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; } return a; }
function track(id){ return TRACKS.find(t=>t.id===id); }
function esc(s){ return String(s).replace(/[&<>"]/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])); }
function rankOf(xp){ let r = RANKS[0], next = null; for(let i=0;i<RANKS.length;i++){ if(xp>=RANKS[i][0]){ r=RANKS[i]; next=RANKS[i+1]||null; } } return {r, next}; }
let toastT;
function toast(msg, ms){ const t=$('#toast'); t.textContent=msg; t.classList.add('show'); clearTimeout(toastT); toastT=setTimeout(()=>t.classList.remove('show'), ms || 1800); }
/* Screen readers: one permanent live region, so results are read out even though practice screens redraw themselves.
   Focus moves to the Next button after an answer, so without this only "Next" would be announced. */
let sayT;
function say(text){ const el = $('#srSay'); if(!el) return; clearTimeout(sayT); el.textContent = '';
  sayT = setTimeout(()=>{ el.textContent = String(text).replace(/\s+/g, ' ').trim().slice(0, 600); }, 80); }
/* Motion is allowed only when Calm is off and the device doesn't ask for reduced motion (checked live, not at load). */
function motionOK(){ return !calm && !matchMedia('(prefers-reduced-motion: reduce)').matches; }
/* Screen entry: the new screen's headings and cards rise in with a short stagger. Called only after a whole screen
   is drawn (go, vLesson), never on per-answer redraws, so focus and the live region are untouched. Opacity goes on
   the cards themselves, never on a wrapper, so the frosted glass keeps blurring the light behind it. */
const RISE_SEL = ':scope > h1, :scope > .sub, :scope > .slim, :scope > h2, :scope > .card, :scope > .row, .grid > .card, .bento > *, .acr-modes > button';
/* Warp jump: when you move to another screen, star streaks rush outward for a moment (light speed). One short
   transform/opacity animation on #space .jump; nothing runs between jumps. Skipped in Calm, under reduced motion,
   and without the warp style. Synchronous on purpose: callers that draw right after go() keep working. */
/* Settle: the background drift, stars, planet and title effects play for a few seconds after the app opens or the
   screen changes, then hold still (html.still) until the next screen change. Measured Nov 13: left looping they kept
   the GPU process busy (~35% in Chrome's Task Manager) the whole time you read or typed. */
const SETTLE_MS = 6000; let settleT = 0;
function settleSoon(){ const h = document.documentElement; h.classList.remove('still'); clearTimeout(settleT); settleT = setTimeout(()=>h.classList.add('still'), SETTLE_MS); }
function warpJump(){
  const j = document.querySelector('#space .jump');
  if(!j || !motionOK() || !document.documentElement.classList.contains('hack')) return;
  j.classList.remove('go'); void j.offsetWidth; j.classList.add('go'); blip('jump');
}
function enterView(){
  if(!motionOK()) return;
  [...view.querySelectorAll(RISE_SEL)].slice(0, 14).forEach((el, i)=>{ el.style.setProperty('--i', Math.min(i, 8)); el.classList.add('rise');
    el.addEventListener('animationend', ()=>el.classList.remove('rise'), {once:true}); });
}
/* feedback written into a result area (#after, #out) is announced automatically */
new MutationObserver(ms=>{ for(const m of ms) for(const n of m.addedNodes)
  if(n.nodeType === 1 && n.classList.contains('explain') && n.parentElement && /^(after|out)$/.test(n.parentElement.id)){ say(n.textContent);
    const t = n.textContent.trim(); if(t.startsWith('✅')) blip('ok'); else if(t.startsWith('❌')) blip('no'); } })
  .observe(view, {childList:true, subtree:true});
function addXP(n, why){
  const before = rankOf(S.xp).r[1];
  S.xp += n; save(); header();
  const after = rankOf(S.xp).r[1];
  if(after !== before) toast('🎉 Rank up: ' + after + '!'); else if(why) toast('+' + n + ' XP · ' + why);
}
/* In-page confirmation (browser confirm() pop-ups don't work in every place the app runs, e.g. the phone version). */
function askConfirm(msg, yesLabel, onYes){
  const old = $('#ask'); if(old) old.remove();
  const box = document.createElement('div'); box.id = 'ask'; box.className = 'ask';
  box.innerHTML = '<div class="card" role="dialog" aria-modal="true"><p>'+esc(msg)+'</p><div class="row"><button class="primary" id="askYes">'+esc(yesLabel)+'</button><button id="askNo">Cancel</button></div></div>';
  document.body.appendChild(box);
  $('#askNo').onclick = ()=>box.remove();
  $('#askYes').onclick = ()=>{ box.remove(); onYes(); };
  $('#askNo').focus();
}
/* Backups as text, for devices where file downloads are blocked (copy on one device, paste on the other). */
function copyBackupText(){
  const txt = JSON.stringify(S);
  try{ navigator.clipboard.writeText(txt).then(()=>{ S.lastBackup = dayStr(); save(); toast('Backup copied. Paste it into SkillQuest on your other device (How to use → Backup).'); if(current === 'backup') vBackup(); }, ()=>showBackupText(txt)); }
  catch(e){ showBackupText(txt); }
}
function showBackupText(txt){ const t = $('#bkText'); if(t){ t.hidden = false; t.value = txt; t.select(); toast('Copy blocked here: the backup text is selected below, copy it manually.'); } }
/* Backups: a JSON file of all progress. The date is remembered so Today can remind you weekly. */
function downloadBackup(){
  if(PHONE) return copyBackupText();
  S.lastBackup = dayStr(); save();
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(S,null,1)], {type:'application/json'}));
  a.download = 'skillquest-backup-'+dayStr()+'.json'; a.click();
  toast('Backup downloaded. Keep it somewhere safe, like OneDrive or a USB drive.');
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
  return recountStreak(migrateQuiz(migrateTerm(m)));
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
function statsLine(st){
  return '<div class="small mstats" title="Retained: proven (questions right on two different days) and recent. Fading: proven, but overdue for review. Learning: seen, not proven yet. New: never seen.">'+
    Object.keys(STATUS).map(k=>'<span class="st-'+k+'">'+STATUS[k]+' '+st[k]+'</span>').join(' · ')+'</div>';
}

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
  if(S.plan && S.plan.day === d && S.plan.ids.length && S.plan.ids.every(skillById)) return S.plan;
  /* how many days in a row each skill has held a slot; a skill that has held one 3 days running steps aside for a new one */
  const prev = S.plan && S.plan.day === addDays(d, -1) ? S.plan : null, runs0 = (prev && prev.runs) || {};
  const run = s=>prev && prev.ids.includes(s.id) ? (runs0[s.id] || 1) : 0;
  const M = S.mastery||{}, tie = s=>hashStr(s.id+d);
  /* a later-stage track is taught in its own order: only its first unstarted skill is offered (Scoping before anything offensive) */
  const firstNew = tid=>pathSkills().find(x=>x.tid===tid && !M[x.id]);
  const pool = pathSkills().filter(s=>trackOpen(s.tid) && (skillLevel(s)===1 || trackL1Avg(s.tid) >= PATH.solid) && (!isGated(s.tid) || M[s.id] || firstNew(s.tid) === s));
  /* at most PATH.gatedMax of the day's skills may come from a gated (later-stage) track */
  const room = s=>!isGated(s.tid) || ids.filter(id=>isGated(skillById(id).tid)).length < PATH.gatedMax;
  const key = s=>M[s.id] ? [0, skillScore(s.id), 0, tie(s)] : [1, -PATH.weights[s.tid], skillLevel(s), tie(s)];
  const cmp = (a,b)=>{ const x = key(a), y = key(b); for(let i=0;i<4;i++) if(x[i] !== y[i]) return x[i] - y[i]; return 0; };
  const need = pool.filter(s=>skillScore(s.id) < PATH.solid).sort((a,b)=>(run(a) >= 3) - (run(b) >= 3) || cmp(a,b));
  const ids = [];
  for(const s of need){ if(ids.length < 2 && room(s) && !ids.some(id=>skillById(id).tid === s.tid)) ids.push(s.id); }
  for(const s of need){ if(ids.length < 2 && room(s) && !ids.includes(s.id)) ids.push(s.id); }
  /* any started skill can come back here, including Level 2 skills whose track foundations have since dipped */
  const slipping = pathSkills().filter(s=>trackOpen(s.tid) && M[s.id] && !ids.includes(s.id) && room(s)).sort((a,b)=>skillScore(a.id)-skillScore(b.id) || tie(a)-tie(b));
  const tracksSoFar = ids.map(id=>skillById(id).tid);
  /* third slot: a skill that has really slipped (under PATH.solid) first; then an opened later-stage track, so
     later-stage tracks don't wait behind every half-learned skill once unlocked; then a mildly slipping skill; then a new skill elsewhere.
     A later-stage track with nothing practiced in 3 days goes ahead of the slipped skill, so none starves mid-path. */
  const gatedFree = need.filter(s=>isGated(s.tid) && room(s) && !ids.includes(s.id)), gatedNext = gatedFree[0];
  const practicedLately = tid=>pathSkills().some(s=>s.tid===tid && M[s.id] && M[s.id].last && daysSince(M[s.id].last) < 3);
  const gatedStale = gatedFree.find(s=>!practicedLately(s.tid));
  const third = gatedStale || slipping.find(s=>skillScore(s.id) < PATH.solid) || gatedNext
    || slipping.find(s=>skillScore(s.id) < 85)
    || need.find(s=>room(s) && !ids.includes(s.id) && !tracksSoFar.includes(s.tid)) || need.find(s=>room(s) && !ids.includes(s.id)) || slipping[0];
  if(third) ids.push(third.id);
  /* everything solid: keep it fresh with the weakest path skills, different tracks first */
  const rest = pool.slice().sort((a,b)=>skillScore(a.id)-skillScore(b.id) || tie(a)-tie(b));
  for(const s of rest) if(ids.length < 3 && room(s) && !ids.includes(s.id) && !ids.some(id=>skillById(id).tid === s.tid)) ids.push(s.id);
  for(const s of rest) if(ids.length < 3 && room(s) && !ids.includes(s.id)) ids.push(s.id);
  const runs = {}; ids.slice(0, 3).forEach(id=>{ runs[id] = prev && prev.ids.includes(id) ? (runs0[id] || 1) + 1 : 1; });
  S.plan = {day:d, ids:ids.slice(0, 3), runs, apply:applyRep(ids[0])};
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
function todaySteps(){
  const plan = dailyPlan(), d = dayStr(), day = S.days[d] || {};
  const lessons = plan.ids.map(id=>({id, state:(S.lessons||{})[id] === d ? 'read' : lessonNeeded(id) ? 'todo' : 'skip'}));
  const practice = plan.ids.map((id,i)=>!!day['p'+i]);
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
function afterStep(){ syncPlanFlags(); checkReviews(); checkFullDay(); }
/* End of a practice session: a plan slot (p0-p2) counts only with at least one right answer (revealed answers and skips
   don't count), so a slot can't be ticked by skipping through it. Other missions complete as before. */
function finishMission(s){
  if(/^p[0-2]$/.test(s.mission) && !(s.right >= 1)){ toast('Not counted for today: get at least one right without revealing it. Try a fresh set.', 5000); return false; }
  completeMission(s.mission); return true;
}
function completeMission(key){
  const d = dayStr(); S.days[d] = S.days[d] || {};
  if(S.days[d][key]) return;
  S.days[d][key] = true;
  afterStep();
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
function noteReview(){ const day = S.days[dayStr()] = S.days[dayStr()] || {}; day.reviews = (day.reviews||0) + 1; checkReviews(); save(); }
function checkFullDay(){
  const d = dayStr();
  if(S.lastFull !== d && isFullDay(S.days[d])){
    S.streak = (S.lastFull === addDays(d,-1)) ? S.streak+1 : 1;
    S.best = Math.max(S.best||0, S.streak);
    S.lastFull = d; save();
    addXP(50, 'Full day: learned, practiced, applied and reviewed! Streak ' + S.streak);
  } else save();
  header();
}

/* ===================== HEADER / NAV ===================== */
const TABS = [['today','Today'],['skills','Skills'],['tracks','Tracks'],['tickets','Tickets'],['terminal','Terminal'],['sql','SQL'],['interview','Interview'],['review','Review'],['acronyms','Acronyms'],['exams','Exams'],['pbq','PBQs'],['labs','Labs'],['practice','Free resources'],['ready','Job practice'],['progress','Progress'],['guide','How to use'],['backup','Backup']];
let current = 'today';
function header(){
  const {r,next} = rankOf(S.xp);
  $('#rank').textContent = r[1];
  countXP(S.xp);
  const pct = next ? Math.round((S.xp - r[0]) / (next[0] - r[0]) * 100) : 100;
  $('#xpfill').style.width = pct + '%';
  $('#xpfill').parentElement.style.setProperty('--pct', pct);
  const live = (S.lastFull === dayStr() || S.lastFull === addDays(dayStr(),-1)) ? S.streak : 0;
  $('#streak').textContent = live;
  const g = groupOf(current), sub = g[1].length > 1;
  lastIn[g[0]] = current;
  const navFocus = $('#nav').contains(document.activeElement);
  const before = navRects();
  $('#nav').innerHTML = '<div class="tabs">'+GROUPS.map(([name, ks])=>{ const on = name === g[0];
      return '<button class="'+(on?'on':'')+'"'+(on ? ' aria-current="'+(sub?'true':'page')+'"' : '')+' data-tab="'+(lastIn[name] || ks[0])+'">'+name+'</button>'; }).join('')+'</div>'+
    (sub ? '<div class="subtabs" role="group" aria-label="'+g[0]+' sections">'+g[1].map(k=>'<button class="'+(k===current?'on':'')+'"'+(k===current?' aria-current="page"':'')+' data-tab="'+k+'">'+tabLabel(k)+'</button>').join('')+'</div>' : '');
  navAfter(before, navFocus);
}
/* Six top tabs, each grouping existing screens; a group with more than one screen shows them as sub-tabs.
   Screen keys are unchanged, so go('sql'), go('ready') and the rest still work everywhere. */
const GROUPS = [['Today',['today']], ['Study',['skills','tracks']], ['Hands-on',['terminal','sql','labs']],
  ['Job prep',['interview','tickets','exams','pbq','ready']], ['Review',['review','acronyms','progress']], ['Guide',['guide','backup','practice']]];
const lastIn = {};   /* the screen you were last on in each group, so a top tab returns you there */
function groupOf(k){ return GROUPS.find(g=>g[1].includes(k)) || GROUPS[0]; }
/* Gliding pill: remember where the lit tab was, redraw the nav, then slide a copy of the pill from there to the new
   tab (glass looks only). Rebuilding the nav used to drop keyboard focus to the page; it now returns to the new tab. */
function navRects(){ const r = sel=>{ const b = $('#nav '+sel+' .on'); return b ? b.getBoundingClientRect() : null; };
  return {tabs:r('.tabs'), subtabs:r('.subtabs'), group:groupOf(current)[0]}; }
function navAfter(before, navFocus){
  if(navFocus){ const b = $('#nav .subtabs [data-tab="'+current+'"]') || $('#nav .tabs .on'); if(b) b.focus({preventScroll:true}); }
  if(!before || !motionOK() || !document.documentElement.classList.contains('glass')) return;
  for(const k of ['tabs', 'subtabs']){
    const from = before[k], box = $('#nav .'+k), to = box && box.querySelector('.on');
    if(!from || !to || (k === 'subtabs' && before.group !== groupOf(current)[0])) continue;
    const t = to.getBoundingClientRect(), o = box.getBoundingClientRect();
    if(Math.abs(t.left - from.left) < 2) continue;
    const ghost = document.createElement('span'); ghost.className = 'navghost'; ghost.setAttribute('aria-hidden', 'true');
    box.appendChild(ghost); to.classList.add('landing');
    const at = r=>({left:(r.left - o.left + box.scrollLeft)+'px', top:(r.top - o.top)+'px', width:r.width+'px', height:r.height+'px'});
    const a = ghost.animate([at(from), at(t)], {duration:300, easing:getComputedStyle(document.documentElement).getPropertyValue('--ease-spring').trim() || 'ease-out'});
    a.onfinish = a.oncancel = ()=>{ ghost.remove(); to.classList.remove('landing'); };
  }
}
/* XP counts up when it rises (and just changes when motion is off) */
let shownXP = null, xpRaf = 0;
function countXP(target){
  const el = $('#xp'); cancelAnimationFrame(xpRaf);
  if(shownXP === null || target <= shownXP || !motionOK()){ shownXP = target; el.textContent = target; return; }
  const from = shownXP, t0 = performance.now(); shownXP = target;
  const step = now=>{ const p = Math.min(1, (now - t0) / 600), e = 1 - Math.pow(1 - p, 3);
    el.textContent = Math.round(from + (target - from) * e); if(p < 1) xpRaf = requestAnimationFrame(step); };
  xpRaf = requestAnimationFrame(step);
}
function tabLabel(k){ const t = TABS.find(t=>t[0]===k); return t ? t[1] : k; }
$('#nav').addEventListener('click', e=>{ const b=e.target.closest('button'); if(b) go(b.dataset.tab); });
function go(tab){
  if(EX && tab!=='exams'){ askConfirm('Leave the exam in progress? Your answers will be lost.', 'Leave exam', ()=>{ stopExamTimer(); EX = null; go(tab); }); return; }
  stopRecording(true);   /* leaving the page discards a half-finished recording */
  destroyScene();        /* and stops any lesson animation */
  current = tab; stopTimer(); header(); warpJump(); settleSoon(); document.documentElement.classList.remove('redalert'); ({today:vToday,skills:vSkills,exams:vExams,labs:vLabs,practice:vPractice,tracks:vTracks,tickets:vTickets,sql:vSQL,terminal:vTerminal,interview:vInterview,review:vReview,acronyms:vAcronyms,pbq:vPbq,ready:vReady,progress:vProgress,guide:vGuide,backup:vBackup})[tab](); window.scrollTo(0,0); enterView(); }

/* ===================== VIEWS ===================== */
/* Today: the loop as a 4-step checklist with one "Next up" button, the last 14 days, one real lab, and a short tip. */
function vToday(){
  if(S.days[dayStr()]) afterStep(); else checkReviews();
  const st = todaySteps(), d = st.day, plan = st.plan, sk = plan.ids.map(skillById);
  const rep = plan.apply || applyRep(plan.ids[0]);
  const dueN = dueReviewCount(), revLeft = st.reviewed ? 0 : Math.min(dueN, Math.max(0, REVIEW_CAP - (d.reviews||0)));
  const todo = st.lessons.filter(l=>l.state === 'todo').length, pLeft = st.practice.filter(x=>!x).length;
  const mins = todo*3 + (pLeft ? pLeft*PRACTICE_N + MIX_OLD : 0) +(st.applied ? 0 : 5) + Math.ceil(revLeft*0.3);
  const doneN = [st.learn, st.practiced, st.applied, st.reviewed].filter(Boolean).length;
  const repTitle = rep.kind === 'ticket' ? '🎫 Ticket: '+esc(SCEN[rep.i].title) : '🎤 Interview: "'+esc(IV[rep.i].q)+'"';
  const repGo = ()=> rep.kind === 'ticket' ? playTicket(rep.i, 'apply') : startIV(rep.i, 'apply');
  const next = (()=>{
    /* every lesson first, then one mixed set of all their exercises (mix.js) */
    for(let i=0;i<plan.ids.length;i++) if(st.lessons[i].state === 'todo') return ['📖 Lesson: '+esc(sk[i].sk), ()=>vLesson(plan.ids[i], 'p'+i)];
    if(pLeft) return ['🔀 Mixed practice ('+(pLeft*PRACTICE_N)+' + older skills)', startMix];
    if(!st.applied) return [rep.kind === 'ticket' ? '🎫 Apply: ticket' : '🎤 Apply: interview rep', repGo];
    if(!st.reviewed) return ['🔁 Reviews ('+dueN+' due)', ()=>go('review')];
    return null;
  })();
  const solid = pathSkills().filter(s=>skillLevel(s)===1), solidN = solid.filter(s=>skillScore(s.id) >= PATH.solid).length;
  const chip = (attr, i, label, state)=>'<button class="chip'+(state==='done'?' on':'')+'" data-'+attr+'="'+i+'">'+label+'</button>';
  const step = (n, name, ok, hint, body)=>'<div class="step'+(ok?' ok':'')+'"><span class="chk" aria-hidden="true">'+(ok?'✓':'○')+'</span><span class="sr">'+(ok?'Done: ':'To do: ')+'</span><div><b>'+n+' · '+name+'</b> <span class="small">'+hint+'</span>'+body+'</div></div>';
  const lab = labPick(plan), examFirst = secExamFirst();
  view.innerHTML =
    (saveBlocked ? '<div class="card tip" style="margin-top:18px;border-color:var(--bad)"><b>⚠ Your saved progress could not be read.</b> A copy was kept in this browser, and nothing will be saved over it until you choose. '+
      'Best: restore your latest backup. Or start fresh (the unreadable copy stays in browser storage).<div class="row" style="margin-top:10px"><button class="primary" id="fixRestore">Restore a backup</button><button id="fixFresh">Start fresh</button></div></div>' : '')+
    (!saveBlocked && saveFailed ? '<div class="card tip" style="margin-top:18px;border-color:var(--bad)"><b>⚠ Progress is not being saved.</b> This browser is refusing to store data (storage full, blocked, or private mode). Download a backup before closing.<div class="row" style="margin-top:10px"><button class="primary" id="fixBackup">Download backup</button></div></div>' : '')+
    (!saveBlocked && !hasProgress() ? '<div class="slim">👋 Studied SkillQuest in another browser, profile or on your phone? Merge that backup so your progress follows you. <button id="fixMerge">Merge a backup</button></div>' : '')+
    (backupDue() ? '<div class="slim">💾 '+(S.lastBackup ? 'Last backup '+esc(S.lastBackup)+'.' : 'No backup yet.')+' <button id="bk">'+(PHONE?'Copy backup':'Back up now')+'</button></div>' : '')+
    (journal().some(labDue) ? '<div class="slim">🧭 Permissions pilot: your delayed check is due. In Ubuntu: <code>sq-lab start '+esc(pilotEvidence().round.recheck)+'</code> <button id="pilotDue">Open the pilot</button></div>' : '')+
    '<h1>Today\'s loop</h1>'+syncNote()+(examFirst ? '<div class="card exfirst">'+sessionCard(true)+'</div>' : '')+
    '<div class="bento"><div class="card today hero"><div class="row" style="justify-content:space-between"><span class="ring" style="--p:'+(doneN*25)+'" aria-hidden="true"><span>'+doneN+'/4</span></span><b>'+doneN+' of 4 done</b><span class="small">'+(isFullDay(S.days[dayStr()]) ? 'Full day ✓' : next ? '~'+Math.max(mins,1)+' min left' : '')+'</span></div>'+
      /* the one thing to do now leads the card, so it is on screen without scrolling (phone included) */
      '<div class="row nextrow">'+(next ? '<button class="primary" id="nextUp">Next up: '+next[0]+'</button>' : '<b class="donetoday">Orbit reached: done for today ✓</b> <span class="small">That\'s the daily loop. Stop here, or keep going below.</span> <button id="logGo">🎙 Captain\'s log (1 min)</button>')+'</div>'+
      '<div class="launch" style="--p:'+doneN+'"><span class="sr">Launch progress: '+doneN+' of 4 stages.</span>'+
      step(1, 'Learn', st.learn, '2-minute lessons (skipped when the skill is healthy)', '<div class="chips">'+st.lessons.map((l,i)=>chip('lesson', i, sk[i].icon+' '+esc(sk[i].sk)+(l.state==='read'?' ✓':l.state==='skip'?' · healthy':''), l.state==='read'?'done':'')).join('')+'</div>')+
      step(2, 'Practice', st.practiced, 'one shuffled set of today\'s skills plus a few older ones; one right answer each counts as practice, not mastery','<div class="chips">'+st.practice.map((ok,i)=>chip('prac', i, esc(sk[i].sk)+(ok?' ✓':''), ok?'done':'')).join('')+'</div>')+
      step(3, 'Apply', st.applied, 'one rep in today\'s main area', '<div class="chips"><button class="chip'+(st.applied?' on':'')+'" data-apply="1">'+repTitle+(st.applied?' ✓':'')+'</button></div>')+
      step(4, 'Reviews', st.reviewed, st.reviewed ? 'handled for today' : dueN+' due · '+(d.reviews||0)+' of '+REVIEW_CAP+' done (clear them, or do '+REVIEW_CAP+')', st.reviewed ? '' : '<div class="chips"><button class="chip" data-go="review">Open Review</button></div>')+'</div>'+
      (next || examFirst ? '' : sessionCard())+'</div>'+
    stripHTML()+
    (lab ? '<div class="card"><b>🌐 Outside practice (free)</b> <span class="small">· for today\'s '+esc(lab.sk)+' lesson</span>'+
      '<p style="margin:8px 0"><a href="'+lab.url+'" target="_blank" rel="noopener">'+esc(lab.name)+' ↗</a> <span class="small">'+esc(lab.note)+'</span></p>'+
      '<div class="row"><button id="labUsed"'+(lab.usedToday?' disabled':'')+'>'+(lab.usedToday?'✓ Used today':'✓ Mark used today')+'</button><a href="#" id="moreLabs" class="small">More free resources →</a></div></div>' : '')+
    (()=>{ const tip = STRATEGIES[dayNum() % STRATEGIES.length]; return '<details class="tipline"><summary>💡 Tip: <b>'+tip[0]+'</b></summary><p class="small">'+tip[1]+'</p></details>'; })()+'</div>'+
    /* settings and context come after the day's work */
    missionClock()+'<p class="sub">Path: '+PATH.name+', foundations first ('+solidN+' of '+solid.length+' foundation skills solid).</p>';
  const on = (sel, f)=>{ const b = $(sel); if(b) b.onclick = f; };
  view.querySelectorAll('[data-lesson]').forEach(b=>b.onclick=()=>vLesson(plan.ids[+b.dataset.lesson], 'p'+b.dataset.lesson));
  /* a Practice chip for a skill whose lesson is still unread opens that lesson instead */
  view.querySelectorAll('[data-prac]').forEach(b=>b.onclick=()=>{ const i = +b.dataset.prac;
    if(st.lessons[i].state === 'todo') vLesson(plan.ids[i], 'p'+i); else startMix(); });
  view.querySelectorAll('[data-apply]').forEach(b=>b.onclick=repGo);
  view.querySelectorAll('[data-go="review"]').forEach(b=>b.onclick=()=>go('review'));
  if(next) on('#nextUp', next[1]);
  wireMissionClock();
  on('#syncResume', async()=>{ const r = await syncPull(true); toast(r === 'paused' ? 'Still paused: allow access to the file when the browser asks.' : 'Sync resumed.'); });
  on('#logGo', vLog);
  on('#sesGo', ()=>{ SESSION = true; const n = sessionStops().find(x=>!x.done); if(n) n.run(); });
  on('#labUsed', ()=>{ S.practice = S.practice || {}; S.practice[lab.name] = dayStr(); save(); toast('Logged: '+lab.name); vToday(); });
  on('#moreLabs', e=>{ e.preventDefault(); go('practice'); });
  on('#bk', ()=>{ downloadBackup(); vToday(); });
  on('#fixRestore', ()=>go('backup'));
  on('#fixMerge', ()=>go('backup'));
  on('#fixBackup', ()=>{ downloadBackup(); });
  on('#pilotDue', ()=>{ go('labs'); const p = $('#pilot'); if(p) p.scrollIntoView(); });
  on('#fixFresh', ()=>askConfirm('Start fresh? The unreadable copy stays in browser storage, but SkillQuest will begin saving new progress now.', 'Start fresh', ()=>{ saveBlocked = false; save(); vToday(); }));
}
/* Last 14 days: full, partly done, or nothing; today is outlined until it's full. */
function dayState(day, isToday){
  const r = S.days[day];
  if(isFullDay(r)) return 'full';
  if(isToday) return 'today';
  return r && STEP_KEYS.some(k=>r[k]) ? 'part' : 'miss';
}
function stripHTML(){
  const label = {full:'full day', part:'partly done', miss:'nothing done', today:'today'};
  const cells = [], n = {full:0, part:0, miss:0, today:0};
  for(let k=13;k>=0;k--){ const day = addDays(dayStr(), -k), c = dayState(day, k===0); n[c]++; cells.push('<span class="sq '+c+'" title="'+day+': '+label[c]+'"></span>'); }
  const live = (S.lastFull === dayStr() || S.lastFull === addDays(dayStr(),-1)) ? S.streak : 0;
  return '<div class="card strip"><div class="row" style="justify-content:space-between"><b>Last 14 days</b><span class="small">Streak '+live+' · Best '+(S.best||0)+'</span></div>'+
    '<div class="sqs" role="img" aria-label="Last 14 days: '+n.full+' full, '+n.part+' partly done, '+n.miss+' missed">'+cells.join('')+'</div>'+
    '<div class="small"><span class="sq full"></span> full <span class="sq part"></span> partly <span class="sq miss"></span> missed</div></div>';
}
/* One real lab for today: matched to today's skills (offense-leaning for the path), not used in the last 7 days if possible. */
const LAB_FOR = {linux:['OverTheWire'], net:['Cisco Networking Academy','TryHackMe free rooms'], sec:['picoCTF','Hack The Box Academy','TryHackMe free rooms','CyberDefenders'],
  code:['picoCTF'], sql:['SQLBolt','SQLZoo'], support:['Microsoft Learn','Professor Messer'], cloud:['AWS Skill Builder','flaws.cloud','Microsoft Learn'],
  offsec:['PortSwigger Web Security Academy','OWASP Juice Shop','TryHackMe free rooms']};
/* ===================== CAPTAIN'S LOG: a one-minute spoken debrief =====================
   Three prompts to answer out loud, recorded with the same recorder as interview answers (kept on this computer
   only, never in backups, last 5 per day), plus today's misses from the mistake journal as log entries. Saying it out
   loud is the "explain it" step that makes learning stick. Nothing new is saved in your progress. */
function vLog(){
  current = 'today'; header();
  const today = dayStr(), miss = journal().filter(e=>e.at === today && Array.isArray(e.d) && Array.isArray(e.d[3]) && e.d[3][e.d[4]] !== undefined);
  view.innerHTML = '<h1>🎙 Captain\'s log</h1><p class="sub">A one-minute spoken debrief of today. Explaining it out loud is what makes it stick.</p>'+
    '<div class="card"><h2>Say these three things</h2><ol><li>What did I learn today, in one sentence?</li><li>What tripped me up, and what is the right answer?</li><li>What will I focus on tomorrow?</li></ol><div id="rec"></div></div>'+
    '<div class="card"><h2>Today\'s log entries</h2>'+(miss.length
      ? '<p class="small">Your misses today, from the mistake journal. Say the right answer for each one.</p><ul class="clean">'+miss.slice(0, 8).map(e=>'<li>'+esc(plainText(e.d[2]).slice(0, 160))+' → <b>'+esc(plainText(e.d[3][e.d[4]]))+'</b></li>').join('')+'</ul>'
      : '<p class="small">No misses logged today.</p>')+'</div>'+
    '<div class="row"><button id="logBack">Back to Today</button></div>';
  renderRecorder('log:'+today);
  $('#logBack').onclick = ()=>go('today');
  enterView();
}

/* ===================== MISSION CLOCK: your exam date on Today =====================
   S.goal = {exam:'YYYY-MM-DD' or '', set:'YYYY-MM-DD'}: the date you booked (or are aiming for) and the day it was
   set, which decides a backup merge (the most recent setting wins). Nothing is assumed: without a date, Today
   just offers to add one. Days are counted from today's date, the exam day itself not included. */
const dateNum = d=>Math.floor(new Date(d+'T12:00:00').getTime()/86400000);
function examDays(){ const g = S.goal; if(!g || !g.exam) return null; return dateNum(g.exam) - dateNum(dayStr()); }
function missionClock(edit){
  const g = S.goal || {}, n = examDays();
  if(edit || !g.exam) return '<div class="slim mclock"><b>🚀 Security+ SY0-801 exam date</b> '+
    '<label class="small" for="goalDate">'+(g.exam ? 'Change it:' : 'Booked or aiming for a day? Add it for a countdown:')+'</label> '+
    '<input type="date" id="goalDate" value="'+esc(g.exam||'')+'" min="'+dayStr()+'"> <button id="goalSave">Save</button>'+(g.exam ? ' <button id="goalClear" class="quiet">Remove date</button>' : '')+'</div>';
  const when = new Date(g.exam+'T12:00:00').toLocaleDateString(undefined, {weekday:'short', month:'short', day:'numeric'});
  const txt = n > 1 ? 'T-'+n+' days' : n === 1 ? 'Tomorrow' : n === 0 ? 'Today' : 'Exam day has passed';
  return '<div class="slim mclock"><b>🚀 Security+ SY0-801 · '+txt+'</b> <span class="small">'+esc(when)+(n > 0 ? ' · '+Math.ceil(n / 7)+' week'+(Math.ceil(n / 7) === 1 ? '' : 's')+' of daily loops left' : n < 0 ? ' · set your next date when you have one' : ' · good luck')+'</span> <button id="goalEdit" class="quiet">Change</button></div>';
}
function wireMissionClock(){
  const on = (sel, f)=>{ const b = $(sel); if(b) b.onclick = f; };
  const swap = edit=>{ const el = $('.mclock'); if(!el) return; el.outerHTML = missionClock(edit); wireMissionClock(); if(edit) $('#goalDate').focus(); };
  on('#goalEdit', ()=>swap(true));
  on('#goalSave', ()=>{ const v = okDate($('#goalDate').value);
    if(!v){ toast('Pick a date first'); return; }
    S.goal = {exam:v, set:dayStr()}; save(); swap(false); const b = $('#goalEdit'); if(b) b.focus(); say('Exam date saved.'); });
  on('#goalClear', ()=>{ S.goal = {exam:'', set:dayStr()}; save(); swap(false); const d = $('#goalDate'); if(d) d.focus(); say('Exam date removed.'); });
}

/* ===================== FULL STUDY SESSION (optional, after Today's four steps) =====================
   Today's loop stays the 20-minute day. Once it is done, Today offers an optional Security+ session: an acronym round,
   a PBQ round, a drill on the weakest Security+ skill, and a 20-question practice exam when none was taken in the
   last three days (so the same exam pool doesn't repeat every night). Progress is read from saved data plus three
   true-only day flags (sAcr, sPbq, sWeak), which the backup merge keeps as "set on either device = set". None of this
   touches the four steps, isFullDay or the streak. SESSION is in memory only: it decides whether end screens offer
   "Next in session". While an SY0-801 exam date is set and not yet past, the session card moves to the top of Today
   (exam study first); nothing it saves changes. */
let SESSION = false, SESSION_WEAK = null;
function weakSecSkill(){
  const list = allSkills().filter(s=>s.id.startsWith('quiz:sec:') && s.id !== ACR_SKILL);
  const d = hashStr(dayStr());
  return list.slice().sort((a,b)=>skillScore(a.id) - skillScore(b.id) || ((hashStr(a.id) ^ d) - (hashStr(b.id) ^ d)))[0];
}
function sessionStops(){
  const day = S.days[dayStr()] || {}, ex = (S.exams || []).filter(e=>e.cert === 'secplus8');
  const examToday = ex.some(e=>e.date === dayStr()), examRecent = ex.some(e=>e.date < dayStr() && e.date >= addDays(dayStr(), -2));
  const w = SESSION_WEAK ? skillById(SESSION_WEAK) : weakSecSkill();
  const stops = [
    {k:'acr', name:'Acronyms round', mins:5, done:!!day.sAcr, run:()=>go('acronyms')},
    {k:'pbq', name:'PBQ round', mins:12, done:!!day.sPbq, run:()=>go('pbq')},
    {k:'weak', name:'Weakest Security+ skill: '+w.sk, mins:8, done:!!day.sWeak, run:()=>{ SESSION_WEAK = w.id; startSkill(w, 6, null); }}];
  if(!examRecent) stops.push({k:'exam', name:'Practice exam, 20 questions', mins:20, done:examToday, run:()=>{ go('exams'); startExam('secplus8', 20); }});
  return stops;
}
function sessionFlag(k){ const d = dayStr(); S.days[d] = S.days[d] || {}; if(!S.days[d][k]){ S.days[d][k] = true; save(); } }
/* The footer every session stop's end screen shows while a session is running: "Next in session" (focused) or "Session
   done". Returns '' outside a session, so end screens look as before. */
function sessionRow(){
  if(!SESSION) return '';
  const n = sessionStops().find(x=>!x.done);
  return '<div class="row sesrow" style="margin-top:12px">'+(n ? '<button class="primary" id="sesNext">Next in session: '+esc(n.name)+' →</button>'
    : '<button class="primary" id="sesNext">Session done ✓ Back to Today</button>')+'</div>';
}
function sessionWire(){
  const b = $('#sesNext'); if(!b) return false;
  b.onclick = ()=>{ const n = sessionStops().find(x=>!x.done); if(n) n.run(); else { SESSION = false; go('today'); } };
  b.focus(); return true;
}
function secExamFirst(){ const n = examDays(); return n !== null && n >= 0; }
function sessionCard(top){
  const stops = sessionStops(), left = stops.filter(x=>!x.done), mins = left.reduce((a,x)=>a+x.mins, 0);
  return '<div class="session"><b>'+(top ? '🚀 Security+ exam focus' : 'Full study session')+'</b> <span class="small">· '+(top ? 'first while your exam date is ahead' : 'optional')+' · '+(left.length ? 'about '+mins+' min left' : 'done today ✓')+'</span>'+
    '<ol class="sesstops">'+stops.map(x=>'<li'+(x.done ? ' class="ok"' : '')+'>'+(x.done ? '✓ ' : '')+esc(x.name)+'</li>').join('')+'</ol>'+
    (left.length ? '<button class="primary" id="sesGo">'+(stops.some(x=>x.done) ? 'Continue: ' : 'Start: ')+esc(left[0].name)+' →</button>' : '<span class="small">Session done. See you tomorrow.</span>')+'</div>';
}

/* The outside practice card: the free resource that fits today's lessons best. A resource named for the exact skill
   beats one for its whole track; the first planned lesson counts most; something used in the last 3 days loses out,
   so the card rotates as the lessons change. The same day always shows the same pick. */
function labPick(plan){
  const items = PRACTICE.flatMap(g=>g.items), byName = n=>items.find(x=>x[0]===n);
  const used = n=>(S.practice||{})[n] || '';
  const cands = new Map();
  const add = (name, hint, score, sid)=>{ const it = byName(name); if(!it) return; const c = cands.get(name);
    if(!c || score > c.score) cands.set(name, {it, hint, score, sid}); };
  plan.ids.forEach((id, i)=>{ const w = plan.ids.length - i, s = skillById(id); if(!s) return;
    const prefix = id.slice(0, id.lastIndexOf(':')+1);
    if(RES_FOR[id]) add(RES_FOR[id][0], RES_FOR[id][1], 20 + w, id);
    else if(RES_FOR[prefix]) add(RES_FOR[prefix][0], RES_FOR[prefix][1], 10 + w, id);
    (LAB_FOR[s.tid] || []).forEach(n=>add(n, '', w, id)); });
  if(!cands.size) return null;
  const recent = n=>used(n) !== dayStr() && used(n) >= addDays(dayStr(), -3);
  const list = [...cands.values()].map(c=>({...c, score: c.score - (recent(c.it[0]) ? 15 : 0)}));
  const best = Math.max(...list.map(c=>c.score)), top = list.filter(c=>c.score === best);
  const pick = top[hashStr(dayStr()) % top.length], s = skillById(pick.sid);
  const out = {name:pick.it[0], url:pick.it[1], note:pick.hint || pick.it[2], tid:s.tid, sk:s.sk, usedToday:used(pick.it[0]) === dayStr()};
  /* Professor Messer for a Security+ lesson: go straight to the matching video, not his home page */
  const mv = out.name === 'Professor Messer' && typeof messerFor === 'function' ? messerFor(pick.sid).videos[0] : null;
  if(mv){ out.url = mv.url; out.note = 'Watch "'+mv.title+'" ('+mv.len+') in his free SY0-701 course, then drill it here.'; }
  return out;
}

/* Mastery = share of a level's questions and cards that are retained right now (see cardStatus / quizStatus) */
function mastery(tid, lv){ const st = levelStats(tid, lv || 1); return st.total ? Math.round(st.retained / st.total * 100) : 0; }
/* Suggest Level 2 once 60% of Level 1 is retained */
function levelFor(tid){ return mastery(tid,1) >= 60 && QUIZ.some(q=>q[0]===tid && q[1]===2) ? 2 : 1; }
function vTracks(){
  const OPEN = 2;
  view.innerHTML = '<h1>Tracks</h1><p class="sub">Each track has four levels, from basics to senior. Levels 1 and 2 are ready. The % is what you have <b>retained</b>: proven and reviewed on time. It drops when reviews go overdue or a question you knew is missed. Tip: get Level 1 to 60% before starting Level 2.</p>'+
    '<div class="grid">'+TRACKS.map(t=>{
      const lvRow = n=>{ const m = mastery(t.id, n);
        return '<div style="margin-top:12px"><div class="row" style="justify-content:space-between"><b>L'+n+' '+LEVELS[n-1].name+'</b><span class="small">'+m+'%</span></div>'+
          '<div class="meter"><i style="width:'+m+'%"></i></div>'+statsLine(levelStats(t.id, n))+
          '<div class="row" style="margin-top:8px"><button class="primary" data-q="'+t.id+'" data-lv="'+n+'">Quiz</button><button data-c="'+t.id+'" data-lv="'+n+'">Flashcards</button>'+
          (genFor(t.id, n).length ? '<button data-e="'+t.id+'" data-lv="'+n+'" title="Endless, freshly generated problems">∞ Drill</button>' : '')+'</div></div>'; };
      /* a locked track offers only a read-only preview: no Browse, quizzes or drills, since those would record mastery */
      if(!trackOpen(t.id)) return '<div class="card"><h3 style="margin:0">'+t.icon+' '+t.name+' 🔒</h3><p class="small">'+t.blurb+'</p>'+
        '<p class="small" style="margin-top:12px">Opens when '+unlockText(t.id)+'.</p><div class="row"><button data-preview="'+t.id+'">Preview a lesson (records nothing)</button></div></div>';
      return '<div class="card"><div class="row" style="justify-content:space-between"><h3 style="margin:0">'+t.icon+' '+t.name+'</h3><button data-b="'+t.id+'" title="Search every card in this track, filter by topic, and study what you find">Browse</button></div><p class="small">'+t.blurb+'</p>'+
        '<div class="levels">'+LEVELS.map(l=>'<span class="lv '+(l.n<=OPEN?'open':'')+'" title="'+esc(l.desc)+'">L'+l.n+' '+l.name+(l.n>OPEN?' 🔒':'')+'</span>').join('')+'</div>'+
        lvRow(1)+lvRow(2)+
        (genSkills(t.id).length ? '<div class="small" style="margin-top:14px">∞ Drill one skill:</div><div class="chips">'+
          genSkills(t.id).map(([sk,lvs])=>'<button class="chip" data-sk="'+esc(sk)+'" data-trk="'+t.id+'" title="Endless fresh problems: '+esc(sk)+' ('+lvs.map(l=>'L'+l).join(', ')+')">'+esc(sk)+' <span class="small">'+lvs.map(l=>'L'+l).join('/')+'</span></button>').join('')+'</div>' : '')+
        '</div>';
    }).join('')+'</div>'+
    '<h2>What the levels mean</h2><div class="card">'+LEVELS.map(l=>'<p><b>L'+l.n+' '+l.name+':</b> '+l.desc+'</p>').join('')+'</div>';
  view.querySelectorAll('[data-q]').forEach(b=>b.onclick=()=>startQuiz(b.dataset.q, 10, null, null, +b.dataset.lv));
  view.querySelectorAll('[data-c]').forEach(b=>b.onclick=()=>startCards(b.dataset.c, 12, null, null, +b.dataset.lv));
  view.querySelectorAll('[data-b]').forEach(b=>b.onclick=()=>vBrowse(b.dataset.b));
  view.querySelectorAll('[data-preview]').forEach(b=>b.onclick=()=>vLesson(previewLesson(b.dataset.preview), null, {preview:true, back:'tracks'}));
  view.querySelectorAll('[data-e]').forEach(b=>b.onclick=()=>startQuiz(b.dataset.e, 10, null, null, +b.dataset.lv, true));
  view.querySelectorAll('[data-sk]').forEach(b=>b.onclick=()=>startQuiz(b.dataset.trk, 10, null, null, 0, true, b.dataset.sk));
}

/* ---------- Quiz ---------- */
/* Regular quizzes mix the fixed questions with freshly generated ones (about half).
   endless = true gives only generated questions, so every round is brand new. */
function startQuiz(tid, n, mission, list, lv, endless, sk){
  const pool = list || QUIZ.map((q,i)=>i).filter(i=>QUIZ[i][0]===tid && (!lv || QUIZ[i][1]===lv));
  let items = endless ? [] : shuffle(pool).slice(0, n);
  if(!list && tid && genFor(tid, lv, sk).length){
    const k = endless ? n : Math.min(Math.ceil(n/2), n);
    S.recent = S.recent || {};
    const fresh = quizSet(tid, k, lv, sk, S.recent.quiz);
    rememberRecent(S.recent, 'quiz', fresh.map(quizKey)); save();
    items = endless ? fresh : shuffle(items.slice(0, n - fresh.length).concat(fresh));
  }
  if(!items.length){ toast('Quiz questions for this level are coming soon'); return; }
  const sess = {items, i:0, right:0, mission, tid, lv, endless, sk};
  quizStep(sess);
}
/* Signal decoding: each quiz round carries a scrambled transmission (one of the study tips). Every right answer
   decodes its share of the letters; a miss adds static (the hidden letters scramble again). It's a picture of the
   round, not a score, so screen readers skip it; the end screen shows the full message as plain text. */
const SIG_GLYPHS = '#%&*+=<>/\\|{}[]?!01';
function sigText(s){
  const n = Math.round(s.sig.msg.length * s.right / s.items.length), shown = new Set(s.sig.order.slice(0, n));
  return [...s.sig.msg].map((c, i)=>c === ' ' || shown.has(i) ? c : SIG_GLYPHS[Math.floor(Math.random() * SIG_GLYPHS.length)]).join('');
}
function sigHTML(s){ return '<div class="signal" aria-hidden="true"><span class="small">📡 Incoming transmission · '+Math.round(100 * s.right / s.items.length)+'% decoded</span><div class="sigtext">'+esc(sigText(s))+'</div></div>'; }
function quizStep(s){
  if(s.i >= s.items.length) return quizEnd(s);
  if(!s.sig && !s.mix){ const tip = STRATEGIES[(hashStr(dayStr()) + s.items.length + (s.sk || s.tid || '').length) % STRATEGIES.length], m = plainText(tip[1]);
    s.sig = {msg:m, order:shuffle([...m].map((c, i)=>i))}; }
  const idx = s.items[s.i], isGen = typeof idx === 'object', q = isGen ? idx.d : QUIZ[idx], t = track(q[0]);
  const sid = isGen && idx.sk ? skillIdFor('quiz', idx.tid, idx.sk) : null;
  /* Generated short-answer questions are typed (recall), unless typed mode is off or you asked to see the choices. */
  const typed = isGen && typedOn() && typeable(idx) && !s.showChoices;
  const order = shuffle(q[3].map((o,k)=>k));
  view.innerHTML = '<h1>'+(s.mix ? '🔀 Mixed practice' : s.journalRun ? '📓 Mistake retry' : t.icon+' '+(s.sk ? esc(s.sk) : t.name)+(s.endless?' drill':' quiz'))+' <span class="lv open">L'+q[1]+'</span>'+(isGen && !s.journalRun?' <span class="lv open" title="Freshly generated for you">∞ new</span>':'')+(typed?' <span class="lv open" title="Type the answer from memory">⌨ type it</span>':'')+'</h1>'+
    '<div class="card">'+(s.mix ? '' : sigHTML(s))+'<div class="progress"><span>'+(s.mix ? mixLabel(s) : 'Question '+(s.i+1)+' of '+s.items.length)+'</span><span>'+s.right+' correct</span></div>'+
    '<div class="q">'+q[2]+'</div>'+
    (typed ? '<div class="row"><input id="ta" class="typed" autocomplete="off" spellcheck="false" placeholder="Type your answer, then Enter" aria-label="Your answer"><button class="primary" id="chk">Check</button></div>'+
             '<p class="small">Recall it from memory; that is what makes it stick. Stuck? <a href="#" id="choices">Show the choices</a> (counts as a guess).</p>'
           : '<div class="opts">'+order.map(k=>'<button class="opt" data-k="'+k+'">'+q[3][k]+'</button>').join('')+'</div>')+
    '<div id="after"></div></div>';
  const advance = ()=>{ s.i++; s.showChoices = false; s.usedChoices = false; quizStep(s); };
  const finish = (ok, viaChoice, your, picked)=>{
    /* Mistake journal: retries update their entry; new misses are saved with your answer. */
    if(idx.journal){ if(journalResult(idx.journal, ok)) noteReview(); if(ok){ s.right++; addXP(10); } }
    else {
      if(!ok) addMistake(q, {kind:'quiz', your, sid, qi: isGen ? null : idx});
      if(isGen){
        const g = S.gen[q[0]] = S.gen[q[0]] || {right:0, total:0};
        g.total++; if(ok){ g.right++; s.right++; addXP(typed ? 15 : 10); } else save();
      }
      else {
        const fade = quizStatus(idx) === 'fading';
        if(ok){ s.right++; quizRight(quizId(idx)); addXP(10); }
        else { S.miss[quizId(idx)] = true; (S.missAt = S.missAt || {})[quizId(idx)] = dayStr(); save(); }
        if(fade) noteReview();   /* reviewing a fading question counts, right or wrong (wrong moves it to Learning) */
      }
    }
    { const sg = view.querySelector('.signal'); if(sg) sg.outerHTML = sigHTML(s); }
    const nx = s.i+1 < s.items.length || (s.mix && s.mix.n < s.mix.of) ? 'Next' : 'Finish';
    /* After a correct answer on a skill question, ask whether it was sure or a guess: guesses barely raise mastery. */
    const btns = (sid && ok) ? '<button class="primary" id="sure">'+nx+' · I was sure</button><button id="guess">'+nx+' · I guessed</button>' : '<button class="primary" id="next">'+nx+'</button>';
    $('#after').innerHTML = '<div class="explain">'+(ok?'✅ <b>Correct.</b> ':'❌ <b>Not quite.</b> ')+(!ok ? whyWrongHTML(q, picked) : '')+(!ok ? 'Answer: <b>'+q[3][q[4]]+'</b>. ' : '')+q[5]+'</div>'+(s.mix ? mixReveal(s) : '')+'<div class="row" style="margin-top:12px">'+btns+'</div>';
    if(sid && ok){
      $('#sure').onclick = ()=>{ recordSkill(sid, true, !viaChoice); advance(); };
      $('#guess').onclick = ()=>{ recordSkill(sid, true, false); advance(); };
      $('#sure').focus();
    } else {
      if(sid) recordSkill(sid, false);
      $('#next').onclick = advance; $('#next').focus();
    }
  };
  if(typed){
    const inp = $('#ta'); inp.focus();
    const check = ()=>{
      if(!inp.value.trim()) return;
      const ok = typedOk(inp.value, plainText(q[3][q[4]]));
      inp.disabled = true; $('#chk').disabled = true; inp.classList.add(ok ? 'ok' : 'no');
      /* a typed answer that is one of the wrong options gets that option's reason too */
      finish(ok, false, inp.value.trim(), ok ? -1 : q[3].findIndex((o, k)=>k !== q[4] && typedOk(inp.value, plainText(o))));
    };
    $('#chk').onclick = check;
    inp.onkeydown = e=>{ if(e.key==='Enter'){ e.preventDefault(); check(); } };
    $('#choices').onclick = e=>{ e.preventDefault(); s.showChoices = true; s.usedChoices = true; quizStep(s); };
  } else view.querySelectorAll('.opt').forEach(b=>b.onclick=()=>{
    const k = +b.dataset.k, ok = k===q[4];
    view.querySelectorAll('.opt').forEach(x=>{ x.disabled=true; if(+x.dataset.k===q[4]) x.classList.add('right'); });
    if(!ok) b.classList.add('wrong');
    finish(ok, !!s.usedChoices, plainText(q[3][k]), k);
  });
}
/* Why the option you picked is wrong: q[6] lines up with the options (fixed QUIZ items and mcq() generators may have it).
   Empty when there is no pick (k < 0) or no reason for it, so the general explanation stands alone as before. */
function whyWrongHTML(q, k){
  const r = Array.isArray(q[6]) && k >= 0 && k !== q[4] ? q[6][k] : '';
  return r ? '<span class="whywrong">You picked <b>'+q[3][k]+'</b>: '+r+'</span> ' : '';
}
function quizEnd(s){
  if(s.then) return s.then(s);   /* one question of a mixed set: hand back to it */
  if(s.mission) finishMission(s);
  if(SESSION && SESSION_WEAK && !s.mission && s.tid && 'quiz:'+s.tid+':'+s.sk === SESSION_WEAK){ sessionFlag('sWeak'); SESSION_WEAK = null; }
  const pct = Math.round(s.right/s.items.length*100);
  view.innerHTML = '<h1>'+(s.journalRun?'Mistake retry done':'Quiz complete')+'</h1><div class="card"><p class="q">'+s.right+' / '+s.items.length+' ('+pct+'%)</p>'+
    (s.sig ? '<p class="small sigend">📡 Transmission '+pct+'% decoded. Full message: <i>'+esc(s.sig.msg)+'</i></p>' : '')+'<p>'+
    (s.journalRun ? 'Each mistake needs a correct answer on two different days to clear. The ones you got right today come back tomorrow for the second check.'
      : pct===100?'Perfect round. Try the flashcards next to lock it in.':pct>=70?'Solid. Your misses are saved in the mistake journal (Review tab).':'Good practice. Your misses are in the mistake journal (Review tab); retry them tomorrow.')+'</p>'+
    '<div class="row"><button class="primary" id="again">'+(s.journalRun?'Open the journal':!s.tid?'Back to Review':'Another round')+'</button><button id="home">Back to Today</button></div>'+sessionRow()+'</div>';
  $('#again').onclick=()=> s.journalRun ? vJournal() : !s.tid ? go('review') : startQuiz(s.tid, s.items.length, null, null, s.lv, s.endless, s.sk);
  $('#home').onclick=()=>go('today');
  sessionWire();
}

/* ---------- Flashcards ---------- */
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
function startCards(tid, n, mission, list, lv){
  let pool = list || CARDS.map((c,i)=>i).filter(i=>CARDS[i][0]===tid && (!lv || CARDS[i][1]===lv));
  /* due and new cards first (lowest box first), then not-due cards as practice */
  const order = i=>{ const c = S.cards[cardId(i)]; return (cardDue(i) ? 0 : 10) + (c ? c.box : 0); };
  pool = shuffle(pool).sort((a,b)=>order(a)-order(b));
  let left = Math.max(0, NEW_PER_DAY - newToday()), held = 0;
  pool = pool.filter(i=>{ if(S.cards[cardId(i)]) return true; if(left > 0){ left--; return true; } held++; return false; });
  if(!pool.length){
    view.innerHTML = '<h1>Flashcards</h1><div class="card"><p>You have started '+NEW_PER_DAY+' new cards today, and nothing here is ready to review. New cards unlock again tomorrow; spreading them out is what makes them stick.</p><div class="row"><button class="primary" id="home">Back to Today</button></div></div>';
    $('#home').onclick=()=>go('today'); return;
  }
  const items = pool.slice(0,n);
  cardStep({items, first:items.length, i:0, flipped:false, mission, tid, good:0, missed:[], held: pool.length < n ? held : 0});
}
function psToggle(){ return '<button class="chip" id="psBtn" title="Show or hide the PowerShell line on Linux cards">PowerShell: '+(psOn()?'shown':'hidden')+'</button>'; }
function bindPsToggle(){ const b = $('#psBtn'); if(b) b.onclick = ()=>{ setPref('skillquest-ps', psOn()?'off':'on'); applyPs(); b.textContent = 'PowerShell: '+(psOn()?'shown':'hidden'); }; }
function cardStep(s){
  if(s.i >= s.items.length){
    if(s.mission) finishMission(s);
    view.innerHTML = '<h1>Cards done</h1><div class="card"><p class="q">'+s.good+' / '+s.first+' marked "Got it" first time</p><p>Missed cards were asked again at the end and come back tomorrow. Cards you know come back later, with longer gaps each time. Cards not due yet were practice only, so their schedule stayed the same.</p>'+
      (s.missed.length ? '<h3>Missed this round</h3><ul class="clean">'+s.missed.map(i=>'<li>'+CARDS[i][2]+'</li>').join('')+'</ul>' : '')+
      (s.held ? '<p class="small">'+s.held+' more new card'+(s.held===1?'':'s')+' unlock tomorrow (limit '+NEW_PER_DAY+' new a day).</p>' : '')+
      '<div class="row"><button class="primary" id="home">Back to Today</button></div></div>';
    $('#home').onclick=()=>go('today'); return;
  }
  const idx = s.items[s.i], c = CARDS[idx], t = track(c[0]);
  const cur = S.cards[cardId(idx)], box = (cur||{box:0}).box, nextGap = BOX_DAYS[Math.min(box+1, 5)];
  const early = !!cur && cur.due > dayStr(), retry = s.i >= s.first;
  const days = n=>n+' day'+(n===1?'':'s');
  view.innerHTML = '<h1>'+t.icon+' '+t.name+' flashcards</h1>'+
    '<div class="progress"><span>Card '+(s.i+1)+' of '+s.items.length+(c[4] ? ' · '+CARD_TOPICS[c[4]] : '')+'</span><span>'+(retry ? 'Second try' : early ? 'Practice · due '+cur.due : box ? 'Last gap: '+days(BOX_DAYS[box]) : 'New card')+'</span></div>'+
    '<div class="card flash '+(s.flipped?'back':'')+'" id="fc"'+(s.flipped?'':' role="button" tabindex="0"')+'>'+(s.flipped?'<div>'+c[3]+'</div>':'<div><div>'+c[2]+'</div><p class="small" style="margin-top:16px">Say the answer out loud, then tap or press Space to flip.</p></div>')+'</div>'+
    '<div class="row" style="margin-top:14px">'+(s.flipped?'<button id="again">↺ Again <span class="small">1'+(early ? ' · practice' : ' · back tomorrow')+'</span></button><button class="primary" id="good">✓ Got it <span class="small">2'+(early ? ' · practice, schedule unchanged' : ' · next in '+days(nextGap))+'</span></button>':'<button class="primary" id="flip">Flip</button>')+
    (c[3].includes('class="ps"') ? psToggle() : '')+'</div>';
  bindPsToggle();
  const flip = ()=>{ s.flipped=true; cardStep(s); };
  $('#fc').onclick = s.flipped ? null : flip;
  if(!s.flipped) $('#flip').onclick = flip;
  else {
    const rate = good=>{
      const prior = S.cards[cardId(idx)], next = rateCard(prior, good);
      if(next) S.cards[cardId(idx)] = next;
      if(next && prior) noteReview();   /* a due card (not a brand-new one) counts toward today's reviews */
      if(good && !retry){ s.good++; if(next) addXP(5); else save(); }
      else save();
      /* a miss is asked once more at the end of this session (no box change: it is now due tomorrow) */
      if(!good && !retry){ s.missed.push(idx); s.items.push(idx); }
      s.i++; s.flipped=false; cardStep(s);
    };
    $('#again').onclick=()=>rate(false); $('#good').onclick=()=>rate(true);
  }
}

/* ---------- Browse: search a track's cards, filter by topic, study what you find ---------- */
/* Public, read-only copy of the Linux cards (npm run export-deck), handy on any device or to share */
const PUBLIC_CARDS = 'https://aleisabek.github.io/Linux-Cheat-sheet/';
function vBrowse(tid, topic){
  const t = track(tid);
  const all = CARDS.map((c,i)=>i).filter(i=>CARDS[i][0]===tid);
  const text = {}; all.forEach(i=>{ text[i] = plainText(CARDS[i][2]+' '+CARDS[i][3]).toLowerCase(); });
  const topics = Object.keys(CARD_TOPICS).filter(k=>all.some(i=>CARDS[i][4]===k));
  let hits = [];
  view.innerHTML = '<h1>'+t.icon+' '+t.name+' cards</h1><p class="sub">Every card in this track. Search by command or by what you want to do ("hidden", "bytes", "decode"), then study the results as flashcards.'+(tid==='linux' ? ' Away from SkillQuest? The same cards are on the <a href="'+PUBLIC_CARDS+'" target="_blank" rel="noopener">public Linux &amp; Bandit command deck</a> (no progress tracking).' : '')+'</p>'+
    '<div class="card"><div class="row"><input id="bq" class="typed" autocomplete="off" spellcheck="false" placeholder="Search cards" aria-label="Search cards">'+(tid==='linux' ? psToggle() : '')+'</div>'+
    (topics.length ? '<div class="chips"><button class="chip" data-tp="">All</button>'+topics.map(k=>'<button class="chip" data-tp="'+k+'">'+CARD_TOPICS[k]+'</button>').join('')+'</div>' : '')+
    '<div class="row" style="margin-top:10px;justify-content:space-between"><span class="small" id="bn"></span><span class="row"><button class="primary" id="bstudy">Study these</button><button id="bback">Back to Tracks</button></span></div></div>'+
    (tid==='linux' ? '<details class="card"><summary>Bandit study guide</summary><p class="small">What to review, roughly in the order OverTheWire Bandit needs it. It names techniques only: no level answers, and never paste passwords anywhere. Stuck? Re-read the level page, then <code>man</code> the commands it suggests.</p><ol>'+
      BANDIT_GUIDE.map(step=>'<li>'+step.map(k=>'<button class="chip" data-tp="'+k+'">'+CARD_TOPICS[k]+'</button>').join(' ')+'</li>').join('')+
      '</ol><p class="small"><a href="https://overthewire.org/wargames/bandit/" target="_blank" rel="noopener">Open Bandit</a></p></details>' : '')+
    '<div id="bres"></div>';
  const draw = ()=>{
    const words = $('#bq').value.toLowerCase().split(/\s+/).filter(Boolean);
    hits = all.filter(i=>(!topic || CARDS[i][4]===topic) && words.every(w=>text[i].includes(w)));
    view.querySelectorAll('[data-tp]').forEach(b=>b.classList.toggle('on', b.dataset.tp===(topic||'')));
    $('#bn').textContent = hits.length+' of '+all.length+' cards';
    $('#bstudy').disabled = !hits.length;
    $('#bres').innerHTML = hits.map(i=>{ const c = CARDS[i], st = cardStatus(i);
      return '<div class="card brow"><div class="bq">'+c[2]+'</div><div class="ba">'+c[3]+'</div>'+
        '<div class="row small" style="margin-top:6px"><span class="pill st-'+st+'">'+STATUS[st]+'</span><span>L'+c[1]+(c[4] ? ' · '+CARD_TOPICS[c[4]] : '')+'</span>'+
        (c[3].includes('<code>') ? '<button class="chip" data-cp="'+i+'">Copy command</button>' : '')+'</div></div>'; }).join('');
    $('#bres').querySelectorAll('[data-cp]').forEach(b=>b.onclick=()=>{
      const code = b.closest('.brow').querySelector('.ba code').textContent;
      try{ navigator.clipboard.writeText(code).then(()=>toast('Copied: '+code), ()=>toast(code)); }catch(e){ toast(code); }
    });
  };
  view.querySelectorAll('[data-tp]').forEach(b=>b.onclick=()=>{ topic = b.dataset.tp; draw(); });
  $('#bq').oninput = draw;
  $('#bstudy').onclick = ()=>startCards(null, Math.min(hits.length, 20), null, hits);
  $('#bback').onclick = ()=>go('tracks');
  bindPsToggle();
  draw(); $('#bq').focus();
}

/* ---------- Terminal ---------- */
function vTerminal(){
  const done = lv=>TERM.filter(t=>(t[4]||1)===lv && S.term[t[2]]).length, tot = lv=>TERM.filter(t=>(t[4]||1)===lv).length;
  view.innerHTML = '<h1>🐧 Terminal</h1><p class="sub">Type real Linux commands. Different correct ways of writing a command are accepted.</p><div class="grid">'+
    '<div class="card mission"><h3>Level 1: Foundations</h3><p>Moving around, reading files, permissions, searching. Solved '+done(1)+' of '+tot(1)+'.</p><div><button class="primary" data-tl="1">Start</button></div></div>'+
    '<div class="card mission"><h3>Level 2: Job-ready</h3><p>Services, logs, disk space, ports, cron, SSH, archives. Solved '+done(2)+' of '+tot(2)+'.</p><div><button class="primary" data-tl="2">Start</button></div></div>'+
    '<div class="card mission"><h3>Mixed practice</h3><p>8 random tasks from both levels.</p><div><button data-tl="0">Start</button></div></div></div>'+
    skillGrid(TGEN, 'ts', 'Every task is freshly generated: new file names, services, users and numbers each time.');
  view.querySelectorAll('[data-tl]').forEach(b=>b.onclick=()=>startTerm(8, null, +b.dataset.tl));
  view.querySelectorAll('[data-ts]').forEach(b=>b.onclick=()=>startTerm(8, null, 0, b.dataset.ts));
}
/* Skill picker shared by Terminal and SQL: one card per skill, plus "all skills" */
function skillGrid(list, attr, note){
  return '<h2>∞ Endless practice by skill</h2><p class="sub">'+note+'</p><div class="grid">'+
    skillsOf(list).map(sk=>{ const lvs = [...new Set(list.filter(g=>g.sk===sk).map(g=>g.lv))].sort();
      return '<div class="card mission"><h3>'+esc(sk)+'</h3><p>'+lvs.map(l=>'<span class="lv open">L'+l+'</span>').join(' ')+' '+((n=>n+' task type'+(n === 1 ? '' : 's'))(list.filter(g=>g.sk===sk).length))+'</p><div><button data-'+attr+'="'+esc(sk)+'">Drill</button></div></div>'; }).join('')+
    '<div class="card mission"><h3>All skills</h3><p>Endless random mix of every skill above.</p><div><button class="primary" data-'+attr+'="*">Drill</button></div></div></div>';
}
/* Normal sets mix fixed tasks with about half freshly generated ones. sk = a skill name (or "*") gives only generated tasks. */
function startTerm(n, mission, lv, sk){
  current = 'terminal'; header();
  let items;
  S.recent = S.recent || {};
  if(sk) items = termSet(n, 0, sk==='*'?null:sk, S.recent.term);
  else {
    const pool = TERM.map((t,i)=>i).filter(i=>!lv || (TERM[i][4]||1)===lv);
    const fresh = termSet(Math.floor(n/2), lv||0, null, S.recent.term);
    items = shuffle(shuffle(pool).slice(0, n - fresh.length).concat(fresh));
  }
  /* every practice set (not the short daily mission) ends with one multi-step scenario when the skill has one */
  const chain = mission ? null : chainSet(1, sk ? 0 : lv||0, sk && sk!=='*' ? sk : null, S.recent.chain)[0];
  if(chain){ items = items.slice(0, Math.max(n - 2, 1)).concat(chain); rememberRecent(S.recent, 'chain', [chainKey(chain)]); }
  rememberRecent(S.recent, 'term', items.filter(Array.isArray).map(termKey)); save();
  if(!items.length){ toast('No terminal tasks for this yet'); return; }
  const s = {items, i:0, mission, lv, sk, lines:[], hinted:false, right:0};
  termStep(s);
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
function termStep(s){
  if(s.i >= s.items.length){
    if(s.then) return s.then(s);   /* one task of a mixed set: hand back to it */
    if(s.mission) finishMission(s);
    view.innerHTML = '<h1>🐧 Terminal</h1><div class="card"><p class="q">'+s.right+' / '+s.items.length+' solved</p><p>Want the real thing? Log into OverTheWire Bandit and use these commands on an actual server.</p><div class="row"><button class="primary" id="more">Another set</button><button id="home">Back to Today</button></div></div>';
    $('#more').onclick=()=>startTerm(8,null,s.lv,s.sk); $('#home').onclick=()=>go('today'); return;
  }
  const it = s.items[s.i], isGen = Array.isArray(it), t = isGen ? it : TERM[it];
  view.innerHTML = '<h1>'+(s.mix ? '🔀 Mixed practice' : '🐧 Terminal')+'</h1><p class="sub">Type the Linux command and press Enter. '+(s.mix ? mixLabel(s) : 'Task '+(s.i+1)+' of '+s.items.length)+'.</p>'+
    '<div class="term" id="term">'+(t.chain ? '<div class="task"># SCENARIO: '+esc(t.chain.title)+' (step '+(t.chain.i+1)+' of '+t.chain.n+')</div>' : '')+
    (t.out ? t.out.map(l=>'<div class="line'+(/^\$ /.test(l) ? '' : ' outp')+'">'+esc(l)+'</div>').join('') : '')+
    '<div class="task"># TASK: '+esc(t[0])+'</div>'+
    s.lines.map(l=>'<div class="line '+l[1]+'">'+esc(l[0])+'</div>').join('')+
    (s.settled ? '' : '<div class="inrow"><span class="ok">alei@skillquest:~$</span><input id="cmd" autocomplete="off" spellcheck="false" aria-label="Command"></div>')+'</div>'+
    /* once solved the task is settled: no input, and nothing moves on until you choose Next (no timer to outlive the page) */
    (s.settled ? (s.mix ? mixReveal(s) : '')+'<div class="row" style="margin-top:12px"><button class="primary" id="tnext">'+(s.i + 1 < s.items.length || (s.mix && s.mix.n < s.mix.of) ? 'Next task' : 'See results')+'</button></div>'
      : '<div class="row" style="margin-top:12px"><button id="hint">Hint</button><button id="show">Show answer</button><button id="skip">Skip</button></div>');
  const next = ()=>{ s.i++; s.lines=[]; s.hinted=false; s.wrong=false; s.shown=false; s.settled=false; termStep(s); };
  if(s.settled){
    const nb = $('#tnext'); nb.focus();
    nb.onclick = next;
    nb.onkeydown = e=>{ if(e.repeat && (e.key === 'Enter' || e.key === ' ')) e.preventDefault(); };   /* a held Enter doesn't skip ahead */
    return;
  }
  const inp = $('#cmd'); inp.focus();
  /* Mastery: first try with no hint = sure; wrong tries or a hint = guess; shown answer or skip = miss. */
  const sid = isGen && t.sk ? skillIdFor('term', 'linux', t.sk) : null;
  inp.onkeydown = e=>{
    if(e.key!=='Enter') return;
    e.preventDefault();   /* this Enter must not also press the Next button that appears */
    if(s.settled) return;
    const v = inp.value; if(!v.trim()) return;
    s.lines.push(['$ '+v, '']);
    const typed = termNorm(v);
    if(typed !== null && t[1].some(re=>re.test(typed))){
      s.settled = true;
      /* A shown answer typed back in is practice only: no XP, not counted as solved. */
      const pts = s.shown ? 0 : s.hinted ? 8 : 15;
      if(isGen){ const g = S.gen.terminal = S.gen.terminal || {right:0,total:0}; g.total++; if(!s.shown) g.right++; } else if(!s.shown) S.term[t[2]] = true;
      if(!s.shown) s.right++;
      if(sid) recordSkill(sid, !s.shown, !s.hinted && !s.wrong);
      if(pts) addXP(pts); else save();
      s.lines.push([s.shown ? '✔ Locked in (no XP, the answer was shown).' : '✔ Correct (+'+pts+' XP). Model answer: '+t[2], 'ok']); say(s.lines[s.lines.length - 1][0]);
      termStep(s);
    } else {
      s.wrong = true; s.last = v;
      s.lines.push([typed === null ? '✘ Check the quotes: they change which words the shell sees (\'ls -la\' is one word, not ls plus -la).' : termSlip(typed, t[1], t[2]) || '✘ Not that one. Try again, or use Hint.', 'no']); say(s.lines[s.lines.length - 1][0]); termStep(s);
    }
  };
  $('#hint').onclick=()=>{ s.hinted=true; s.lines.push(['hint: '+t[3], '']); say('Hint: '+t[3]); termStep(s); };
  $('#show').onclick=()=>{ s.lines.push(['answer: '+t[2]+'  (type it to lock it in, no XP)', '']); say('Answer: '+t[2]+'. Type it to lock it in, no XP.'); s.hinted=true; s.shown=true; addNote('term', t[0], t[2], s.last, sid); termStep(s); };
  $('#skip').onclick=()=>{ if(sid) recordSkill(sid, false); addNote('term', t[0], t[2], s.last, sid); s.last = ''; next(); };
}

/* ---------- Interview ---------- */
const IVCATS = [['resume','About your resume'],['behavioral','Behavioral (STAR)'],['technical','Technical basics'],['jobready','Job-ready scenarios (L2)'],['ask','Questions to ask them']];
function vInterview(){
  view.innerHTML = '<h1>🎤 Interview practice</h1><p class="sub">Read the question, start the timer, answer out loud (or type), then compare with the model answer and check off what you covered.</p>'+
    IVCATS.map(([k,l])=>'<h2>'+l+'</h2><div class="grid">'+IV.map((q,i)=>[q,i]).filter(([q])=>q.c===k).map(([q,i])=>{
      const r = S.iv['i'+i];
      return '<div class="card mission '+(r?'done':'')+'"><h3 style="font-size:1rem">'+esc(q.q)+'</h3><p class="small">'+(r?'Best: '+['','Need work','Okay','Nailed it'][r]:'Not practiced yet')+'</p><div><button data-i="'+i+'">Practice</button></div></div>';
    }).join('')+'</div>').join('');
  view.querySelectorAll('[data-i]').forEach(b=>b.onclick=()=>startIV(+b.dataset.i, null));
}
let timerT = null;
function stopTimer(){ if(timerT){ clearInterval(timerT); timerT=null; } }
function startIV(i, mission){
  current = 'interview'; header(); stopTimer();
  const q = IV[i];
  view.innerHTML = '<h1>🎤 Interview rep</h1><div class="card"><div class="small">'+IVCATS.find(c=>c[0]===q.c)[1]+'</div><p class="q">'+esc(q.q)+'</p><p class="small">💡 '+esc(q.tip)+'</p>'+
    '<div class="row" style="margin:12px 0"><span class="timer" id="tm">1:30</span><button class="primary" id="startt">Start 90-second timer</button></div>'+
    '<h2>🎙 Say it out loud</h2><div id="rec"></div>'+
    '<h2>📝 Notes</h2><textarea id="ans" placeholder="Optional: jot your answer or key points here. It\'s saved on this computer."></textarea>'+
    '<div class="row" style="margin-top:12px"><button class="primary" id="reveal">Reveal model answer</button></div><div id="after"></div></div>';
  renderRecorder('i'+i);
  const ta = $('#ans'); ta.value = S.notes['i'+i] || '';
  ta.oninput = ()=>{ S.notes['i'+i] = ta.value; save(); };
  $('#startt').onclick=()=>{
    stopTimer(); let left=90; const el=$('#tm');
    timerT = setInterval(()=>{ left--; el.textContent=Math.floor(left/60)+':'+String(left%60).padStart(2,'0'); el.classList.toggle('low', left<=15); if(left<=0){ stopTimer(); el.textContent='Time!'; } },1000);
  };
  $('#reveal').onclick=()=>{
    stopTimer();
    $('#reveal').disabled = true;
    say('Model answer shown below, with a checklist of points to compare against.');
    $('#after').innerHTML = '<h2>Model answer</h2><div class="model">'+esc(q.model)+'</div>'+
      '<p class="small">Anything in [brackets] is for you to fill in with your own real story. Never say something that did not happen.</p>'+
      '<h2>Did you cover these?</h2><div class="checks">'+q.points.map((p,k)=>'<label><input type="checkbox" data-p="'+k+'"> '+esc(p)+'</label>').join('')+'</div>'+
      '<h2>How did it go?</h2><div class="row"><button data-r="1">Need work</button><button data-r="2">Okay</button><button class="primary" data-r="3">Nailed it</button></div>';
    $('#after').querySelectorAll('[data-r]').forEach(b=>b.onclick=()=>{
      const r = +b.dataset.r, id='i'+i;
      S.iv[id] = Math.max(S.iv[id]||0, r);
      addXP([0,10,15,25][r], 'Interview rep');
      if(mission) completeMission(mission);
      const nextI = (i+1) % IV.length;
      $('#after').insertAdjacentHTML('beforeend','<div class="row" style="margin-top:14px"><button class="primary" id="nxt">Next question</button><button id="home">Back to Today</button></div>');
      $('#after').querySelectorAll('[data-r]').forEach(x=>x.disabled=true);
      $('#nxt').onclick=()=>{ stopRecording(true); startIV(nextI,null); }; $('#home').onclick=()=>go('today');
    });
  };
}

/* ---------- SQL console ---------- */
function tableHTML(cols, rows){
  return '<div class="tw"><table class="res"><tr>'+cols.map(c=>'<th>'+esc(c)+'</th>').join('')+'</tr>'+
    rows.map(r=>'<tr>'+r.map(v=>v===null?'<td class="null">NULL</td>':'<td>'+esc(v)+'</td>').join('')+'</tr>').join('')+'</table></div>';
}
function schemaHTML(open){
  return '<details'+(open?' open':'')+'><summary>Database: tickets and users tables</summary>'+
    '<p class="small"><b>tickets</b> (assigned_to points to users.id)</p>'+tableHTML(TK.cols, TK.rows)+
    '<p class="small"><b>users</b></p>'+tableHTML(US.cols, US.rows)+'</details>';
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
function sqlPct(lv){ const t = SQLT.filter(q=>q[0]===lv); return Math.round(t.filter(q=>S.sql[q[3]]).length / t.length * 100); }
function vSQL(){
  const n1 = SQLT.filter(q=>q[0]===1), n2 = SQLT.filter(q=>q[0]===2);
  const solved = l=>l.filter(q=>(S.sql||{})[q[3]]).length;
  view.innerHTML = '<h1>🗄️ SQL console</h1><p class="sub">Write real SQL against a small help-desk database. Any correct query counts: it is graded by the rows it returns, not by how it is written.</p>'+
    '<div class="grid">'+
    '<div class="card mission"><h3>Level 1: Foundations</h3><p>SELECT, WHERE, ORDER BY, COUNT, GROUP BY, LIKE, NULL. Solved '+solved(n1)+' of '+n1.length+'.</p><div><button class="primary" data-l="1">Start</button></div></div>'+
    '<div class="card mission"><h3>Level 2: Job-ready</h3><p>JOIN, LEFT JOIN, HAVING, sorting counts, and a safe UPDATE. Solved '+solved(n2)+' of '+n2.length+'.</p><div><button class="primary" data-l="2">Start</button></div></div>'+
    '<div class="card mission"><h3>Mixed practice</h3><p>8 random challenges from both levels.</p><div><button data-l="0">Start</button></div></div></div>'+
    skillGrid(SGEN, 'ss', 'Every challenge is freshly generated with different values, names, dates and columns.')+
    '<h2>The practice database</h2><div class="card">'+schemaHTML(true)+'</div>';
  view.querySelectorAll('[data-l]').forEach(b=>b.onclick=()=>startSQL(8, null, +b.dataset.l));
  view.querySelectorAll('[data-ss]').forEach(b=>b.onclick=()=>startSQL(8, null, 0, b.dataset.ss));
}
function startSQL(n, mission, lv, sk){
  current = 'sql'; header();
  let items;
  S.recent = S.recent || {};
  if(sk) items = sqlSet(n, 0, sk==='*'?null:sk, S.recent.sql);
  else {
    const pool = SQLT.map((q,i)=>i).filter(i=>!lv || SQLT[i][0]===lv);
    const fresh = sqlSet(Math.floor(n/2), lv||0, null, S.recent.sql);
    items = shuffle(shuffle(pool).slice(0, n - fresh.length).concat(fresh));
  }
  rememberRecent(S.recent, 'sql', items.filter(Array.isArray).map(sqlKey)); save();
  if(!items.length){ toast('No SQL challenges for this yet'); return; }
  sqlStep({items, i:0, mission, lv, sk, right:0, hinted:false});
}
function sqlStep(s){
  if(s.i >= s.items.length){
    if(s.then) return s.then(s);   /* one challenge of a mixed set: hand back to it */
    if(s.mission) finishMission(s);
    view.innerHTML = '<h1>🗄️ SQL console</h1><div class="card"><p class="q">'+s.right+' / '+s.items.length+' solved</p><p>Want more? SQLBolt (sqlbolt.com) has free interactive lessons that use the same skills.</p><div class="row"><button class="primary" id="more">Another set</button><button id="home">Back to Today</button></div></div>';
    $('#more').onclick=()=>startSQL(8, null, s.lv, s.sk); $('#home').onclick=()=>go('today'); return;
  }
  const it = s.items[s.i], isGen = Array.isArray(it), t = isGen ? it : SQLT[it];
  view.innerHTML = '<h1>'+(s.mix ? '🔀 Mixed practice' : '🗄️ SQL console')+' <span class="lv open">L'+t[0]+'</span></h1><p class="sub">'+(s.mix ? mixLabel(s) : 'Challenge '+(s.i+1)+' of '+s.items.length)+'. Press Ctrl+Enter to run.</p>'+
    '<div class="card">'+schemaHTML(false)+'<p class="q">'+esc(t[1])+'</p>'+
    '<textarea class="sqlin" id="sq" spellcheck="false" placeholder="SELECT ..."></textarea>'+
    '<div class="row" style="margin-top:10px"><button class="primary" id="run">Run</button><button id="hint">Hint</button><button id="show">Show answer</button><button id="skip">Skip</button></div>'+
    '<div id="out"></div></div>';
  const ta = $('#sq'), out = $('#out'); ta.focus();
  const sid = isGen && t.sk ? skillIdFor('sql', 'sql', t.sk) : null;
  const next = ()=>{ s.i++; s.hinted=false; s.wrong=false; s.shown=false; sqlStep(s); };
  const solved = ()=>$('#run').disabled;   /* after a correct run only Next moves on: nothing below may record a miss */
  const run = ()=>{
    if(solved()) return;
    const v = ta.value; if(!v.trim()) return;
    const q = sqlNorm(v);
    /* the model answer's own wording passes at once; anything else is graded by its result (sqleval.js): it must return
       the same rows as the model answer here and on reshuffled copies of the data */
    const rx = t[2].some(re=>re.test(q)), g = rx ? null : sqlGrade(v, t[3]);
    if(rx || g.ok){
      if($('#run').disabled) return;
      /* A shown answer typed back in is practice only: no XP, not counted as solved. */
      const pts = s.shown ? 0 : s.hinted ? 8 : 15;
      if(isGen){ const g = S.gen.sqlconsole = S.gen.sqlconsole || {right:0,total:0}; g.total++; if(!s.shown) g.right++; } else if(!s.shown) S.sql[t[3]] = true;
      if(!s.shown) s.right++;
      if(sid) recordSkill(sid, !s.shown, !s.hinted && !s.wrong);
      if(pts) addXP(pts); else save();
      const r = t[5]();
      out.innerHTML = '<div class="explain">✅ <b>'+(s.shown ? 'Locked in (no XP, the answer was shown).' : 'Correct (+'+pts+' XP).')+'</b> Model answer: <code>'+esc(t[3])+'</code></div>'+
        (r.msg ? '<p>'+esc(r.msg)+'</p>' : g ? '<p class="small">Your query is written differently from the model answer and returns the same result: '+g.mine.rows.length+' row'+(g.mine.rows.length===1?'':'s')+'. That counts.</p>'+tableHTML(g.mine.cols, g.mine.rows)
          : '<p class="small">Expected result (from the model answer, which your query matched): '+r.rows.length+' row'+(r.rows.length===1?'':'s')+'</p>'+tableHTML(r.cols, r.rows))+(s.mix ? mixReveal(s) : '')+
        '<div class="row" style="margin-top:10px"><button class="primary" id="nx">Next challenge</button></div>';
      $('#run').disabled = true; $('#nx').onclick = next; $('#nx').focus();
    } else if(/^(update|delete)\b/.test(q) && !/ where /.test(q)){
      s.wrong = true;
      out.innerHTML = '<div class="explain">⚠️ <b>Careful!</b> An UPDATE or DELETE without WHERE changes <b>every row</b> in the table. Add a WHERE clause.</div>';
    } else if(t[2].some(re=>new RegExp(re.source, 'i').test(q))){
      s.wrong = true;   /* right query, wrong capitals inside the quotes: = compares text exactly */
      out.innerHTML = '<div class="explain">❌ Almost: text in quotes must match the data exactly, capital letters included. <code>= \'it\'</code> finds nothing when the table says <code>IT</code>.</div>';
    } else if(g.error){
      s.wrong = true;
      out.innerHTML = '<div class="explain">❌ The query can\'t run: '+esc(g.error)+'. Check the table and column names, the quotes around text, and the order of clauses (SELECT, FROM, WHERE, GROUP BY, HAVING, ORDER BY, LIMIT).</div>';
    } else {
      s.wrong = true;
      /* it ran: say what is off and show what it returned, so the learner can compare */
      const m = g.mine, shown = m && m.kind === 'select' ? m.rows.slice(0, 12) : null;
      out.innerHTML = '<div class="explain">❌ Your query runs, but '+esc(g.why.replace(/\.$/, ''))+'.</div>'+
        (shown ? '<p class="small">Your result: '+m.rows.length+' row'+(m.rows.length===1?'':'s')+(m.rows.length > shown.length ? ' (first '+shown.length+' shown)' : '')+'</p>'+tableHTML(m.cols, shown) : '');
    }
  };
  $('#run').onclick = run;
  ta.onkeydown = e=>{ if(e.key==='Enter' && (e.ctrlKey||e.metaKey)){ e.preventDefault(); run(); } };
  $('#hint').onclick=()=>{ s.hinted=true; out.innerHTML='<div class="explain">💡 '+esc(t[4])+'</div>'; };
  $('#show').onclick=()=>{ if(solved()) return; s.hinted=true; s.shown=true; addNote('sql', t[1], t[3], ta.value.trim(), sid); out.innerHTML='<div class="explain">Answer: <code>'+esc(t[3])+'</code><br><span class="small">Type it in yourself to lock it in (no XP).</span></div>'; };
  $('#skip').onclick = ()=>{ if(solved()) return next(); if(sid) recordSkill(sid, false); addNote('sql', t[1], t[3], ta.value.trim(), sid); next(); };
}

/* ---------- Job practice ---------- */
function ivPct(cat){ const qs = IV.map((q,i)=>i).filter(i=>IV[i].c===cat); return Math.round(qs.filter(i=>(S.iv['i'+i]||0)>=2).length / qs.length * 100); }
function termPct(){ return Math.round(TERM.filter(t=>S.term[t[2]]).length / TERM.length * 100); }
function tkPct(id){ return (S.tickets||{})[id] || 0; }
const scenIdx = id=>SCEN.findIndex(s=>s.id===id);
/* Readiness items: [label, score(), practice(), fades]. Only items whose score fades without review (track mastery)
   count toward a job's %; tickets, console tasks and interview reps are shown as practice done, since a best-ever score never drops. */
const R = {
  track:(tid,lv)=>[track(tid).icon+' '+track(tid).name+' L'+lv, ()=>mastery(tid,lv), ()=>startQuiz(tid,10,null,null,lv), true, tid],
  ticket:id=>['🎫 Ticket: '+SCEN[scenIdx(id)].title, ()=>tkPct(id), ()=>playTicket(scenIdx(id),null), false, SCEN_TRACK[id]],
  sql:lv=>['🗄️ SQL console L'+lv, ()=>sqlPct(lv), ()=>startSQL(8,null,lv)],
  term:()=>['🐧 Terminal commands', termPct, ()=>startTerm(8,null)],
  iv:(cat,label)=>['🎤 Interview: '+label, ()=>ivPct(cat), ()=>go('interview')]
};
/* The jobs being applied to live in src/private.js (never committed); without it, these example roles stand in. */
const EXAMPLE_JOBS = [
  {name:'Restaurant group · IT Support Specialist', status:'Example role', items:[
    R.track('support',1), R.track('support',2), R.track('net',1), R.track('sec',1), R.ticket('pos'), R.ticket('lockout'), R.iv('technical','technical basics')]},
  {name:'Healthcare billing software · Software Tester', status:'Example role', items:[
    R.track('qa',1), R.track('qa',2), R.track('sql',1), R.sql(1), R.sql(2), R.ticket('regression'), R.iv('resume','about your resume')]},
  {name:'Energy company · Jr Linux IT Specialist', status:'Example role', items:[
    R.track('linux',1), R.track('linux',2), R.term(), R.track('net',1), R.track('code',1), R.ticket('disk'), R.iv('jobready','job-ready scenarios')]},
  {name:'Network operations center · NOC Admin', status:'Example role', items:[
    R.track('net',1), R.track('net',2), R.track('support',1), R.track('support',2), R.ticket('noc'), R.iv('behavioral','behavioral (STAR)'), R.iv('jobready','job-ready scenarios')]}
];
const JOBS = (typeof privateJobs === 'function' ? privateJobs(R) : EXAMPLE_JOBS).concat([
  {name:'Path goal · Cloud Security Engineer', status:'Long-term target · Cloud opens after Security + Networking L1', items:[
    R.track('cloud',1), R.track('cloud',2), R.track('sec',1), R.track('sec',2), R.track('net',1), R.track('linux',1)]},
  {name:'Path goal · Penetration Tester (red team)', status:'Long-term target · Offensive opens after Security, Networking, Linux + Code L1', items:[
    R.track('offsec',1), R.track('offsec',2), R.track('sec',1), R.track('sec',2), R.track('net',1), R.track('linux',1), R.track('code',1), R.ticket('scope')]},
  {name:'Future goal · Junior Security / SOC Analyst', status:'Needs Security+ first', items:[
    R.track('sec',1), R.track('sec',2), R.track('net',1), R.track('net',2), R.track('linux',1)]}
]);
function jobScore(j){ const f = j.items.filter(it=>it[3]); return f.length ? Math.round(f.reduce((a,it)=>a+it[1](),0) / f.length) : 0; }
function readyLabel(p){ return p>=90?'Strong':p>=70?'Interview-ready':p>=40?'Getting there':'Building'; }
function vReady(){
  view.innerHTML = '<h1>🎯 Job practice</h1><p class="sub">How much of the core knowledge for each job you have <b>retained right now</b> (track practice scores, which drop when reviews go overdue). Tickets, terminal, SQL and interview reps are listed as practice done: useful, but a best-ever score never shows what you still remember. It measures your practice, not a hiring decision.</p>'+
    JOBS.map((j,ji)=>{
      const p = jobScore(j);
      const locked = it=>it[4] && !trackOpen(it[4]);
      const weakest = j.items.map((it,k)=>[it[1](),k]).filter(([,k])=>!locked(j.items[k])).sort((a,b)=>a[0]-b[0])[0] || [100];
      return '<div class="card" style="margin-bottom:14px"><div class="row" style="justify-content:space-between"><h3 style="margin:0">'+esc(j.name)+'</h3><span class="pill">'+esc(j.status)+'</span></div>'+
        '<div class="row" style="margin-top:8px;gap:14px"><span class="q" style="margin:0">'+p+'%</span><span class="small">'+readyLabel(p)+'</span></div>'+
        '<div class="meter"><i style="width:'+p+'%"></i></div>'+
        j.items.map((it,k)=>{ const v = it[1](); return '<div class="ritem"><span>'+it[0]+(it[3] ? '' : ' <span class="small">(practice done, not counted)</span>')+'</span><div class="meter"><i style="width:'+v+'%"></i></div><span class="small" style="width:40px;text-align:right">'+v+'%</span>'+
          (locked(it) ? '<span class="small" title="Opens when '+esc(unlockText(it[4]))+'">🔒 Opens after '+PATH.after[it[4]].map(t=>esc(track(t).name)).join(' + ')+' L1</span>' : '<button data-j="'+ji+'" data-k="'+k+'">Practice</button>')+'</div>'; }).join('')+
        (weakest[0] < 100 ? '<p class="small" style="margin-top:10px">👉 Next best step: <b>'+j.items[weakest[1]][0]+'</b></p>' : '<p class="small">✅ Everything here is mastered. Do the interview questions out loud before the real interview.</p>')+
      '</div>';
    }).join('');
  view.querySelectorAll('[data-j]').forEach(b=>b.onclick=()=>JOBS[+b.dataset.j].items[+b.dataset.k][2]());
}

/* ---------- Ticket simulator ---------- */
function vTickets(){
  view.innerHTML = '<h1>🎫 Ticket simulator</h1><p class="sub">Real situations from the jobs you are applying for. Each step, pick what you would actually do. Strong techs score 90% or more.</p>'+
    '<div class="grid">'+SCEN.map((sc,i)=>{
      const best = S.tickets[sc.id];
      return '<div class="card mission '+(best>=90?'done':'')+'"><div class="tag">'+esc(sc.job)+'</div><h3>'+esc(sc.title)+'</h3><p>'+esc(sc.role)+' · '+sc.steps.length+' decisions</p>'+
        '<p class="small">'+(best===undefined?'Not played yet':'Best score: '+best+'%')+'</p><div><button class="primary" data-t="'+i+'">'+(best===undefined?'Play':'Play again')+'</button></div></div>';
    }).join('')+'</div>';
  view.querySelectorAll('[data-t]').forEach(b=>b.onclick=()=>playTicket(+b.dataset.t, null));
}
function playTicket(i, mission){
  current = 'tickets'; header();
  ticketStep({i, step:0, score:0, mission});
}
function ticketStep(st){
  const sc = SCEN[st.i];
  if(st.step >= sc.steps.length) return ticketEnd(st);
  const step = sc.steps[st.step];
  const order = shuffle(step.c.map((c,k)=>k));
  const top = Math.max(...step.c.map(c=>c[1]));
  view.innerHTML = '<h1>🎫 '+esc(sc.title)+'</h1><p class="sub">Your role: '+esc(sc.role)+'.</p>'+
    '<div class="card"><div class="progress"><span>Decision '+(st.step+1)+' of '+sc.steps.length+'</span><span>'+st.score+' points</span></div>'+
    '<div class="q">'+step.s+'</div><div class="opts">'+order.map(k=>'<button class="opt" data-k="'+k+'">'+step.c[k][0]+'</button>').join('')+'</div><div id="after"></div></div>';
  view.querySelectorAll('.opt').forEach(b=>b.onclick=()=>{
    const k = +b.dataset.k, pts = step.c[k][1];
    st.score += pts;
    view.querySelectorAll('.opt').forEach(x=>{ x.disabled = true; if(step.c[+x.dataset.k][1]===top && +x.dataset.k!==k) x.classList.add('best'); });
    b.classList.add(pts>=8?'right':pts>=4?'mid':'wrong');
    $('#after').innerHTML = '<div class="explain">'+(pts>=8?'✅ ':pts>=4?'🟡 ':'❌ ')+'<b>+'+pts+' of '+top+'.</b> '+step.c[k][2]+
      (pts<top?'<br><span class="small">Best move: '+step.c.find(c=>c[1]===top)[0]+'</span>':'')+'</div>'+
      '<div class="row" style="margin-top:12px"><button class="primary" id="next">'+(st.step+1<sc.steps.length?'Next decision':'See result')+'</button></div>';
    $('#next').onclick=()=>{ st.step++; ticketStep(st); };
    $('#next').focus();
  });
}
function ticketEnd(st){
  const sc = SCEN[st.i];
  const pct = Math.round(st.score / (sc.steps.length*10) * 100);
  const prev = S.tickets[sc.id];
  S.tickets[sc.id] = Math.max(prev||0, pct);
  addXP(Math.round(pct/4), 'Ticket closed');
  if(st.mission) completeMission(st.mission);
  const verdict = pct>=90 ? 'Ticket handled like a pro. This is exactly the thinking interviewers listen for.'
    : pct>=70 ? 'Solid work. Re-read the feedback on the steps where you lost points, then play it again.'
    : 'Good practice. Play it again tomorrow; the order of the choices changes each time.';
  view.innerHTML = '<h1>🎫 Ticket closed</h1><div class="card"><p class="q">'+pct+'%</p><p>'+verdict+'</p>'+
    '<p class="small">Interview tip: you can retell this scenario as a "how would you handle..." answer.</p>'+
    '<div class="row"><button class="primary" id="nextT">Next scenario</button><button id="again">Play again</button><button id="home">Back to Today</button></div></div>';
  $('#nextT').onclick=()=>playTicket((st.i+1)%SCEN.length, null);
  $('#again').onclick=()=>playTicket(st.i, null);
  $('#home').onclick=()=>go('today');
}

/* ---------- Review ---------- */
/* Review orbits: your flashcards as satellites around a planet. The closer the orbit, the sooner the card is due;
   the inner ring is due now. The counts are written out beside the picture, so nothing depends on seeing it.
   The rings turn very slowly, only while you're active, and not at all in Calm mode. */
function reviewOrbits(){
  const seen = CARDS.map((c, i)=>S.cards[cardId(i)]).filter(c=>c && c.due);
  if(!seen.length) return '';
  const t0 = new Date(dayStr()+'T12:00:00').getTime(), days = c=>Math.round((new Date(c.due+'T12:00:00').getTime() - t0) / 864e5);
  const rings = [['due now', d=>d <= 0, 'var(--warn)'], ['in 1–3 days', d=>d >= 1 && d <= 3, 'var(--accent)'], ['in 4–14 days', d=>d >= 4 && d <= 14, 'var(--accent2)'], ['in 15+ days', d=>d >= 15, 'var(--muted)']];
  const counts = rings.map(r=>seen.filter(c=>r[1](days(c))).length);
  const R = [62, 96, 128, 158];
  const sats = rings.map((r, k)=>{ const n = Math.min(counts[k], 40), off = (k * 47) % 360;
    return '<g class="orb o'+k+'">'+'<circle cx="170" cy="170" r="'+R[k]+'" class="orb-ring"/>'+
      Array.from({length:n}, (_, i)=>{ const a = (off + i * 360 / Math.max(n, 1)) * Math.PI / 180;
        return '<circle cx="'+(170 + R[k] * Math.cos(a)).toFixed(1)+'" cy="'+(170 + R[k] * Math.sin(a)).toFixed(1)+'" r="'+(k ? 3 : 4.2)+'" fill="'+r[2]+'"/>'; }).join('')+'</g>'; }).join('');
  return '<div class="card orbits"><svg viewBox="0 0 340 340" aria-hidden="true" focusable="false"><circle cx="170" cy="170" r="30" class="orb-planet"/>'+sats+'</svg>'+
    '<div><h3 style="margin-top:0">🛰 Review orbits</h3><p class="small">Each satellite is a flashcard you have studied. The closer it orbits, the sooner it\'s due.</p><ul class="clean">'+
    rings.map((r, k)=>'<li><span class="dot" style="background:'+r[2]+'"></span> '+counts[k]+' card'+(counts[k] === 1 ? '' : 's')+' '+r[0]+'</li>').join('')+'</ul></div></div>';
}
function vReview(){
  const due = CARDS.map((c,i)=>i).filter(i=>S.cards[cardId(i)] && cardDue(i));
  importOldMisses();
  const open = journal().filter(isOpen).length, jdue = journal().filter(isDue).length;
  const weak = IV.map((q,i)=>i).filter(i=>S.iv['i'+i]===1);
  const fq = fadingQuiz();
  view.innerHTML = '<h1>Review</h1><p class="sub">This is where learning sticks. Come here whenever something is due.</p>'+reviewOrbits()+'<div class="grid">'+
    '<div class="card mission"><h3>🃏 Due flashcards</h3><p>'+due.length+' card'+(due.length===1?'':'s')+' due today.</p><div><button class="primary" id="rc" '+(due.length?'':'disabled')+'>Review cards</button></div></div>'+
    '<div class="card mission"><h3>🔁 Fading quiz questions</h3><p>'+fq.length+' question'+(fq.length===1?'':'s')+' you answered right over '+QUIZ_FADE+' days ago. Answer again to keep them counted.</p><div><button class="primary" id="rf" '+(fq.length?'':'disabled')+'>Review '+Math.min(fq.length,10)+'</button></div></div>'+
    '<div class="card mission"><h3>📓 Mistake journal</h3><p>'+open+' open mistake'+(open===1?'':'s')+', '+jdue+' due for a retry today.</p><div class="row"><button class="primary" id="rq" '+(jdue?'':'disabled')+'>Retry due</button><button id="rj">Open journal</button></div></div>'+
    '<div class="card mission"><h3>🎤 Weak interview answers</h3><p>'+weak.length+' marked "Need work."</p><div><button class="primary" id="ri" '+(weak.length?'':'disabled')+'>Practice one</button></div></div>'+
    '<div class="card mission"><h3>🔤 Acronyms</h3><p>The Security+ acronym list as a short game. Practice score: '+skillScore(ACR_SKILL)+' / 100.</p><div><button class="primary" id="ra">Play a round</button></div></div></div>';
  $('#ra').onclick = ()=>go('acronyms');
  if(due.length) $('#rc').onclick=()=>startCards(null, 20, null, due);
  if(fq.length) $('#rf').onclick=()=>startQuiz(null, 10, null, fq);
  if(jdue) $('#rq').onclick = retryMistakes;
  $('#rj').onclick = vJournal;
  if(weak.length) $('#ri').onclick=()=>startIV(weak[0], null);
}

/* ---------- Acronyms (Review → Acronyms) ----------
   Three modes over the deck in acronyms.js. No timer, nothing shakes or flashes: on an answer the letters unfold
   into their words in about 200 ms (instant in calm mode). Answers score into the "Acronyms" skill; a revealed
   answer scores nothing either way. */
const ACR_SKILL = 'quiz:sec:Acronyms', ACR_ROUND = 10;
const ACR_MODES = [['words','Spell it out','See the letters, type the words.'], ['letters','Name it','See the words, type the acronym.'],
  ['fit','Which one fits?','Read what it does, pick the acronym from lookalikes.']];
let ACR = null;
let acrMode = 'words', acrDeck = '801', acrLearn = true;
/* a new round: learn cards first (unless switched off), then the quiz on the same acronyms in a new order */
function acrStart(mode){
  const list = acrRound(acrPool(), ACR_ROUND);
  if(acrLearn){ ACR = {mode, list, i:0, res:[], learn:true}; acrLearnShow(); }
  else { ACR = {mode, list:shuffle(list), i:0, res:[]}; acrShow(); }
}
function acrPool(){ return ACRONYMS.filter(e=>acrDeck === 'all' || e.src === '801'); }
/* words as tiles; a word whose first letter is the acronym's next letter is lit, small words like "and" stay quiet.
   A capital inside a word can supply the next letter too (DomainKeys gives D and K). */
function acrWordTiles(e){
  const want = [...e.a.toLowerCase().replace(/[^a-z0-9]/g, '')]; let n = 0, t = 0;
  return e.w.split(/\s+/).map(w=>{
    if(want[n] !== w[0].toLowerCase()) return '<span class="acr-tile minor" style="--i:'+(t++)+'"><span>'+esc(w[0])+'</span><span class="rest">'+esc(w.slice(1))+'</span></span>';
    n++; let rest = '';
    for(const c of w.slice(1)){ if(/[A-Z]/.test(c) && want[n] === c.toLowerCase()){ n++; rest += '<b>'+esc(c)+'</b>'; } else rest += esc(c); }
    return '<span class="acr-tile" style="--i:'+(t++)+'"><b>'+esc(w[0])+'</b><span class="rest">'+rest+'</span></span>';
  }).join('');
}
function acrLetterTiles(e){ return [...e.a].map(c=>/[a-z0-9+]/i.test(c) ? '<span class="acr-tile"><b>'+esc(c)+'</b></span>' : '<span class="small" aria-hidden="true">'+esc(c)+'</span>').join(''); }
function vAcronyms(){
  ACR = null;
  const n801 = ACRONYMS.filter(e=>e.src === '801').length;
  view.innerHTML = '<h1>Acronyms</h1><p class="sub">Every acronym on the Security+ (SY0-801) list, as a short game. '+ACR_ROUND+' per round, no timer.</p>'+
    '<div class="acr-modes" role="group" aria-label="Game mode">'+ACR_MODES.map(([k,t,d])=>'<button data-mode="'+k+'" aria-pressed="'+(k===acrMode)+'"><b>'+t+'</b><span>'+d+'</span></button>').join('')+'</div>'+
    '<div class="card"><fieldset style="border:none;margin:0 0 12px;padding:0"><legend style="font-weight:700;margin-bottom:6px">Which acronyms</legend>'+
    '<label style="margin-right:18px"><input type="radio" name="acrdeck" value="801"'+(acrDeck==='801'?' checked':'')+'> Exam list ('+n801+')</label>'+
    '<label><input type="radio" name="acrdeck" value="all"'+(acrDeck==='all'?' checked':'')+'> Exam list plus the extras the lessons use ('+ACRONYMS.length+')</label></fieldset>'+
    '<label class="acr-learnsw"><input type="checkbox" id="acrLearn"'+(acrLearn?' checked':'')+'> <span><b>Learn these first</b> <span class="small">Read this round\'s '+ACR_ROUND+' acronyms as cards, lookalikes side by side, then take the quiz on them.</span></span></label>'+
    '<div class="row"><button class="primary" id="acrGo">Start a round</button><span class="small">Practice score: '+skillScore(ACR_SKILL)+' / 100</span></div></div>';
  view.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>{ acrMode = b.dataset.mode;
    view.querySelectorAll('[data-mode]').forEach(x=>x.setAttribute('aria-pressed', String(x === b))); });
  view.querySelectorAll('[name=acrdeck]').forEach(r=>r.onchange=()=>{ acrDeck = r.value; });
  $('#acrLearn').onchange = ev=>{ acrLearn = ev.target.checked; };
  $('#acrGo').onclick = ()=>acrStart(acrMode);
}
/* Learn first: one card per acronym (letters unfold into words, then what it does and its lookalikes). Nothing is
   scored or saved here; the quiz that follows scores as usual. */
function acrLearnShow(){
  const e = ACR.list[ACR.i], last = ACR.i + 1 >= ACR.list.length;
  const dots = '<div class="acr-dots" aria-hidden="true">'+ACR.list.map((x,i)=>'<i class="'+(i===ACR.i ? 'now' : i<ACR.i ? 'r' : '')+'"></i>').join('')+'</div>';
  const mates = acrConfusers(e, ACR.list, 2);
  view.innerHTML = '<h1>Acronyms</h1><p class="sub">Learn first · '+(ACR.i+1)+' of '+ACR.list.length+' · then the quiz on these '+ACR.list.length+'</p>'+
    '<div class="card acr-learn">'+dots+'<div class="acr-stage" id="acrStage">'+acrWordTiles(e)+'</div>'+
    '<p class="acr-means"><b>'+esc(e.a)+'</b> = '+esc(e.w)+'</p><p class="acr-prompt">'+esc(e.d)+'</p>'+
    (mates.length ? '<div class="acr-mixup"><b>Don\'t mix up with</b><ul class="clean">'+mates.map(m=>'<li><b>'+esc(m.a)+'</b> = '+esc(m.w)+'. <span class="small">'+esc(m.d)+'</span></li>').join('')+'</ul></div>' : '')+
    '<div class="row" style="margin-top:14px">'+(ACR.i ? '<button id="acrBack">Back</button>' : '')+
    '<button class="primary" id="acrNext">'+(last ? 'Start the quiz' : 'Next')+'</button>'+(last ? '' : '<button id="acrSkip" class="quiet">Skip to the quiz</button>')+'</div></div>';
  const st = $('#acrStage');
  if(calm) st.classList.add('open'); else requestAnimationFrame(()=>requestAnimationFrame(()=>st.classList.add('open')));
  const quiz = ()=>{ ACR = {mode:ACR.mode, list:shuffle(ACR.list), i:0, res:[]}; acrShow(); };
  $('#acrNext').onclick = ()=>{ if(last) quiz(); else { ACR.i++; acrLearnShow(); } };
  if($('#acrBack')) $('#acrBack').onclick = ()=>{ ACR.i--; acrLearnShow(); };
  if($('#acrSkip')) $('#acrSkip').onclick = quiz;
  $('#acrNext').focus();
}
function acrShow(){
  const e = ACR.list[ACR.i], mode = ACR.mode;
  const dots = '<div class="acr-dots" aria-hidden="true">'+ACR.list.map((x,i)=>'<i class="'+(i<ACR.res.length ? (ACR.res[i] ? 'r' : 'w') : i===ACR.i ? 'now' : '')+'"></i>').join('')+'</div>';
  const prompt = mode === 'words' ? 'What do these letters stand for?' : mode === 'letters' ? 'Which acronym is this?' : 'Which acronym fits?';
  const stage = mode === 'words' ? '<div class="acr-stage" id="acrStage" aria-label="'+esc(e.a)+'">'+acrLetterTiles(e)+'</div>'
    : mode === 'letters' ? '<div class="acr-stage open words" id="acrStage">'+acrWordTiles(e)+'</div>'
    : '<p class="acr-prompt">"'+esc(e.d)+'"</p><div class="acr-stage" id="acrStage"></div>';
  let opts = [];
  const input = mode === 'fit'
    ? (opts = shuffle([e, ...acrLookalikes(e, 3)]), '<div class="opts">'+opts.map((o,k)=>'<button class="opt" data-k="'+k+'">'+esc(o.a)+'</button>').join('')+'</div>')
    : '<div class="row"><input id="acrIn" class="typed" autocomplete="off" spellcheck="false" autocapitalize="off" aria-label="'+(mode==='words' ? 'The words for '+esc(e.a) : 'The acronym')+'" placeholder="'+(mode==='words' ? 'Type the words, then Enter' : 'Type the acronym, then Enter')+'">'+
      '<button class="primary" id="acrChk">Check</button><button id="acrShow" class="quiet">Show answer</button></div>';
  view.innerHTML = '<h1>Acronyms</h1><p class="sub">'+ACR_MODES.find(m=>m[0]===mode)[1]+' · '+(ACR.i+1)+' of '+ACR.list.length+(ACR.retry ? ' · retrying your misses, not scored' : '')+'</p>'+
    '<div class="card">'+dots+'<p class="q" style="text-align:center">'+prompt+'</p>'+stage+input+'<div id="after"></div></div>';
  let done = false;
  const finish = (ok, revealed, note)=>{
    if(done) return; done = true;
    ACR.res.push(ok);
    ['#acrChk', '#acrShow'].forEach(s=>{ const b = $(s); if(b) b.disabled = true; });
    if(!revealed && !ACR.retry){ recordSkill(ACR_SKILL, ok, true); if(ok) addXP(5); }
    const st = $('#acrStage');
    st.className = 'acr-stage'+(ok ? ' ok' : ''); st.innerHTML = acrWordTiles(e); st.removeAttribute('aria-label');
    if(calm) st.classList.add('open'); else requestAnimationFrame(()=>requestAnimationFrame(()=>st.classList.add('open')));
    const last = ACR.i + 1 >= ACR.list.length;
    $('#after').innerHTML = '<div class="explain">'+(revealed ? 'Shown, no score either way. ' : ACR.retry ? (ok ? '✅ <b>Got it this time.</b> ' : '❌ <b>Still tricky.</b> ') : ok ? '✅ <b>Correct.</b> ' : '❌ <b>Not quite.</b> ')+
      '<b>'+esc(e.a)+'</b> = '+esc(e.w)+'. '+(note || '')+esc(e.d)+'</div>'+
      '<div class="row" style="margin-top:12px"><button class="primary" id="acrNext">'+(last ? 'See the round' : 'Next')+'</button></div>';
    $('#acrNext').onclick = ()=>{ ACR.i++; if(ACR.i >= ACR.list.length) acrEnd(); else acrShow(); };
    $('#acrNext').focus();
  };
  if(mode === 'fit'){
    view.querySelectorAll('.opt').forEach(b=>b.onclick=()=>{
      if(done) return;
      const pick = opts[+b.dataset.k], ok = pick === e;
      view.querySelectorAll('.opt').forEach(x=>{ x.disabled = true; if(opts[+x.dataset.k] === e) x.classList.add('right'); });
      if(!ok) b.classList.add('wrong');
      finish(ok, false, ok ? '' : 'You picked '+esc(pick.a)+' = '+esc(pick.w)+'. ');
    });
    view.querySelector('.opt').focus();
    return;
  }
  const inp = $('#acrIn');
  const check = ()=>{
    if(done) return;
    const v = inp.value.trim();
    if(!v){ toast('Type an answer first'); inp.focus(); return; }
    inp.readOnly = true;
    if(mode === 'letters'){ const ok = acrMatchLetters(e, v); inp.classList.add(ok ? 'ok' : 'no'); finish(ok, false); return; }
    const m = acrMatch(e, v);
    inp.classList.add(m.ok ? 'ok' : 'no');
    finish(m.ok, false, m.ok && m.typo ? 'One small typo forgiven. ' : m.ok && !m.exact ? 'Also accepted: "'+esc(m.form)+'". ' : '');
  };
  $('#acrChk').onclick = check;
  inp.onkeydown = ev=>{ if(ev.key === 'Enter'){ ev.preventDefault(); check(); } };
  $('#acrShow').onclick = ()=>{ if(done) return; inp.readOnly = true; finish(false, true); };
  inp.focus();
}
function acrEnd(){
  sessionFlag('sAcr');
  const right = ACR.res.filter(Boolean).length, missed = ACR.list.filter((e,i)=>!ACR.res[i]);
  view.innerHTML = '<h1>Acronyms</h1><p class="sub">'+(ACR.retry ? 'Retry done (not scored).' : 'Round done.')+'</p><div class="card">'+
    '<p class="q">'+right+' of '+ACR.list.length+' right'+(ACR.retry ? ' on the retry' : '')+'.</p><p class="small">Practice score for acronyms: '+skillScore(ACR_SKILL)+' / 100. It counts as strong once it stays high on more than one day.</p>'+
    (missed.length ? '<h3>Go over these</h3><ul>'+missed.map(e=>'<li><b>'+esc(e.a)+'</b> = '+esc(e.w)+'. <span class="small">'+esc(e.d)+'</span></li>').join('')+'</ul>' : '<p>Nothing missed this round.</p>')+
    '<div class="row" style="margin-top:12px">'+(missed.length ? '<button class="primary" id="acrRetry">Try your misses again</button><button id="acrAgain">Another round</button>' : '<button class="primary" id="acrAgain">Another round</button>')+'<button id="acrHome">Back to Today</button><button id="acrMenu" class="quiet">Change mode</button></div>'+sessionRow()+'</div>';
  say(right+' of '+ACR.list.length+' right.');
  $('#acrHome').onclick = ()=>go('today');
  $('#acrAgain').onclick = ()=>acrStart(ACR.mode);
  if($('#acrRetry')) $('#acrRetry').onclick = ()=>{ ACR = {mode:ACR.mode, list:shuffle(missed), i:0, res:[], retry:true}; acrShow(); };
  $('#acrMenu').onclick = vAcronyms;
  if(!sessionWire()) ($('#acrRetry') || $('#acrAgain')).focus();
}

/* ---------- Progress ---------- */
function vProgress(){
  const {r} = rankOf(S.xp);
  const learned = CARDS.filter((c,i)=>cardStatus(i)==='retained').length;
  const quizKept = QUIZ.filter((q,i)=>quizStatus(i)==='retained').length;
  const days = Object.keys(S.days).filter(d=>isFullDay(S.days[d])).length;
  view.innerHTML = '<h1>Progress</h1><div class="grid">'+
    '<div class="card"><h3 style="margin-top:0">Your numbers</h3><p>⭐ '+S.xp+' XP<br>🔥 Best streak: '+(S.best||0)+' days<br>📅 Full days (missions + reviews): '+days+'<br>🃏 Cards retained (proven, reviews on time): '+learned+' of '+CARDS.length+'<br>✅ Quiz questions retained (latest answer right, within 30 days): '+quizKept+' of '+QUIZ.length+'<br>🐧 Terminal commands solved: '+Object.keys(S.term).length+' of '+TERM.length+'<br>🎤 Interview questions practiced: '+Object.keys(S.iv).length+' of '+IV.length+'<br>🎫 Ticket scenarios played: '+Object.keys(S.tickets||{}).length+' of '+SCEN.length+'<br>🗄️ SQL challenges solved: '+Object.keys(S.sql||{}).length+' of '+SQLT.length+
    '<br>∞ Generated problems: '+Object.values(S.gen||{}).reduce((a,g)=>a+g.right,0)+' right of '+Object.values(S.gen||{}).reduce((a,g)=>a+g.total,0)+'</p></div>'+
    '<div class="card ladder"><h3 style="margin-top:0">Rank ladder</h3>'+RANKS.map(x=>'<div class="'+(x[1]===r[1]?'me':'')+'"><span>'+x[1]+'</span><span>'+x[0]+' XP</span></div>').join('')+'</div></div>'+
    '<h2>Track practice scores</h2><div class="card">'+TRACKS.map(t=>{const m1=mastery(t.id,1), m2=mastery(t.id,2); return '<div style="margin:10px 0">'+t.icon+' '+t.name+' <span class="small">L1 '+m1+'% · L2 '+m2+'%</span><div class="meter"><i style="width:'+m1+'%"></i></div><div class="meter"><i style="width:'+m2+'%;background:var(--accent)"></i></div>'+statsLine([1,2].map(n=>levelStats(t.id,n)).reduce((a,b)=>{ for(const k in a) a[k]+=b[k]; return a; }))+'</div>';}).join('')+'</div>'+
    '<h2>Backup</h2><div class="card"><p class="small">Back up, restore, or move progress between your PC and phone in <b>How to use → Backup</b>. Last backup: <b>'+esc(S.lastBackup || 'never')+'</b>.</p><div class="row"><button class="primary" id="toBackup">Open Backup</button></div></div>';
  $('#toBackup').onclick = ()=>go('backup');
}

/* ===================== SYNC FILE: progress shared through a file in a cloud folder =====================
   Chrome and Edge only (they can keep a file you picked and write to it again; Safari can't). You pick a file in a
   folder OneDrive (or any cloud service) keeps on both computers. SkillQuest writes your progress to it a few seconds
   after each save and when you leave the page, and merges the file in when you open SkillQuest or come back to it.
   Safety:
   - Every write is file + this device merged (mergeProgress, the same order-independent merge as "Merge a backup"),
     so one computer never overwrites the other's progress, and it writes only when something changed.
   - A file that isn't a readable SkillQuest backup is never written over.
   - The file is merged into this device's progress only on Today, the Backup page or at startup, never in the middle
     of a quiz or exam, where code may still hold parts of the old progress.
   - Nothing about sync is stored in progress itself: the picked file lives in this browser's IndexedDB.
   - Reset everything turns sync off on this computer first; otherwise the other computer's progress would come back. */
var SYNC = {h:null, name:'', state:'off', at:null, err:'', busy:false, t:0};
const syncSupported = ()=>!PHONE && typeof showSaveFilePicker === 'function' && typeof showOpenFilePicker === 'function' && typeof indexedDB !== 'undefined';
function syncDB(){ return new Promise((ok, no)=>{ const q = indexedDB.open('skillquest-sync', 1);
  q.onupgradeneeded = ()=>q.result.createObjectStore('h'); q.onsuccess = ()=>ok(q.result); q.onerror = ()=>no(q.error); }); }
async function syncKeep(h){ const db = await syncDB();
  await new Promise((ok, no)=>{ const tx = db.transaction('h', 'readwrite'), st = tx.objectStore('h'); if(h) st.put(h, 'file'); else st.delete('file');
    tx.oncomplete = ok; tx.onerror = ()=>no(tx.error); }); db.close(); }
async function syncKept(){ const db = await syncDB();
  const h = await new Promise(ok=>{ const r = db.transaction('h').objectStore('h').get('file'); r.onsuccess = ()=>ok(r.result || null); r.onerror = ()=>ok(null); });
  db.close(); return h; }
/* ask = may show the browser's permission prompt (only from a click) */
async function syncPerm(h, ask){ const o = {mode:'readwrite'};
  try{ if(await h.queryPermission(o) === 'granted') return true; if(ask && await h.requestPermission(o) === 'granted') return true; }catch(e){}
  return false; }
/* pull = also merge the file into this device's progress. Answers 'ok', 'pulled' (progress here changed), 'paused'
   (no permission yet), 'bad' (not a SkillQuest file; left alone), 'error', or 'off'. */
async function syncRun(o){
  o = o || {};
  if(!SYNC.h) return 'off';
  if(SYNC.busy) return SYNC.state;
  SYNC.busy = true; clearTimeout(SYNC.t);
  try{
    if(!await syncPerm(SYNC.h, o.ask)) return SYNC.state = 'paused';
    const txt = await (await SYNC.h.getFile()).text();
    let b = null;
    if(txt.trim()){ try{ b = sanitizeBackup(JSON.parse(txt)); }catch(e){} if(!b) return SYNC.state = 'bad'; }
    let pulled = false;
    if(b && o.pull && !saveBlocked){ const m = mergeProgress(S, b); if(stableStr(m) !== stableStr(S)){ S = m; pulled = true; save(); } }
    const out = JSON.stringify(b && !pulled ? mergeProgress(S, b) : S);
    /* write only when the file would really change (compared after the same cleaning a read does), so an idle
       computer doesn't keep re-uploading the file */
    let same = false; if(b){ try{ same = syncSig(sanitizeBackup(JSON.parse(out))) === syncSig(b); }catch(e){} }
    if(!same && out !== txt){ const w = await SYNC.h.createWritable(); await w.write(out); await w.close(); }
    SYNC.state = 'on'; SYNC.at = new Date(); SYNC.err = '';
    return pulled ? 'pulled' : 'ok';
  }catch(e){ SYNC.err = String(e && e.message || e).slice(0, 120); return SYNC.state = 'error'; }
  finally{ SYNC.busy = false; }
}
/* compare progress ignoring empty sections (a merge adds empty ones, such as qfirst:{}) */
const syncSig = o=>stableStr(Object.fromEntries(Object.entries(o).filter(([k, v])=>!(v && typeof v === 'object' && !Object.keys(v).length))));
function syncSoon(){ if(!SYNC || !SYNC.h || SYNC.state === 'paused' || SYNC.state === 'bad') return; clearTimeout(SYNC.t); SYNC.t = setTimeout(()=>syncRun(), 4000); }
/* where merging the file in is safe: Today's main page or the Backup page, with no exam running */
const syncSafeView = ()=>!EX && (!!view.querySelector('.launch, .mclock') || (current === 'backup' && !!$('#syncBox')));
function syncRedraw(){ header(); if(current === 'backup' && $('#syncBox')) vBackup(); else if(view.querySelector('.launch, .mclock')) vToday(); }
async function syncPull(ask){ const r = await syncRun({pull:true, ask}); if(r === 'pulled' || r === 'paused') syncRedraw(); return r; }
async function syncUse(h){
  SYNC.h = h; SYNC.name = h.name || 'sync file'; SYNC.state = 'on';
  try{ await syncKeep(h); }catch(e){}
  const r = await syncPull(true);
  toast({ok:'Sync is on: progress is saved to '+SYNC.name+'.', pulled:'Sync is on, and the progress in '+SYNC.name+' was merged in.',
    paused:'Almost there: click Resume sync and allow access to the file.', bad:'That file isn\'t a SkillQuest sync file, so nothing was written to it. Pick another file.',
    error:'Sync failed: '+SYNC.err}[r] || 'Sync is on.');
  if(current === 'backup') vBackup();
}
async function syncStop(){ clearTimeout(SYNC.t); SYNC.h = null; SYNC.name = ''; SYNC.state = 'off'; try{ await syncKeep(null); }catch(e){} }
const SYNC_TYPES = [{description:'SkillQuest sync file', accept:{'application/json':['.json']}}];
function syncPanel(){
  if(!syncSupported()) return '<p class="small">This browser can\'t sync to a file. Open SkillQuest in Chrome or Edge to use automatic sync.</p>';
  const how = '<p class="small">Pick a file in a folder that OneDrive (or another cloud service) keeps in sync on both computers. SkillQuest saves your progress to it as you study, and merges in the other computer\'s progress when you open SkillQuest. Nothing is lost: it uses the same merge as <b>Merge a backup</b>. On the first computer choose <b>Create a sync file</b>; on the other, choose <b>Use an existing sync file</b> and pick the same file. Use one computer at a time for the smoothest sync.</p>';
  if(!SYNC.h) return how+'<div class="row"><button class="primary" id="syncNew">Create a sync file</button><button id="syncOpen">Use an existing sync file</button></div>';
  const when = SYNC.at ? SYNC.at.toLocaleTimeString(undefined, {hour:'numeric', minute:'2-digit'}) : '';
  const st = {on:when ? '✅ Last synced at '+esc(when)+'.' : '✅ On.', paused:'⏸ Paused: the browser needs your permission to use the file again.',
    bad:'⚠️ That file isn\'t a SkillQuest sync file, so nothing was written to it. Stop syncing and pick another file.',
    error:'⚠️ The last sync failed ('+esc(SYNC.err)+'). Is the cloud folder still there?', off:''}[SYNC.state] || '';
  return '<p>Syncing with <b>'+esc(SYNC.name)+'</b>. '+st+'</p>'+
    '<div class="row">'+(SYNC.state === 'paused' ? '<button class="primary" id="syncResume">Resume sync</button>' : '<button id="syncNow">Sync now</button>')+'<button id="syncOff" class="quiet">Stop syncing</button></div>'+
    '<p class="small">Reset everything (below) also turns sync off on this computer, so the other computer\'s progress doesn\'t come back.</p>';
}
function wireSync(){
  const on = (id, f)=>{ const b = $(id); if(b) b.onclick = f; };
  const pick = async f=>{ try{ await f(); }catch(e){ if(e && e.name !== 'AbortError') toast('Could not use that file: '+(e.message || e)); } };
  on('#syncNew', ()=>pick(async()=>syncUse(await window.showSaveFilePicker({suggestedName:'SkillQuest-sync.json', types:SYNC_TYPES}))));
  on('#syncOpen', ()=>pick(async()=>syncUse((await window.showOpenFilePicker({types:SYNC_TYPES, multiple:false}))[0])));
  on('#syncResume', async()=>{ const r = await syncPull(true); toast(r === 'paused' ? 'Still paused: allow access to the file when the browser asks.' : 'Sync resumed.'); if(current === 'backup') vBackup(); });
  on('#syncNow', async()=>{ const r = await syncPull(false); toast({ok:'Synced.', pulled:'Synced: progress from the other computer was merged in.', paused:'Paused: click Resume sync.', bad:'Not synced: that file isn\'t a SkillQuest sync file.', error:'Sync failed: '+SYNC.err}[r] || 'Synced.'); if(current === 'backup') vBackup(); });
  on('#syncOff', async()=>{ await syncStop(); toast('Sync is off on this computer. The file is left as it is.'); vBackup(); });
}
/* Today: a paused sync needs a click (browsers only show the permission prompt after one) */
function syncNote(){ return SYNC.h && SYNC.state === 'paused' ? '<div class="slim">🔄 Sync is paused until you allow the file again. <button id="syncResume">Resume sync</button></div>' : ''; }
/* start: reconnect the file picked earlier; come back to the page: merge; leave it: write now */
function syncStart(){
  if(!syncSupported()) return;
  syncKept().then(h=>{ if(!h || SYNC.h) return; SYNC.h = h; SYNC.name = h.name || 'sync file'; SYNC.state = 'on'; return syncSafeView() ? syncPull(false) : syncRun(); }).catch(()=>{});
  document.addEventListener('visibilitychange', ()=>{ if(!SYNC.h || SYNC.state === 'bad') return;
    if(document.hidden) syncRun(); else if(syncSafeView()) syncPull(false); });
}

/* ---------- Backup (How to use → Backup) ---------- */
function vBackup(){
  view.innerHTML = '<h1>Backup</h1>'+
    '<div class="card"><p class="small">Progress is saved in this browser only. A new computer, a new browser or cleared browser data starts empty, so download a backup once a week. To bring progress here from another device, use <b>Replace</b> on a device that has nothing yet, or <b>Merge</b> to combine two devices you both use. Last backup: <b>'+esc(S.lastBackup || 'never')+'</b>.</p>'+
    '<div class="row"><button class="primary" id="exp"'+(PHONE?' hidden':'')+'>Download backup file</button><button id="mrgb" title="Combine a backup file with the progress here. Nothing is lost.">Merge a backup file in</button><button id="impb" title="Throw away the progress here and use the backup instead">Replace with a backup file</button><input type="file" id="imp" accept=".json,application/json,text/plain" hidden><button id="reset">Reset everything</button>'+
    (prevSnapshot() && daysSince(prevSnapshot().at) <= UNDO_DAYS ? '<button id="undo" title="Go back to how progress was before the last merge, restore or reset">↺ Undo last '+esc(prevSnapshot().what)+' ('+esc(prevSnapshot().at)+')</button>' : '')+'</div>'+
    '<h3>Automatic sync (Chrome or Edge)</h3><div id="syncBox">'+syncPanel()+'</div>'+
    '<h3>Move progress between your PC and phone</h3>'+
    '<p class="small">Your PC and your phone each keep their own progress. To combine them: on one device tap <b>Copy backup</b>, send the text to yourself (email, OneDrive or a note), then on the other device paste it below and tap <b>Merge</b>. Merging keeps the best of both (higher scores, all missions, mistakes and exams) and never erases anything.</p>'+
    '<div class="row"><button class="primary" id="cpb">Copy backup</button></div>'+
    '<textarea id="bkText" hidden readonly style="min-height:70px;margin-top:8px" aria-label="Backup text"></textarea>'+
    '<textarea id="pasteBk" style="min-height:70px;margin-top:8px" placeholder="Paste backup text from your other device here" aria-label="Paste backup text"></textarea>'+
    '<div class="row" style="margin-top:8px"><button id="pasteMerge">Merge pasted backup</button><button id="pasteReplace" title="Throw away the progress here and use the pasted backup instead">Replace with pasted backup</button></div></div>';
  $('#exp').onclick=()=>{ downloadBackup(); vBackup(); };
  $('#cpb').onclick = copyBackupText;
  wireSync();
  const pasted = mode=>{
    const raw = $('#pasteBk').value.trim(), r = importBackup(raw, mode);
    if(r !== 'bad') replaceDone(r, (mode === 'merge' ? 'Backup merged in.' : 'Backup restored.')+evNote(), ()=>importBackup(raw, mode, true));
    else toast('That text isn\'t a complete SkillQuest backup. Copy it again on the other device and paste all of it.');
  };
  $('#pasteMerge').onclick = ()=>pasted('merge');
  $('#pasteReplace').onclick = ()=>askConfirm('Replace ALL progress on this device with the pasted backup? Use "Merge" to keep both. (You can undo it afterwards.)', 'Replace with pasted backup', ()=>pasted('replace'));
  let importMode = 'merge';
  $('#mrgb').onclick = ()=>{ importMode = 'merge'; $('#imp').click(); };
  $('#impb').onclick = ()=>askConfirm('Replace ALL progress on this device with a backup file? Use "Merge" to keep both. (You can undo it afterwards.)', 'Choose file to replace with', ()=>{ importMode = 'replace'; $('#imp').click(); });
  $('#imp').onchange = e=>{ const f = e.target.files[0]; if(!f) return; const rd = new FileReader();
    rd.onload = ()=>{
      const mode = importMode, r = importBackup(rd.result, mode);
      if(r !== 'bad') replaceDone(r, (mode === 'merge' ? 'Backup merged in.' : 'Backup restored.')+evNote(), ()=>importBackup(rd.result, mode, true));
      else toast('That file is not a SkillQuest backup');
      e.target.value = ''; };
    rd.readAsText(f); };
  $('#reset').onclick=()=>askConfirm('Erase ALL SkillQuest progress on this device?'+(SYNC.h ? ' Sync will be turned off on this computer, so the other computer\'s progress doesn\'t come back.' : '')+' You can undo it once from this page.', 'Erase everything', ()=>{
    if(SYNC.h) syncStop();
    const erase = force=>replaceProgress('reset', ()=>structuredClone(DEFAULT), force);
    replaceDone(erase(false), 'Progress erased.', ()=>erase(true)); });
  /* Undo puts back the whole snapshot, so anything done since then is lost: say so, and only offer it for UNDO_DAYS */
  const un = $('#undo'); if(un) un.onclick = ()=>askConfirm('Go back to your progress from before the last '+prevSnapshot().what+' ('+prevSnapshot().at+')? Everything you did since then on this device will be lost.', 'Undo the '+prevSnapshot().what, ()=>{ undoLast(); vBackup(); });
}
/* Bring a backup in: clean it, then merge or replace through replaceProgress (undo copy first, kept only if it saves).
   'bad' = not a usable backup; otherwise replaceProgress's answer. */
function importBackup(raw, mode, force){
  let b = null;
  try{ b = sanitizeBackup(JSON.parse(raw)); }catch(e){}
  if(!b) return 'bad';
  return replaceProgress(mode === 'merge' ? 'merge' : 'restore',
    ()=>mode === 'merge' ? mergeProgress(S, b) : recountStreak(migrateQuiz(migrateTerm(Object.assign(structuredClone(DEFAULT), b)))), force);
}

/* ---------- Guide ---------- */
function vGuide(){
  view.innerHTML = '<h1>How to use SkillQuest</h1><div class="card"><ol>'+
    '<li><b>Every day (25 to 35 minutes):</b> open Today and follow <b>Next up</b>: 3 short lessons, then one mixed practice set (4 exercises from each lesson plus a couple from older skills, shuffled), one ticket or interview rep, then your due reviews (clear them, or do 20). That full loop keeps your 🔥 streak. Lessons are picked for your path (cloud security + red team, foundations first) plus one slipping skill, and come back when a skill drops.</li>'+
    '<li><b>Why it feels harder than rereading:</b> what you can pull out of your own head is what you keep. So each lesson ends with you explaining it out loud with the lesson closed, then comparing with a model answer. A lesson that comes back first asks what you remember. Each lesson links to related ones and asks how they connect before showing why. And practice is mixed, with no labels, so you have to work out what each question needs. Mixed sets score lower while you do them and stick better afterward. A smooth, easy session usually means less was stored, so a hard one is a good sign.</li>'+
    '<li><b>Type your answers.</b> Short-answer questions ask you to type from memory. That is harder than picking, and that is why it works. After a correct answer, say honestly whether you were sure or guessed: guesses barely count toward the practice score.</li>'+
    '<li><b>Mistake journal (Review tab):</b> every miss is saved with the right answer. Tag why you missed it, and retry what is due each day. A mistake clears only after you get it right on two different days.</li>'+
    '<li><b>Labs (Hands-on):</b> real break-and-fix problems in your WSL Ubuntu. Do one or two a week; they are your best interview stories.</li>'+
    '<li><b>Exams (Job prep):</b> timed Security+ and Network+ practice by official domain. Use it weekly to see which domain is weakest; a high score shows practice on these questions, not exam readiness, so pair it with a second source of practice exams.</li>'+
    '<li><b>Watch Study → Skills.</b> Every skill has a practice score that fades if you don\'t practice, so skills come back for review before you forget them. Aim to get every skill to "Strong" (85%+).</li>'+
    '<li><b>Then one real lab</b> from the list on the Today tab (TryHackMe, Bandit, SQLBolt or Microsoft Learn).</li>'+
    '<li><b>Browse (Study → Tracks):</b> search every card in a track, filter by topic, copy a command, then study just those cards. The Linux track has the full Bandit toolkit plus a Bandit study guide. Keys in flashcards: Space flips, 1 = Again, 2 = Got it. At most '+NEW_PER_DAY+' new cards a day.</li>'+
    '<li><b>Honest numbers:</b> track % counts only what is retained right now. A card stops counting if its review is badly overdue, and a question stops counting if you miss it again. Expect it to go down sometimes; that is it telling you what to review.</li>'+
    '<li><b>Check the Review tab</b> whenever cards are due. Spaced review is what moves things into long-term memory.</li>'+
    '<li><b>Before any interview:</b> do every question in the Job prep → Interview for that job type, out loud, with the timer.</li>'+
    '<li><b>Fridays:</b> go to Progress and download a backup.</li></ol>'+
    '<p><b>Scoring:</b> quiz +10, flashcard +5, terminal and SQL +15 (+8 with a hint, 0 once the answer is shown), interview rep +10 to +25, full day (learn, practice, apply + reviews) +50.</p>'+
    '<p><b>Levels:</b> Levels 1 (Foundations) and 2 (Job-ready) are ready now. Levels 3 and 4 (Mid-level, Senior) come in a later phase.</p>'+
    '<p><b>Look and feel:</b> six looks, all in the same deep-space style: frosted glass over a slow starfield, titles that decode as each screen opens, and a world of their own in the sky. Warp has a ringed giant, Future an ocean planet, Aurora a nebula world, Solar a star, Glacier an ice moon and Jade a gold-ringed world. Calm mode (under Aa) stops all of it.</p>'+
    '<p class="small">Your progress stays on this computer. When you are online, the fonts load from Google Fonts; offline, it uses your built-in coding font.</p></div>';
}

/* ===================== THEME + EFFECTS + START ===================== */
/* Looks: six palettes that share one futuristic glass style (html.glass); warp adds the hacker effects (html.hack).
   The ◐ button cycles through them; Aa → Look has all of them. */
/* [id, family, swatch, swatch, hack?]. The old terminal looks (matrix, cyber, amber) were retired on 2026-11-12;
   a saved choice of one of them opens warp, the new hacker look. */
/* Every look is a warp look (stars, decoding titles, scan-in cards) in its own colors, with its own world in the sky. */
const LOOKS = [['warp','glass','#3ee8ff','#b77bff','hack'],
  ['future','glass','#93a8ff','#5fe3cf','hack'], ['aurora','glass','#c6a2ff','#ffa6dc','hack'], ['solar','glass','#ffb27a','#ffd86e','hack'],
  ['glacier','glass','#7fd6ff','#a8f5dc','hack'], ['jade','glass','#6cf0b4','#f2cf7c','hack']];
const THEMES = LOOKS.map(l=>l[0]);
const lookFamily = t=>(LOOKS.find(l=>l[0]===t) || LOOKS[0])[1];
function pref(k, d){ try{ const v = localStorage.getItem(k); return v===null ? d : v; }catch(e){ return d; } }
function setPref(k, v){ try{ localStorage.setItem(k, v); }catch(e){} }
/* Display settings (per device, outside saved progress): text size, an easier-to-read font, and a calm screen.
   Calm is on when the OS asks for reduced motion or when it's ticked here. */
const osCalm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const TEXT_SIZES = ['1', '1.15', '1.3'];
let calm = osCalm || pref('skillquest-calm', 'off') === 'on';
function applyDisplay(){
  const ts = TEXT_SIZES.includes(pref('skillquest-ts', '1')) ? pref('skillquest-ts', '1') : '1';
  document.documentElement.style.setProperty('--ts', ts);
  document.documentElement.classList.toggle('readable', pref('skillquest-readable', 'off') === 'on');
  calm = osCalm || pref('skillquest-calm', 'off') === 'on';
  document.documentElement.classList.toggle('calm', calm);
}
applyDisplay();
const RETIRED_LOOKS = ['matrix','cyber','amber'];
function applyTheme(t){
  if(RETIRED_LOOKS.includes(t)) t = 'warp';
  if(!THEMES.includes(t)) t = 'future';
  const look = LOOKS.find(l=>l[0]===t);
  document.documentElement.dataset.theme = t;
  document.documentElement.classList.toggle('glass', lookFamily(t) === 'glass');
  document.documentElement.classList.toggle('hack', look[4] === 'hack');
  $('#themeName').textContent = t;
  document.querySelectorAll('input[name=look]').forEach(r=>{ r.checked = r.value === t; });
}
applyTheme(pref('skillquest-theme','future'));
/* PowerShell line on Linux cards: shown unless turned off */
function psOn(){ return pref('skillquest-ps','on') !== 'off'; }
function applyPs(){ document.documentElement.classList.toggle('nops', !psOn()); }
applyPs();
$('#theme').onclick=()=>{
  const cur = document.documentElement.dataset.theme, fam = THEMES.filter(x=>lookFamily(x) === lookFamily(cur));
  const t = fam[(fam.indexOf(cur)+1) % fam.length];
  applyTheme(t); setPref('skillquest-theme', t); toast('Color mode: '+t);
};


/* ===================== SOUND (optional, off by default) =====================
   A soft low hum, plus short tones for right answers, misses and screen jumps, all made in the browser (no audio
   files). Off unless ticked under Aa; silent in Calm mode; suspended while idle or when the tab is hidden, so it
   uses nothing in the background. var (not let) on purpose: go() can run before this block on first load. */
var SND = {ctx:null, hum:false};
function soundOn(){ return pref('skillquest-sound', 'off') === 'on' && !calm; }
function applySound(){
  const want = soundOn() && !document.hidden && !document.documentElement.classList.contains('idle');
  if(!want){ if(SND.ctx && SND.ctx.state === 'running') SND.ctx.suspend(); return; }
  if(!SND.ctx){ const AC = window.AudioContext || window.webkitAudioContext; if(!AC) return; SND.ctx = new AC(); }
  const c = SND.ctx;
  if(!SND.hum){ SND.hum = true;
    const g = c.createGain(), f = c.createBiquadFilter(); g.gain.value = 0.02; f.type = 'lowpass'; f.frequency.value = 300;
    f.connect(g); g.connect(c.destination);
    [55, 82.6, 110.4].forEach((hz, i)=>{ const o = c.createOscillator(); o.type = i ? 'sine' : 'triangle'; o.frequency.value = hz; o.connect(f); o.start(); }); }
  if(c.state !== 'running') c.resume().catch(()=>{});
}
function blip(kind){
  if(!SND || !SND.ctx || SND.ctx.state !== 'running' || !soundOn()) return;
  const c = SND.ctx, t = c.currentTime, notes = kind === 'ok' ? [660, 880] : kind === 'no' ? [240, 190] : [320];
  notes.forEach((hz, i)=>{ const o = c.createOscillator(), g = c.createGain(), at = t + i * 0.09;
    o.type = 'sine'; o.frequency.setValueAtTime(hz, at); if(kind === 'jump') o.frequency.exponentialRampToValueAtTime(1200, at + 0.3);
    g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(0.05, at + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.28);
    o.connect(g); g.connect(c.destination); o.start(at); o.stop(at + 0.32); });
}

/* Idle pause: nothing in the background keeps the computer busy while nobody is using the page. After 30 seconds
   without input, or as soon as the tab is hidden, the background drift, the stars and the looping title
   effects stop; the next mouse move, key press, touch or scroll starts them again. Timers that matter (exam, recorder)
   are not touched. */
(function(){
  const IDLE_MS = 30000; let t = 0, idle = false;
  const html = document.documentElement;
  function sleep(){ if(idle) return; idle = true; html.classList.add('idle'); applySound(); }
  function wake(){ clearTimeout(t); t = setTimeout(sleep, IDLE_MS);
    if(!idle || document.hidden) return; idle = false; html.classList.remove('idle'); applySound(); }
  ['pointermove','pointerdown','keydown','wheel','touchstart','scroll'].forEach(e=>addEventListener(e, wake, {passive:true}));
  document.addEventListener('visibilitychange', ()=>{ if(document.hidden){ clearTimeout(t); sleep(); } else wake(); });
  wake(); settleSoon();   /* the first screen settles too, not only screens reached through go() */
})();

/* Display panel */
(function(){
  const btn = $('#displayBtn'), box = $('#display');
  const open = v=>{ box.hidden = !v; btn.setAttribute('aria-expanded', String(v)); if(v) box.querySelector('input:checked, input').focus(); else btn.focus(); };
  const sync = ()=>{ box.querySelectorAll('input[name=ts]').forEach(r=>{ r.checked = r.value === (TEXT_SIZES.includes(pref('skillquest-ts','1')) ? pref('skillquest-ts','1') : '1'); });
    $('#readableBox').checked = pref('skillquest-readable','off') === 'on';
    $('#soundBox').checked = pref('skillquest-sound','off') === 'on';
    $('#calmBox').checked = calm; $('#calmBox').disabled = osCalm;
    $('#calmBox').parentElement.title = osCalm ? 'On because your device asks for reduced motion' : ''; };
  btn.onclick = ()=>{ sync(); open(box.hidden); };
  $('#displayClose').onclick = ()=>open(false);
  $('#lookSet').insertAdjacentHTML('beforeend', '<div class="looks">'+LOOKS.map(([id,fam,c1,c2])=>'<label><input type="radio" name="look" value="'+id+'"'+(id===document.documentElement.dataset.theme?' checked':'')+'>'+
    '<span class="sw" aria-hidden="true" style="background:linear-gradient(120deg,'+c1+','+c2+')"></span>'+id+'</label>').join('')+'</div>');
  box.querySelectorAll('input[name=look]').forEach(r=>r.onchange = ()=>{ applyTheme(r.value); setPref('skillquest-theme', r.value); });
  box.addEventListener('keydown', e=>{ if(e.key === 'Escape'){ e.preventDefault(); open(false); } });
  box.querySelectorAll('input[name=ts]').forEach(r=>r.onchange = ()=>{ setPref('skillquest-ts', r.value); applyDisplay(); });
  $('#readableBox').onchange = e=>{ setPref('skillquest-readable', e.target.checked ? 'on' : 'off'); applyDisplay(); };
  $('#calmBox').onchange = e=>{ setPref('skillquest-calm', e.target.checked ? 'on' : 'off'); applyDisplay(); applySound(); };
  $('#soundBox').onchange = e=>{ setPref('skillquest-sound', e.target.checked ? 'on' : 'off'); applySound(); };
})();

/* "Decrypt" effect: page titles scramble, then resolve */
function decrypt(el){
  const node = [...el.childNodes].find(n=>n.nodeType===3 && n.textContent.trim());
  if(!node || !motionOK() || !document.documentElement.classList.contains('hack')) return;   /* the decode belongs to the warp style */
  const final = node.textContent, chars = '!<>-_\\/[]{}=+*^?#01';
  let frame = 0; const total = 14;
  const tick = ()=>{
    frame++;
    node.textContent = final.split('').map((c,i)=> c===' ' || i < (frame/total)*final.length ? c : chars[Math.floor(Math.random()*chars.length)]).join('');
    if(frame < total) requestAnimationFrame(tick); else node.textContent = final;
  };
  tick();
}
/* A title's leading emoji goes into its own span: the warp titles fill their text with a gradient (background-clip:text,
   color:transparent), which turns an emoji into a flat block of gradient. The span gets its own color, so the real
   emoji paints over it, and the decode effect only scrambles the words. */
const TITLE_ICON = /^\s*((?:\p{Extended_Pictographic}|\p{Regional_Indicator})(?:️|‍|\p{Extended_Pictographic}|\p{Emoji_Modifier})*)\s*/u;
function splitTitleIcon(h){
  const node = h.firstChild; if(!node || node.nodeType !== 3) return;
  const m = node.textContent.match(TITLE_ICON); if(!m) return;
  const ico = document.createElement('span'); ico.className = 'ico'; ico.setAttribute('aria-hidden', 'true'); ico.textContent = m[1];
  node.textContent = node.textContent.slice(m[0].length);
  h.insertBefore(document.createTextNode(' '), node); h.insertBefore(ico, h.firstChild);
}
let lastTitle = '';
new MutationObserver(()=>{
  const h = view.querySelector('h1'); if(!h || h.dataset.dc) return;
  h.dataset.dc = 1;
  splitTitleIcon(h);
  h.setAttribute('aria-label', h.textContent);   /* screen readers read the real title, not the scramble effect */
  if(h.textContent !== lastTitle){ lastTitle = h.textContent; decrypt(h); }
}).observe(view, {childList:true});
/* Flashcard keys: Space flips, 1 = Again, 2 = Got it */
document.addEventListener('keydown', e=>{
  if(!$('#fc') || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.ctrlKey || e.altKey || e.metaKey) return;
  if((e.code==='Space' || (e.key==='Enter' && e.target.id==='fc')) && $('#flip')){ e.preventDefault(); $('#flip').click(); }
  else if(e.key==='1' && $('#again')){ e.preventDefault(); $('#again').click(); }
  else if(e.key==='2' && $('#good')){ e.preventDefault(); $('#good').click(); }
});
/* Ask the browser not to clear SkillQuest's storage under disk pressure (silently ignored where unsupported). */
try{ if(navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(()=>{}); }catch(e){}
header(); vToday();
syncStart();
