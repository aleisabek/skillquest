// Real-browser check of the zero-scroll rule (npm run check:layout, after npm run build).
// Opens dist/index.html in headless Chrome or Edge and, for every look x layout x text size x screen size, walks a
// whole study session through the real buttons. At every step:
//   - the page does not scroll, up/down or sideways
//   - the focal card, the telemetry strip and every dock button are fully on screen, nothing in the strip or the dock
//     is clipped, and the card is inside the stage well and no wider than --sq-card-max
//   - opening the nav never puts it on top of the card: it reflows the stage (640px and wider) or dims it (phones)
//   - the card body fits its box (or has reached the last-resort step, internal scroll, which is counted and reported)
//   - the main button has not moved since the previous step
//   - the evidence rail is reserved from 1024px (study/evidenceMode.ts, App.tsx useReservedRail) and the card never moves
//     when it fills; elsewhere a verdict is said on the card. (Older wording follows.) From 900px it
//     is a column in both layouts and never covers the card
//   - motion: every step is measured AT REST (running entrances are jumped to their end first), nothing that entered
//     keeps a transform afterwards, and in Calm nothing animates at all
// The app opens on Today. Today, Review and Job prep are walked in every look and layout: Today's loop, strip and
// exam date (set, saved, removed); Review's four filters, a row's detail, and one retry answered and recorded (each size
// starts with one mistake from an earlier day and one fading question); Job prep's goals, each opened. Today's tiles
// must fit their card with no inner scroll (the drop-out ladder, today/Today.tsx), at both text sizes.
// The drills (drill/) are walked in every look and layout too: Today's Apply rep (it must tick the Apply step), a
// Terminal set (a wrong command answered, the shown answer typed in, the rest skipped), an SQL set (a wrong query whose
// typed markup must stay text, then the shown answer), a practice exam answered and submitted (it must be saved), a PBQ
// round checked task by task (the day's PBQ flag saved), an interview rep rated, and a ticket closed (its best saved).
// The Hands-on screen is walked for real in every look and layout: a lab is opened, a hint is taken, a wrong completion
// code is refused in words, and the right one goes UNVERIFIED -> VERIFYING -> VERIFIED and lands in the saved progress.
// The Guide screen is walked for real too: in every look and layout lessons are opened and pressed through to the end,
// page by page (a long section is several pages, never a scroll), one of them through its animated scene; a finished
// lesson must land in the saved progress, a locked one must not, and a lesson read on an earlier day must ask for recall first.
// Every size starts from an empty save (plus one lesson marked as read long ago, for that recall page). That is this check's OWN browser profile (web/.tmp/browser-profile) and the
// React app's own keys; the vanilla app's save is never opened by anything here.
// Any console error or uncaught exception fails the run. Skips (passing) when no browser is installed, except in CI.
import { spawn, execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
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
/* How long one screen size may take before the run is called stalled and the browser is closed (minutes). A size takes
   a few minutes; a page that stops answering would otherwise hold a headless browser, and its memory, forever. */
const SIZE_TIMEOUT_MS = (Number(process.env.SQ_LAYOUT_SIZE_TIMEOUT_MIN) || 20) * 60000;
/** p, or a rejection naming `what` once `ms` have passed (the timer never keeps the process alive by itself) */
const within = (p, ms, what) => new Promise((ok, no) => {
  const t = setTimeout(() => no(new Error(`${what}: no answer after ${Math.round(ms / 1000)}s`)), ms);
  t.unref?.();
  p.then(v => { clearTimeout(t); ok(v); }, e => { clearTimeout(t); no(e); });
});
/* `node scripts/check-layout.mjs 360` runs one size. A number matches a size's WIDTH exactly (so 768 is the half
   screen, not the 1366x768 laptop); WIDTHxHEIGHT runs that size even when it is not in the list (1024x768); any other
   text matches part of a size's name. Nothing matched is a failure, never a silent pass. */
function sizesToRun() {
  if (!ONLY) return SIZES;
  const custom = /^(\d{3,4})x(\d{3,4})$/.exec(ONLY);
  if (custom) {
    const [w, h] = [Number(custom[1]), Number(custom[2])];
    return SIZES.filter(s => s.width === w && s.height === h).concat(SIZES.some(s => s.width === w && s.height === h) ? [] : [{ name: `extra ${w}x${h}`, width: w, height: h }]);
  }
  if (/^\d+$/.test(ONLY)) return SIZES.filter(s => s.width === Number(ONLY));
  return SIZES.filter(s => s.name.includes(ONLY));
}

/* The labs and their completion codes, worked out the way ../src/labs.js says (and ../tests check):
   the first 6 hex characters of sha256("skillquest-lab:" + id), uppercased. */
const LABS = [...fs.readFileSync(path.join(here, '..', '..', 'src', 'labs.js'), 'utf8').matchAll(/\{id:'([a-z0-9-]+)',\s*title:/g)]
  .map(m => ({ id: m[1], code: createHash('sha256').update('skillquest-lab:' + m[1]).digest('hex').slice(0, 6).toUpperCase() }));

/* The lessons, read the way ../build.js loads them (one object, filled by every file in ../src/lessons), and the six
   that have an animated scene. The Guide screen must list every one of them. */
const LESSON_IDS = (() => {
  const LESSONS = {}, dir = path.join(here, '..', '..', 'src', 'lessons');
  for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.js')).sort()) new Function('LESSONS', fs.readFileSync(path.join(dir, f), 'utf8'))(LESSONS);
  return Object.keys(LESSONS);
})();
const SCENE_IDS = [...fs.readFileSync(path.join(here, '..', '..', 'src', 'scenes.js'), 'utf8').matchAll(/^SCENES\['([^']+)'\]/gm)].map(m => m[1]);
/* one lesson is saved as read on an earlier day, so its recall page is walked */
/* a lesson in a track that is open from the start (Security+): a locked track's lesson is a preview, with no recall page */
const OLD_READ = { id: LESSON_IDS.find(id => id.startsWith('quiz:sec:')) ?? LESSON_IDS[0], day: '2026-01-05' };
/* what every size starts from: that lesson, one mistake from an earlier day (its retry is due: question 0), and one
   question last answered right long ago, on two different days (it is fading: question 1) */
const SEED = {
  lessons: { [OLD_READ.id]: OLD_READ.day },
  miss: { q0: true }, missAt: { q0: OLD_READ.day },
  journal: [{ id: 'mcheck', key: 'quiz|check', kind: 'quiz', at: OLD_READ.day, count: 1, hits: [], done: false, why: null, d: ['sec', 1, 'check', [], 0, ''], your: '', sid: null, qi: 0 }],
  quiz: { q1: '2026-01-05' }, qfirst: { q1: '2026-01-01' },
};

/* Runs inside the page. Drives the real UI and returns { problems, steps, scrolled, ... }. */
const WALK = async (LABS, GUIDE) => {
  const twoFrames = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  // An animation that ends (the ambient loops never do, and are left alone).
  const running = () => document.getAnimations().filter(a => Number.isFinite(a.effect?.getComputedTiming().endTime));
  // Two frames for React and layout, then every entrance and transition is jumped to its end. A card caught half way
  // through a slide is not a layout problem, and waiting for each one would turn four minutes into forty.
  const frame = async () => { await twoFrames(); for (const a of running()) { try { a.finish(); } catch { /* already over */ } } };
  const problems = [], seen = new Set();
  let steps = 0, scrolled = 0, dashSteps = 0, dashScrolled = 0, retries = 0, labSteps = 0, labsPassed = 0, bench = 0, drillSteps = 0, drillsDone = 0;
  const walkedIds = new Set();   // a lesson visited again opens where it was left, not on its first section
  let guideSteps = 0, lessonsRead = 0, lessonsWalked = 0, scenesWalked = 0, pagesSplit = 0, stripScrolled = 0, lessonAt = GUIDE.start, recallSeen = 0;
  const saved = () => { try { return JSON.parse(localStorage.getItem('skillquest-web-v1') ?? '{}'); } catch { return {}; } };
  const lookBtn = text => [...document.querySelectorAll('#sq-looks .sq-seg button')].find(b => b.textContent.trim().startsWith(text));
  const navTo = async name => { [...document.querySelectorAll('.sq-navitem')].find(b => b.textContent.trim() === name).click(); await frame(); };
  // the app opens on Today (as the vanilla app does); the walk starts in Study
  if (document.querySelector('.sq-navitem[aria-current="page"]')?.textContent.trim() !== 'Today') problems.push('the app did not open on Today');
  await navTo('Study');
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
        const cardMax = parseFloat(getComputedStyle(document.documentElement).fontSize) * (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--sq-card-max')) || 50);   // the token in rem: 50, or 60 on a 1080p screen or larger (Dec 12)
        let home = null, stillAt = null;
        for (let n = 0; n < 60; n++) {
          await frame();
          steps++;
          const de = document.documentElement, W = innerWidth, H = innerHeight;
          if (de.scrollHeight > H + 1 || document.body.scrollHeight > H + 1) say('the page scrolls up/down');
          if (de.scrollWidth > W + 1) say('the page scrolls sideways');
          // the evidence drawer (study/evidenceMode.ts): closed on an untouched item, so the card has the stage; an
          // answered question opens it everywhere; a hint or a flipped card opens it only where it is a column
          // (900px and wider, in both layouts)
          const answered = document.querySelector('.sq-dock [data-kind="primary"]').textContent.startsWith('Next');
          const body = document.querySelector('.sq-fit');
          const engaged = answered || body.dataset.side === 'back' || body.dataset.hinted === 'true';
          const ev0 = document.querySelector('.sq-evidence'), shown = ev0.getClientRects().length > 0;
          const reserved = 'reserve' in shell.dataset, column = W >= 900;
          /* V4: from 1024px (with room) the rail is reserved: always there, filled once the item is engaged. Elsewhere
             nothing opens by itself, and an answered question says its verdict on the card, with Why this answer? */
          if (shown !== reserved) say(`evidence is ${shown ? 'shown' : 'hidden'} (reserved ${reserved}, answered ${answered}, engaged ${engaged})`);
          if (reserved && engaged && 'idle' in ev0.dataset) say('an engaged item left the reserved evidence rail empty');
          if (reserved && !engaged && !('idle' in ev0.dataset)) say('an untouched item filled the evidence rail');
          if (!reserved && answered && body.dataset.side === 'quiz' && !document.querySelector('.sq-inverdict')) say('an answered question shows no verdict on the card');
          if (!reserved && answered && document.querySelector('.sq-inverdict') && ![...document.querySelectorAll('.sq-inverdict .sq-btn')].some(b => b.textContent.startsWith('Why this answer?'))) say('the verdict on the card has no Why this answer?');
          if (document.querySelector('.sq-stage p div, .sq-evidence p div')) say('a block (div) sits inside a paragraph');
          /* once a run: Why this answer? moves the focus into the evidence, and Close gives it back (never the page body) */
          if (!reserved && answered && !window.__sqEvFocus) {
            const why = [...document.querySelectorAll('.sq-inverdict .sq-btn')].find(b => b.textContent.startsWith('Why this answer?'));
            if (why) { window.__sqEvFocus = true; why.focus(); why.click(); await frame(); await frame();
              if (!document.querySelector('.sq-evidence')?.contains(document.activeElement)) say('Why this answer? left the focus outside the evidence');
              document.querySelector('.sq-evidence [aria-label="Close evidence"]')?.click(); await frame(); await frame();
              const a = document.activeElement;
              if (!a || a === document.body) say('closing the evidence dropped the focus to the page');
              else if (a !== why) say(`closing the evidence did not return the focus to Why this answer? (${a.textContent.trim().slice(0, 20)})`); }
          }
          /* the card holds still while the rail fills: same item, same left edge and width before and after the reveal */
          { const fb = document.querySelector('.sq-frame').getBoundingClientRect(), key = `${document.querySelector('.sq-frame .sq-framehead')?.textContent}`;
            if (reserved && stillAt && stillAt.key === key && (Math.abs(stillAt.left - fb.left) > 1 || Math.abs(stillAt.width - fb.width) > 1))
              say(`the card moved when its evidence filled (${Math.round(stillAt.left)}→${Math.round(fb.left)}, ${Math.round(stillAt.width)}→${Math.round(fb.width)})`);
            stillAt = reserved && !engaged ? { key, left: fb.left, width: fb.width } : stillAt?.key === key ? stillAt : null; }
          // entrance-only motion: once it has played, nothing is left holding a transform (that would kill hover and press)
          for (const el of document.querySelectorAll('.sq-frame, .sq-opt, .sq-dock .sq-btn, .sq-evidence')) {
            if (getComputedStyle(el).transform !== 'none') say(`${el.className.split(' ')[0]} still has a transform at rest`);
          }
          // the focal card: inside the stage well, never wider than --sq-card-max (50rem)
          const well = document.querySelector('.sq-stage').getBoundingClientRect(), cardBox = document.querySelector('.sq-frame').getBoundingClientRect();
          if (cardBox.width > cardMax + 1) say(`the focal card is ${Math.round(cardBox.width)}px wide, over the ${Math.round(cardMax)}px maximum`);
          if (cardBox.left < well.left - 0.5 || cardBox.right > well.right + 0.5 || cardBox.top < well.top - 0.5 || cardBox.bottom > well.bottom + 0.5) say('the focal card is outside the stage well');
          // where the evidence is a column, it sits beside the card, never on it
          if (shown && column) { const ev = document.querySelector('.sq-evidence').getBoundingClientRect();
            if (ev.left < cardBox.right - 0.5 && ev.right > cardBox.left + 0.5 && ev.top < cardBox.bottom - 0.5 && ev.bottom > cardBox.top + 0.5) say('the evidence column covers the card'); }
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
          if (fit.scrollWidth > fit.clientWidth + 1) {
            /* name the card and the widest thing in it, so the failure can be found again without a rerun */
            const edge = fit.getBoundingClientRect().right;
            const wide = [...fit.querySelectorAll('*')].filter(c => c.getBoundingClientRect().right > edge + 1 && !c.children.length)[0];
            say(`card body overflows sideways ("${fit.textContent.trim().slice(0, 30)}"${wide ? `; ${wide.tagName.toLowerCase()} "${wide.textContent.trim().slice(0, 30)}"` : ''})`);
          }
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
      // TODAY, REVIEW and JOB PREP (today/, review/, jobprep/), at the larger text size this layout was just left in.
      const navItems = () => [...document.querySelectorAll('.sq-navitem')];
      {
        const q = s => document.querySelector(s), qa = s => [...document.querySelectorAll(s)];
        const visible = el => !!el && el.getClientRects().length > 0;
        // the study day, as the engine counts it (src/engine.js dayStr): it starts at 4 a.m., so a run after midnight looks
// under the evening before (before Nov 29 this used the calendar date and failed every counter between 0 and 4 a.m.)
const today = (() => { const d = new Date(); d.setHours(d.getHours() - 4); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; })();
        const primary = () => q('.sq-dock [data-kind="primary"]');
        const sayAs = name => msg => { const k = `${tile.dataset.theme} / ${layout} / ${name}: ${msg}`; if (!seen.has(k)) { seen.add(k); problems.push(k); } };
        const rules = (say, step) => {
          dashSteps++;
          const de = document.documentElement, W = innerWidth, H = innerHeight;
          if (de.scrollHeight > H + 1 || document.body.scrollHeight > H + 1) say(`the page scrolls up/down (${step})`);
          if (de.scrollWidth > W + 1) say(`the page scrolls sideways (${step})`);
          const well = q('.sq-stage').getBoundingClientRect(), card = q('.sq-frame').getBoundingClientRect();
          if (card.left < well.left - 0.5 || card.right > well.right + 0.5 || card.top < well.top - 0.5 || card.bottom > well.bottom + 0.5) say(`the card is outside the stage well (${step})`);
          const panes = qa('.sq-wb-list, .sq-wb-lab, .sq-dash, .sq-drill .sq-fit, .sq-dr-console, .sq-dr-pbq').filter(visible);
          if (!panes.length) say(`the card shows nothing (${step})`);
          for (const p of panes) {
            if (p.scrollWidth > p.clientWidth + 1) {
              /* name what sticks out (Codex 150 could not tell which child overflowed at 360 x 640) */
              const edge = p.getBoundingClientRect().right;
              const wide = [...p.querySelectorAll('*')].filter(c => { const r = c.getBoundingClientRect(); return r.width > 0 && r.right > edge + 1; }).pop();
              say(`a pane overflows sideways (${step}${wide ? `; ${wide.tagName.toLowerCase()}.${[...wide.classList].join('.')} "${wide.textContent.trim().slice(0, 40)}"` : ''})`);
            }
            const r = p.getBoundingClientRect();
            if (r.bottom > card.bottom + 0.5 || r.right > card.right + 0.5) say(`a pane runs out of the card (${step})`);
            // Today's tiles give way by priority before the grid would scroll (today/Today.tsx, useDashFit)
            if (p.classList.contains('sq-dash') && p.scrollHeight > p.clientHeight + 1) { dashScrolled++; say(`Today's tiles scroll inside the card at drop step ${p.dataset.drop} (${step})`); }
            // a drill card's body fits, or has reached the fit ladder's last-resort step
            if (p.classList.contains('sq-fit') && p.dataset.density !== '3' && p.scrollHeight > p.clientHeight + 1) say(`drill card body clipped at density ${p.dataset.density} (${step})`);
          }
          /* an option card's scrollWidth counts its confirmation-pulse overlay, which rests invisible 4px outside it on purpose
             (motion.css, .sq-opt::after): for those, a real child box must cross the card's edge */
          const spills = el => { const b = el.getBoundingClientRect(); return [...el.querySelectorAll('*')].some(c => { const r = c.getBoundingClientRect(); return r.width > 0 && (r.right > b.right + 0.5 || r.left < b.left - 0.5); }); };
          for (const el of qa('.sq-dtile, .sq-row, .sq-jp-item, .sq-mbar')) if (visible(el) && (el.matches('.sq-opt') ? spills(el) : el.scrollWidth > el.clientWidth + 1)) say(`"${el.textContent.trim().slice(0, 24)}" overflows sideways (${step})`);
          const head = q('.sq-framehead').getBoundingClientRect();
          for (const el of q('.sq-framehead').children) { const r = el.getBoundingClientRect();
            if (r.width && r.right > head.right + 0.5) say(`clipped in the card header: "${el.textContent.trim().slice(0, 20)}" (${step})`); }
          const dock = q('.sq-dock').getBoundingClientRect();
          for (const el of qa('.sq-dock button, .sq-dock .sq-count, .sq-telemetry .sq-stat')) { const r = el.getBoundingClientRect();
            if (r.width && (r.top < -0.5 || r.left < -0.5 || r.bottom > H + 0.5 || r.right > W + 0.5)) say(`off screen: "${el.textContent.trim().slice(0, 20)}" (${step})`);
            if (r.width && el.closest('.sq-dock') && (r.right > dock.right + 0.5 || r.left < dock.left - 0.5)) say(`clipped inside the dock: "${el.textContent.trim().slice(0, 20)}" (${step})`); }
          if (q('.sq-dock .sq-segs') && q('.sq-dock .sq-segs').getBoundingClientRect().width < 40) say(`the progress bar has no room (${step})`);
          if (qa('.sq-dock [data-kind="primary"]').length !== 1) say(`the dock does not have exactly one main button (${step})`);
          for (const el of qa('.sq-frame, .sq-row, .sq-opt, .sq-dock .sq-btn, .sq-dtile')) if (getComputedStyle(el).transform !== 'none') say(`${el.className.split(' ')[0]} still has a transform at rest (${step})`);
        };
        const typeIn = async (el, v) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); await frame(); };
        const backToList = async (say, what) => { const back = q('.sq-wb-back'); if (visible(back)) { back.click(); await frame(); rules(say, `${what}: back to the list`); } };

        /* TODAY: the loop's four steps, the 14-day strip, the dial, one main button; the exam date is saved and removed */
        {
          const say = sayAs('Today');
          await navTo('Today');
          rules(say, 'opened');
          if (qa('.sq-dstep').length !== 4) say(`the loop shows ${qa('.sq-dstep').length} steps, not 4`);
          if (qa('.sq-dstrip i').length !== 14) say(`the day strip shows ${qa('.sq-dstrip i').length} days, not 14`);
          if (!q('.sq-dloop .sq-dial')) say('the loop has no dial');
          // one recommendation (Codex review 04): the dock button names the task, and a lesson it starts is the hero's lesson
          { const task = q('.sq-docktask')?.textContent.trim() ?? '', head = q('.sq-dherohead')?.textContent.trim() ?? '';
            if (!task) say(`the main button names no task: "${primary()?.textContent.trim()}"`);
            else if (q('.sq-docktask')?.dataset.task !== q('.sq-dherohead')?.dataset.task) say(`the main button ("${task}") and the headline ("${head}") name different tasks`); }
          if (qa('.sq-dstep[data-next]').length > 1) say('more than one step is marked Next up');
          // v5: the exam date lives in More for today; open it, as a learner would
          const moreBtn = q('.sq-scene-more'); if (moreBtn && moreBtn.getAttribute('aria-expanded') !== 'true') { moreBtn.click(); await frame(); }
          if (moreBtn && !visible(q('#sq-dmore'))) say('More for today does not open');
          const date = q('#sq-examdate');
          if (visible(date)) {
            await typeIn(date, '2027-03-01');
            if (saved().goal?.exam !== '2027-03-01') say('the exam date was not saved');
            rules(say, 'exam date set');
            if (!q('.sq-dfocus')) say('a set exam date shows no exam-focus card');
            const remove = qa('.sq-dform .sq-btn').find(b => b.textContent.includes('Remove'));
            if (!remove) say('a set exam date cannot be removed');
            else { remove.click(); await frame(); if (saved().goal?.exam !== '') say('the exam date was not removed'); }
          }
          rules(say, 'exam date removed');
          if (q('.sq-dfocus')) say('the exam-focus card stays after the date is removed');
          q('#sq-dmore .sq-popclose')?.click(); await frame();
          if (visible(q('#sq-dmore'))) say('More for today does not close');
          // Next up goes somewhere real: another screen, or a drill on Today's card (practice, or the Apply rep)
          primary().click(); await frame();
          if (q('.sq-drill')) {
            rules(say, 'Next up started a drill');
            qa('.sq-dock .sq-btn').find(b => /^✕ (End|Close)/.test(b.textContent.trim()))?.click(); await frame();
            if (q('.sq-drill')) say('the drill Next up started could not be ended');
          } else if (q('.sq-navitem[aria-current="page"]')?.textContent.trim() === 'Today') say('Next up did nothing');
        }

        /* REVIEW: the four filters, a row's detail, and one retry answered and recorded */
        {
          const say = sayAs('Review');
          await navTo('Review');
          rules(say, 'opened');
          const filters = qa('.sq-rv-filter button');
          if (filters.length !== 4) say(`${filters.length} filters, not 4`);
          // the bar belongs to a populated journal: once nothing is due or fading, Review shows its Next review pane
          // instead, by design (Nov 25, Review.tsx). The first look retries the seeded mistake, so later looks are clear.
          if (!q('.sq-rv-next') && !q('.sq-mbar .sq-segs i')) say('the mastery bar is empty');
          if (q('.sq-rv-next') && q('.sq-mbar')) say('the mastery bar shows although nothing is due or fading');
          for (const f of filters) {
            await backToList(say, 'filter');
            f.click(); await frame();
            const name = f.textContent.trim();
            if (f.getAttribute('aria-pressed') !== 'true') say(`the "${name}" filter did not take`);
            const n = Number(f.querySelector('b')?.textContent ?? -1), rows = qa('.sq-rv-filter ~ .sq-rows .sq-row');
            if (rows.length !== n) say(`the "${name}" filter counts ${n} but lists ${rows.length}`);
            rules(say, `filter ${name}`);
            if (/^Fading/.test(name) && rows.length && !rows[0].querySelector('.sq-m-cool')) say('a fading row has no cooling pulse');
            if (rows.length) {
              rows[rows.length - 1].click(); await frame(); rules(say, `${name}: a row opened`);
              if (!visible(q('.sq-rv-item'))) say('a row was opened but its detail is not shown');
            }
          }
          // a retry: from the Due list, when something is due (each size starts with one, from an earlier day)
          await backToList(say, 'retry');
          filters[0].click(); await frame();
          if (!primary().disabled && primary().textContent.startsWith('Retry')) {
            const id = q('.sq-rv-filter ~ .sq-rows .sq-row')?.dataset.row;
            primary().click(); await frame(); rules(say, 'retry shown');
            const opts = qa('.sq-rv-item .sq-opt');
            if (!opts.length) say('a retry shows no options');
            else {
              if (!primary().disabled) say('Answer is offered before an option is picked');
              opts[0].click(); await frame();
              primary().click(); await frame(); rules(say, 'retry answered');
              if (!q('.sq-rv-item .sq-verdict')) say('an answered retry has no verdict');
              const e = (saved().journal ?? []).find(x => x.id === id);
              if (!e || e.tried !== today) say('the retry was not recorded in the journal');
              else retries++;
              if (!(saved().days?.[today]?.reviews > 0)) say('the first retry of the day did not count as a review');
              primary().click(); await frame(); rules(say, 'after the retry');
            }
          }
        }

        /* JOB PREP: every goal opened, with its dial and its track levels; Next goal moves on */
        {
          const say = sayAs('Job prep');
          await navTo('Job prep');
          q('[data-tab="goals"]')?.click(); await frame();   // the list remembers Practice from an earlier visit
          rules(say, 'opened');
          const ids = qa('.sq-row[data-goal]').map(r => r.dataset.goal);
          if (ids.length !== 4) say(`${ids.length} goals, not 4`);
          for (const id of ids) {
            await backToList(say, id);
            qa('.sq-row[data-goal]').find(r => r.dataset.goal === id)?.click(); await frame();
            if (!q('.sq-wb-lab .sq-dial')) say(`the ${id} goal has no dial`);
            if (!qa('.sq-wb-lab .sq-jp-item').length) say(`the ${id} goal lists no track levels`);
            if (id === 'exam' && qa('.sq-jp-dom').length !== 5) say(`the exam lists ${qa('.sq-jp-dom').length} domains, not 5`);
            if (/readiness|ready/i.test(q('.sq-wb-lab').textContent.replace(/not a readiness score/i, ''))) say('a goal is labelled as readiness');
            rules(say, `goal ${id}`);
          }
          const before = q('.sq-row[aria-current="true"]')?.dataset.goal;
          qa('.sq-dock .sq-btn').find(b => b.textContent.startsWith('Next goal'))?.click(); await frame();
          if (q('.sq-row[aria-current="true"]')?.dataset.goal === before) say('Next goal did not move');
          rules(say, 'next goal');
          /* the exam's domains: each row and the summary under them come from one rule (practice exists, fixed or generated) */
          await backToList(say, 'domains');
          qa('.sq-row[data-goal]').find(r => r.dataset.goal === 'exam')?.click(); await frame();
          const doms = qa('.sq-jp-dom'), bare = doms.filter(d => /No practice yet/.test(d.textContent)).length;
          const sum = qa('.sq-wb-lab .sq-dsmall').map(p => p.textContent).find(t => /Practice available in/.test(t)) ?? '';
          const m = sum.match(/Practice available in (\d+) of (\d+)/);
          if (!m) say('the exam domains have no "Practice available in" summary');
          else if (+m[1] !== doms.length - bare || +m[2] !== doms.length) say(`the summary says ${m[1]} of ${m[2]} domains, the rows say ${doms.length - bare} of ${doms.length}`);
          if (/Unmeasured/.test(q('.sq-wb-lab').textContent)) say('a domain is still called Unmeasured');
          /* the exam date, set from Job prep: Today sees the same date (its exam focus appears), and Job prep removes it */
          const jd = q('#sq-jp-examdate');
          if (!visible(jd)) say('Job prep offers no exam date control on the exam goal');
          else {
            await typeIn(jd, '2027-03-01');
            if (saved().goal?.exam !== '2027-03-01') say('an exam date set on Job prep was not saved');
            rules(say, 'exam date set on Job prep');
            await navTo('Today');
            if (!q('.sq-dfocus')) say('a date set on Job prep shows no exam focus on Today');
            await navTo('Job prep');
            const rm = qa('.sq-jp-date .sq-btn').find(b => b.textContent.includes('Remove'));
            if (!rm) say('Job prep cannot remove the exam date');
            else { rm.click(); await frame(); if (saved().goal?.exam !== '') say('Job prep did not remove the exam date'); }
          }
          /* Goals / Practice: the switch is in the fixed header, and the dock under Practice only starts practice */
          if (!q('.sq-framehead [data-tab="practice"]')) say('the Goals / Practice switch is not in the card header');
          q('[data-tab="practice"]')?.click(); await frame();
          if (!visible(q('[data-practice="pbq"]'))) say('Practice shows no practice list');
          const dockText = qa('.sq-dock .sq-btn').map(b => b.textContent).join(' | ');
          if (/Drill weakest|Next goal/.test(dockText)) say(`under Practice the dock still offers goal actions: ${dockText}`);
          if (!visible(q('.sq-framehead [data-tab="goals"]'))) say('the Goals tab is not reachable from Practice');
          rules(say, 'practice list');
          const startBtn = q('[data-practice="pbq"] .sq-btn');
          if (!/PBQ/.test(startBtn?.getAttribute('aria-label') ?? '')) say('a Start button does not name its exercise');
          q('[data-tab="goals"]')?.click(); await frame();
          if (!qa('.sq-dock .sq-btn').some(b => b.textContent.startsWith('Next goal'))) say('back on Goals, the dock lost its goal actions');
        }

        /* FIELD KIT: opens inside the viewport with its search focused, and the Ports table never needs a sideways swipe */
        {
          const say = sayAs('Field kit');
          const kb = q('.sq-kitbtn'), kit = q('#sq-kit');
          if (kb?.getAttribute('aria-label') !== 'Field Kit') say('the kit button is not named Field Kit');
          if (kb && kit) {
            kb.click(); await frame();
            if (!kit.matches(':popover-open')) say('the kit did not open');
            else {
              const body = q('.sq-kit-body'), r = kit.getBoundingClientRect();
              if (body.scrollWidth > body.clientWidth + 1) say(`the Ports list scrolls sideways (${body.scrollWidth} > ${body.clientWidth})`);
              if (r.left < -0.5 || r.top < -0.5 || r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5) say('the kit reaches outside the viewport');
              if (document.activeElement !== q('.sq-kit-head input')) say('opening the kit did not focus its search');
              kit.hidePopover(); await frame();
            }
          }
        }

        /* DRILLS (drill/): every kind of run, pressed through its real buttons, checked at every step by the same rules */
        {
          const say = sayAs('Drills');
          const at = async step => { await frame(); drillSteps++; rules(say, step); };
          const typeArea = async (el, v) => { Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); await frame(); };
          const kicker = () => q('.sq-drill .sq-kicker')?.textContent ?? '';
          const pick = () => { const o = q('.sq-drill .sq-opt:not(:disabled)'); o?.click(); return !!o; };
          const close = async what => {
            const b = qa('.sq-dock .sq-btn').find(x => /^✕ (End|Close)/.test(x.textContent.trim()));
            if (!b) { say(`no way to leave the ${what}`); return; }
            b.click(); await frame();
            if (q('.sq-drill')) say(`the ${what} did not close`); else drillsDone++;
          };
          const practice = async sel => {
            await navTo('Job prep');
            q('[data-tab="practice"]')?.click(); await frame();
            const b = q(`[data-practice="${sel}"] .sq-btn`);
            if (!b) { say(`no practice row ${sel}`); return false; }
            b.click(); await at(`${sel} started`);
            if (!q('.sq-drill')) { say(`${sel} did not start`); return false; }
            return true;
          };

          // APPLY, from Today's loop: a ticket or an interview rep, and the Apply step is ticked
          await navTo('Today');
          q('.sq-dstep[data-step="apply"]')?.click(); await at('apply started');
          if (!q('.sq-drill')) say('the Apply step did not start a rep');
          else {
            for (let i = 0; i < 12 && !/closed|Debrief/.test(kicker()); i++) {
              if (q('.sq-drill[data-run="iv"]') && !q('.sq-dr-iv[data-face="back"]')) primary().click();
              else { pick(); await frame(); if (!primary().disabled) primary().click(); }
              await at(`apply step ${i + 1}`);
            }
            if (!saved().days?.[today]?.apply) say('a finished Apply rep did not tick the step');
            await close('Apply rep');
            if (q('.sq-dstep[data-step="apply"]')?.dataset.state !== 'done') say('Today does not show Apply as done');
          }

          // TERMINAL: a wrong command is answered in words, the shown answer typed in locks it, the rest are skipped
          await navTo('Hands-on');
          q('[data-tab="term"]')?.click(); await at('terminal menu');
          q('[data-set="term:1"] .sq-btn')?.click(); await at('terminal set');
          // a console set can be left in the middle of a task (it once could not: no ✕ End until a task was solved)
          if (!qa('.sq-dock .sq-btn').some(b => /^✕ End/.test(b.textContent.trim()))) say('a terminal task cannot be left mid-task');
          const cmd = q('#sq-cmd');
          if (!cmd) say('the terminal set has no command line');
          else {
            await typeIn(cmd, 'definitely-not-a-command'); cmd.form.requestSubmit(); await at('wrong command');
            if (!q('.sq-dr-log .e')) say('a wrong command got no answer');
            q('.sq-drill [data-show]')?.click(); await at('answer shown');
            const model = [...qa('.sq-dr-log .n')].map(s => s.textContent.match(/^answer: (.*?)  \(/)?.[1]).find(Boolean);
            if (!model) say('Show answer did not show the command');
            else { await typeIn(q('#sq-cmd'), model); q('#sq-cmd').form.requestSubmit(); await at('answer typed');
              if (!q('.sq-dr-log .k')) say('the shown answer, typed in, was not accepted'); }
            for (let i = 0; i < 16 && !q('.sq-drill .sq-tally'); i++) {
              const skip = q('.sq-dr-input .sq-btn:not([data-show])');
              if (skip) skip.click(); else primary().click();
              await at(`terminal step ${i + 1}`);
            }
            if (!q('.sq-drill .sq-tally')) say('the terminal set never reached its debrief');
            await close('terminal set');
          }

          // SQL: what a query returns is shown as text, never as markup; the shown answer, typed in, is accepted
          q('[data-tab="sql"]')?.click(); await at('sql menu');
          /* one-skill drills are reachable at every size: the dock's Browse skills shows them, and ‹ Sets comes back */
          {
            const browse = qa('.sq-dock .sq-btn').find(b => /Browse skills/.test(b.textContent));
            if (!browse) say('the SQL dock has no Browse skills');
            else {
              browse.click(); await at('sql skills');
              const sk = qa('.sq-dr-skillpane .sq-btn').find(visible);
              if (!sk) say('Browse skills showed no skill to drill');
              else if (!/^Drill: /.test(sk.getAttribute('aria-label') ?? '')) say('a skill Drill button does not name its skill');
              const back = qa('.sq-btn').find(b => visible(b) && b.textContent.trim().startsWith('‹ Sets'));
              if (back) { back.click(); await at('sql sets again'); }
              if (!visible(q('[data-set="sql:1"]'))) say('the SQL sets are not shown after coming back from the skills');
            }
            if (/Ubuntu/.test(q('.sq-telemetry')?.textContent ?? '')) say('the SQL console says it runs in Ubuntu');
          }
          q('[data-set="sql:1"] .sq-btn')?.click(); await at('sql set');
          const box = q('#sq-sql');
          if (!box) say('the SQL set has no query box');
          else {
            await typeArea(box, `SELECT '<img src=x data-sq-probe=1>' AS probe, title FROM tickets`);
            qa('.sq-dock .sq-btn').find(b => b.textContent.startsWith('Run'))?.click(); await at('sql wrong');
            if (!q('.sq-dr-out .sq-verdict')) say('a wrong query got no answer');
            if (q('[data-sq-probe]')) say('text from a query result was rendered as markup');
            q('.sq-drill [data-show]')?.click(); await at('sql answer shown');
            const model = q('.sq-dr-out .sq-verdict')?.textContent.match(/Answer: (.*) · Type it in/)?.[1];
            if (!model) say('Show answer did not show the query');
            else { await typeArea(q('#sq-sql'), model); qa('.sq-dock .sq-btn').find(b => b.textContent.startsWith('Run'))?.click(); await at('sql answer typed');
              if (q('.sq-dr-out .sq-verdict')?.dataset.tone !== 'ok') say('the shown query, typed in, was not accepted'); }
            await close('SQL set');
          }
          q('[data-tab="labs"]')?.click(); await frame();

          // A PRACTICE EXAM: no feedback while it runs, a blank question asks before submitting, the result is saved
          if (await practice('exam:secplus8:20')) {
            const n = Number(q('.sq-dock .sq-count')?.textContent.split('/')[1] ?? 0);
            for (let i = 0; i < n - 1; i++) { if (i === 2) qa('.sq-dock .sq-btn').find(b => b.textContent.includes('Flag'))?.click(); pick(); await frame(); }
            await at('exam answered but one');
            /* V2: the flagged count shows at every size; Next flagged and a dock segment both jump */
            const shown = el => !!el && el.getClientRects().length > 0, kicker = () => q('.sq-drill .sq-kicker')?.textContent ?? '';
            if (!shown(qa('.sq-drill .sq-pill').find(p => p.textContent.includes('⚑')))) say('the flagged count is hidden during the exam');
            const nf = q('.sq-drill [data-key="n"]');
            if (!nf) say('no Next flagged button while a question is flagged');
            else { nf.click(); await frame(); if (!kicker().startsWith('Question 3 of')) say(`Next flagged went to "${kicker()}"`); }
            qa('.sq-dock .sq-segs i')[n - 1]?.click(); await frame();
            if (!kicker().startsWith(`Question ${n} of`)) say(`a dock segment did not jump (${kicker()})`);
            await at('exam jumped');
            if (q('.sq-drill .sq-opt[data-state="right"], .sq-drill .sq-opt[data-state="wrong"]')) say('the exam showed right or wrong before it was submitted');
            primary().click(); await at('exam submit asked');
            if (!/anyway/.test(primary().textContent)) say('submitting with a blank question did not ask first');
            const before = (saved().exams ?? []).length;
            primary().click(); await at('exam report');
            if (!q('.sq-drill[data-run="exam"] .sq-wb-title')) say('the submitted exam shows no report');
            if ((saved().exams ?? []).length !== before + 1) say('the submitted exam was not saved');
            qa('.sq-dock .sq-btn').find(b => b.textContent.startsWith('Every answer'))?.click(); await at('exam answers');
            if (qa('.sq-dr-review > li').length !== n) say(`the exam review lists ${qa('.sq-dr-review > li').length} answers, not ${n}`);
            await close('exam');
          }

          // A PBQ ROUND: each task checked (an empty one asks first), the round ends in the station status, the day is flagged
          if (await practice('pbq')) {
            for (let i = 0; i < 16 && !q('.sq-dr-pbq[data-done]'); i++) { primary().click(); await at(`pbq step ${i + 1}`); }
            if (!q('.sq-dr-pbq[data-done]')) say('the PBQ round never ended');
            if (!saved().days?.[today]?.sPbq) say('a finished PBQ round did not flag the day');
            await close('PBQ round');
          }

          // AN INTERVIEW REP: the model answer, a rating, and the rating saved
          if (await practice('iv:technical')) {
            primary().click(); await at('interview revealed');
            if (!q('.sq-dr-iv[data-face="back"]')) say('the model answer was not shown');
            q('.sq-drill .sq-opt[data-key="3"]')?.click(); await at('interview rated');
            if (!Object.keys(saved().iv ?? {}).length) say('an interview rating was not saved');
            await close('interview reps');
          }

          // A TICKET: every decision made, the ticket closed, its best score saved
          if (await practice('ticket:0')) {
            for (let i = 0; i < 12 && !/closed/.test(kicker()); i++) { pick(); await frame(); primary().click(); await at(`ticket step ${i + 1}`); }
            if (!/closed/.test(kicker())) say('the ticket never closed');
            if (!Object.keys(saved().tickets ?? {}).length) say('a closed ticket was not saved');
            await close('ticket');
          }
        }
      }
      // THE HANDS-ON SCREEN (handson/HandsOn.tsx), at the larger text size this layout was just left in. A different
      // lab in every look and layout, so across the run every lab is opened, hinted, refused once and passed once.
      {
        const say = msg => { const k = `${tile.dataset.theme} / ${layout} / Hands-on: ${msg}`; if (!seen.has(k)) { seen.add(k); problems.push(k); } };
        const q = s => document.querySelector(s), qa = s => [...document.querySelectorAll(s)];
        const visible = el => !!el && el.getClientRects().length > 0;
        navItems().find(b => b.textContent.trim() === 'Hands-on').click(); await frame();
        const rules = step => {
          labSteps++;
          const de = document.documentElement, W = innerWidth, H = innerHeight;
          if (de.scrollHeight > H + 1 || document.body.scrollHeight > H + 1) say(`the page scrolls up/down (${step})`);
          if (de.scrollWidth > W + 1) say(`the page scrolls sideways (${step})`);
          const well = q('.sq-stage').getBoundingClientRect(), card = q('.sq-frame').getBoundingClientRect();
          if (card.left < well.left - 0.5 || card.right > well.right + 0.5 || card.top < well.top - 0.5 || card.bottom > well.bottom + 0.5) say(`the card is outside the stage well (${step})`);
          const panes = qa('.sq-wb-list, .sq-wb-lab').filter(visible);
          if (!panes.length) say(`neither the list nor the bench is shown (${step})`);
          for (const p of panes) {
            if (p.scrollWidth > p.clientWidth + 1) {
              const edge = p.getBoundingClientRect().right;
              const wide = [...p.querySelectorAll('*')].filter(c => { const r = c.getBoundingClientRect(); return r.width > 0 && r.right > edge + 1; }).pop();
              say(`a pane overflows sideways (${step}${wide ? `; ${wide.tagName.toLowerCase()}.${[...wide.classList].join('.')} "${wide.textContent.trim().slice(0, 30)}"` : ''})`);
            }
            const r = p.getBoundingClientRect();
            if (r.bottom > card.bottom + 0.5 || r.right > card.right + 0.5) say(`a pane runs out of the card (${step})`);
          }
          const head = q('.sq-framehead').getBoundingClientRect();
          for (const el of q('.sq-framehead').children) { const r = el.getBoundingClientRect();
            if (r.width && r.right > head.right + 0.5) say(`clipped in the card header: "${el.textContent.trim().slice(0, 20)}" (${step})`); }
          const dock = q('.sq-dock').getBoundingClientRect();
          for (const el of qa('.sq-dock button, .sq-dock .sq-count, .sq-telemetry .sq-stat')) { const r = el.getBoundingClientRect();
            if (r.width && (r.top < -0.5 || r.left < -0.5 || r.bottom > H + 0.5 || r.right > W + 0.5)) say(`off screen: "${el.textContent.trim().slice(0, 20)}" (${step})`);
            if (r.width && el.closest('.sq-dock') && (r.right > dock.right + 0.5 || r.left < dock.left - 0.5)) say(`clipped inside the dock: "${el.textContent.trim().slice(0, 20)}" (${step})`); }
          if (qa('.sq-dock [data-kind="primary"]').length !== 1) say(`the dock does not have exactly one main button (${step})`);
          for (const el of qa('.sq-frame, .sq-row, .sq-dock .sq-btn, .sq-verify')) if (getComputedStyle(el).transform !== 'none') say(`${el.className.split(' ')[0]} still has a transform at rest (${step})`);
          // the run sheet: a long line wraps inside the well. It is never cut off at the right edge, never scrolls
          // sideways, and never stops in the middle of a $( ... ) the lab script wrote
          const term = q('.sq-wb-lab .sq-term');
          if (visible(term)) {
            const t = term.getBoundingClientRect();
            if (term.scrollWidth > term.clientWidth + 1) say(`the run sheet overflows sideways (${step})`);
            for (const line of term.children) {
              if (line.getBoundingClientRect().right > t.right + 0.5) say(`a run sheet line is cut off at the right edge: "${line.textContent.slice(0, 30)}" (${step})`);
              if (/\$\([^)]*$/.test(line.textContent)) say(`a run sheet line stops in the middle of a command: "${line.textContent.slice(-30)}" (${step})`);
            }
          }
        };
        const rows = qa('.sq-row');
        if (rows.length !== LABS.length) say(`${rows.length} lab rows, but ../src/labs.js lists ${LABS.length}`);
        rules('opened');
        // a narrow card shows one pane at a time: go back to the list if the bench was left open
        const back = q('.sq-wb-back');
        if (visible(back)) { back.click(); await frame(); rules('back to the list'); }
        if (!visible(q('.sq-wb-list'))) say('the list of labs is not shown');
        // the next lab not passed yet: a retried walk moves the counter on, and a passed lab has no code box to type in
        let lab = null;
        for (let n = 0; n < LABS.length && !lab; n++) {
          const l = LABS[bench++ % LABS.length];
          if (rows.find(r => r.dataset.lab === l.id)?.dataset.progress !== 'done') lab = l;
        }
        const row = lab && rows.find(r => r.dataset.lab === lab.id);
        if (!lab) { if (labsPassed < LABS.length) say(`every lab row reads done, but only ${labsPassed} were passed by this walk (rows: ${rows.map(r => r.dataset.progress).join(',')}; saved: ${Object.keys(saved().labs ?? {}).length})`); }
        else if (!row) say(`no row for ${lab.id}`);
        else {
          const badge = () => q('.sq-verify')?.dataset.state;
          const primary = () => q('.sq-dock [data-kind="primary"]');
          const moving = document.documentElement.dataset.motion !== 'calm';   // Calm has no working state to wait in: the answer is immediate
          // typed the way a person types it: the input's own handler runs (React listens for the native input event)
          const type = async v => { const i = q('#sq-labcode'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, v); i.dispatchEvent(new Event('input', { bubbles: true })); await frame(); };
          const settled = async () => { for (let n = 0; n < 80 && badge() === 'verifying'; n++) await new Promise(r => setTimeout(r, 25)); await frame(); };
          row.click(); await frame();
          if (!visible(q('.sq-wb-lab'))) say('the bench did not open');
          if (row.dataset.state !== 'picked') say('the chosen lab is not marked in the list');
          if (badge() !== 'unverified') say(`a lab that is not passed shows "${badge()}"`);
          if (qa('.sq-wb-lab .sq-term > span').length < 5) say('the run sheet is empty');
          if (!q('.sq-wb-lab .sq-term').textContent.includes('sq-lab start ' + lab.id)) say('the run sheet does not give the start command');
          rules('lab');
          // a hint: one more each press, and the lab counts as started
          qa('.sq-dock .sq-btn').find(b => b.dataset.key === 'h').click(); await frame();
          if (qa('.sq-hints li').length !== 1) say(`one press of Hint opened ${qa('.sq-hints li').length} hints`);
          if (row.dataset.progress !== 'started') say('a lab with a hint opened is not marked as started');
          rules('hint');
          // a wrong code: the working state, then refused in words, and nothing recorded
          await type(lab.code === '000000' ? '111111' : '000000');
          if (!primary().textContent.startsWith('Verify')) say('six characters typed, but the main button is not Verify');
          primary().click(); await twoFrames();
          if (moving && badge() !== 'verifying') say(`no working state while a code is checked (the badge says "${badge()}")`);
          rules('verifying');
          await settled();
          if (badge() !== 'unverified') say('a wrong code changed the badge');
          if (!q('.sq-codenote[role="alert"]')) say('a wrong code was not refused in words');
          if (saved().labs?.[lab.id]) say('a wrong code was recorded as a pass');
          rules('refused');
          // the right code: the working state again, then VERIFIED, once, and the pass is in this app's own save
          await type(lab.code);
          primary().click(); await twoFrames();
          if (moving && badge() !== 'verifying') say(`no working state before a pass (the badge says "${badge()}")`);
          await settled();
          if (badge() !== 'verified') say(`the right code did not verify the lab (the badge says "${badge()}")`);
          else labsPassed++;
          if (row.dataset.progress !== 'done') say('a passed lab is not marked as passed in the list');
          if (!saved().labs?.[lab.id]) say('the pass is not in the saved progress');
          if (q('#sq-labcode')) say('a passed lab still asks for a code');
          const left = LABS.filter(l => !saved().labs?.[l.id]).length;
          if (!primary().textContent.startsWith(left ? 'Next lab' : 'All passed')) say(`after a pass the main button says "${primary().textContent.trim()}"`);
          rules('verified');
        }
      }
      // THE GUIDE SCREEN (guide/Guide.tsx), at the larger text size this layout was just left in. Two lessons are
      // pressed through from the first page to Finish, and a third as far as the end of its animated scene. The
      // lessons move on with every look, layout and size, so a whole run walks every one of them.
      {
        const say = msg => { const k = `${tile.dataset.theme} / ${layout} / Guide: ${msg}`; if (!seen.has(k)) { seen.add(k); problems.push(k); } };
        const q = s => document.querySelector(s), qa = s => [...document.querySelectorAll(s)];
        const visible = el => !!el && el.getClientRects().length > 0;
        navItems().find(b => b.textContent.trim() === 'Guide').click(); await frame();
        const primary = () => q('.sq-dock [data-kind="primary"]');
        /* once a run, where the list is its own pane: a search with no match disables Open lesson, and a filtered list
           opens one of its own rows, never the lesson that was showing before the search */
        if (!window.__sqGuideFind && visible(q('.sq-wb-back'))) {
          window.__sqGuideFind = true;
          const was = q('.sq-ls .sq-wb-title')?.textContent ?? '';
          q('.sq-wb-back').click(); await frame();
          const find = q('.sq-ls-filters input[type="search"]');
          const type = async v => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(find, v); find.dispatchEvent(new Event('input', { bubbles: true })); await frame(); };
          if (!find) say('no lesson search');
          else {
            await type('zzqxv');
            if (!primary().disabled) say(`a search with no matches left the main button enabled ("${primary().textContent.trim()}")`);
            await type('');
            const names = qa('.sq-row').map(r => r.querySelector('.sq-rowtext b')?.textContent?.trim() ?? '').filter(t => t && !was.includes(t));
            const word = (names.find(n => /^[A-Za-z]{4,}/.test(n)) ?? '').split(/\s+/)[0];
            if (word) {
              await type(word);
              const listed = qa('.sq-row').map(r => r.dataset.lesson);
              primary().click(); await frame();
              const opened = qa('.sq-row').find(r => r.dataset.state === 'picked')?.dataset.lesson;
              if (!listed.includes(opened)) say(`Open lesson opened a lesson outside the search results ("${word}")`);
              if (visible(q('.sq-wb-back'))) { q('.sq-wb-back').click(); await frame(); }
            }
            await type('');
          }
          if (!visible(q('.sq-ls'))) { primary().click(); await frame(); }   // back to a lesson, as the walk expects
        }
        const rules = step => {
          guideSteps++;
          const de = document.documentElement, W = innerWidth, H = innerHeight;
          if (de.scrollHeight > H + 1 || document.body.scrollHeight > H + 1) say(`the page scrolls up/down (${step})`);
          if (de.scrollWidth > W + 1) say(`the page scrolls sideways (${step})`);
          const well = q('.sq-stage').getBoundingClientRect(), card = q('.sq-frame').getBoundingClientRect();
          if (card.left < well.left - 0.5 || card.right > well.right + 0.5 || card.top < well.top - 0.5 || card.bottom > well.bottom + 0.5) say(`the card is outside the stage well (${step})`);
          const panes = qa('.sq-wb-list, .sq-ls').filter(visible);
          if (!panes.length) say(`neither the list nor the lesson is shown (${step})`);
          for (const p of panes) {
            if (p.scrollWidth > p.clientWidth + 1) say(`a pane overflows sideways (${step})`);
            const r = p.getBoundingClientRect();
            if (r.bottom > card.bottom + 0.5 || r.right > card.right + 0.5) say(`a pane runs out of the card (${step})`);
          }
          const head = q('.sq-framehead').getBoundingClientRect();
          for (const el of q('.sq-framehead').children) { const r = el.getBoundingClientRect();
            if (r.width && r.right > head.right + 0.5) say(`clipped in the card header: "${el.textContent.trim().slice(0, 20)}" (${step})`); }
          const dock = q('.sq-dock').getBoundingClientRect();
          for (const el of qa('.sq-dock button, .sq-dock .sq-count, .sq-telemetry .sq-stat')) { const r = el.getBoundingClientRect();
            if (r.width && (r.top < -0.5 || r.left < -0.5 || r.bottom > H + 0.5 || r.right > W + 0.5)) say(`off screen: "${el.textContent.trim().slice(0, 20)}" (${step})`);
            if (r.width && el.closest('.sq-dock') && (r.right > dock.right + 0.5 || r.left < dock.left - 0.5)) say(`clipped inside the dock: "${el.textContent.trim().slice(0, 20)}" (${step})`); }
          if (qa('.sq-dock [data-kind="primary"]').length !== 1) say(`the dock does not have exactly one main button (${step})`);
          for (const el of qa('.sq-frame, .sq-row, .sq-dock .sq-btn, .sq-ls-page')) if (getComputedStyle(el).transform !== 'none') say(`${el.className.split(' ')[0]} still has a transform at rest (${step})`);
          // THE LESSON NEVER SCROLLS. Its pane holds everything it shows; the page has real room; and what is on the
          // page is whole: nothing runs past its bottom edge and nothing is cut at its sides.
          const pane = q('.sq-ls');
          if (!visible(pane)) return;
          const pr = pane.getBoundingClientRect();
          if (pane.scrollHeight > pane.clientHeight + 1) say(`the lesson pane is taller than its box (${step})`);
          for (const el of pane.children) { const r = el.getBoundingClientRect(); if (r.height && r.bottom > pr.bottom + 0.5) say(`"${el.className.split(' ')[0]}" runs out of the lesson pane (${step})`); }
          const box = q('.sq-ls-stage').getBoundingClientRect();
          if (box.height < 96) say(`the page has only ${Math.round(box.height)}px of height (${step})`);
          const view = q('.sq-ls-view'), flow = q('.sq-ls-flow');
          if (view && flow) {
            const v = view.getBoundingClientRect(), range = document.createRange();
            range.selectNodeContents(flow);
            let on = 0;
            for (const r of range.getClientRects()) {
              if (r.width < 1 || r.height < 1) continue;
              if (r.bottom > v.bottom + 1.5 || r.top < v.top - 1.5) { say(`lesson content runs past the page's top or bottom edge (${step})`); break; }
              if (r.right > v.left + 1.5 && r.left < v.right - 1.5) { on++; if (r.left < v.left - 1.5 || r.right > v.right + 1.5) { say(`lesson content is cut at the side of the page (${step})`); break; } }
            }
            if (!on) say(`the page shows nothing (${step})`);
            if (/page \d+\/\d+/.test(q('.sq-ls-cap').textContent)) pagesSplit++;
          }
          const pic = q('.sq-scene'), strip = q('.sq-ls-strip');
          if (pic) { const r = pic.getBoundingClientRect();
            if (r.height < 110) say(`the scene is only ${Math.round(r.height)}px tall (${step})`);
            if (r.bottom > box.bottom + 0.5 || r.right > box.right + 0.5 || r.left < box.left - 0.5) say(`the scene runs out of the page (${step})`); }
          if (strip && strip.scrollHeight > strip.clientHeight + 1) stripScrolled++;
        };
        const rowOf = id => qa('.sq-row').find(r => r.dataset.lesson === id);
        const title = () => q('.sq-ls .sq-wb-title')?.textContent ?? '';
        const kind = () => q('.sq-ls')?.dataset.kind;
        const open = async id => {
          const back = q('.sq-wb-back');
          if (visible(back)) { back.click(); await frame(); rules('the list'); }   // a narrow card shows one pane at a time
          if (!visible(q('.sq-wb-list'))) say('the list of lessons is not shown');
          const row = rowOf(id);
          if (!row) { say(`no row for ${id}`); return null; }
          row.click(); await frame();
          if (!visible(q('.sq-ls'))) say('the lesson did not open');
          if (rowOf(id)?.dataset.state !== 'picked') say('the open lesson is not marked in the list');
          return row;
        };
        // One lesson, from where it opens to its last page (or, with `untilSceneEnds`, to the page after its scene).
        const walk = async (id, untilSceneEnds) => {
          if (!await open(id)) return;
          lessonsWalked++;
          const firstVisit = !walkedIds.has(id); walkedIds.add(id);
          const was = saved().lessons?.[id];
          rules(`${id}: opened`);
          if (id === GUIDE.old.id && was === GUIDE.old.day) {
            if (kind() !== 'recall') say('a lesson read on an earlier day did not start with the recall page');
            else { const box = q('.sq-ls-recall textarea'); Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(box, 'what I remember'); box.dispatchEvent(new Event('input', { bubbles: true })); await frame(); recallSeen++; rules('recall typed'); }
          } else if (firstVisit && kind() !== 'why') say(`a lesson opened on "${kind()}" instead of its first section`);
          let watched = false, end = '';
          for (let n = 0; n < 160; n++) {
            const k = kind(), label = primary().textContent.trim();
            if (k === 'watch') {
              watched = true;
              const opts = qa('.sq-ls-asks .sq-btn');
              if (opts.length && !opts.some(b => b.getAttribute('aria-pressed') === 'true')) {
                opts[n % opts.length].click(); await frame();
                if (!q('.sq-ls-reply')) say('a prediction got no reply in words');
                rules(`${id}: prediction`);
              }
            } else if (untilSceneEnds && watched) { scenesWalked++; return; }
            if (/^(Finish|Next lesson|All read)/.test(label)) { end = label; break; }
            if (n === 3) {   // Back, then Next, lands on the same page
              const here = q('.sq-ls-cap').textContent;
              qa('.sq-dock .sq-btn').find(b => b.dataset.key === 'arrowleft').click(); await frame(); rules(`${id}: back`);
              if (q('.sq-ls-cap').textContent === here) say('Back did not move');
              primary().click(); await frame();
              if (q('.sq-ls-cap').textContent !== here) say(`Back then Next did not return to the same page ("${here}" -> "${q('.sq-ls-cap').textContent}")`);
            }
            primary().click(); await frame(); rules(`${id}: after ${k} (${label})`);
          }
          if (!end) { say(`${id} never reached its last page`); return; }
          if (untilSceneEnds) { say(`${id} has no scene page`); return; }
          const locked = /locked/.test(rowOf(id)?.textContent ?? '');
          if (locked) {
            if (end.startsWith('Finish')) say('a locked lesson offers Finish');
            if (saved().lessons?.[id]) say('a locked lesson was recorded as read');
            return;
          }
          if (!end.startsWith('Finish')) { say(`the last page of an unread lesson says "${end}"`); return; }
          const name = title();
          primary().click(); await frame();
          const now = saved().lessons?.[id];
          if (!now || now === GUIDE.old.day) say('a finished lesson is not in the saved progress under today');
          else lessonsRead++;
          if (rowOf(id)?.dataset.progress !== 'done') say('a finished lesson is not marked as read in the list');
          if (title() === name && !primary().disabled && !/^Next lesson/.test(primary().textContent.trim())) say('Finish did not move on');
          rules(`${id}: finished`);
        };
        const ids = qa('.sq-row').map(r => r.dataset.lesson);
        if (ids.length !== GUIDE.ids.length) say(`${ids.length} lesson rows, but ../src/lessons has ${GUIDE.ids.length}`);
        for (const id of GUIDE.ids) if (!ids.includes(id)) say(`no row for the lesson ${id}`);
        rules('opened');
        // the first Guide visit of a size walks the lesson that was read long ago: it must ask for recall first
        const unread = () => { for (let n = 0; n < ids.length; n++) { const id = ids[lessonAt++ % ids.length]; if (!saved().lessons?.[id]) return id; } return null; };
        if (!recallSeen && ids.includes(GUIDE.old.id) && saved().lessons?.[GUIDE.old.id] === GUIDE.old.day) await walk(GUIDE.old.id, false);
        else { const id = unread(); if (id) await walk(id, false); }
        { const id = unread(); if (id) await walk(id, false); }
        await walk(GUIDE.scenes[bench % GUIDE.scenes.length], true);
      }
      navItems().find(b => b.textContent.trim() === 'Study').click(); await frame();
      select = document.querySelector('.sq-telemetry select');
    }
  }
  return { problems, steps, scrolled, dashSteps, dashScrolled, retries, labSteps, labsPassed, guideSteps, lessonsWalked, lessonsRead, scenesWalked, pagesSplit, stripScrolled, recallSeen, drillSteps, drillsDone };
};

async function main() {
  const bin = findBrowser();
  const skip = why => { if (process.env.CI) { console.log('FAIL cannot run in CI:', why); process.exit(1); } console.log('layout check skipped:', why); };
  if (!bin) return skip('no Chrome or Edge installed');
  const html = process.env.SQ_HTML ? path.resolve(process.env.SQ_HTML) : path.join(here, '..', 'dist', 'index.html');
  if (!fs.existsSync(html)) { console.log('FAIL dist/index.html not found: run npm run build first'); process.exit(1); }
  const profile = path.join(here, '..', '.tmp', 'browser-profile');   // reused every run, never deleted
  fs.mkdirSync(profile, { recursive: true });
  const portFile = path.join(profile, 'DevToolsActivePort');
  if (fs.existsSync(portFile)) fs.unlinkSync(portFile);
  const args = ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--remote-debugging-port=0', '--user-data-dir=' + profile, 'about:blank'];
  if (process.platform === 'linux') args.unshift('--no-sandbox', '--disable-dev-shm-usage');
  const sizes = sizesToRun();
  if (!sizes.length) { console.log(`FAIL no screen size matches "${ONLY}" (sizes: ${SIZES.map(s => s.name).join(', ')}; or give WIDTHxHEIGHT)`); process.exit(1); }
  /* On Windows, Edge can hand its window to a helper process, so killing the PID we spawned may leave the browser
     running with this profile open. A later run then finds the profile in use and exits without a DevToolsActivePort.
     So, before the launch and after the run, stop every process whose command line names THIS check's own profile folder
     (web/.tmp/browser-profile). The user's own browser never uses that folder, so it is never touched. */
  const sweepProfile = () => {
    if (process.platform !== 'win32') return;
    // Edge rewrites the flag with quotes (user-data-dir="C:\...\browser-profile"), so match the folder alone.
    const dir = profile.replace(/'/g, "''");
    try { execFileSync('powershell', ['-NoProfile', '-Command', `Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -like '*${dir}*' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }`], { stdio: 'ignore' }); } catch { /* nothing to stop */ }
  };
  sweepProfile();
  const proc = spawn(bin, args, { stdio: 'ignore' });
  /* THE BROWSER IS ALWAYS CLOSED, however the run ends (a pass, a failure, a stalled page, an exception, Ctrl+C):
     politely over the DevTools protocol first (Browser.close), then the whole process tree is killed, because a
     headless Edge on Windows leaves its renderer and GPU children running when only the parent process dies. */
  let closeCdp = async () => {};
  const killTree = () => {
    if (proc.exitCode !== null || proc.signalCode !== null) return;
    try {
      if (process.platform === 'win32') execFileSync('taskkill', ['/PID', String(proc.pid), '/T', '/F'], { stdio: 'ignore' });
      else proc.kill('SIGKILL');
    } catch { try { proc.kill('SIGKILL'); } catch { /* already gone */ } }
  };
  let closing = null;
  const closeBrowser = () => (closing ??= (async () => {
    try { await within(closeCdp(), 3000, 'Browser.close'); } catch { /* it may already be gone; the tree is killed next */ }
    killTree();
  })());
  const onSignal = () => { killTree(); process.exit(130); };
  process.once('SIGINT', onSignal); process.once('SIGTERM', onSignal);
  process.once('exit', () => { killTree(); sweepProfile(); });   // last resort: runs even on process.exit(); it is synchronous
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
    /* every request has a deadline: a browser that stops answering ends the run instead of hanging it */
    const send = (method, params = {}, ms = 30000) => {
      const n = ++id;
      return within(new Promise(ok => { waiting.set(n, ok); ws.send(JSON.stringify({ id: n, method, params })); }), ms, method)
        .finally(() => waiting.delete(n));
    };
    closeCdp = () => send('Browser.close', {}, 3000);
    ws.onclose = () => { for (const [n, done] of waiting) { waiting.delete(n); done({ result: { exceptionDetails: { text: 'the browser closed the connection' } } }); } };
    await send('Page.enable'); await send('Runtime.enable');

    for (const size of sizes) {
      // each size starts 28 lessons further down the list (14 looks and layouts, two lessons each), so the five sizes cover all of them
      const guide = { ids: LESSON_IDS, scenes: SCENE_IDS, old: OLD_READ, start: Math.max(0, SIZES.indexOf(size)) * 28 };
      await send('Emulation.setDeviceMetricsOverride', { width: size.width, height: size.height, deviceScaleFactor: 1, mobile: size.width < 600 });
      // start every size from an empty save, so the walk is the same each run (this profile's copy of the React app's own
      // keys). The seed is written by a script that runs before the page's own code, once per size: writing it into a
      // loaded page raced the app's own saves (a save from that page could land after the seed and before the reload,
      // and the size then began with the previous size's progress: no recall page, every lab already passed).
      const seedOnce = `if (sessionStorage.getItem('sq-layout-seed') !== ${JSON.stringify(size.name)}) {
        localStorage.setItem('skillquest-web-v1', ${JSON.stringify(JSON.stringify(SEED))}); localStorage.removeItem('skillquest-web:labs');
        sessionStorage.setItem('sq-layout-seed', ${JSON.stringify(size.name)}); }`;
      const { identifier: seedId } = (await send('Page.addScriptToEvaluateOnNewDocument', { source: seedOnce })).result;
      const load = new Promise(r => { loaded = r; });
      await send('Page.navigate', { url: pathToFileURL(html).href });
      await within(load, 30000, 'page load'); await sleep(300);
      // measure in the real faces: the fonts are embedded but still decode after load, and the first look walked used to
      // be measured in the fallback face (Nov 29: the phone Hands-on overflow and the 1280x600 Guide height, first look only)
      await send('Runtime.evaluate', { expression: 'document.fonts.ready.then(() => document.fonts.size)', awaitPromise: true, returnByValue: true });
      await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: seedId });
      const seeded = (await send('Runtime.evaluate', { expression: `(() => { const S = JSON.parse(localStorage.getItem('skillquest-web-v1') || '{}'); return !!S.lessons?.[${JSON.stringify(OLD_READ.id)}] && !(S.xp > 0) && !localStorage.getItem('skillquest-web:labs'); })()`, returnByValue: true })).result.result.value;
      if (!seeded) { bad++; console.log(`FAIL ${size.name}: the size did not start from the seed save`); }
      const res = await send('Runtime.evaluate', { expression: `(${WALK})(${JSON.stringify(LABS)}, ${JSON.stringify(guide)})`, awaitPromise: true, returnByValue: true }, SIZE_TIMEOUT_MS);
      if (res.result.exceptionDetails) { bad++; console.log('FAIL', size.name, res.result.exceptionDetails.exception?.description ?? res.result.exceptionDetails.text); continue; }
      const { problems, steps, scrolled, dashSteps, dashScrolled, retries, labSteps, labsPassed, guideSteps, lessonsWalked, lessonsRead, scenesWalked, pagesSplit, stripScrolled, recallSeen, drillSteps, drillsDone } = res.result.result.value;
      if (!recallSeen) { bad++; console.log(`FAIL ${size.name}: the recall page was never shown`); }
      if (!drillsDone) { bad++; console.log(`FAIL ${size.name}: no drill was finished`); }
      if (!retries) { bad++; console.log(`FAIL ${size.name}: no mistake retry was answered and recorded`); }
      for (const p of problems) { bad++; console.log(`FAIL ${size.name}: ${p}`); }
      console.log(`${problems.length ? 'bad ' : 'ok  '} ${size.name.padEnd(22)} ${steps} study steps checked, ${scrolled} needed the last-resort scroll (${(100 * scrolled / steps).toFixed(1)}%); ${dashSteps} Today/Review/Job prep/drill steps (${dashScrolled} with the dashboard scrolled, ${retries} retries recorded); ${drillSteps} drill steps, ${drillsDone} drills finished;${labSteps} lab steps, ${labsPassed}/${LABS.length} labs verified; ${guideSteps} guide steps, ${lessonsWalked} lessons walked (${lessonsRead} finished and saved, ${scenesWalked} scenes), ${pagesSplit} steps on a split section, ${stripScrolled} scene captions scrolled`);
    }
    for (const e of errors) { bad++; console.log('FAIL console error:', e); }
    ws.close();
  } finally { await closeBrowser(); }
  if (bad) { console.log(`\n${bad} layout problem(s)`); process.exit(1); }
  console.log('\nlayout: every look, layout, text size and screen size fits one viewport');
}
main().catch(e => { console.log('FAIL', e); process.exit(1); });
