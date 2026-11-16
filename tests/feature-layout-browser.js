// Real-browser layout check: the safety net for styling changes. For every look, on a phone (390x844) and a laptop
// (1366x900), it opens the main screens and checks that
//   - the page never scrolls sideways,
//   - on a phone the header (logo and stats on one row, then the menu) stays short, and the menu is one row you swipe, not wrapped rows,
//   - on Today, "Next up" is on screen without scrolling,
//   - a page title's emoji keeps its own colors (the gradient title fill used to paint it as a flat block),
//   - the lesson section bar is plain chips, not a second copy of the header's glass panel.
// Same headless Chrome or Edge harness as feature-study-browser.js. Skips (passing) when no browser is installed,
// except in CI.
const { spawn, execFileSync } = require('child_process');
const fs = require('fs'), os = require('os'), path = require('path'), { pathToFileURL } = require('url');

function findBrowser(){
  if (process.env.CHROME_PATH && fs.existsSync(process.env.CHROME_PATH)) return process.env.CHROME_PATH;
  if (process.platform === 'win32') {
    const roots = [process.env['ProgramFiles(x86)'], process.env.ProgramFiles, process.env.LOCALAPPDATA].filter(Boolean);
    for (const r of roots) for (const p of ['Microsoft/Edge/Application/msedge.exe', 'Google/Chrome/Application/chrome.exe'])
      if (fs.existsSync(path.join(r, p))) return path.join(r, p);
    return null;
  }
  for (const n of ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser', 'microsoft-edge']) {
    try { return execFileSync('which', [n], { encoding: 'utf8' }).trim(); } catch (e) {}
  }
  if (fs.existsSync('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome')) return '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
  return null;
}
const sleep = ms => new Promise(r => setTimeout(r, ms));
let bad = 0; const fail = (...a) => { bad++; console.log('FAIL', ...a); };

/* the limits: a phone header at most this tall (it was ~230px with the menu wrapped onto two rows) */
const PHONE_HEADER_MAX = 160;
const SIZES = [{ name: 'phone', width: 390, height: 844, mobile: true }, { name: 'laptop', width: 1366, height: 900, mobile: false }];
const SCREENS = ['today', 'skills', 'tracks', 'terminal', 'sql', 'labs', 'interview', 'tickets', 'exams', 'review', 'progress', 'guide', 'acronyms', 'pbq'];

async function main(){
  const bin = findBrowser();
  const skip = why => { if (process.env.CI) fail('cannot run in CI:', why); else console.log('layout browser checks skipped:', why); };
  if (!bin) return skip('no Chrome or Edge installed');
  if (typeof WebSocket === 'undefined') return skip('this Node has no built-in WebSocket');
  const page = pathToFileURL(path.join(__dirname, '..', 'dist', 'SkillQuest.html')).href;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sq-layout-'));
  const args = ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--remote-debugging-port=0',
    '--user-data-dir=' + dir, '--window-size=1366,900', 'about:blank'];
  if (process.platform === 'linux') args.unshift('--no-sandbox', '--disable-dev-shm-usage');   /* CI runners */
  const proc = spawn(bin, args, { stdio: 'ignore' });
  /* on Windows, end the whole browser tree, plus anything still using this run's own profile folder */
  let stopped = false;
  const stop = () => { if (stopped) return; stopped = true;
    try { if (process.platform === 'win32') {
      const cp = require('child_process');
      cp.spawnSync('taskkill', ['/PID', String(proc.pid), '/T', '/F'], { stdio: 'ignore' });
      cp.spawnSync('powershell', ['-NoProfile', '-Command', "Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -like '*" + path.basename(dir) + "*' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }"], { stdio: 'ignore' });
    } else proc.kill(); } catch (e) {} };
  process.on('exit', stop);
  const guard = setTimeout(() => { fail('timed out after 150s'); stop(); process.exit(1); }, 150000);
  guard.unref();
  let ws;
  try {
    let port = 0;
    for (let i = 0; i < 150 && !port; i++) { await sleep(100); try { port = +fs.readFileSync(path.join(dir, 'DevToolsActivePort'), 'utf8').split('\n')[0]; } catch (e) {} }
    if (!port) throw new Error('browser did not open a DevTools port');
    const target = (await (await fetch('http://127.0.0.1:' + port + '/json/list')).json()).find(t => t.type === 'page');
    ws = new WebSocket(target.webSocketDebuggerUrl);
    await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
    let seq = 0; const waiting = new Map(), errors = [], events = [];
    ws.onmessage = m => {
      const d = JSON.parse(m.data);
      if (d.id && waiting.has(d.id)) { waiting.get(d.id)(d); waiting.delete(d.id); return; }
      if (d.method === 'Runtime.exceptionThrown') errors.push(d.params.exceptionDetails.exception ? d.params.exceptionDetails.exception.description : d.params.exceptionDetails.text);
      events.push(d.method);
    };
    const send = (method, params) => new Promise((ok, no) => {
      const id = ++seq; waiting.set(id, ok); ws.send(JSON.stringify({ id, method, params: params || {} }));
      setTimeout(() => { if (waiting.has(id)) { waiting.delete(id); no(new Error(method + ' got no answer in 20s')); } }, 20000);
    });
    const run = async expr => {
      const r = await send('Runtime.evaluate', { expression: '(async()=>{' + expr + '})()', awaitPromise: true, returnByValue: true });
      if (r.result && r.result.exceptionDetails) throw new Error(r.result.exceptionDetails.exception ? r.result.exceptionDetails.exception.description : r.result.exceptionDetails.text);
      return r.result && r.result.result ? r.result.result.value : undefined;
    };
    await send('Runtime.enable'); await send('Page.enable');
    await send('Page.navigate', { url: page });
    for (let i = 0; i < 100 && !events.includes('Page.loadEventFired'); i++) await sleep(100);
    await sleep(300);
    const looks = await run('return THEMES.slice()');
    if (!looks || !looks.length) throw new Error('no looks found');

    for (const size of SIZES) {
      await send('Emulation.setDeviceMetricsOverride', { width: size.width, height: size.height, deviceScaleFactor: 1, mobile: size.mobile });
      for (const look of looks) {
        /* motion off so nothing is mid-animation when it is measured; a fresh day, so Today has a "Next up" */
        const out = await run(`
          const out = [], sideways = () => document.documentElement.scrollWidth - window.innerWidth;
          document.documentElement.classList.add('calm'); applyTheme(${JSON.stringify(look)});
          for (const s of ${JSON.stringify(SCREENS)}) { go(s); window.scrollTo(0, 0); await new Promise(r => setTimeout(r, 0));   /* titles are split by a MutationObserver */
            const over = sideways(); if (over > 0) out.push(s + ': the page scrolls sideways by ' + over + 'px');
            if (${size.mobile}) {
              const tabs = document.querySelector('#nav .tabs'), btns = [...tabs.querySelectorAll('button')];
              const rows = new Set(btns.map(b => Math.round(b.getBoundingClientRect().top))).size;
              if (rows > 1) out.push(s + ': the menu wraps onto ' + rows + ' rows');
              const hh = document.querySelector('header').getBoundingClientRect().height;
              if (hh > ${PHONE_HEADER_MAX}) out.push(s + ': the header is ' + Math.round(hh) + 'px tall (limit ${PHONE_HEADER_MAX})');
            }
            /* a title's emoji must not be filled with the gradient (transparent text fill) */
            const ico = document.querySelector('h1 .ico');
            if (ico && getComputedStyle(ico).webkitTextFillColor === 'rgba(0, 0, 0, 0)') out.push(s + ': the title emoji is painted transparent');
            const h = document.querySelector('h1'), first = h && h.firstChild;
            if (first && first.nodeType === 3 && /^\\s*\\p{Extended_Pictographic}/u.test(first.textContent)) out.push(s + ': the title emoji was not split into its own span');
          }
          go('today'); window.scrollTo(0, 0);
          const nx = document.querySelector('#nextUp');
          if (!nx) out.push('today: no Next up button on a fresh day');
          else { const r = nx.getBoundingClientRect(); if (r.bottom > window.innerHeight) out.push('today: Next up is below the fold (bottom at ' + Math.round(r.bottom) + 'px of ' + window.innerHeight + ')'); }
          if (/Path:\\S/.test(view.textContent)) out.push('today: "Path:" has no space after it');
          /* a lesson's section bar: chips only, without the header menu's glass panel */
          vLesson(dailyPlan().ids[0], 'p0'); window.scrollTo(0, 0);
          const bar = document.querySelector('.lsteps');
          if (bar) { const cs = getComputedStyle(bar);
            if (cs.backgroundImage !== 'none' || parseFloat(cs.borderBottomWidth) > 0) out.push('lesson: the section bar has the header menu\\'s panel');
            if (${size.mobile}) { const rows = new Set([...bar.querySelectorAll('button')].map(b => Math.round(b.getBoundingClientRect().top))).size;
              if (rows > 1) out.push('lesson: the section bar wraps onto ' + rows + ' rows'); } }
          if (sideways() > 0) out.push('lesson: the page scrolls sideways by ' + sideways() + 'px');
          go('today');
          return out;`);
        (out || []).forEach(m => fail(size.name + ' · ' + look + ' · ' + m));
      }
    }
    /* "1 task types": counts read naturally */
    const plural = await run(`go('terminal'); return [...document.querySelectorAll('.mission p')].map(p => p.textContent).filter(t => /\\b1 task types\\b/.test(t));`);
    if (plural && plural.length) fail('terminal: "1 task types" is shown');
    await sleep(200);
    errors.filter(e => !/favicon|fonts\.g|net::ERR/i.test(e)).forEach(e => fail('page error:', e));
    console.log('layout browser checks | looks', looks.length, '| sizes', SIZES.length, '| screens', SCREENS.length + 1, '| browser', path.basename(bin), '| problems', bad);
  } catch (e) { fail(e.message); }
  finally {
    clearTimeout(guard);
    try { ws && ws.close(); } catch (e) {}
    stop();
    await sleep(300);
    try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e) {}
  }
  process.exitCode = bad ? 1 : 0;
}
main();
