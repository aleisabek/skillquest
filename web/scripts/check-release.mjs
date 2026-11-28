// Release check of the standalone build (npm run check:release, after npm run build). It opens dist/index.html from
// file:// in headless Edge (or Chrome) with networking switched off, in BRAND-NEW browser profiles under web/.tmp, and
// checks what the layout walk does not:
//   - offline: no http(s) request is made, and the page works with the network emulated offline
//   - favicon (an inline SVG or PNG that renders; the Circuit Folio icon is a PNG since Nov 24) and the tab title, per screen, with the due count on Today
//   - backup: Export Progress (.json) downloads the save; Import Backup restores it in a SECOND fresh profile, and the
//     streak, review history and the rest survive a reload; an invalid file leaves the progress as it was; Replace
//     asks first, and a declined confirm changes nothing
//   - keys: a shortcut presses its keycap (down 1px, accent border), a held key acts once, typing in a field types
//     (no shortcut fires), and Calm / OS reduced motion show the pressed state with no animation
//   - focus rings: in all seven looks and both layouts, every focusable control on each screen and in both popovers
//     has a ring of at least 2px that no container clips, at 3:1 contrast or better against what is behind it
//   - the Field kit prints: a print copy with a heading, the filter stated, every row; PDFs are written to web/.tmp
//     for Ports and Commands (all rows) and a filtered search; closing print returns to the same section and search
//   - looks cross-fade their backdrop (about 180ms) in Full and change instantly in Calm, keeping screen, draft and focus
//   - at 360x640, 390x844 and 1366x768, in every look and layout: the Field kit and its Print button fit the screen
// Usage: node scripts/check-release.mjs   (writes PDFs and favicon PNGs to web/.tmp/release-<stamp>/)
import { spawn, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const html = process.env.SQ_HTML ? path.resolve(process.env.SQ_HTML) : path.join(here, '..', 'dist', 'index.html');
const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const out = path.join(here, '..', '.tmp', `release-${stamp}`);
fs.mkdirSync(out, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const problems = [], notes = [];
const fail = m => { problems.push(m); console.log('FAIL', m); };
const ok = m => { notes.push(m); console.log('ok  ', m); };

function findBrowser() {
  for (const r of [process.env['ProgramFiles(x86)'], process.env.ProgramFiles, process.env.LOCALAPPDATA].filter(Boolean))
    for (const p of ['Microsoft/Edge/Application/msedge.exe', 'Google/Chrome/Application/chrome.exe'])
      if (fs.existsSync(path.join(r, p))) return path.join(r, p);
  return process.env.CHROME_PATH ?? null;
}

/* One headless browser on its own new profile. Networking is off twice over: every proxy points at a closed port (so
   nothing can leave the machine), and the page itself is emulated offline. */
async function openBrowser(name) {
  const profile = path.join(out, `profile-${name}`);
  fs.mkdirSync(profile, { recursive: true });
  const args = ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--remote-debugging-port=0',
    '--user-data-dir=' + profile, '--proxy-server=127.0.0.1:9', '--proxy-bypass-list=<-loopback>', '--disable-background-networking',
    '--disable-component-update', '--disable-sync', 'about:blank'];
  const proc = spawn(findBrowser(), args, { stdio: 'ignore' });
  const portFile = path.join(profile, 'DevToolsActivePort');
  for (let i = 0; i < 150 && !fs.existsSync(portFile); i++) await sleep(100);
  const port = fs.readFileSync(portFile, 'utf8').split('\n')[0];
  const target = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(t => t.type === 'page');
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((y, n) => { ws.onopen = y; ws.onerror = n; });
  const waiting = new Map(), listeners = new Set(), errors = [], net = [];
  let id = 0;
  ws.onmessage = ev => {
    const m = JSON.parse(ev.data);
    if (m.id && waiting.has(m.id)) { waiting.get(m.id)(m); waiting.delete(m.id); }
    if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text);
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push(m.params.args.map(a => a.value ?? a.description).join(' '));
    if (m.method === 'Network.requestWillBeSent' && /^https?:/.test(m.params.request.url)) net.push(m.params.request.url);
    for (const l of listeners) l(m);
  };
  const send = (method, params = {}) => new Promise((y, n) => {
    const k = ++id; const t = setTimeout(() => n(new Error(method + ' timed out')), 120000);
    waiting.set(k, m => { clearTimeout(t); m.error ? n(new Error(method + ': ' + m.error.message)) : y(m.result); });
    ws.send(JSON.stringify({ id: k, method, params }));
  });
  const on = (method, fn) => { const l = m => { if (m.method === method) fn(m.params); }; listeners.add(l); return () => listeners.delete(l); };
  const once = (method, ms = 30000) => new Promise((y, n) => { const t = setTimeout(() => { off(); n(new Error(method + ' never came')); }, ms); const off = on(method, p => { clearTimeout(t); off(); y(p); }); });
  await send('Page.enable'); await send('Runtime.enable'); await send('Network.enable'); await send('DOM.enable');
  await send('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
  const evaluate = async (fn, ...a) => {
    const r = await send('Runtime.evaluate', { expression: `(${fn})(...${JSON.stringify(a)})`, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
    return r.result.value;
  };
  const load = async () => { const l = once('Page.loadEventFired'); await send('Page.navigate', { url: pathToFileURL(html).href }); await l; await sleep(400); };
  const reload = async () => { const l = once('Page.loadEventFired'); await send('Page.reload'); await l; await sleep(400); };
  const size = (width, height) => send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 600 });
  const key = async (k, opts = {}) => {
    const named = { Enter: [13, 'Enter', '\r'], Tab: [9, 'Tab', ''], Escape: [27, 'Escape', ''], ' ': [32, 'Space', ' '] }[k];
    const [vk, code, text] = named ?? [k.toUpperCase().charCodeAt(0), /\d/.test(k) ? 'Digit' + k : 'Key' + k.toUpperCase(), k];
    await send('Input.dispatchKeyEvent', { type: text ? 'keyDown' : 'rawKeyDown', key: k, code, windowsVirtualKeyCode: vk, text: text || undefined, autoRepeat: !!opts.repeat, modifiers: opts.shift ? 8 : 0 });
    if (!opts.hold) await send('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code, windowsVirtualKeyCode: vk });
  };
  const close = async () => { try { await send('Browser.close'); } catch { /* gone */ } try { execFileSync('taskkill', ['/PID', String(proc.pid), '/T', '/F'], { stdio: 'ignore' }); } catch { /* gone */ } };
  return { send, on, once, evaluate, load, reload, size, key, close, errors, net, profile };
}

/* helpers that run in the page */
const PAGE = () => {
  const twoFrames = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  window.sqT = {
    frame: async (finish = true) => { await twoFrames(); if (finish) for (const a of document.getAnimations()) { try { if (Number.isFinite(a.effect?.getComputedTiming().endTime)) a.finish(); } catch { /* over */ } } },
    nav: async name => { [...document.querySelectorAll('.sq-navitem')].find(b => b.textContent.trim() === name).click(); await window.sqT.frame(); },
    seg: text => [...document.querySelectorAll('#sq-looks .sq-seg button')].find(b => b.textContent.trim().startsWith(text)),
    saved: () => JSON.parse(localStorage.getItem('skillquest-web-v1') ?? '{}'),
    rgba: c => { const x = document.createElement('canvas').getContext('2d'); x.fillStyle = '#000'; x.fillStyle = c; x.fillRect(0, 0, 1, 1); return [...x.getImageData(0, 0, 1, 1).data]; },
  };
};

/* the app's study day starts at 4 a.m. (engine.js dayStr): between midnight and 4 it is still yesterday */
const studyNow = () => new Date(Date.now() - 4 * 3600e3);
const day = (d = 0) => { const t = studyNow(); t.setDate(t.getDate() + d); return t.toLocaleDateString('en-CA'); };
/* representative progress: a 3-day streak ending yesterday, reviews done on those days, cards in boxes with due dates
   (one due today), quiz history, a missed question, a lesson read, XP */
const SEED = {
  xp: 640, streak: 3, best: 5, lastFull: day(-1),
  days: { [day(-3)]: { learn: true, practice: true, apply: true, reviews: 6 }, [day(-2)]: { learn: true, practice: true, apply: true, reviews: 4 }, [day(-1)]: { learn: true, practice: true, apply: true, reviews: 9 } },
  cards: { c0: { box: 3, due: day(0), seen: day(-9) }, c1: { box: 2, due: day(4), seen: day(-6) }, c2: { box: 5, due: day(20), seen: day(-30) } },
  quiz: { q3: day(-2), q4: day(-1) }, qfirst: { q3: day(-12), q4: day(-8) }, miss: { q7: true }, missAt: { q7: day(-1) },
  lessons: { 'quiz:sec:Incident response activities': day(-4) },
};
const KEYS = ['xp', 'streak', 'best', 'lastFull', 'days', 'cards', 'quiz', 'qfirst', 'miss', 'missAt', 'lessons'];
const pick = s => Object.fromEntries(KEYS.map(k => [k, s[k]]));

async function main() {
  if (!fs.existsSync(html)) { console.log('FAIL dist/index.html not found: run npm run build first'); process.exit(1); }
  if (!findBrowser()) { console.log('release check skipped: no Edge or Chrome'); return; }

  /* ---------- profile A: the learner's browser ---------- */
  const A = await openBrowser('a');
  try {
    await A.size(1366, 768);
    await A.load();
    await A.evaluate(s => localStorage.setItem('skillquest-web-v1', s), JSON.stringify(SEED));
    await A.reload();
    await A.evaluate(PAGE);

    // FAVICON AND TITLE
    const icon = await A.evaluate(async () => {
      const l = document.querySelector('link[rel="icon"]');
      if (!l) return { none: true };
      const img = new Image(); img.src = l.href; await img.decode().catch(() => {});
      const shots = {};
      for (const n of [16, 32]) { const c = document.createElement('canvas'); c.width = c.height = n; c.getContext('2d').drawImage(img, 0, 0, n, n); shots[n] = c.toDataURL('image/png'); }
      return { href: l.href.slice(0, 30), w: img.naturalWidth, shots };
    });
    if (icon.none || !/^data:image\/(svg\+xml|png)/.test(icon.href) || !icon.w) fail(`favicon missing or not an inline SVG or PNG that renders (${JSON.stringify(icon.href)})`);
    else { for (const n of [16, 32]) fs.writeFileSync(path.join(out, `favicon-${n}.png`), Buffer.from(icon.shots[n].split(',')[1], 'base64')); ok(`favicon is an inline ${icon.href.startsWith('data:image/png') ? 'PNG' : 'SVG'} and renders offline (PNGs at 16 and 32px in ${path.relative(process.cwd(), out)})`); }
    const titles = await A.evaluate(async () => {
      const t = {}; const due = [...document.querySelectorAll('.sq-telemetry .sq-stat')].find(s => s.textContent.includes('Due'))?.textContent.replace(/\D/g, '');
      t.Today = [document.title, due];
      for (const n of ['Study', 'Hands-on', 'Job prep', 'Review', 'Guide']) { await window.sqT.nav(n); t[n] = [document.title]; }
      await window.sqT.nav('Today');
      return t;
    });
    {
      const [todayTitle, due] = titles.Today, want = Number(due) > 0 ? `SkillQuest · Today (${Number(due)} due)` : 'SkillQuest · Today';
      if (todayTitle !== want) fail(`Today's title is "${todayTitle}", expected "${want}"`);
      const wrong = Object.entries(titles).filter(([n, [t]]) => n !== 'Today' && t !== `SkillQuest · ${n}`);
      if (wrong.length) fail('titles: ' + wrong.map(([n, [t]]) => `${n} → "${t}"`).join(', '));
      else ok(`titles: "${todayTitle}", then one per screen (${Object.keys(titles).slice(1).map(n => titles[n][0]).join(' / ')})`);
    }

    // BACKUP: export (a real download)
    const dl = path.join(out, 'downloads'); fs.mkdirSync(dl, { recursive: true });
    await A.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: dl, eventsEnabled: true });
    const before = await A.evaluate(() => window.sqT.saved());
    const done = new Promise(r => { const off = A.on('Browser.downloadProgress', p => { if (p.state === 'completed') { off(); r(p); } }); });
    const labels = await A.evaluate(async () => {
      document.querySelector('.sq-lookbtn').click(); await window.sqT.frame();
      const b = [...document.querySelectorAll('#sq-looks button')];
      const exp = b.find(x => x.textContent.includes('Export Progress (.json)')), imp = b.find(x => x.textContent.includes('Import Backup'));
      exp?.click(); return { exp: !!exp, imp: !!imp };
    });
    if (!labels.exp || !labels.imp) fail(`backup buttons not labelled Export Progress (.json) / Import Backup (${JSON.stringify(labels)})`);
    await Promise.race([done, sleep(15000)]);
    const file = fs.readdirSync(dl).find(f => /^skillquest-backup-.*\.json$/.test(f));
    if (!file) fail('Export Progress produced no file');
    const exported = file ? JSON.parse(fs.readFileSync(path.join(dl, file), 'utf8')) : null;
    if (exported && JSON.stringify(pick(exported)) !== JSON.stringify(pick(before))) fail('the exported file does not match the saved progress');
    else if (exported) ok(`Export Progress (.json) saved ${file} (${fs.statSync(path.join(dl, file)).size} bytes; streak ${exported.streak}, ${Object.keys(exported.days).length} days of reviews, ${Object.keys(exported.cards).length} cards)`);

    // KEYS: a shortcut presses its keycap; a held key acts once; typing types
    /* a track whose first item is a question (a flashcard has no 1-4 keys): the telemetry picker, tried in turn */
    const quizTrack = await A.evaluate(async () => {
      document.querySelector('#sq-looks').hidePopover(); await window.sqT.nav('Study');
      const sel = document.querySelector('.sq-telemetry select');
      for (const o of [...sel.options]) {
        if (document.querySelector('.sq-opt[data-key="1"]')) return sel.value;
        sel.value = o.value; sel.dispatchEvent(new Event('change', { bubbles: true })); await window.sqT.frame();
      }
      return document.querySelector('.sq-opt[data-key="1"]') ? sel.value : null;
    });
    if (!quizTrack) fail('no Study track opens on a question');
    await A.evaluate(() => document.activeElement?.blur());
    const k1 = await (async () => {
      await A.key('1', { hold: true });
      const cap = await A.evaluate(() => { const c = document.querySelector('.sq-opt[data-key="1"] .sq-key'); if (!c) return null;
        for (const a of c.getAnimations()) a.finish();   // the 1px drop is a short transition in Full: read its end state
        const s = getComputedStyle(c);
        return { down: 'down' in c.dataset, translate: s.translate, border: window.sqT.rgba(s.borderTopColor), accent: window.sqT.rgba(getComputedStyle(document.documentElement).getPropertyValue('--sq-accent')), picked: document.querySelector('.sq-opt[data-key="1"]').getAttribute('aria-checked') }; });
      await A.key('1', { repeat: true, hold: true });
      await A.send('Input.dispatchKeyEvent', { type: 'keyUp', key: '1', code: 'Digit1', windowsVirtualKeyCode: 49 });
      return cap;
    })();
    if (!k1) fail('no option keycap on Study to press');
    else if (!k1.down || !/1px/.test(k1.translate) || k1.picked !== 'true') fail(`key 1 did not press its keycap (${JSON.stringify(k1)})`);
    else ok(`key 1 picks option 1 and presses its keycap (translate ${k1.translate}, border ${k1.border.slice(0, 3)} ≈ accent ${k1.accent.slice(0, 3)})`);
    const once = await (async () => {
      const counter = () => document.querySelector('.sq-framehead b.font-mono')?.textContent;
      const at = await A.evaluate(counter);
      await A.key('Enter', { hold: true });            // answers
      await A.evaluate(() => window.sqT.frame());
      await A.key('Enter', { repeat: true, hold: true });   // held: must not also go to the next item
      await A.key('Enter', { repeat: true, hold: true });
      await A.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
      await A.evaluate(() => window.sqT.frame());
      return { same: at === await A.evaluate(counter), at, main: await A.evaluate(() => document.querySelector('.sq-dock [data-kind="primary"]').textContent) };
    })();
    if (!once.same || !once.main.startsWith('Next')) fail(`a held Enter did more than answer (${JSON.stringify(once)})`);
    else ok('a held Enter answers once and does not skip ahead');
    /* V4 2.3: a held Enter on a FOCUSED native button. The button acts on Enter by itself, so the app's own handler
       is not the only path: the repeats must be cancelled too. Guide Next turns one page; a drill's main action acts once. */
    const heldOn = async (setup, sig) => {
      const ready = await A.evaluate(setup);
      if (!ready) return { ready };
      const s0 = await A.evaluate(sig);
      await A.key('Enter', { hold: true }); await A.evaluate(() => window.sqT.frame());
      const s1 = await A.evaluate(sig);
      for (let i = 0; i < 4; i++) await A.key('Enter', { repeat: true, hold: true });
      await A.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
      await A.evaluate(() => window.sqT.frame());
      return { ready, s0, s1, s2: await A.evaluate(sig) };
    };
    const guideHeld = await heldOn(async () => {
      await window.sqT.nav('Guide');
      const q = s => document.querySelector(s);
      if (q('.sq-ls-filters input[type="search"]')) { const i = q('.sq-ls-filters input[type="search"]'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, ''); i.dispatchEvent(new Event('input', { bubbles: true })); await window.sqT.frame(); }
      const main = () => q('.sq-dock [data-kind="primary"]');
      if (/Open lesson/.test(main()?.textContent ?? '')) { main().click(); await window.sqT.frame(); }
      for (let i = 0; i < 6 && !/^Next/.test(main()?.textContent.trim() ?? ''); i++) { main().click(); await window.sqT.frame(); }
      if (!/^Next/.test(main()?.textContent.trim() ?? '')) return false;
      main().focus(); return document.activeElement === main();
    }, () => (document.querySelector('.sq-ls-cap')?.textContent ?? '') + ' | ' + (document.querySelector('.sq-dock [data-kind="primary"]')?.textContent ?? ''));
    if (!guideHeld.ready) fail('held Enter (Guide): could not focus a Guide Next button');
    else if (guideHeld.s0 === guideHeld.s1) fail(`held Enter (Guide): the first press did not act (${guideHeld.s0})`);
    else if (guideHeld.s1 !== guideHeld.s2) fail(`held Enter on the focused Guide Next turned more than one page (${guideHeld.s0} → ${guideHeld.s1} → ${guideHeld.s2})`);
    else ok(`held Enter on the focused Guide Next turns one page only ("${guideHeld.s0.split(' | ')[0].trim()}" → "${guideHeld.s1.split(' | ')[0].trim()}", then no change)`);
    const drillHeld = await heldOn(async () => {
      await window.sqT.nav('Job prep');
      const q = s => document.querySelector(s);
      q('[data-tab="practice"]')?.click(); await window.sqT.frame();
      q('[data-practice="ticket:0"] .sq-btn')?.click(); await window.sqT.frame();
      const o = q('.sq-drill .sq-opt:not(:disabled)'); if (!o) return false;
      o.click(); await window.sqT.frame();
      const main = q('.sq-dock [data-kind="primary"]'); if (!main || main.disabled) return false;
      main.focus(); return document.activeElement === main;
    }, () => (document.querySelector('.sq-drill .sq-kicker')?.textContent ?? '') + ' | ' + (document.querySelector('.sq-dock [data-kind="primary"]')?.textContent ?? '') + ' | ' + document.querySelectorAll('.sq-drill .sq-opt:disabled').length);
    if (!drillHeld.ready) fail('held Enter (drill): could not focus a ticket\'s main action');
    else if (drillHeld.s0 === drillHeld.s1) fail(`held Enter (drill): the first press did not act (${drillHeld.s0})`);
    else if (drillHeld.s1 !== drillHeld.s2) fail(`held Enter on a focused drill action acted more than once (${drillHeld.s1} → ${drillHeld.s2})`);
    else ok(`held Enter on a focused ticket action acts once ("${drillHeld.s0.split(' | ')[1].trim()}" → "${drillHeld.s1.split(' | ')[1].trim()}", then no change)`);
    await A.evaluate(async () => { const b = [...document.querySelectorAll('.sq-dock .sq-btn')].find(x => /^✕ (End|Close)/.test(x.textContent.trim())); b?.click(); await window.sqT.frame(); });
    /* a held key in a text field still repeats: the field gets every character (native editing is untouched) */
    const fieldRepeat = await (async () => {
      await A.evaluate(async () => { await window.sqT.nav('Guide'); const b = document.querySelector('.sq-wb-back'); if (b && b.getClientRects().length) { b.click(); await window.sqT.frame(); } const i = document.querySelector('.sq-ls-filters input[type="search"]'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, ''); i.dispatchEvent(new Event('input', { bubbles: true })); i.focus(); });
      await A.key('s', { hold: true }); for (let i = 0; i < 3; i++) await A.key('s', { repeat: true, hold: true });
      await A.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 's', code: 'KeyS', windowsVirtualKeyCode: 83 });
      const v = await A.evaluate(() => document.querySelector('.sq-ls-filters input[type="search"]').value);
      await A.evaluate(async () => { const i = document.querySelector('.sq-ls-filters input[type="search"]'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, ''); i.dispatchEvent(new Event('input', { bubbles: true })); i.blur(); await window.sqT.frame(); });
      return v;
    })();
    if (fieldRepeat !== 'ssss') fail(`a held key in a text field did not repeat (value "${fieldRepeat}")`);
    else ok('a held key in a text field still repeats ("ssss")');
    const typing = await (async () => {
      await A.evaluate(async () => { await window.sqT.nav('Guide'); const b = document.querySelector('.sq-wb-back'); if (b && b.getClientRects().length) { b.click(); await window.sqT.frame(); } document.querySelector('.sq-ls-filters input[type="search"]').focus(); });
      const xp = await A.evaluate(() => window.sqT.saved().xp);
      for (const c of ['h', '1', 't', ' ', 'd', 'n', 's']) await A.key(c);
      return A.evaluate((xp0) => ({ value: document.querySelector('.sq-ls-filters input[type="search"]').value, theme: document.documentElement.dataset.theme, xp: window.sqT.saved().xp === xp0 }), xp);
    })();
    if (typing.value !== 'h1t dns') fail(`typing in the Guide search did not just type (value "${typing.value}")`);
    else ok('typing h, 1, t and space in a search field types them (no shortcut fires)');

    // CROSS-FADE: Full fades the backdrop for ~180ms, keeps screen, draft and focus; text colors change at once
    const fade = await A.evaluate(async () => {
      const input = document.querySelector('.sq-ls-filters input[type="search"]');
      const btn = document.querySelector('.sq-dock [data-kind="primary"]'); btn.focus();
      const color0 = getComputedStyle(document.body).color, theme0 = document.documentElement.dataset.theme;
      btn.dispatchEvent(new KeyboardEvent('keydown', { key: 't', bubbles: true }));   // T, with the focus on a dock button
      await new Promise(r => setTimeout(r, 0));
      const layer = document.querySelector('.sq-lookfade'), anim = layer?.getAnimations()[0];
      const r = { theme0, theme1: document.documentElement.dataset.theme, layer: !!layer, dur: anim?.effect.getTiming().duration, textNow: getComputedStyle(document.body).color !== color0,
        focus: document.activeElement === btn, draft: input.value, screen: document.querySelector('.sq-navitem[aria-current="page"]')?.textContent.trim() };
      /* removed when its 180ms run finishes; a loaded headless renderer can deliver that frame late, so allow 1s */
      for (let t = 0; t < 20 && document.querySelector('.sq-lookfade'); t++) await new Promise(res => setTimeout(res, 50));
      r.gone = !document.querySelector('.sq-lookfade');
      return r;
    });
    if (fade.theme0 === fade.theme1) fail('T did not change the look');
    else if (!fade.layer || fade.dur !== 180 || !fade.gone) fail(`the look change did not cross-fade its backdrop for 180ms (${JSON.stringify(fade)})`);
    else if (!fade.focus || fade.draft !== 'h1t dns' || fade.screen !== 'Guide') fail(`the look change lost focus, draft or screen (${JSON.stringify(fade)})`);
    else ok(`look ${fade.theme0} → ${fade.theme1}: backdrop cross-fades 180ms then is removed; text color ${fade.textNow ? 'changed at once' : 'unchanged (same in both looks)'}; screen, draft and focus kept`);

    // CALM: no fade, keycap pressed with no animation
    const calm = await A.evaluate(async () => {
      document.querySelector('.sq-lookbtn').click(); await window.sqT.frame(); window.sqT.seg('Calm').click(); await window.sqT.frame(); document.querySelector('#sq-looks').hidePopover();
      document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 't', bubbles: true })); await new Promise(r => setTimeout(r, 0));
      const layer = !!document.querySelector('.sq-lookfade');
      await window.sqT.nav('Study');
      return { layer, motion: document.documentElement.dataset.motion };
    });
    // a fresh question whose keys are live (the one answered above has its options disabled): next track, until one opens on a question
    await A.evaluate(async () => {
      const sel = document.querySelector('.sq-telemetry select'), start = sel.selectedIndex;
      for (let n = 1; n <= sel.options.length; n++) {
        sel.selectedIndex = (start + n) % sel.options.length; sel.dispatchEvent(new Event('change', { bubbles: true })); await window.sqT.frame();
        if (document.querySelector('.sq-opt[data-key="1"]:not(:disabled)')) return;
      }
    });
    /* the item's own keyed control: option 1 on a question, the flip (Space) on a flashcard */
    const calmKey = await A.evaluate(() => document.querySelector('.sq-opt[data-key="1"]:not(:disabled)') ? '1'
      : document.querySelector('[data-key~="space"]:not(:disabled)') ? ' ' : null);
    const capSel = calmKey === '1' ? '.sq-opt[data-key="1"] .sq-key' : '[data-key~="space"] kbd';
    if (calmKey) await A.key(calmKey, { hold: true });
    const calmCap = await A.evaluate(sel => { const c = document.querySelector(sel); const s = c && getComputedStyle(c);
      const owner = c?.closest('[data-key]');
      return c ? { down: 'down' in c.dataset, translate: s.translate, anims: c.getAnimations().length + (owner?.getAnimations().length ?? 0), dur: s.transitionDuration } : null; }, capSel);
    if (calmKey) await A.send('Input.dispatchKeyEvent', { type: 'keyUp', key: calmKey, code: calmKey === ' ' ? 'Space' : 'Digit1', windowsVirtualKeyCode: calmKey === ' ' ? 32 : 49 });
    if (calm.layer || calm.motion !== 'calm') fail(`Calm still cross-fades the look (${JSON.stringify(calm)})`);
    else if (!calmCap) fail('Calm: no keyed control to press on the item')
    else if ((!calmCap.down || calmCap.anims || !/^0s(, 0s)*$/.test(calmCap.dur))) fail(`Calm keycap press is not a static state (${JSON.stringify(calmCap)})`);
    else ok(`Calm: the look changes instantly; ${calmKey === ' ' ? 'Space' : 'key 1'} shows its keycap down (${calmCap.translate}) with no animation`);
    await A.evaluate(async () => { document.querySelector('.sq-lookbtn').click(); await window.sqT.frame(); window.sqT.seg('Full').click(); await window.sqT.frame(); document.querySelector('#sq-looks').hidePopover(); });

    // FIELD KIT PRINT
    await A.evaluate(() => { window.print = () => { window.sqPrinted = (window.sqPrinted ?? 0) + 1; }; });
    const kitPrint = async (tab, q, name) => {
      const s = await A.evaluate(async (tab, q) => {
        document.querySelector('.sq-kitbtn').click(); await window.sqT.frame();
        const kit = document.querySelector('#sq-kit'), input = kit.querySelector('input[type="search"]');
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, q); input.dispatchEvent(new Event('input', { bubbles: true }));
        [...kit.querySelectorAll('[role="tab"]')].find(b => b.textContent.trim().startsWith(tab)).click(); await window.sqT.frame();
        const rows = kit.querySelectorAll('.sq-kit-body tbody tr, .sq-kit-body dl > div').length;
        const btn = [...kit.querySelectorAll('button')].find(b => b.textContent.includes('Print / Save PDF'));
        if (!btn) return { nobtn: true };
        btn.click(); await window.sqT.frame(); await window.sqT.frame();
        const p = document.querySelector('body > .sq-kit-print');
        return { rows, printed: window.sqPrinted, has: !!p, prows: p?.querySelectorAll('tbody tr, dl > div').length, h1: p?.querySelector('h1')?.textContent, filter: p?.querySelector('.sq-kit-print-filter')?.textContent };
      }, tab, q);
      if (s.nobtn) { fail('the Field kit has no Print / Save PDF button'); return; }
      await A.send('Emulation.setEmulatedMedia', { media: 'print' });
      const m = await A.evaluate(() => { const p = document.querySelector('body > .sq-kit-print'), last = [...p.querySelectorAll('tbody tr, dl > div')].pop();
        const shown = [...document.body.children].filter(e => e !== p && getComputedStyle(e).display !== 'none').map(e => e.className || e.tagName);
        return { display: getComputedStyle(p).display, bg: getComputedStyle(document.body).backgroundColor, color: getComputedStyle(p).color, lastH: last?.getBoundingClientRect().height, wide: p.scrollWidth > p.clientWidth + 1, shown }; });
      const pdf = await A.send('Page.printToPDF', { printBackground: true, preferCSSPageSize: true });
      await A.send('Emulation.setEmulatedMedia', { media: '' });
      const buf = Buffer.from(pdf.data, 'base64'); fs.writeFileSync(path.join(out, `fieldkit-${name}.pdf`), buf);
      const pages = (buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) ?? []).length;
      const after = await A.evaluate(async (tab, q) => {
        window.dispatchEvent(new Event('afterprint')); await window.sqT.frame();
        const kit = document.querySelector('#sq-kit');
        return { gone: !document.querySelector('.sq-kit-print'), open: kit.matches(':popover-open'), tab: kit.querySelector('[role="tab"][aria-selected="true"]')?.textContent.trim().startsWith(tab), q: kit.querySelector('input[type="search"]').value === q };
      }, tab, q);
      await A.evaluate(() => document.querySelector('#sq-kit').hidePopover());
      const bad = [];
      if (!s.has || s.printed < 1) bad.push('no print copy or print() not called');
      if (s.prows !== s.rows) bad.push(`print copy has ${s.prows} rows, the kit shows ${s.rows}`);
      if (!s.h1?.includes(tab)) bad.push(`heading "${s.h1}"`);
      if (q && !s.filter?.includes(`“${q}”`)) bad.push(`filter not stated ("${s.filter}")`);
      if (m.display !== 'block' || m.shown.length) bad.push(`print media shows ${JSON.stringify(m.shown)} (copy ${m.display})`);
      if (!/255, 255, 255/.test(m.bg) || !/17, 17, 17/.test(m.color)) bad.push(`print colors bg ${m.bg} text ${m.color}`);
      if (!m.lastH) bad.push('the last row has no height in print');
      if (m.wide) bad.push('the print copy is wider than the page');
      if (!after.gone || !after.open || !after.tab || !after.q) bad.push(`after print: ${JSON.stringify(after)}`);
      if (bad.length) fail(`Field kit print (${name}): ${bad.join('; ')}`);
      else ok(`Field kit print (${name}): ${s.prows} rows, "${s.h1}", "${s.filter}", ${pages} PDF page(s) → fieldkit-${name}.pdf; closing print leaves the kit on ${tab}${q ? ` with "${q}"` : ''}`);
    };
    await kitPrint('Ports', '', 'ports');
    await kitPrint('Commands', '', 'commands');
    await kitPrint('Ports', 'ssh', 'ports-ssh');

    // FOCUS RINGS: seven looks x two layouts, every screen and both popovers
    for (const [w, h] of [[1366, 768], [390, 844]]) {
      await A.size(w, h); await A.evaluate(() => window.sqT.frame());
      await A.key('Tab'); await A.key('Tab', { shift: true });   // the last interaction is the keyboard: focus() shows :focus-visible
      const rings = await A.evaluate(async () => {
        const T = window.sqT, bad = new Map(); let checked = 0, unknown = 0;
        const contrast = (a, b) => { const L = c => { const [r, g, b2] = c.slice(0, 3).map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b2; }; const [x, y] = [L(a), L(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
        const behind = el => { let c = [0, 0, 0, 0]; const layers = []; for (let e = el; e; e = e.parentElement) { const v = T.rgba(getComputedStyle(e).backgroundColor); if (v[3]) layers.push(v); if (v[3] === 255) break; }
          const base = T.rgba(getComputedStyle(document.body).backgroundColor); c = base[3] ? base : [0, 0, 0, 255];
          for (const v of layers.reverse()) { const a = v[3] / 255; c = [0, 1, 2].map(i => Math.round(v[i] * a + c[i] * (1 - a))).concat(255); } return c; };
        const audit = (where, root) => {
          const els = [...root.querySelectorAll('button, a[href], input:not([type="hidden"]), select, textarea, [tabindex]:not([tabindex="-1"])')]
            .filter(e => !e.disabled && e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden').slice(0, 80);
          for (const el of els) {
            const r = el.getBoundingClientRect();
            if (r.width < 4 || r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth) continue;
            el.focus({ preventScroll: true });
            if (document.activeElement !== el) continue;
            if (!el.matches(':focus-visible')) { unknown++; continue; }
            checked++;
            const s = getComputedStyle(el), wpx = parseFloat(s.outlineWidth) || 0, off = parseFloat(s.outlineOffset) || 0;
            const hasOutline = s.outlineStyle !== 'none' && wpx >= 2, hasShadow = /\d+px\s+\d+px\s+0px\s+[1-9]/.test(s.boxShadow) && s.boxShadow !== 'none';
            const name = `${where}: ${el.tagName.toLowerCase()}${el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/)[0] : ''} "${(el.getAttribute('aria-label') ?? el.textContent ?? '').trim().slice(0, 18)}"`;
            if (!hasOutline && !hasShadow) { bad.set(name, 'no focus ring'); continue; }
            if (hasOutline) {
              const grow = off >= 0 ? off + wpx : 0, ring = { l: r.left - grow, t: r.top - grow, r: r.right + grow, b: r.bottom + grow };
              for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) {
                const as = getComputedStyle(a); if (as.overflowX === 'visible' && as.overflowY === 'visible' && as.contain === 'none') continue;
                if (as.overflowX === 'visible' && as.overflowY === 'visible' && !/paint|strict|content/.test(as.contain)) continue;
                const ar = a.getBoundingClientRect();
                if (ring.l < ar.left - 0.5 || ring.t < ar.top - 0.5 || ring.r > ar.right + 0.5 || ring.b > ar.bottom + 0.5) {
                  const inside = r.left >= ar.left && r.right <= ar.right && r.top >= ar.top && r.bottom <= ar.bottom;   // a control half scrolled out is not judged
                  if (inside) bad.set(name, `ring clipped by ${a.className.split?.(' ')[0] || a.tagName}`);
                  break;
                }
              }
              const ringColor = T.rgba(s.outlineColor), bg = off < 0 ? behind(el) : behind(el.parentElement), cr = contrast(ringColor, bg);
              if (cr < 3) bad.set(name, `ring contrast ${cr.toFixed(2)}:1`);
            }
          }
        };
        const out = {};
        for (const tile of [...document.querySelectorAll('#sq-looks .sq-tile')]) {
          tile.click();
          for (const layout of ['Classic', 'Watchfloor']) {
            T.seg(layout).click(); await T.frame();
            const where = `${tile.dataset.theme}/${layout}`;
            for (const n of ['Today', 'Study', 'Hands-on', 'Job prep', 'Review', 'Guide']) {
              await T.nav(n);
              const menu = document.querySelector('.sq-menubtn'); if (menu && menu.getClientRects().length && document.querySelector('.sq-shell').dataset.nav === 'closed') { menu.click(); await T.frame(); audit(`${where}/${n}/nav`, document.querySelector('.sq-nav')); menu.click(); await T.frame(); }
              audit(`${where}/${n}`, document.querySelector('.sq-shell'));
            }
            document.querySelector('.sq-lookbtn').click(); await T.frame(); audit(`${where}/Look`, document.querySelector('#sq-looks')); document.querySelector('#sq-looks').hidePopover();
            document.querySelector('.sq-kitbtn').click(); await T.frame(); audit(`${where}/Kit`, document.querySelector('#sq-kit')); document.querySelector('#sq-kit').hidePopover();
          }
          document.querySelector('.sq-lookbtn').click(); await T.frame();
        }
        document.querySelector('#sq-looks').hidePopover();
        out.checked = checked; out.unknown = unknown; out.bad = [...bad].map(([k, v]) => `${k}: ${v}`);
        return out;
      });
      if (rings.bad.length) { fail(`focus rings at ${w}x${h}: ${rings.bad.length} problem(s)`); for (const b of rings.bad.slice(0, 40)) console.log('       ', b); }
      else ok(`focus rings at ${w}x${h}: ${rings.checked} focused controls in 7 looks x 2 layouts, every ring ≥2px, unclipped, ≥3:1 (${rings.unknown} not judged)`);
    }

    // SPOT CHECK: the Field kit and its Print button fit, every look and layout, at three sizes
    for (const [w, h] of [[360, 640], [390, 844], [1366, 768]]) {
      await A.size(w, h);
      const spot = await A.evaluate(async () => {
        const T = window.sqT, bad = [];
        document.querySelector('.sq-lookbtn').click(); await T.frame();
        for (const tile of [...document.querySelectorAll('#sq-looks .sq-tile')]) {
          tile.click();
          for (const layout of ['Classic', 'Watchfloor']) {
            T.seg(layout).click(); await T.frame();
            const where = `${tile.dataset.theme}/${layout}`;
            const look = document.querySelector('#sq-looks'), imp = [...look.querySelectorAll('button')].find(b => b.textContent.includes('Import Backup'));
            if (!imp) bad.push(`${where}: no Import Backup`);
            look.hidePopover();
            document.querySelector('.sq-kitbtn').click(); await T.frame();
            const kit = document.querySelector('#sq-kit').getBoundingClientRect(), pb = [...document.querySelectorAll('#sq-kit button')].find(b => b.textContent.includes('Print'))?.getBoundingClientRect();
            if (kit.left < -0.5 || kit.top < -0.5 || kit.right > innerWidth + 0.5 || kit.bottom > innerHeight + 0.5) bad.push(`${where}: the kit runs off screen`);
            if (!pb || pb.bottom > kit.bottom + 0.5 || pb.right > kit.right + 0.5 || pb.height < 20) bad.push(`${where}: Print / Save PDF not fully inside the kit`);
            if (document.documentElement.scrollHeight > innerHeight + 1 || document.documentElement.scrollWidth > innerWidth + 1) bad.push(`${where}: the page scrolls`);
            document.querySelector('#sq-kit').hidePopover();
            document.querySelector('.sq-lookbtn').click(); await T.frame();
          }
        }
        document.querySelector('#sq-looks').hidePopover();
        return bad;
      });
      if (spot.length) fail(`${w}x${h}: ${spot.join('; ')}`); else ok(`${w}x${h}: the Field kit, its Print button and Import Backup fit in all 7 looks x 2 layouts`);
    }

    // INVALID BACKUP and REPLACE CONFIRM (still profile A, which has progress)
    const bad = path.join(out, 'not-a-backup.json'); fs.writeFileSync(bad, '{"hello": "world"');
    const fileInput = async () => { const { root } = await A.send('DOM.getDocument', { depth: -1 }); return (await A.send('DOM.querySelector', { nodeId: root.nodeId, selector: '#sq-looks input[type="file"]' })).nodeId; };
    const kept = await A.evaluate(() => localStorage.getItem('skillquest-web-v1'));
    await A.evaluate(async () => { document.querySelector('.sq-lookbtn').click(); await window.sqT.frame(); });
    await A.send('DOM.setFileInputFiles', { nodeId: await fileInput(), files: [bad] });
    await sleep(600);
    const afterBad = await A.evaluate(() => ({ same: localStorage.getItem('skillquest-web-v1'), toast: document.querySelector('.sq-toast')?.textContent ?? '' }));
    if (afterBad.same !== kept) fail('an invalid backup changed the saved progress');
    else ok(`an invalid backup leaves the progress untouched (toast: "${afterBad.toast.trim().slice(0, 60)}")`);
    // Replace, declined: nothing changes
    const other = { ...exported, xp: 7, streak: 0, days: {}, cards: {} }; const otherFile = path.join(out, 'other-backup.json'); fs.writeFileSync(otherFile, JSON.stringify(other));
    let dialogs = 0; const answer = { accept: false };
    A.on('Page.javascriptDialogOpening', () => { dialogs++; A.send('Page.handleJavaScriptDialog', { accept: answer.accept }); });
    await A.evaluate(async () => { const c = document.querySelector('#sq-looks input[type="checkbox"]'); if (!c.checked) c.click(); await window.sqT.frame(); });
    await A.send('DOM.setFileInputFiles', { nodeId: await fileInput(), files: [otherFile] });
    await sleep(800);
    const declined = await A.evaluate(() => localStorage.getItem('skillquest-web-v1'));
    if (!dialogs) fail('Replace did not ask before overwriting');
    else if (declined !== kept) fail('a declined Replace still changed the progress');
    else ok('Replace asks first; declining leaves the progress as it was');
    await A.evaluate(async () => { const c = document.querySelector('#sq-looks input[type="checkbox"]'); if (c.checked) c.click(); document.querySelector('#sq-looks').hidePopover(); });

    /* V4 2.4: a dial keeps its arc when its value changes. Today's loop goes up (a merged backup ticks Apply), then down
       to zero (an accepted Replace): the same SVG arc stays mounted, moves by a transition in Full, the number changes
       at once, and at zero the arc is hidden, not removed. */
    {
      const today = await A.evaluate(() => { const d = new Date(Date.now() - 4 * 3600e3); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); });
      const cur = JSON.parse(await A.evaluate(() => localStorage.getItem('skillquest-web-v1')));
      const up = { ...cur, days: { ...cur.days, [today]: { ...(cur.days[today] ?? {}), apply: true, learn: true } } };
      const upFile = path.join(out, 'dial-up.json'); fs.writeFileSync(upFile, JSON.stringify(up));
      const downFile = path.join(out, 'dial-down.json'); fs.writeFileSync(downFile, JSON.stringify({ ...cur, days: {} }));
      const read = () => A.evaluate(() => { const a = document.querySelector('.sq-dloop .sq-dial-arc'); return a ? { same: a === window.__sqArc, zero: 'zero' in a.dataset, num: a.closest('.sq-dial').querySelector('b').textContent, off: getComputedStyle(a).strokeDashoffset, trans: a.getAnimations().map(x => x.transitionProperty ?? x.animationName ?? '').join(','), dur: getComputedStyle(a).transitionDuration } : null; });
      /* v5: the loop dial lives in the "More for today" sheet; open it so the arc is rendered and can glide */
      await A.evaluate(async () => { await window.sqT.nav('Today'); const m = document.querySelector('.sq-scene-more'); if (m && m.getAttribute('aria-expanded') !== 'true') { m.click(); await window.sqT.frame(); } window.__sqArc = document.querySelector('.sq-dloop .sq-dial-arc'); });
      const d0 = await read();
      await A.evaluate(async () => { document.querySelector('.sq-lookbtn').click(); await window.sqT.frame(); });
      await A.send('DOM.setFileInputFiles', { nodeId: await fileInput(), files: [upFile] });
      await sleep(30);
      const d1 = await read();
      await sleep(700);
      const d1b = await read();
      answer.accept = true;
      await A.evaluate(async () => { const c = document.querySelector('#sq-looks input[type="checkbox"]'); if (!c.checked) c.click(); await window.sqT.frame(); });
      await A.send('DOM.setFileInputFiles', { nodeId: await fileInput(), files: [downFile] });
      await sleep(700);
      const d2 = await read();
      answer.accept = false;
      await A.evaluate(async () => { const c = document.querySelector('#sq-looks input[type="checkbox"]'); if (c.checked) c.click(); document.querySelector('#sq-looks').hidePopover(); await window.sqT.frame(); });
      const bad = [];
      if (!d0 || !d0.same) bad.push('no loop dial on Today');
      else {
        if (!d1?.same || !d1b?.same || !d2?.same) bad.push(`the arc was remounted (${[d1, d1b, d2].map(d => d?.same).join('/')})`);
        if (d1 && d1.num === d0.num) bad.push(`the number did not change on the increase (${d0.num})`);
        if (d1 && !/stroke-dashoffset/.test(d1.trans) && d1.off === d1b?.off) bad.push(`no glide on the increase (${JSON.stringify(d1)})`);
        if (!d2?.zero || !/^0\//.test(d2?.num ?? '')) bad.push(`at zero the arc is not hidden or the number is wrong (${JSON.stringify(d2)})`);
      }
      if (bad.length) fail('dial in place: ' + bad.join('; '));
      else ok(`Today's dial updates in place: ${d0.num} → ${d1.num} (glides, ${d1.dur}) → ${d2.num}; the same arc element throughout, hidden at zero`);
    }

    // GLIDE (V4 4.2): Goals/Practice, the Hands-on tabs and a Review filter each move ONE shared pill, which animates
    // (Full motion) from the old choice to the new one and comes to rest exactly under it
    {
      const glides = await A.evaluate(async () => {
        const raf2 = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
        const test = async (seg, pick) => {
          const box = document.querySelector(seg); if (!box) return { none: seg };
          const pill = box.querySelector('.sq-m-glide'), x0 = pill.getBoundingClientRect().left;
          const b = pick(box); if (!b) return { none: seg + ' (no other choice)' };
          b.click(); await raf2();
          // read the control again: Hands-on renders it in each stage, so a switch can mount a new copy (it glides from
          // the old copy's place, useGlide's shared name); either way exactly one pill must be animating to the new choice
          const box2 = document.querySelector(seg), pill2 = box2.querySelector('.sq-m-glide');
          const anims = pill2.getAnimations().length, remounted = box2 !== box;
          const mid = pill2.getBoundingClientRect().left;
          await window.sqT.frame();
          const on = box2.querySelector('[aria-pressed="true"]'), pr = pill2.getBoundingClientRect(), br = on.getBoundingClientRect();
          return { anims, same: document.querySelectorAll(seg + ' .sq-m-glide').length === 1, remounted, moved: Math.abs(pr.left - x0) > 1 || Math.abs(mid - pr.left) > 1,
            under: Math.abs(pr.left - br.left) < 1.5 && Math.abs(pr.width - br.width) < 1.5 };
        };
        const out = {};
        await window.sqT.nav('Job prep');
        out.jobprep = await test('.sq-glidetabs', box => box.querySelector('button[aria-pressed="false"]'));
        await window.sqT.nav('Hands-on');
        out.handson = await test('.sq-glidetabs', box => box.querySelector('button[aria-pressed="false"]'));
        await window.sqT.nav('Review');
        out.review = await test('.sq-rv-filter', box => box.querySelector('button[aria-pressed="false"]'));
        return out;
      });
      const bad = Object.entries(glides).filter(([, g]) => g.none || !g.anims || !g.same || !g.moved || !g.under);
      if (bad.length) fail(`glide: ${JSON.stringify(glides)}`);
      else ok('glide: Job prep Goals/Practice, the Hands-on tabs and the Review filter each move one shared pill, animated, to rest under the new choice');
    }

    // V4 WAVE 3. PRACTICE RANK in the XP slot: the engine's rank from earned XP (seeded 640 → Tier 1 Tech, next Junior Analyst at 800; the distance is checked from the XP saved at that moment)
    {
      const wide = await A.evaluate(async () => {
        await window.sqT.nav('Guide');
        const st = document.querySelector('.sq-rankstat'); if (!st) return { none: true };
        const inline = getComputedStyle(st.querySelector('.sq-rankinline')).display, btn = document.querySelector('.sq-rankbtn').getClientRects().length;
        const slot = getComputedStyle(st.querySelector(':scope > b')); st.click(); await window.sqT.frame();
        const pop = document.querySelector('#sq-rank'), open = pop.matches(':popover-open'), text = pop.textContent; pop.hidePopover(); await window.sqT.frame();
        const closedShown = pop.getClientRects().length > 0;   // a closed detail must not be drawn (a bare display rule once showed it)
        const xp = JSON.parse(localStorage.getItem('skillquest-web-v1') || '{}').xp;   // the XP saved NOW: earlier steps may have earned some
        return { xp, stat: st.textContent, inline, btn, open, text, closedShown, tnum: slot.fontVariantNumeric, minW: slot.minWidth };
      });
      await A.size(390, 844);
      const narrow = await A.evaluate(async () => {
        await window.sqT.frame();
        const rb = document.querySelector('.sq-rankbtn'), shown = !!rb?.getClientRects().length; rb?.click(); await window.sqT.frame();
        const pop = document.querySelector('#sq-rank'), r = pop.getBoundingClientRect(), open = pop.matches(':popover-open'); pop.hidePopover(); await window.sqT.frame();
        return { shown, open, fits: r.left >= 0 && r.right <= innerWidth + .5 && r.bottom <= innerHeight + .5, over: document.documentElement.scrollWidth - innerWidth };
      });
      await A.size(1366, 768);
      if (wide.none) fail('Practice rank: no XP slot on Guide');
      // the expected rank and distance come from the saved XP and the engine's table (Tier 1 Tech 400, Junior Analyst 800)
      else if (!(wide.xp >= 400 && wide.xp < 800)) fail(`Practice rank: the walk left ${wide.xp} XP, outside the Tier 1 Tech band this check covers`);
      else if (!/Practice rank/.test(wide.stat) || !/Tier 1 Tech/.test(wide.stat) || wide.inline === 'none' || wide.btn) fail(`Practice rank (wide): ${JSON.stringify(wide)}`);
      else if (wide.closedShown) fail('Practice rank: the closed detail is still drawn on the page');
      else if (!wide.open || !wide.text.includes(`${800 - wide.xp} XP to Junior Analyst (at 800 XP)`) || !wide.text.includes(`${wide.xp} XP earned`) || !/measures activity/.test(wide.text)) fail(`Practice rank detail: ${wide.text}`);
      else if (!/tabular-nums/.test(wide.tnum) || wide.minW === '0px') fail(`the XP slot is not a stable slot (${wide.tnum}, ${wide.minW})`);
      else ok(`Practice rank in the XP slot: "${wide.stat}"; the detail gives the next threshold from the engine's own table; XP is a tabular slot (${wide.minW})`);
      if (!narrow.shown || !narrow.open || !narrow.fits || narrow.over > 0) fail(`Practice rank on a phone: ${JSON.stringify(narrow)}`);
      else ok('Practice rank on a phone: the narrow strip keeps a ★ button, and its detail opens inside the screen');
    }

    // KEYS TAB: the active screen's shortcuts come first, marked; Anywhere next
    {
      const keys = await A.evaluate(async () => {
        const out = {};
        for (const n of ['Guide', 'Study', 'Review', 'Job prep']) {
          await window.sqT.nav(n);
          document.querySelector('#sq-kit').showPopover(); await window.sqT.frame();
          // an earlier step left a search in the kit: clear it the way typing would (React reads the native value)
          const input = document.querySelector('#sq-kit .sq-kit-head input');
          Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, ''); input.dispatchEvent(new Event('input', { bubbles: true })); await window.sqT.frame();
          [...document.querySelectorAll('.sq-kit-tabs button')].find(b => /Keys/.test(b.textContent)).click(); await window.sqT.frame();
          const g = [...document.querySelectorAll('#sq-kit [data-keys]')];
          out[n] = { first: g[0]?.dataset.keys, here: 'here' in (g[0]?.dataset ?? {}), label: g[0]?.querySelector('.sq-label').textContent, second: g[1]?.dataset.keys };
          [...document.querySelectorAll('.sq-kit-tabs button')][0].click();
          document.querySelector('#sq-kit').hidePopover(); await window.sqT.frame();
        }
        return out;
      });
      const want = { Guide: 'guide', Study: 'study', Review: 'review', 'Job prep': 'jobprep' };
      const bad = Object.entries(want).filter(([n, id]) => keys[n]?.first !== id || !keys[n].here || keys[n].second !== 'any');
      if (bad.length) fail(`Keys tab: ${JSON.stringify(keys)}`);
      else ok(`Keys tab: the active screen's group comes first and is marked (${Object.values(keys).map(k => k.label).join(' | ')}), then Anywhere`);
    }

    // A WRONG PICK: a border cue on the option's overlay, no sideways shake of the text being read
    {
      const wrong = await A.evaluate(async () => {
        await window.sqT.nav('Study');
        const sel = document.querySelector('.sq-telemetry select');
        for (const o of [...sel.options]) {
          sel.value = o.value; sel.dispatchEvent(new Event('change', { bubbles: true })); await window.sqT.frame();
          for (let k = 0; k < 14; k++) {
            const opts = [...document.querySelectorAll('.sq-opt:not(:disabled)')];
            if (opts.length > 1) {
              const o1 = opts[opts.length - 1], x0 = o1.getBoundingClientRect().left;
              o1.click(); await window.sqT.frame();                                     // pick, then Answer reveals it
              document.querySelector('.sq-dock [data-kind="primary"]:not(:disabled)')?.click();
              await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));   // the feedback is still running
              const w = document.querySelector('.sq-opt[data-state="wrong"]');
              if (w) {
                const own = w.getAnimations().map(a => a.animationName), all = w.getAnimations({ subtree: true }).map(a => a.animationName).filter(Boolean);
                return { own, all, moved: Math.abs(w.getBoundingClientRect().left - x0) > .5 && w === o1 };
              }
            }
            const f = document.querySelector('[data-face="front"]'); if (f) { f.click(); await window.sqT.frame(); }
            const got = [...document.querySelectorAll('.sq-dock .sq-btn')].find(b => /Got it/.test(b.textContent));
            if (got) got.click(); else document.querySelector('.sq-dock [data-kind="primary"]:not(:disabled)')?.click();
            await window.sqT.frame();
            document.querySelector('.sq-dock [data-kind="primary"]:not(:disabled)')?.click(); await window.sqT.frame();
          }
        }
        return null;
      });
      if (!wrong) fail('no wrong pick was reached in Study');
      else if (wrong.own.includes('sq-shake') || wrong.moved || !wrong.all.includes('sq-pulse')) fail(`wrong pick feedback: ${JSON.stringify(wrong)}`);
      else ok(`a wrong pick: a border cue on the option's overlay (${wrong.all.join(', ')}), no shake, the option stays in place`);
    }

    // CLOSED BOOK: during a practice exam the Field Kit button is disabled and "?" opens nothing
    {
      const exam = await A.evaluate(async () => {
        await window.sqT.nav('Job prep');
        document.querySelector('[data-tab="practice"]')?.click(); await window.sqT.frame();
        const go = document.querySelector('[data-practice^="exam:"] .sq-btn'); if (!go) return { none: true };
        go.click(); await window.sqT.frame();
        const inExam = !!document.querySelector('.sq-drill[data-run="exam"]');
        document.body.dispatchEvent(new KeyboardEvent('keydown', { key: '?', bubbles: true })); await window.sqT.frame();
        return { inExam, disabled: document.querySelector('.sq-kitbtn').disabled, open: document.querySelector('#sq-kit').matches(':popover-open') };
      });
      if (exam.none) fail('closed book: no practice exam start on Job prep');
      else if (!exam.inExam || !exam.disabled || exam.open) fail(`closed book: ${JSON.stringify(exam)}`);
      else ok('closed book: during a practice exam the Field Kit button is disabled and "?" opens nothing');
      await A.reload(); await A.evaluate(PAGE);
    }

    // OS REDUCED MOTION: the app goes Calm by itself; a look change is instant and a keycap press has no animation
    await A.size(1366, 768);
    await A.send('Emulation.setEmulatedMedia', { media: '', features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
    await A.reload(); await A.evaluate(PAGE);
    const osr = await A.evaluate(async () => {
      const motion = document.documentElement.dataset.motion;
      document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 't', bubbles: true })); await new Promise(r => setTimeout(r, 0));
      const layer = !!document.querySelector('.sq-lookfade');
      await window.sqT.nav('Study');
      const sel = document.querySelector('.sq-telemetry select');
      for (const o of [...sel.options]) {
        if (document.querySelector('.sq-opt[data-key="1"]:not(:disabled)')) break;
        sel.value = o.value; sel.dispatchEvent(new Event('change', { bubbles: true })); await window.sqT.frame();
      }
      return { motion, layer };
    });
    const osKey = await A.evaluate(() => document.querySelector('.sq-opt[data-key="1"]:not(:disabled)') ? '1' : document.querySelector('[data-key~="space"]:not(:disabled)') ? ' ' : null);
    if (osKey) await A.key(osKey, { hold: true });
    const osCap = await A.evaluate(k => { const c = document.querySelector(k === '1' ? '.sq-opt[data-key="1"] .sq-key' : '[data-key~="space"] kbd'); if (!c) return null;
      return { down: 'down' in c.dataset, anims: c.getAnimations().length + (c.closest('[data-key]')?.getAnimations().length ?? 0), dur: getComputedStyle(c).transitionDuration }; }, osKey);
    if (osKey) await A.send('Input.dispatchKeyEvent', { type: 'keyUp', key: osKey, code: osKey === ' ' ? 'Space' : 'Digit1', windowsVirtualKeyCode: osKey === ' ' ? 32 : 49 });
    await A.send('Emulation.setEmulatedMedia', { media: '', features: [] });
    if (osr.motion !== 'calm' || osr.layer) fail(`OS reduced motion: motion ${osr.motion}, cross-fade ${osr.layer}`);
    else if (!osCap || !osCap.down || osCap.anims || !/^0s(, 0s)*$/.test(osCap.dur)) fail(`OS reduced motion keycap: ${JSON.stringify(osCap)}`);
    else ok('OS reduced motion: the app is Calm by itself, the look changes instantly, and a keycap press is a static state');

    if (A.net.length) fail(`network requests from the standalone file: ${A.net.slice(0, 5).join(', ')}`); else ok('no http(s) request was made (network offline, proxy closed)');
    for (const e of A.errors) fail('console error (profile A): ' + e);

    /* ---------- profile B: a fresh browser, restored from the exported file ---------- */
    if (exported) {
      const B = await openBrowser('b');
      try {
        await B.size(1366, 768); await B.load(); await B.evaluate(PAGE);
        const empty = await B.evaluate(() => localStorage.getItem('skillquest-web-v1'));
        await B.evaluate(async () => { document.querySelector('.sq-lookbtn').click(); await window.sqT.frame(); });
        const { root } = await B.send('DOM.getDocument', { depth: -1 });
        const node = (await B.send('DOM.querySelector', { nodeId: root.nodeId, selector: '#sq-looks input[type="file"]' })).nodeId;
        await B.send('DOM.setFileInputFiles', { nodeId: node, files: [path.join(dl, file)] });
        await sleep(800);
        await B.reload(); await B.evaluate(PAGE);
        const restored = await B.evaluate(() => ({ s: window.sqT.saved(), streakShown: [...document.querySelectorAll('.sq-telemetry .sq-stat, .sq-dash *')].some(e => /streak/i.test(e.textContent) && e.textContent.includes(String(window.sqT.saved().streak))) }));
        const a = pick(exported), b = pick(restored.s);
        const diff = KEYS.filter(k => JSON.stringify(a[k]) !== JSON.stringify(b[k]));
        if (empty && JSON.parse(empty).xp) notes.push('profile B was not empty before the restore');
        if (diff.length) fail(`restore in a fresh profile lost or changed: ${diff.join(', ')}`);
        else ok(`restored in a fresh profile and reloaded: xp ${b.xp}, streak ${b.streak} (best ${b.best}), ${Object.keys(b.days).length} days with ${Object.values(b.days).reduce((n, d) => n + (d.reviews ?? 0), 0)} reviews, ${Object.keys(b.cards).length} cards, ${Object.keys(b.quiz).length} quiz answers, lessons and misses all equal${restored.streakShown ? '; the streak shows on screen' : ''}`);
        if (B.net.length) fail(`network requests (profile B): ${B.net.join(', ')}`);
        for (const e of B.errors) fail('console error (profile B): ' + e);
      } finally { await B.close(); }
    }
  } finally { await A.close(); }

  console.log(`\nartifacts: ${out}`);
  if (problems.length) { console.log(`${problems.length} release problem(s)`); process.exit(1); }
  console.log('release: every check passed');
}
main().catch(e => { console.log('FAIL', e.stack ?? e); process.exit(1); });
