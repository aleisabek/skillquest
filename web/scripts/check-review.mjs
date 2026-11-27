/* CHECK-REVIEW: the fixes from SKILLQUEST_V4_RELEASE_REVIEW.md, each walked in the built file, offline, in headless
   Edge or Chrome on throwaway profiles. Run: node scripts/check-review.mjs (SQ_HTML=<file> to check another build).

   R-01 two tabs of one profile keep both tabs' work; a REPLACE import in one tab is adopted by the other
   R-03 the Permissions lab, opened directly with no practice on record, does not say "You practiced"
   R-05 the OS reduced-motion setting is followed while the app is open
   R-08 a due flashcard from another track is counted in Review and reached through "Review due cards"
   R-09 the phone menu is modal: focus starts in it, Tab stays in it, Esc returns to the Menu button
   R-10 a new local day re-draws Today when the page is shown again
   R-12 a held G opens the exam grid once, focus goes to the current question, Esc closes it and keeps the exam
   R-13 Right Arrow moves the Field Kit's section tab
   R-14 finishing the only lesson a search matches does not claim every lesson is read
   +    the Field Kit, Look and rank panels each have a visible ✕ that closes them (a small window has no room outside)
   R-15 a save with a damaged field (cards: null) still opens the app, tells the learner, and keeps the original */
import { spawn, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const html = process.env.SQ_HTML ? path.resolve(process.env.SQ_HTML) : path.join(here, '..', 'dist', 'index.html');
const out = path.join(here, '..', '.tmp', `review-${new Date().toISOString().replace(/[:.]/g, '-')}`);
fs.mkdirSync(out, { recursive: true });
const KEY = 'skillquest-web-v1';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const problems = [];
const fail = m => { problems.push(m); console.log('FAIL', m); };
const ok = m => console.log('ok  ', m);

function findBrowser() {
  for (const r of [process.env['ProgramFiles(x86)'], process.env.ProgramFiles, process.env.LOCALAPPDATA].filter(Boolean))
    for (const p of ['Microsoft/Edge/Application/msedge.exe', 'Google/Chrome/Application/chrome.exe'])
      if (fs.existsSync(path.join(r, p))) return path.join(r, p);
  return process.env.CHROME_PATH ?? null;
}

/* in every page, before the app: a movable clock (R-10) and a record of every toast shown */
const BOOT = `(() => {
  if (window.__sqBoot) return; window.__sqBoot = true;   // once, even if two connections add this script
  const RealDate = Date;
  window.__shift = Number(sessionStorage.getItem('sq-shift') || 0);
  class D extends RealDate { constructor(...a) { if (a.length) super(...a); else super(RealDate.now() + window.__shift); } static now() { return RealDate.now() + window.__shift; } }
  window.Date = D;
  window.__toasts = [];
  new MutationObserver(() => { for (const t of document.querySelectorAll('.sq-toast')) if (!window.__toasts.includes(t.textContent)) window.__toasts.push(t.textContent); })
    .observe(document, { childList: true, subtree: true, characterData: true });
})();`;

/* one browser on its own profile; page() connects to a tab (a second tab of the same profile for R-01) */
async function openBrowser(name) {
  const profile = path.join(out, `profile-${name}`);
  fs.mkdirSync(profile, { recursive: true });
  const proc = spawn(findBrowser(), ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--remote-debugging-port=0',
    '--user-data-dir=' + profile, '--proxy-server=127.0.0.1:9', '--proxy-bypass-list=<-loopback>', '--disable-background-networking',
    '--disable-component-update', '--disable-sync', 'about:blank'], { stdio: 'ignore' });
  const portFile = path.join(profile, 'DevToolsActivePort');
  for (let i = 0; i < 150 && !fs.existsSync(portFile); i++) await sleep(100);
  const port = fs.readFileSync(portFile, 'utf8').split('\n')[0];
  const connect = async target => {
    const ws = new WebSocket(target.webSocketDebuggerUrl);
    await new Promise((y, n) => { ws.onopen = y; ws.onerror = n; });
    const waiting = new Map(), listeners = new Set(), errors = [];
    let id = 0;
    ws.onmessage = ev => {
      const m = JSON.parse(ev.data);
      if (m.id && waiting.has(m.id)) { waiting.get(m.id)(m); waiting.delete(m.id); }
      if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text);
      if (m.method === 'Page.javascriptDialogOpening') send('Page.handleJavaScriptDialog', { accept: true });
      for (const l of listeners) l(m);
    };
    const send = (method, params = {}) => new Promise((y, n) => {
      const k = ++id; const t = setTimeout(() => n(new Error(method + ' timed out')), 60000);
      waiting.set(k, m => { clearTimeout(t); m.error ? n(new Error(method + ': ' + m.error.message)) : y(m.result); });
      ws.send(JSON.stringify({ id: k, method, params }));
    });
    const once = (method, ms = 30000) => new Promise((y, n) => {
      const l = m => { if (m.method === method) { clearTimeout(t); listeners.delete(l); y(m.params); } };
      const t = setTimeout(() => { listeners.delete(l); n(new Error(method + ' never came')); }, ms); listeners.add(l);
    });
    await send('Page.enable'); await send('Runtime.enable'); await send('DOM.enable');
    await send('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: -1, uploadThroughput: -1 }).catch(() => {});
    await send('Page.addScriptToEvaluateOnNewDocument', { source: BOOT });
    const evaluate = async (fn, ...a) => {
      const r = await send('Runtime.evaluate', { expression: `(${fn})(...${JSON.stringify(a)})`, awaitPromise: true, returnByValue: true, userGesture: true });
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
      return r.result.value;
    };
    const load = async () => { const l = once('Page.loadEventFired'); await send('Page.navigate', { url: pathToFileURL(html).href }); await l; await sleep(500); await evaluate(HELP); };
    const reload = async () => { const l = once('Page.loadEventFired'); await send('Page.reload'); await l; await sleep(500); await evaluate(HELP); };
    const size = (width, height) => send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 600 });
    const KEYS = { Enter: [13, 'Enter', '\r'], Tab: [9, 'Tab', ''], Escape: [27, 'Escape', ''], ArrowRight: [39, 'ArrowRight', ''], ' ': [32, 'Space', ' '] };
    const key = async (k, o = {}) => {
      const [vk, code, text] = KEYS[k] ?? [k.toUpperCase().charCodeAt(0), 'Key' + k.toUpperCase(), k];
      await send('Input.dispatchKeyEvent', { type: text ? 'keyDown' : 'rawKeyDown', key: k, code, windowsVirtualKeyCode: vk, text: text || undefined, autoRepeat: !!o.repeat, modifiers: o.shift ? 8 : 0 });
      if (!o.hold) await send('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code, windowsVirtualKeyCode: vk });
    };
    return { send, evaluate, load, reload, size, key, errors };
  };
  const first = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(t => t.type === 'page');
  const tab = () => connect(first);
  const newTab = async () => connect(await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json());
  const close = () => { try { execFileSync('taskkill', ['/PID', String(proc.pid), '/T', '/F'], { stdio: 'ignore' }); } catch { /* gone */ } };
  return { tab, newTab, close };
}

/* in-page helpers */
const HELP = () => {
  const frame = () => new Promise(r => setTimeout(r, 120));
  window.sqT = {
    frame,
    nav: async name => { const m = document.querySelector('.sq-menubtn'); if (m && getComputedStyle(m).display !== 'none' && document.querySelector('.sq-shell')?.dataset.nav !== 'open') { m.click(); await frame(); }
      [...document.querySelectorAll('.sq-navitem')].find(b => b.textContent.trim() === name).click(); await frame(); await frame(); },
    saved: () => JSON.parse(localStorage.getItem('skillquest-web-v1') ?? '{}'),
    type: async (el, v) => { const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement : HTMLInputElement;
      Object.getOwnPropertyDescriptor(proto.prototype, 'value').set.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); await frame(); },
    primary: () => document.querySelector('.sq-dock [data-kind="primary"]'),
  };
};

/* the app's study day: it starts at 4 a.m. (engine.js dayStr), so between midnight and 4 it is still yesterday */
const today = (shift = 0) => { const d = new Date(Date.now() + shift - 4 * 3600e3); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const addDay = (s, n) => { const d = new Date(s + 'T12:00:00'); d.setDate(d.getDate() + n); return today(d.getTime() - Date.now()); };

const B = await openBrowser('main');
try {
  /* ---------- R-01: two tabs ---------- */
  {
    const A = await B.tab(); await A.load();
    const T = await B.newTab(); await T.load();
    const exam = addDay(today(), 40);
    await A.evaluate(async d => { await window.sqT.nav('Job prep'); await window.sqT.type(document.querySelector('input[type="date"]'), d); }, exam);
    // tab B never re-read the date: it answers a Study item, which saves its whole copy
    const studied = await T.evaluate(async () => {
      await window.sqT.nav('Study');
      const opt = document.querySelector('.sq-stage .sq-opt:not(.sq-row)');
      if (opt) { opt.click(); await window.sqT.frame(); }
      window.sqT.primary().click(); await window.sqT.frame();
      if (!opt) { [...document.querySelectorAll('.sq-dock .sq-btn')].find(b => /Got it|Knew it|Good|^2/.test(b.textContent))?.click(); await window.sqT.frame(); }
      const s = window.sqT.saved();
      return { quiz: Object.keys(s.quiz ?? {}).length + Object.keys(s.miss ?? {}).length + Object.keys(s.cards ?? {}).length };
    });
    await sleep(300);
    const both = await A.evaluate(() => { const s = window.sqT.saved(); return { exam: s.goal?.exam, work: Object.keys(s.quiz ?? {}).length + Object.keys(s.miss ?? {}).length + Object.keys(s.cards ?? {}).length }; });
    if (both.exam !== exam || !both.work || !studied.quiz) fail(`R-01 two tabs: the save lost one tab's work ${JSON.stringify({ both, studied, exam })}`);
    else ok('R-01 two tabs: tab A’s exam date and tab B’s Study answer are both in the save');
    const bSees = await T.evaluate(async () => { await window.sqT.nav('Job prep'); return document.querySelector('input[type="date"]').value; });
    if (bSees !== exam) fail(`R-01: tab B still shows an old exam date (${bSees})`); else ok('R-01: tab B shows tab A’s exam date without a reload');
    // REPLACE in tab B with a backup that has no exam date: tab A adopts it as it is
    const file = path.join(out, 'replace.json');
    fs.writeFileSync(file, JSON.stringify({ xp: 5, streak: 0, best: 0, lastFull: null, days: {}, cards: {}, quiz: {}, miss: {}, term: {}, iv: {}, notes: {}, tickets: {}, sql: {}, gen: {}, mastery: {}, lessons: {}, recent: {} }));
    await T.evaluate(async () => {
      document.querySelector('.sq-lookbtn')?.click(); await window.sqT.frame();
      const box = [...document.querySelectorAll('#sq-looks input[type="checkbox"]')].find(c => /Replace/.test(c.parentElement.textContent));
      if (box && !box.checked) { box.click(); await window.sqT.frame(); }
    });
    const doc = await T.send('DOM.getDocument', { depth: -1, pierce: true });
    const { nodeId } = await T.send('DOM.querySelector', { nodeId: doc.root.nodeId, selector: '#sq-looks input[type="file"]' });
    await T.send('DOM.setFileInputFiles', { nodeId, files: [file] });
    await sleep(1200);
    const after = await A.evaluate(async () => { await window.sqT.nav('Job prep'); const s = window.sqT.saved(); return { xp: s.xp, exam: s.goal?.exam ?? '', input: document.querySelector('input[type="date"]').value, toasts: window.__toasts }; });
    if (after.xp !== 5 || after.exam || after.input) fail(`R-01 replace: the other tab did not adopt the replaced progress ${JSON.stringify(after)}`);
    else ok('R-01 replace: a REPLACE import in one tab is adopted by the other, not merged back');
    if (A.errors.length || T.errors.length) fail(`R-01: page errors ${JSON.stringify([...A.errors, ...T.errors])}`);
    await T.send('Page.close').catch(() => {});
  }

  const A = await B.tab();
  const fresh = async (seed) => {   // a clean save (and prefs) for the next case
    await A.evaluate((k, s) => { localStorage.clear(); sessionStorage.clear(); if (s) localStorage.setItem(k, JSON.stringify(s)); }, KEY, seed ?? null);
    await A.reload();
  };
  await A.load();

  /* ---------- R-15: a damaged save ---------- */
  {
    const raw = JSON.stringify({ xp: 120, streak: 0, best: 0, lastFull: null, days: {}, cards: null, quiz: {}, lessons: { 'quiz:linux:Permissions': today() } });
    await A.evaluate((k, r) => { localStorage.clear(); localStorage.setItem(k, r); }, KEY, raw); await A.reload();
    const r = await A.evaluate((k, r) => {
      const copies = Object.keys(localStorage).filter(x => x.startsWith(k + '.damaged-')).map(x => localStorage.getItem(x));
      return { shell: !!document.querySelector('.sq-shell .sq-dock'), toast: window.__toasts.find(t => /damaged/.test(t)) ?? null, kept: copies.includes(r),
        xp: window.sqT.saved().xp ?? null, lesson: !!window.sqT.saved().lessons?.['quiz:linux:Permissions'] || null };
    }, KEY, raw);
    if (!r.shell || !r.toast || !r.kept) fail(`R-15 damaged save: ${JSON.stringify(r)}`);
    else ok('R-15 damaged save (cards: null): the app opens, says so once, and keeps the original as a copy');
    if (A.errors.length) { fail(`R-15: page errors ${A.errors.join(' | ')}`); A.errors.length = 0; }
  }

  /* ---------- R-03: the Permissions lab opened directly ---------- */
  {
    await fresh();
    const r = await A.evaluate(async () => {
      await window.sqT.nav('Hands-on');
      document.querySelector('[data-tab="labs"]')?.click(); await window.sqT.frame();
      document.querySelector('[data-lab="permissions"]')?.click(); await window.sqT.frame(); await window.sqT.frame();
      return document.querySelector('.sq-pathnote[data-path="perm"]')?.textContent ?? null;
    });
    if (!r || /You practiced/.test(r) || !/This lab practices/.test(r)) fail(`R-03 direct entry: ${r}`);
    else ok('R-03: opened directly with no practice on record, the lab says what it practices, not "You practiced"');
  }

  /* ---------- R-08: a due flashcard from another track ---------- */
  {
    const yday = addDay(today(), -1);
    await fresh({ xp: 0, streak: 0, best: 0, lastFull: null, days: {}, cards: { c0: { box: 2, due: yday, seen: addDay(today(), -4) } }, quiz: {}, miss: {}, term: {}, iv: {}, notes: {}, tickets: {}, sql: {}, gen: {}, mastery: {}, lessons: {}, recent: {} });
    const r = await A.evaluate(async () => {
      await window.sqT.nav('Study');
      const sel = document.querySelector('select[aria-label="Track"]');
      Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(sel, 'sec'); sel.dispatchEvent(new Event('change', { bubbles: true })); await window.sqT.frame();
      await window.sqT.nav('Review');
      const note = document.querySelector('[data-cards-due]');
      const n = note?.dataset.cardsDue;
      document.querySelector('[data-due-cards]')?.click(); await window.sqT.frame(); await window.sqT.frame();
      const tag = document.querySelector('.sq-stage .sq-tag')?.textContent;
      window.sqT.primary()?.click(); await window.sqT.frame();   // flip
      const rate = [...document.querySelectorAll('.sq-dock .sq-btn')].find(b => b.dataset.key === '2') ?? [...document.querySelectorAll('.sq-dock .sq-btn')].find(b => /Knew|Got/.test(b.textContent));
      rate?.click(); await window.sqT.frame();
      const s = window.sqT.saved(), d = Object.keys(s.days ?? {}).pop();
      await window.sqT.nav('Review');
      return { n, tag, rated: !!rate, due: s.cards?.c0?.due, reviews: s.days?.[d]?.reviews ?? 0, noteAfter: !!document.querySelector('[data-cards-due]') };
    });
    if (r.n !== '1' || !r.rated || r.due === yday || r.reviews !== 1 || r.noteAfter) fail(`R-08 due card: ${JSON.stringify(r)}`);
    else ok(`R-08: Review shows 1 flashcard due (Study was on Security), "Review due cards" opens it (${r.tag}), one rating counts one review`);
  }

  /* ---------- R-10: a new day while the tab stays open ---------- */
  {
    await fresh();
    const r = await A.evaluate(async () => {
      await window.sqT.nav('Today');
      const before = document.querySelector('.sq-frame .sq-crumbs')?.textContent;
      window.__shift = 86400000; sessionStorage.setItem('sq-shift', '86400000');
      window.dispatchEvent(new Event('focus')); await window.sqT.frame(); await window.sqT.frame();
      const after = document.querySelector('.sq-frame .sq-crumbs')?.textContent;
      const plan = window.sqT.saved().plan?.day ?? null;
      window.__shift = 0; sessionStorage.removeItem('sq-shift');
      return { before, after, plan };
    });
    if (!r.before || r.before === r.after || r.plan !== addDay(today(), 1)) fail(`R-10 day change: ${JSON.stringify(r)}`);
    else ok(`R-10: with Today open, a new local day re-draws it (${r.before} → ${r.after}) and makes the new day's plan`);
  }

  /* ---------- R-05: OS reduced motion, live ---------- */
  {
    await fresh();
    await A.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] }); await sleep(200);
    const on = await A.evaluate(() => document.documentElement.dataset.motion);
    await A.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] }); await sleep(200);
    const off = await A.evaluate(() => document.documentElement.dataset.motion);
    if (on !== 'calm' || off !== 'full') fail(`R-05 live reduced motion: ${on} then ${off}`);
    else ok('R-05: turning OS reduced motion on and off applies at once (calm, then full again)');
  }

  /* ---------- R-13: Field Kit tabs ---------- */
  {
    const r = await A.evaluate(async () => {
      document.querySelector('#sq-kit').showPopover(); await window.sqT.frame();
      const tabs = [...document.querySelectorAll('.sq-kit-tabs [role="tab"]')];
      tabs.find(t => t.getAttribute('aria-selected') === 'true').focus();
      return { first: document.activeElement?.textContent, stops: tabs.filter(t => t.tabIndex === 0).length };
    });
    await A.key('ArrowRight'); await sleep(200);
    const after = await A.evaluate(async () => {
      const a = document.activeElement; const sel = document.querySelector('.sq-kit-tabs [aria-selected="true"]');
      document.querySelector('#sq-kit').hidePopover(); await window.sqT.frame();
      return { focus: a?.textContent, selected: sel?.textContent, panel: document.querySelector('#sq-kit-panel')?.getAttribute('aria-labelledby') };
    });
    if (r.stops !== 1 || after.focus === r.first || after.focus !== after.selected) fail(`R-13 Field Kit tabs: ${JSON.stringify({ r, after })}`);
    else ok(`R-13: one Tab stop; Right Arrow moves focus and selection together (${r.first} → ${after.selected})`);
  }

  /* ---------- R-14: a filtered Guide finish ---------- */
  {
    await fresh();
    const r = await A.evaluate(async () => {
      await window.sqT.nav('Guide');
      if (getComputedStyle(document.querySelector('.sq-wb-list')).display === 'none') { document.querySelector('.sq-wb-back')?.click(); await window.sqT.frame(); }
      await window.sqT.type(document.querySelector('input[aria-label="Search lessons by topic"]'), 'Filesystem layout');
      const rows = [...document.querySelectorAll('.sq-wb-list .sq-row')];
      rows[0]?.click(); await window.sqT.frame();
      for (let i = 0; i < 200; i++) {
        const p = window.sqT.primary(); if (!p) break;
        const label = p.textContent.trim();
        p.click(); await window.sqT.frame();
        if (/^Finish/.test(label)) break;
      }
      return { rows: rows.length, toasts: window.__toasts };
    });
    const t = r.toasts.find(x => /Lesson complete|Every open lesson/.test(x));
    if (r.rows !== 1 || !t || !/Lesson complete/.test(t) || /Every open lesson has been read/.test(t)) fail(`R-14 filtered finish: ${JSON.stringify(r)}`);
    else ok(`R-14: finishing the one lesson a search matches says "${t}"`);
  }

  /* ---------- R-09: the phone menu is modal ---------- */
  {
    await fresh();
    await A.size(360, 640); await A.reload();
    await A.evaluate(async () => { await window.sqT.nav('Study'); document.querySelector('.sq-menubtn').focus(); });
    await A.key('Enter'); await sleep(400);
    const opened = await A.evaluate(() => ({ open: document.querySelector('.sq-shell')?.dataset.nav, focus: document.activeElement?.className }));
    const where = [];
    for (let i = 0; i < 6; i++) { await A.key('Tab'); await sleep(60); where.push(await A.evaluate(() => !!document.activeElement?.closest('#sq-nav'))); }
    await A.key('Escape'); await sleep(400);
    const closed = await A.evaluate(() => ({ open: document.querySelector('.sq-shell')?.dataset.nav, onMenu: document.activeElement?.classList.contains('sq-menubtn') }));
    await A.key('Enter'); await sleep(400);
    await A.evaluate(() => [...document.querySelectorAll('.sq-navitem')].find(b => b.textContent.trim() === 'Review').focus());
    await A.key('Enter'); await sleep(500);
    const chose = await A.evaluate(() => ({ screen: document.title, onStage: document.activeElement?.classList.contains('sq-stage'), open: document.querySelector('.sq-shell')?.dataset.nav }));
    if (opened.open !== 'open' || !/sq-navitem/.test(opened.focus) || where.some(w => !w) || closed.open !== 'closed' || !closed.onMenu || !chose.onStage || chose.open !== 'closed')
      fail(`R-09 phone menu: ${JSON.stringify({ opened, where, closed, chose })}`);
    else ok('R-09: the phone menu takes focus, Tab stays inside it, Esc returns to Menu, choosing a screen puts focus on its stage');
    // every pop-up panel has a visible ✕ inside the screen that closes it (a small window has little outside to click)
    const pops = await A.evaluate(async () => {
      const out = {};
      await window.sqT.nav('Guide');   // a screen with the XP slot, so the rank panel exists
      for (const id of ['sq-kit', 'sq-looks', 'sq-rank']) {
        const p = document.getElementById(id); if (!p) { out[id] = 'missing'; continue; }
        p.showPopover(); await window.sqT.frame();
        const c = p.querySelector('.sq-popclose'), r = c?.getBoundingClientRect();
        const shown = !!r && r.width > 0 && r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight;
        c?.click(); await window.sqT.frame();
        out[id] = shown && !p.matches(':popover-open') ? 'ok' : `close ${shown ? 'shown' : 'not shown'}, ${p.matches(':popover-open') ? 'still open' : 'closed'}`;
      }
      return out;
    });
    if (Object.values(pops).some(v => v !== 'ok')) fail(`pop-up close buttons at 360: ${JSON.stringify(pops)}`);
    else ok('Field Kit, Look and Practice rank each have a visible ✕ at 360x640 that closes them');
    await A.size(1366, 768); await A.reload();
  }

  /* ---------- R-12: the exam grid from the keyboard ---------- */
  {
    await fresh();
    const started = await A.evaluate(async () => {
      await window.sqT.nav('Job prep');
      document.querySelector('[data-tab="practice"]')?.click(); await window.sqT.frame();
      document.querySelector('[data-practice^="exam:"] .sq-btn')?.click(); await window.sqT.frame(); await window.sqT.frame();
      const c = document.querySelector('.sq-countbtn'); c?.focus();
      return !!c;
    });
    await A.key('g', { hold: true }); await sleep(80);
    await A.key('g', { hold: true, repeat: true }); await sleep(80);
    await A.key('g', { hold: true, repeat: true }); await sleep(200);
    const held = await A.evaluate(() => ({ grid: !!document.querySelector('.sq-jumpgrid'), focus: document.activeElement?.getAttribute('aria-current') }));
    await A.key('Escape'); await sleep(250);
    const esc = await A.evaluate(() => ({ grid: !!document.querySelector('.sq-jumpgrid'), onCount: document.activeElement?.classList.contains('sq-countbtn'), exam: !!document.querySelector('.sq-drill[data-run="exam"]') }));
    if (!started || !held.grid || held.focus !== 'true' || esc.grid || !esc.onCount || !esc.exam) fail(`R-12 exam grid: ${JSON.stringify({ started, held, esc })}`);
    else ok('R-12: a held G opens the grid once with focus on the current question; Esc closes it, returns focus, and the exam goes on');
  }

  if (A.errors.length) fail(`page errors: ${A.errors.join(' | ')}`);
} catch (e) {
  fail('the check stopped: ' + (e?.stack ?? e));
} finally {
  B.close();
}
console.log(problems.length ? `\n${problems.length} problem(s)` : '\nreview fixes: every check passed');
process.exit(problems.length ? 1 : 0);
