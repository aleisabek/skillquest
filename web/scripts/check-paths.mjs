// V4 Wave 2 acceptance: the Linux Permissions path end to end, completion labels and XP, Reference without hint
// credit, Teach It Back, Recommended next, and the Security+ bridge. Fresh headless profile, network off, file://.
// Usage (from web/, after npm run build): npm run check:paths [-- 360x640]   (SQ_HTML overrides the file)
import { spawn, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const html = process.env.SQ_HTML ? path.resolve(process.env.SQ_HTML) : path.join(here, '..', 'dist', 'index.html');
const [W, H] = (process.argv[2] ?? '1366x768').split('x').map(Number);
const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const out = path.join(here, '..', '.tmp', `paths-${stamp}`);
fs.mkdirSync(out, { recursive: true });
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
async function openBrowser() {
  const profile = path.join(out, 'profile');
  fs.mkdirSync(profile, { recursive: true });
  const proc = spawn(findBrowser(), ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--remote-debugging-port=0',
    '--user-data-dir=' + profile, '--proxy-server=127.0.0.1:9', '--proxy-bypass-list=<-loopback>', '--disable-background-networking', 'about:blank'], { stdio: 'ignore' });
  const portFile = path.join(profile, 'DevToolsActivePort');
  for (let i = 0; i < 150 && !fs.existsSync(portFile); i++) await sleep(100);
  const port = fs.readFileSync(portFile, 'utf8').split('\n')[0];
  const target = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(t => t.type === 'page');
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((y, n) => { ws.onopen = y; ws.onerror = n; });
  const waiting = new Map(), errors = [], net = [];
  let id = 0;
  ws.onmessage = ev => {
    const m = JSON.parse(ev.data);
    if (m.id && waiting.has(m.id)) { waiting.get(m.id)(m); waiting.delete(m.id); }
    if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text);
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push(m.params.args.map(a => a.value ?? a.description).join(' '));
    if (m.method === 'Network.requestWillBeSent' && /^https?:/.test(m.params.request.url)) net.push(m.params.request.url);
  };
  const send = (method, params = {}) => new Promise((y, n) => { const k = ++id; waiting.set(k, m => (m.error ? n(new Error(method + ': ' + m.error.message)) : y(m.result))); ws.send(JSON.stringify({ id: k, method, params })); });
  await send('Page.enable'); await send('Runtime.enable'); await send('Network.enable'); await send('DOM.enable');
  await send('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
  await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: W < 600 });
  const evaluate = async (fn, ...a) => {
    const r = await send('Runtime.evaluate', { expression: `(${fn})(...${JSON.stringify(a)})`, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
    return r.result.value;
  };
  await send('Page.navigate', { url: pathToFileURL(html).href }); await sleep(1500);
  const close = async () => { try { await send('Browser.close'); } catch { /* gone */ } try { execFileSync('taskkill', ['/PID', String(proc.pid), '/T', '/F'], { stdio: 'ignore' }); } catch { /* gone */ } };
  return { send, evaluate, close, errors, net };
}

/* helpers that run in the page */
const PAGE = () => {
  const frame = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  const q = s => document.querySelector(s), qa = s => [...document.querySelectorAll(s)];
  const btn = re => qa('button').find(b => re.test(b.textContent.trim()) && b.getClientRects().length);
  /* the run on the card, read from React's own props (for a test only: it gives the model answer to type) */
  const run = () => {
    const el = q('.sq-drill .sq-dr-console') ?? q('.sq-drill .sq-fit > *') ?? q('.sq-drill .sq-dr-body > *'); if (!el) return null;
    const k = Object.keys(el).find(x => x.startsWith('__reactFiber$')); let f = el[k];
    while (f && !(f.memoizedProps && f.memoizedProps.r && f.memoizedProps.r.kind === 'set')) f = f.return;
    return f ? f.memoizedProps.r : null;
  };
  const typeIn = async (el, v) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); await frame(); };
  const nav = async name => { qa('.sq-navitem').find(b => b.textContent.trim() === name).click(); await frame(); };
  const saved = () => JSON.parse(localStorage.getItem('skillquest-web-v1') ?? '{}');
  /* solve the terminal task on the card: unaided (type the model answer) or with Hint first; returns false when none */
  const solve = async (opts = {}) => {
    const r = run(); const e = r?.entries[r.i]; if (!e || e.ex.kind !== 'term') return false;
    if (opts.ref) { btn(/Reference/)?.click(); await frame(); }
    if (opts.hint) { q('.sq-dock [data-key="h"]').click(); await frame(); }
    const cmd = q('#sq-cmd'); await typeIn(cmd, e.ex.t[2]); cmd.form.requestSubmit(); await frame();
    q('.sq-dock [data-kind="primary"]').click(); await frame();   // Next / See results
    return true;
  };
  const overflow = () => document.documentElement.scrollHeight > innerHeight + 1 || document.documentElement.scrollWidth > innerWidth + 1;
  window.sqP = { frame, q, qa, btn, run, typeIn, nav, saved, solve, overflow };
};

const b = await openBrowser();
try {
  await b.evaluate(PAGE);
  // 1. THE LESSON: Guide → the Permissions lesson → its last page offers the path's next step
  const lesson = await b.evaluate(async () => {
    const { q, qa, nav, frame } = window.sqP;
    await nav('Guide');
    const i = q('.sq-ls-filters input[type="search"]'); window.sqP.typeIn(i, 'Permissions'); await frame();
    const row = qa('.sq-wb-list .sq-row').find(r => /^Permissions/.test(r.textContent.trim())) ?? qa('.sq-wb-list .sq-row').find(r => /Permissions/.test(r.textContent));
    if (!row) return { err: 'no Permissions lesson in the list' };
    row.click(); await frame();
    for (let k = 0; k < 40 && !q('[data-path-go="perm"]'); k++) { const m = q('.sq-dock [data-kind="primary"]'); if (!m || m.disabled) break; m.click(); await frame(); }
    const go = q('[data-path-go="perm"]');
    return go ? { text: go.closest('.sq-pathnote').textContent } : { err: 'the lesson never offered "Next: Terminal practice"' };
  });
  if (lesson.err) fail('path step 1: ' + lesson.err); else ok(`path step 1 (lesson) hands over: "${lesson.text.slice(0, 120)}…"`);

  // 2. THE SET, unaided with the Reference opened: Cold Solve, XP equal to the saved XP change, the handoff
  const set1 = await b.evaluate(async () => {
    const { q, frame, run, solve, saved } = window.sqP;
    const xp0 = saved().xp ?? 0;
    q('[data-path-go="perm"]').click(); await frame();
    await new Promise(r => setTimeout(r, 300)); await frame();
    const r0 = run(); if (!r0) return { err: `the path did not start a Terminal set (screen ${q('.sq-navitem[aria-current="page"]')?.textContent.trim()}, drill ${!!q('.sq-drill')}, toast "${q('.sq-toast')?.textContent ?? ''}", console ${!!q('.sq-drill .sq-dr-console')})` };
    const title = r0.title, n = r0.entries.length, screen = q('.sq-navitem[aria-current="page"]')?.textContent.trim();
    let first = true, refNoHint = null;
    while (run() && !run().done) {
      if (first) { window.sqP.btn(/Reference/)?.click(); await frame(); refNoHint = { open: !!q('.sq-dr-refbody'), hinted: run().w.hinted, logHidden: !q('.sq-dr-log') }; window.sqP.btn(/Reference/)?.click(); await frame(); first = false; }
      if (!(await solve())) return { err: 'a non-terminal task in the path set' };
    }
    const xp1 = saved().xp;
    return { title, n, screen, refNoHint, stamp: q('.sq-stamp')?.textContent.trim() ?? null, xpLine: q('[data-xp]')?.textContent ?? '', xpShown: Number(q('[data-xp]')?.dataset.xp), xpSaved: xp1 - xp0,
      tally: [...document.querySelectorAll('.sq-tally > div')].map(d => d.textContent.trim()), path: q('.sq-drill [data-path="perm"]')?.textContent ?? '', main: q('.sq-dock [data-kind="primary"]')?.textContent.trim() };
  });
  if (set1.err) fail('path step 2: ' + set1.err);
  else {
    if (!set1.refNoHint?.open || set1.refNoHint.hinted || !set1.refNoHint.logHidden) fail(`Reference: ${JSON.stringify(set1.refNoHint)}`);
    else ok('Reference opens in the output region (the log steps aside, the input stays) and is not counted as a hint');
    if (set1.stamp !== '❄ Cold Solve') fail(`an unaided path set (Reference opened) did not show Cold Solve (${set1.stamp}; ${set1.xpLine})`);
    else ok(`unaided set of ${set1.n} on "${set1.title}" (${set1.screen}): ${set1.stamp}; ${set1.tally.join(' | ')}`);
    if (set1.xpShown !== set1.xpSaved || !(set1.xpSaved > 0)) fail(`XP shown ${set1.xpShown} != XP saved ${set1.xpSaved}`);
    else ok(`the debrief's XP (+${set1.xpShown}) equals the saved XP change (+${set1.xpSaved})`);
    if (!/You practiced/.test(set1.path) || !/Next: the lab/.test(set1.main ?? '')) fail(`the set's debrief has no path handoff (${set1.path.slice(0, 80)} / ${set1.main})`);
    else ok(`the debrief names the skill and gives one next action: "${set1.main}"`);
  }

  // 3. A HINT, a skip: no Cold Solve, each counted in its own tile
  const set2 = await b.evaluate(async () => {
    const { q, frame, run, solve } = window.sqP;
    q('.sq-dock .sq-btn:not([data-kind])')?.click(); await frame();   // "Another set" (same path set)
    if (!run() || run().done) return { err: 'Another set did not start' };
    await solve({ hint: true });
    const skip = [...document.querySelectorAll('.sq-dr-input .sq-btn')].find(b => b.textContent.trim() === 'Skip'); skip?.click(); await frame();
    while (run() && !run().done) if (!(await solve())) break;
    return { stamp: q('.sq-stamp')?.textContent.trim() ?? null, xpLine: q('[data-xp]')?.textContent ?? '', tally: [...document.querySelectorAll('.sq-tally > div')].map(d => d.textContent.trim()) };
  });
  if (set2.err) fail('hint run: ' + set2.err);
  else if (set2.stamp) fail(`a set with a hint and a skip still showed ${set2.stamp}`);
  else if (!/No Cold Solve: .*1 solved with a hint.*1 skipped/.test(set2.xpLine)) fail(`the reason is not stated (${set2.xpLine})`);
  else ok(`a hint and a skip rule out Cold Solve: "${set2.xpLine.trim()}" · ${set2.tally.join(' | ')}`);

  // 4. THE HANDOFF: SQL was the last tab; the lab opens on Labs, selected; a code → Code accepted, step 3, review, bridge
  const lab = await b.evaluate(async () => {
    const { q, frame } = window.sqP;
    q('.sq-dock [data-kind="primary"]').click(); await frame();   // Next: the lab
    const onLabs = q('[data-tab="labs"]')?.getAttribute('aria-pressed') === 'true', chosen = q('.sq-row[data-lab="permissions"]')?.getAttribute('aria-current') === 'true';
    // go to SQL and back through the path button again, to prove the Labs tab wins over the last console
    q('[data-tab="sql"]').click(); await frame();
    const before = { step3: !!q('[data-path="perm"]') };
    q('[data-tab="labs"]').click(); await frame();
    const step3 = q('.sq-wb-lab [data-path="perm"]')?.textContent ?? '';
    const input = q('#sq-labcode'); await window.sqP.typeIn(input, '758EC9'); input.form.requestSubmit();
    await new Promise(r => setTimeout(r, 1200)); await frame();
    const v = q('[data-code="accepted"]')?.textContent ?? '';
    const note = q('.sq-wb-lab [data-path="perm"]')?.textContent ?? '';
    const bridgeBtn = [...document.querySelectorAll('[data-bridge="perm"] button')][0];
    bridgeBtn?.click(); await frame();
    return { onLabs, chosen, before, step3, v, note, bridge: q('[data-bridge="perm"]')?.textContent ?? '' };
  });
  if (!lab.onLabs || !lab.chosen) fail(`the handoff did not open the permissions lab on the Labs tab (${JSON.stringify(lab)})`);
  else ok('"Next: the lab" opens Hands-on on the Labs tab with "Permission denied" selected');
  if (!/Code accepted/.test(lab.v) || /Cold Solve/.test(lab.v.replace('not rated Cold Solve', ''))) fail(`lab completion label: ${lab.v}`);
  else ok(`a matching code shows "Code accepted", and no Cold Solve from a code alone`);
  if (!/step 3 of 3 · done/.test(lab.note) || /next card review for this skill is on/.test(lab.note)) fail(`path step 3 note: ${lab.note}`);
  else ok(`step 3 states the skill; no review date while the scheduler has none recorded ("${lab.note.match(/Review:[^.]*\./)?.[0]}")`);
  if (!/4\.5/.test(lab.bridge) || !/Permissions assignments and implications/.test(lab.bridge) || !/not an exam question/.test(lab.bridge)) fail(`bridge: ${lab.bridge.slice(0, 200)}`);
  else ok('the Security+ bridge appears after the evidence, names SY0-801 objective 4.5 and its term, and makes no exam-question claim');

  // 5. A RECORDED REVIEW DATE is shown once the scheduler has one: a skill card is scheduled through a merge import
  {
    const S = await b.evaluate(() => window.sqP.saved());
    const due = '2026-12-01';
    const file = path.join(out, 'with-card.json');
    fs.writeFileSync(file, JSON.stringify({ ...S, cards: { ...(S.cards ?? {}), c7: { box: 1, due, seen: '2026-11-18' }, c27: { box: 1, due: '2026-11-01', seen: '2026-10-30' } } }));
    await b.evaluate(async () => { document.querySelector('.sq-lookbtn').click(); await window.sqP.frame(); });
    const { root } = await b.send('DOM.getDocument', { depth: -1 });
    const node = (await b.send('DOM.querySelector', { nodeId: root.nodeId, selector: '#sq-looks input[type="file"]' })).nodeId;
    await b.send('DOM.setFileInputFiles', { nodeId: node, files: [file] });
    await sleep(900);
    const note = await b.evaluate(async () => { document.querySelector('#sq-looks').hidePopover(); await window.sqP.frame(); return document.querySelector('.sq-wb-lab [data-path="perm"]')?.textContent ?? ''; });
    const want = new Date(due + 'T12:00:00').toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
    if (!note.includes('next card review for this skill is on') || !note.includes(want)) fail(`a recorded review date is not shown (${note.slice(0, 200)}; want ${want})`);
    else ok(`with a card scheduled, step 3 shows the recorded date: "${note.match(/Review:[^)]*\)/)?.[0]}"`);
  }

  // 6. TEACH IT BACK: a pilot card shows its points after the flip; Again and Got it stay in the dock
  const tb = await b.evaluate(async () => {
    const { q, qa, frame, nav } = window.sqP;
    await nav('Study');
    // the import in step 5 made pilot card c27 (Least privilege) due, so the scheduler puts it in the next Security session; Linux (c7, c9, c377) is the fallback
    for (const track of ['sec', 'linux']) {
    const sel = q('.sq-telemetry select'); sel.value = track; sel.dispatchEvent(new Event('change', { bubbles: true })); await frame();
    for (let k = 0; k < 120; k++) {
      const front = q('[data-face="front"]');
      (window.__seen ??= []).push(front ? 'F:' + front.textContent.slice(0, 30) : q('.sq-opt') ? 'Q' : 'other:' + (q('.sq-dock [data-kind="primary"]')?.textContent ?? ''));
      if (front) { front.click(); await frame(); }
      const pts = q('[data-teachback]');
      if (pts) {
        const dock = qa('.sq-dock .sq-btn').map(b => b.textContent.trim());
        return { items: qa('[data-teachback] li').map(l => l.textContent), dock, overflow: window.sqP.overflow(), prompt: q('[data-kind="prompt"]')?.textContent.trim() };
      }
      const main = q('.sq-dock [data-kind="primary"]:not(:disabled)'); if (q('[data-face="back"]')) { qa('.sq-dock .sq-btn').find(b => /Got it/.test(b.textContent))?.click(); }
      else if (q('.sq-opt:not(:disabled)')) { q('.sq-opt:not(:disabled)').click(); await frame(); main?.click(); await frame(); q('.sq-dock [data-kind="primary"]:not(:disabled)')?.click(); }
      else main?.click();
      await frame();
    }
    }
    return { seen: window.__seen ?? [] };
  });
  if (!tb || tb.seen) fail(`no Teach It Back card came up in 240 Security and Linux items (${JSON.stringify(tb?.seen?.slice(0, 30))})`);
  else if (!tb.dock.some(t => /Again/.test(t)) || !tb.dock.some(t => /Got it/.test(t))) fail(`Teach It Back: the rating buttons moved (${tb.dock.join(' | ')})`);
  else if (tb.overflow) fail('Teach It Back: the page overflows');
  else ok(`Teach It Back on "${tb.prompt}": ${tb.items.join(' / ')}; dock still ${tb.dock.join(' | ')}`);

  // 7. RECOMMENDED NEXT in the Terminal console
  const rec = await b.evaluate(async () => {
    const { q, frame, nav } = window.sqP;
    await nav('Hands-on'); q('[data-tab="term"]').click(); await frame();
    const r = q('.sq-dr-item[data-rec]');
    return r ? { set: r.dataset.set, text: r.textContent } : null;
  });
  if (!rec) fail('the Terminal list recommends nothing'); else ok(`Recommended next: ${rec.set} ("${rec.text.replace(/\s+/g, ' ').slice(0, 110)}")`);

  // 8. CLOUD SECURITY PATH (3.7). First, its prerequisites hold: on a fresh profile the IAM lesson is a preview, no path.
  const openIam = async () => b.evaluate(async () => {
    const { q, qa, nav, frame, typeIn } = window.sqP;
    await nav('Today'); await nav('Guide');
    const back = q('.sq-wb-back'); if (back && back.getClientRects().length) { back.click(); await frame(); }
    await typeIn(q('.sq-ls-filters input[type="search"]'), 'IAM'); await frame();
    const row = qa('.sq-wb-list .sq-row').find(r => /IAM/.test(r.textContent)); if (!row) return { err: 'no IAM lesson' };
    row.click(); await frame();
    for (let k = 0; k < 40 && !q('[data-path-go="cloud"]'); k++) { const m = q('.sq-dock [data-kind="primary"]'); if (!m || m.disabled) break; m.click(); await frame(); }
    return { path: !!q('[data-path-go="cloud"]'), preview: /Preview/.test(document.body.textContent) };
  });
  const cloudLocked = await openIam();
  if (cloudLocked.err) fail('cloud: ' + cloudLocked.err);
  else if (cloudLocked.path) fail('the Cloud path is offered while Cloud Security is still locked');
  else ok(`Cloud Security prerequisites hold: the IAM lesson is a preview${cloudLocked.preview ? ' (it says so)' : ''} and offers no path`);
  // open the track the engine's own way (a started skill keeps its track open) with a merge import, then walk the path
  {
    const S = await b.evaluate(() => window.sqP.saved());
    const day = await b.evaluate(() => { const d = new Date(Date.now() - 4 * 3600e3); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); });
    const file = path.join(out, 'cloud-open.json');
    fs.writeFileSync(file, JSON.stringify({ ...S, mastery: { ...(S.mastery ?? {}), 'quiz:cloud:IAM & least privilege': { s: 10, n: 1, right: 0, last: day } } }));
    await b.evaluate(async () => { document.querySelector('.sq-lookbtn').click(); await window.sqP.frame(); });
    const { root } = await b.send('DOM.getDocument', { depth: -1 });
    const node = (await b.send('DOM.querySelector', { nodeId: root.nodeId, selector: '#sq-looks input[type="file"]' })).nodeId;
    await b.send('DOM.setFileInputFiles', { nodeId: node, files: [file] });
    await sleep(900);
    await b.evaluate(async () => { document.querySelector('#sq-looks').hidePopover(); await window.sqP.frame(); });
  }
  const opened = await openIam();
  const cloud = opened.path ? await b.evaluate(async () => {
    const { q, frame, run } = window.sqP;
    const go = q('[data-path-go="cloud"]');
    const step1 = go.closest('.sq-pathnote').textContent;
    go.click(); await frame();
    const r0 = run(); if (!r0) return { err: 'Policy practice did not start' };
    const set = { title: r0.title, n: r0.entries.length, screen: q('.sq-navitem[aria-current="page"]')?.textContent.trim() };
    for (let k = 0; k < 30 && run() && !run().done; k++) {
      const o = q('.sq-drill .sq-opt:not(:disabled)'); if (o && !run().w.answered) { o.click(); await frame(); }
      q('.sq-dock [data-kind="primary"]:not(:disabled)')?.click(); await frame();
    }
    const debrief = q('.sq-drill [data-path="cloud"]')?.textContent ?? '';
    const main = q('.sq-dock [data-kind="primary"]')?.textContent.trim();
    q('.sq-dock [data-kind="primary"]').click(); await frame();
    const pbqTitle = [...document.querySelectorAll('.sq-drill .sq-crumbs > span')].map(x => x.textContent).join(' › ');
    const screen2 = q('.sq-navitem[aria-current="page"]')?.textContent.trim();
    for (let k = 0; k < 4 && !q('.sq-dr-pbq[data-done]'); k++) {
      [...document.querySelectorAll('.sq-dock .sq-btn')].find(x => /Show answer/.test(x.textContent))?.click(); await frame();
      q('.sq-dock [data-kind="primary"]')?.click(); await frame();
    }
    const end = q('.sq-drill [data-path="cloud"]')?.textContent ?? '', endMain = q('.sq-dock [data-kind="primary"]')?.textContent.trim();
    q('.sq-dock [data-kind="primary"]').click(); await frame();
    return { step1, set, debrief, main, pbqTitle, screen2, end, endMain, after: q('.sq-navitem[aria-current="page"]')?.textContent.trim() };
  }) : { err: 'the opened IAM lesson offers no Cloud path' };
  if (cloud.err) fail('cloud path: ' + cloud.err);
  else {
    ok(`cloud step 1: "${cloud.step1.slice(0, 150)}…"`);
    if (!/Policy practice/.test(cloud.set.title) || cloud.set.n < 1) fail(`cloud step 2 set: ${JSON.stringify(cloud.set)}`);
    else ok(`cloud step 2: ${cloud.set.n} questions, "${cloud.set.title}" on ${cloud.set.screen}`);
    if (!/From reading policies to incident response/.test(cloud.debrief) || !/Next: the PBQ/.test(cloud.main ?? '')) fail(`cloud debrief: ${cloud.debrief.slice(0, 160)} / ${cloud.main}`);
    else ok('the debrief explains the step from policy reading to incident response and offers the PBQ');
    if (!/Leaked key first moves/.test(cloud.pbqTitle)) fail(`the path launched "${cloud.pbqTitle}"`);
    else ok(`the path launched "${cloud.pbqTitle}" (on ${cloud.screen2})`);
    if (!/step 3 of 3 done/.test(cloud.end) || !/Review/.test(cloud.endMain ?? '') || cloud.after !== 'Review') fail(`cloud end: ${cloud.end.slice(0, 160)} / ${cloud.endMain} → ${cloud.after}`);
    else ok('the PBQ result connects to Review: "Next: Review" opens the Review screen');
  }
  // the path's PBQ is the named one every time; Job prep's round still draws mixed tasks
  const pbqs = await b.evaluate(async () => {
    const { q, qa, nav, frame } = window.sqP;
    const read = () => { const el = q('.sq-drill .sq-dr-pbq'); const key = Object.keys(el).find(x => x.startsWith('__reactFiber$')); let f = el[key];
      while (f && !(f.memoizedProps?.r?.kind === 'pbq')) f = f.return; return f.memoizedProps.r.list.map(t => t.title); };
    const round = [];
    await nav('Job prep'); q('[data-tab="practice"]')?.click(); await frame();
    for (let k = 0; k < 3; k++) {
      q('[data-practice="pbq"] .sq-btn').click(); await frame();
      round.push(read());
      qa('.sq-dock .sq-btn').find(x => /End round|Close/.test(x.textContent))?.click(); await frame();
    }
    return round;
  });
  const named = [];
  for (let k = 0; k < 3; k++) {
    await openIam();
    named.push(await b.evaluate(async () => {
      const { q, frame, run } = window.sqP;
      q('[data-path-go="cloud"]').click(); await frame();
      for (let j = 0; j < 30 && run() && !run().done; j++) { const o = q('.sq-drill .sq-opt:not(:disabled)'); if (o && !run().w.answered) { o.click(); await frame(); } q('.sq-dock [data-kind="primary"]:not(:disabled)')?.click(); await frame(); }
      q('.sq-dock [data-kind="primary"]').click(); await frame();
      const t = [...document.querySelectorAll('.sq-drill .sq-crumbs > span')].map(x => x.textContent).join(' › ');
      [...document.querySelectorAll('.sq-dock .sq-btn')].find(x => /End round|Close/.test(x.textContent))?.click(); await frame();
      return t;
    }));
  }
  if (!named.every(t => /Leaked key first moves/.test(t))) fail(`the path's PBQ was not always the named one: ${named.join(' | ')}`);
  else ok(`the path launched "Leaked key first moves" ${named.length} times out of ${named.length}`);
  const mixed = pbqs.every(l => l.length === 4) && new Set(pbqs.flat()).size > 1;
  if (!mixed) fail(`Job prep's PBQ round is not a mixed round of 4: ${JSON.stringify(pbqs)}`);
  else ok(`Job prep's PBQ round still draws 4 mixed tasks (${new Set(pbqs.flat()).size} different titles over 3 rounds)`);

  if (b.net.length) fail('network requests: ' + b.net.join(', '));
  for (const e of b.errors) fail('console error: ' + e);
} catch (e) { fail('crashed: ' + (e.stack ?? e)); }
finally { await b.close(); }
console.log(`\n${W}x${H}: ${problems.length ? problems.length + ' problem(s)' : 'all path checks passed'}`);
process.exit(problems.length ? 1 : 0);
