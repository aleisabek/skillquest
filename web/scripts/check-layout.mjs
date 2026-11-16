// Real-browser check of the zero-scroll rule (npm run check:layout, after npm run build).
// Opens dist/index.html in headless Chrome or Edge and, for every look x layout x text size x screen size, walks a
// whole study session through the real buttons. At every step:
//   - the page does not scroll, up/down or sideways
//   - the focal card, the telemetry strip and every dock button are fully on screen, nothing in the strip or the dock
//     is clipped, and the card is inside the stage well and no wider than --sq-card-max
//   - opening the nav never puts it on top of the card: it reflows the stage (640px and wider) or dims it (phones)
//   - the card body fits its box (or has reached the last-resort step, internal scroll, which is counted and reported)
//   - the main button has not moved since the previous step
//   - the evidence drawer is closed on an untouched item, and opens only as study/evidenceMode.ts says
//   - motion: every step is measured AT REST (running entrances are jumped to their end first), nothing that entered
//     keeps a transform afterwards, and in Calm nothing animates at all
// The screens that are not built yet carry the motion samples; each is opened and its sample played, same rules.
// Any console error or uncaught exception fails the run. Skips (passing) when no browser is installed, except in CI.
import { spawn, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const SIZES = [{ name: 'phone 390x844', width: 390, height: 844 }, { name: 'small phone 360x640', width: 360, height: 640 },
  { name: 'half screen 768x800', width: 768, height: 800 }, { name: 'laptop 1366x768', width: 1366, height: 768 }, { name: 'short laptop 1280x600', width: 1280, height: 600 }];

function findBrowser() {
  if (process.env.CHROME_PATH && fs.existsSync(process.env.CHROME_PATH)) return process.env.CHROME_PATH;
  if (process.platform === 'win32') {
    for (const r of [process.env['ProgramFiles(x86)'], process.env.ProgramFiles, process.env.LOCALAPPDATA].filter(Boolean))
      for (const p of ['Microsoft/Edge/Application/msedge.exe', 'Google/Chrome/Application/chrome.exe'])
        if (fs.existsSync(path.join(r, p))) return path.join(r, p);
    return null;
  }
  for (const n of ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser', 'microsoft-edge'])
    try { return execFileSync('which', [n], { encoding: 'utf8' }).trim(); } catch { /* try the next name */ }
  const mac = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
  return fs.existsSync(mac) ? mac : null;
}
// node scripts/check-layout.mjs 360   -> only the sizes whose name contains "360" (quicker while working on one size)
const ONLY = process.argv[2];
const sleep = ms => new Promise(r => setTimeout(r, ms));

/* Runs inside the page. Drives the real UI and returns { problems, steps, scrolled }. */
const WALK = async () => {
  const twoFrames = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  // An animation that ends (the ambient loops never do, and are left alone).
  const running = () => document.getAnimations().filter(a => Number.isFinite(a.effect?.getComputedTiming().endTime));
  // Two frames for React and layout, then every entrance and transition is jumped to its end. A card caught half way
  // through a slide is not a layout problem, and waiting for each one would turn four minutes into forty.
  const frame = async () => { await twoFrames(); for (const a of running()) { try { a.finish(); } catch { /* already over */ } } };
  const problems = [], seen = new Set();
  let steps = 0, scrolled = 0, sampleSteps = 0, sampleScrolled = 0;
  const lookBtn = text => [...document.querySelectorAll('#sq-looks .sq-seg button')].find(b => b.textContent.trim().startsWith(text));
  let select = document.querySelector('.sq-telemetry select');   // re-read after visiting another screen (it is re-made)
  const tracks = [...select.options].map(o => o.value);
  let combo = 0;
  for (const tile of document.querySelectorAll('#sq-looks .sq-tile')) {
    tile.click();
    for (const layout of ['Classic', 'Watchfloor']) {
      lookBtn(layout).click();
      for (const size of ['Normal', 'Larger']) {
        lookBtn(size).click();
        // a different track each time, so every track's content is walked several times over
        select.value = tracks[combo++ % tracks.length];
        select.dispatchEvent(new Event('change', { bubbles: true }));
        const where = `${tile.dataset.theme} / ${layout} / ${size} / ${select.value}`;
        const say = msg => { const k = where + ': ' + msg; if (!seen.has(k)) { seen.add(k); problems.push(k); } };
        // The nav. Opened (in Calm, so there is no transition to wait for) it must sit beside the card, or over a scrim.
        const menu = document.querySelector('.sq-menubtn'), shell = document.querySelector('.sq-shell');
        if (getComputedStyle(menu).display !== 'none' !== (layout === 'Watchfloor')) say('menu button shown in the wrong layout');
        if (layout === 'Watchfloor') {
          await frame();   // let whatever the track change started come to rest before Calm is judged
          lookBtn('Calm').click(); menu.click(); await twoFrames();
          if (running().length) say(`${running().length} animation(s) or transition(s) started in Calm`);
          const nav = document.querySelector('.sq-nav').getBoundingClientRect(), card = document.querySelector('.sq-frame').getBoundingClientRect();
          const over = nav.right > card.left + 0.5 && nav.left < card.right - 0.5 && nav.bottom > card.top + 0.5 && nav.top < card.bottom - 0.5;
          const scrim = getComputedStyle(document.querySelector('.sq-scrim')).display !== 'none';
          if (!nav.width) say('the nav did not open');
          if (over && (!scrim || innerWidth >= 640)) say('the open nav covers the card' + (scrim ? ' on a wide screen' : ' with no scrim'));
          if (nav.left < -0.5 || nav.right > innerWidth + 0.5 || nav.bottom > innerHeight + 0.5) say('the open nav is off screen');
          const body = document.querySelector('.sq-fit');
          if (body.dataset.density !== '3' && body.scrollHeight > body.clientHeight + 1) say('card body clipped while the nav is open');
          if (!scrim) for (const sel of ['.sq-telemetry', '.sq-dock']) { const box = document.querySelector(sel).getBoundingClientRect();
            for (const el of document.querySelectorAll(sel + ' select, ' + sel + ' button')) { const r = el.getBoundingClientRect();
              if (r.width && r.right > box.right + 0.5) say(`clipped inside ${sel} while the nav is open: "${el.textContent.trim().slice(0, 20)}"`); } }
          (scrim ? document.querySelector('.sq-scrim') : menu).click(); await frame();
          if (shell.dataset.nav !== 'closed') say('the nav did not close');
          lookBtn('Full').click(); await frame();
        }
        const cardMax = parseFloat(getComputedStyle(document.documentElement).fontSize) * 50;
        let home = null;
        for (let n = 0; n < 60; n++) {
          await frame();
          steps++;
          const de = document.documentElement, W = innerWidth, H = innerHeight;
          if (de.scrollHeight > H + 1 || document.body.scrollHeight > H + 1) say('the page scrolls up/down');
          if (de.scrollWidth > W + 1) say('the page scrolls sideways');
          // the evidence drawer (study/evidenceMode.ts): closed on an untouched item, so the card has the stage; an
          // answered question opens it everywhere; a hint or a flipped card opens it only where it is a column
          const answered = document.querySelector('.sq-dock [data-kind="primary"]').textContent.startsWith('Next');
          const body = document.querySelector('.sq-fit');
          const engaged = answered || body.dataset.side === 'back' || body.dataset.hinted === 'true';
          const shown = document.querySelector('.sq-evidence').getClientRects().length > 0;
          const column = layout === 'Watchfloor' && W >= 900;
          if (shown !== (answered || (column && engaged))) say(`evidence drawer is ${shown ? 'shown' : 'hidden'} (column ${column}, answered ${answered}, engaged ${engaged})`);
          // entrance-only motion: once it has played, nothing is left holding a transform (that would kill hover and press)
          for (const el of document.querySelectorAll('.sq-frame, .sq-opt, .sq-dock .sq-btn, .sq-evidence')) {
            if (getComputedStyle(el).transform !== 'none') say(`${el.className.split(' ')[0]} still has a transform at rest`);
          }
          // the focal card: inside the stage well, never wider than --sq-card-max (50rem)
          const well = document.querySelector('.sq-stage').getBoundingClientRect(), cardBox = document.querySelector('.sq-frame').getBoundingClientRect();
          if (cardBox.width > cardMax + 1) say(`the focal card is ${Math.round(cardBox.width)}px wide, over the ${Math.round(cardMax)}px maximum`);
          if (cardBox.left < well.left - 0.5 || cardBox.right > well.right + 0.5 || cardBox.top < well.top - 0.5 || cardBox.bottom > well.bottom + 0.5) say('the focal card is outside the stage well');
          // nothing in the telemetry strip or the dock is cut off by its own panel
          for (const sel of ['.sq-telemetry', '.sq-dock']) { const box = document.querySelector(sel).getBoundingClientRect();
            for (const el of document.querySelectorAll(sel + ' select, ' + sel + ' .sq-stat, ' + sel + ' button, ' + sel + ' .sq-count')) { const r = el.getBoundingClientRect();
              if (r.width && (r.right > box.right + 0.5 || r.left < box.left - 0.5)) say(`clipped inside ${sel}: "${el.textContent.trim().slice(0, 20)}"`); } }
          if (document.querySelector('.sq-segs').getBoundingClientRect().width < 40) say('the progress bar has no room');
          for (const el of document.querySelectorAll('.sq-frame, .sq-telemetry, .sq-telemetry select, .sq-telemetry .sq-stat, .sq-dock button')) {
            const r = el.getBoundingClientRect();
            if (r.width && (r.top < -0.5 || r.left < -0.5 || r.bottom > H + 0.5 || r.right > W + 0.5)) say(`off screen: ${el.className || el.tagName} "${el.textContent.trim().slice(0, 20)}"`);
          }
          const fit = document.querySelector('.sq-fit');
          if (fit.dataset.density === '3') scrolled++;
          else if (fit.scrollHeight > fit.clientHeight + 1) say(`card body clipped at density ${fit.dataset.density}`);
          if (fit.scrollWidth > fit.clientWidth + 1) say('card body overflows sideways');
          const primary = document.querySelector('.sq-dock [data-kind="primary"]');
          const r = primary.getBoundingClientRect(), at = `${Math.round(r.left)},${Math.round(r.top)},${Math.round(r.width)}`;
          if (home && home !== at) say(`the main button moved (${home} -> ${at})`);
          home = at;
          if (primary.textContent.startsWith('New session')) break;
          if (primary.disabled) { const o = [...document.querySelectorAll('.sq-opt:not(:disabled)')]; o[n % o.length].click(); await frame(); }
          if (n % 3 === 0) document.querySelector('.sq-dock .sq-btn:not([data-kind])')?.click();   // sometimes Hint or Again
          else primary.click();
        }
      }
      // The screens that are not built yet each show a motion sample (motion/MotionSamples.tsx). Open each one, play
      // its sample, and hold it to the same rules, at the larger text size this layout was just left in.
      const navItems = () => [...document.querySelectorAll('.sq-navitem')];
      for (const name of navItems().map(b => b.textContent.trim()).filter(t => t !== 'Study')) {
        navItems().find(b => b.textContent.trim() === name).click(); await frame();
        const say = msg => { const k = `${tile.dataset.theme} / ${layout} / ${name}: ${msg}`; if (!seen.has(k)) { seen.add(k); problems.push(k); } };
        for (const play of [null, ...document.querySelectorAll('.sq-sample button')]) {
          if (play) { play.click(); await frame(); }
          sampleSteps++;
          const de = document.documentElement, fit = document.querySelector('.sq-fit');
          if (de.scrollHeight > innerHeight + 1 || de.scrollWidth > innerWidth + 1) say('the page scrolls');
          const well = document.querySelector('.sq-stage').getBoundingClientRect(), cardBox = document.querySelector('.sq-frame').getBoundingClientRect();
          if (cardBox.left < well.left - 0.5 || cardBox.right > well.right + 0.5 || cardBox.top < well.top - 0.5 || cardBox.bottom > well.bottom + 0.5) say('the card is outside the stage well');
          if (fit.dataset.density === '3') sampleScrolled++;
          else if (fit.scrollHeight > fit.clientHeight + 1) say(`card body clipped at density ${fit.dataset.density}`);
          if (fit.scrollWidth > fit.clientWidth + 1) say('card body overflows sideways');
        }
        if (!document.querySelector('.sq-sample')) say('no motion sample on this screen');
      }
      navItems().find(b => b.textContent.trim() === 'Study').click(); await frame();
      select = document.querySelector('.sq-telemetry select');
    }
  }
  return { problems, steps, scrolled, sampleSteps, sampleScrolled };
};

async function main() {
  const bin = findBrowser();
  const skip = why => { if (process.env.CI) { console.log('FAIL cannot run in CI:', why); process.exit(1); } console.log('layout check skipped:', why); };
  if (!bin) return skip('no Chrome or Edge installed');
  const html = path.join(here, '..', 'dist', 'index.html');
  if (!fs.existsSync(html)) { console.log('FAIL dist/index.html not found: run npm run build first'); process.exit(1); }
  const profile = path.join(here, '..', '.tmp', 'browser-profile');   // reused every run, never deleted
  fs.mkdirSync(profile, { recursive: true });
  const portFile = path.join(profile, 'DevToolsActivePort');
  if (fs.existsSync(portFile)) fs.unlinkSync(portFile);
  const args = ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--remote-debugging-port=0', '--user-data-dir=' + profile, 'about:blank'];
  if (process.platform === 'linux') args.unshift('--no-sandbox', '--disable-dev-shm-usage');
  const proc = spawn(bin, args, { stdio: 'ignore' });
  let bad = 0;
  try {
    for (let i = 0; i < 100 && !fs.existsSync(portFile); i++) await sleep(100);
    const port = fs.readFileSync(portFile, 'utf8').split('\n')[0];
    const target = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(t => t.type === 'page');
    const ws = new WebSocket(target.webSocketDebuggerUrl);
    await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
    const waiting = new Map(), errors = [];
    let id = 0, loaded = () => {};
    ws.onmessage = ev => {
      const m = JSON.parse(ev.data);
      if (m.id && waiting.has(m.id)) { waiting.get(m.id)(m); waiting.delete(m.id); }
      if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text);
      if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push(m.params.args.map(a => a.value ?? a.description).join(' '));
      if (m.method === 'Page.loadEventFired') loaded();
    };
    const send = (method, params = {}) => new Promise(ok => { waiting.set(++id, ok); ws.send(JSON.stringify({ id, method, params })); });
    await send('Page.enable'); await send('Runtime.enable');

    for (const size of SIZES.filter(s => !ONLY || s.name.includes(ONLY))) {
      await send('Emulation.setDeviceMetricsOverride', { width: size.width, height: size.height, deviceScaleFactor: 1, mobile: size.width < 600 });
      const load = new Promise(r => { loaded = r; });
      await send('Page.navigate', { url: pathToFileURL(html).href });
      await load; await sleep(300);
      const res = await send('Runtime.evaluate', { expression: `(${WALK})()`, awaitPromise: true, returnByValue: true });
      if (res.result.exceptionDetails) { bad++; console.log('FAIL', size.name, res.result.exceptionDetails.exception?.description ?? res.result.exceptionDetails.text); continue; }
      const { problems, steps, scrolled, sampleSteps, sampleScrolled } = res.result.result.value;
      for (const p of problems) { bad++; console.log(`FAIL ${size.name}: ${p}`); }
      console.log(`${problems.length ? 'bad ' : 'ok  '} ${size.name.padEnd(22)} ${steps} study steps checked, ${scrolled} needed the last-resort scroll (${(100 * scrolled / steps).toFixed(1)}%); ${sampleSteps} sample steps, ${sampleScrolled} scrolled`);
    }
    for (const e of errors) { bad++; console.log('FAIL console error:', e); }
    ws.close();
  } finally { proc.kill(); }
  if (bad) { console.log(`\n${bad} layout problem(s)`); process.exit(1); }
  console.log('\nlayout: every look, layout, text size and screen size fits one viewport');
}
main().catch(e => { console.log('FAIL', e); process.exit(1); });
