import { useEffect, useRef, useState } from 'react';
import { useTheme } from '../theme/ThemeProvider';
import type { ThemeId } from '../theme/themes';

/* THE OPENING. Plays when SkillQuest opens, and again only when asked (Look panel: Replay opening).
   A change of look gets a short answer at the screen's edge instead (edgeCue below), so switching colours keeps the
   rhythm of a study session.
   A line from the course is read by a scan beam, its characters fly into the SKILLQUEST wordmark, and the word docks into
   the header exactly where the header draws its own mark (measured live, so it lands right in either layout, at any size).
   In the Watchfloor layout the word first folds down to SQ, the monogram that layout shows.

   It never stands between you and studying: the canvas ignores the pointer, and any key, click or scroll ends it at once
   (the input still reaches the app). Calm mode and the OS's reduced-motion setting get a still frame that fades. No sound:
   a browser blocks audio before the first click anyway, and a sound on every open would wear thin over a study break. */

interface Signal { cmd: string; out: string; dust: string; beam: 'line' | 'glow' }
/* one real command per look, each from the course (Linux permissions, scanning, SQL, logs, DNS, hashing) */
const SIGNALS: Record<ThemeId, Signal> = {
  watchfloor: { cmd: "$ stat -c '%A %U %G' report.sh", out: '-rwxr-x--- analyst soc', dust: 'rwx-', beam: 'line' },
  warp: { cmd: '$ nmap -sS 10.0.4.0/24', out: '22/tcp open  ssh', dust: '01', beam: 'glow' },
  future: { cmd: 'SELECT host FROM alerts LIMIT 1;', out: 'web-01', dust: '{}*;', beam: 'glow' },
  aurora: { cmd: '$ chmod 640 a.md && stat -c %A a.md', out: '-rw-r-----', dust: 'rw-', beam: 'glow' },
  solar: { cmd: '$ grep -c "Failed password" auth.log', out: '7', dust: '!#', beam: 'glow' },
  glacier: { cmd: '$ dig +short mx corp.lab', out: '10 mail.corp.lab.', dust: '.:', beam: 'glow' },
  jade: { cmd: '$ sha256sum -c exam.sha256', out: 'exam.iso: OK', dust: 'af09', beam: 'glow' },
};

const WORD = 'SKILLQUEST';
const FULL = 8100, CALM = 650;   // ms

const clamp = (x: number) => Math.min(1, Math.max(0, x));
const span = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
const ease = (x: number) => 1 - Math.pow(1 - x, 3);
const inOut = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const mix = (a: number, b: number, k: number) => a + (b - a) * k;

/** where the header draws its mark right now: the SQ monogram (Watchfloor) or the wordmark (Classic) */
function target(): { el: HTMLElement; mono: boolean } | null {
  for (const [sel, mono] of [['.sq-monogram', true], ['.sq-wordmark', false]] as const) {
    const el = document.querySelector<HTMLElement>(sel);
    if (el && el.getClientRects().length && el.getBoundingClientRect().width > 0) return { el, mono };
  }
  return null;
}

/* where each letter lands: read off the header's own text, letter by letter, so the flying letters finish on the exact
   pixels (left edge and baseline), in the header's own font, size and colour. The handover is then invisible. */
interface Landing { font: string; size: number; color: string; at: Map<number, { x: number; y: number }> }
function landing(ctx: CanvasRenderingContext2D, el: HTMLElement, mono: boolean): Landing | null {
  const node = el.firstChild;
  if (!node || node.nodeType !== Node.TEXT_NODE) return null;
  const cs = getComputedStyle(el), size = parseFloat(cs.fontSize);
  const font = `${cs.fontWeight} ${size}px ${cs.fontFamily}`;
  ctx.save(); ctx.font = font; ctx.textBaseline = 'alphabetic';
  const asc = ctx.measureText(WORD).fontBoundingBoxAscent || size * 0.8;   // a text box's top sits one ascent above its baseline
  ctx.restore();
  const len = node.textContent?.length ?? 0, range = document.createRange(), at = new Map<number, { x: number; y: number }>();
  (mono ? [0, 5] : [...WORD].map((_, i) => i)).forEach((wi, ci) => {
    if (ci >= len) return;
    range.setStart(node, ci); range.setEnd(node, ci + 1);
    const r = range.getBoundingClientRect();
    at.set(wi, { x: r.left, y: r.top + asc });
  });
  return { font: `${cs.fontWeight} {S}px ${cs.fontFamily}`, size, color: seen(cs.color, el), at };
}

/* The colour the header word really shows. When the Look panel is open, its dark backdrop sits over the header, so
   the word looks dimmer than its CSS colour; the canvas sits above that backdrop and must land on the dimmed shade.
   The browser does the blending: paint the colour, then each backdrop over it, on a 1x1 canvas, and read it back. */
function seen(color: string, el: HTMLElement): string {
  const over = [...document.querySelectorAll<HTMLElement>(':popover-open, dialog:modal')]
    .filter((p) => !p.contains(el) && !p.classList.contains('sq-opening'))
    .map((p) => getComputedStyle(p, '::backdrop').backgroundColor)
    .filter((b) => b && b !== 'transparent' && b !== 'rgba(0, 0, 0, 0)');
  if (!over.length) return color;
  const c = document.createElement('canvas'); c.width = c.height = 1;
  const x = c.getContext('2d', { willReadFrequently: true });
  if (!x) return color;
  for (const fill of [color, ...over]) { x.fillStyle = fill; x.fillRect(0, 0, 1, 1); }
  const [r, g, b] = x.getImageData(0, 0, 1, 1).data;
  return `rgb(${r}, ${g}, ${b})`;
}

function play(canvas: HTMLCanvasElement, theme: ThemeId, calm: boolean, fromLaunch: boolean, done: () => void) {
  const ctx = canvas.getContext('2d');
  if (!ctx) { done(); return () => {}; }
  const css = getComputedStyle(document.documentElement);
  const v = (n: string, f: string) => css.getPropertyValue(n).trim() || f;
  const bg = v('--sq-bg', '#0d0f12'), ink = v('--sq-accent', '#f07a28'), sig = v('--sq-accent-2', '#6ea8d6');
  const text = v('--sq-text', '#e6e1d3'), faint = v('--sq-text-faint', '#77736a');
  const mono = v('--sq-font-mono', 'monospace'), display = v('--sq-font-display', mono);
  const s = SIGNALS[theme];

  const dpr = Math.min(2, window.devicePixelRatio || 1);
  let W = 0, H = 0;
  const size = () => { W = innerWidth; H = innerHeight; canvas.width = W * dpr; canvas.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); };
  size();

  /* layout of the scene, from the viewport */
  const big = Math.max(28, Math.min(W * 0.085, H * 0.16, 96));
  const small = Math.max(13, Math.min(big * 0.3, 22));
  ctx.font = `700 ${big}px ${display}`;
  const letterW = [...WORD].map(c => ctx.measureText(c).width);
  const wordW = letterW.reduce((a, b) => a + b, 0) + big * 0.06 * (WORD.length - 1);
  const wordX: number[] = []; { let x = W / 2 - wordW / 2; for (const w of letterW) { wordX.push(x + w / 2); x += w + big * 0.06; } }
  const wordY = H / 2;
  ctx.font = `500 ${small}px ${mono}`;
  const cw = ctx.measureText('M').width;
  const cmdX = W / 2 - (s.cmd.length * cw) / 2, cmdY = H / 2 - small * 0.9;
  /* which character of the command becomes which letter of the word */
  const visibleChars = [...s.cmd].flatMap((char, i) => char.trim() ? [i] : []);
  const from = [...WORD].map((_, i) => visibleChars[Math.round(i * (visibleChars.length - 1) / (WORD.length - 1))] as number);
  const takeoff = (i: number) => 0.314 + i * 0.008;
  const preload = (t: number, i: number) => small * 0.42 * inOut(span(t, takeoff(i) - 0.032, takeoff(i)));
  const seeds = [...WORD].map((_, i) => Math.sin(i * 12.9898 + s.cmd.length) * 0.5);

  const dock = target();
  let land: Landing | null | undefined;            // measured when the dock starts, once the fonts have surely loaded
  /* the header's own mark waits, hidden, until the letters arrive on it (restored when the opening ends, however it ends) */
  if (dock && !calm) dock.el.style.opacity = '0';
  const total = calm ? CALM : FULL;
  const t0 = performance.now();
  let raf = 0, stopped = false;

  const frame = (now: number) => {
    if (stopped) return;
    const ms = now - t0, t = calm ? 1 : ms / FULL;
    ctx.clearRect(0, 0, W, H);

    /* the backdrop: opaque from the first frame on launch (no flash of the app), a quick rise on a look change,
       and it clears as the mark docks */
    const rise = fromLaunch ? 1 : ease(span(t, 0, 0.06));
    const clear = calm ? span(ms, CALM * 0.35, CALM) : ease(span(t, 0.88, 1));
    ctx.globalAlpha = rise * (1 - clear);
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    /* a faint grid, the workshop floor */
    ctx.globalAlpha = rise * (1 - clear) * 0.07; ctx.strokeStyle = sig; ctx.lineWidth = 1;
    for (let x = (W / 2) % 48; x < W; x += 48) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    for (let y = (H / 2) % 48; y < H; y += 48) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
    ctx.globalAlpha = 1;
    ctx.textBaseline = 'middle'; ctx.textAlign = 'center';

    if (!calm) {
      /* Type, scan and hold the command and result together before the first lift. */
      const typed = span(t, 0.01, 0.12), read = span(t, 0.10, 0.19), gone = span(t, 0.30, 0.41);
      if (gone < 1) {
        ctx.font = `500 ${small}px ${mono}`;
        const n = Math.floor(typed * s.cmd.length);
        for (let i = 0; i < n; i++) {
          const flyer = from.indexOf(i);
          if (flyer >= 0 && t > takeoff(flyer)) continue;
          ctx.globalAlpha = (flyer >= 0 ? 1 : 1 - gone) * (cmdX + i * cw < cmdX + read * s.cmd.length * cw ? 1 : 0.55);
          ctx.fillStyle = i < 2 && s.cmd.startsWith('$') ? faint : text;
          ctx.fillText(s.cmd[i] as string, cmdX + i * cw + cw / 2, cmdY + (flyer >= 0 ? preload(t, flyer) : 0));
        }
        if (typed < 1 && Math.floor(ms / 120) % 2 === 0) { ctx.globalAlpha = 1; ctx.fillStyle = ink; ctx.fillRect(cmdX + n * cw, cmdY - small * 0.55, cw * 0.6, small * 1.1); }
        const ox = W / 2 - (s.out.length * cw) / 2, shown = Math.floor(span(t, 0.12, 0.19) * s.out.length);
        ctx.globalAlpha = 1 - gone; ctx.fillStyle = sig;
        for (let i = 0; i < shown; i++) ctx.fillText(s.out[i] as string, ox + i * cw + cw / 2, cmdY + small * 1.8);
        if (read > 0 && read < 1) {
          const bx = cmdX - cw + read * (s.cmd.length + 2) * cw;
          ctx.globalAlpha = 1 - gone;
          if (s.beam === 'line') { ctx.fillStyle = ink; ctx.fillRect(bx, cmdY - small * 1.3, 2, small * 4.2); }
          else { const g = ctx.createLinearGradient(bx - 60, 0, bx + 8, 0); g.addColorStop(0, 'transparent'); g.addColorStop(1, ink);
            ctx.fillStyle = g; ctx.globalAlpha = (1 - gone) * 0.45; ctx.fillRect(bx - 60, cmdY - small * 1.3, 68, small * 4.2); }
        }
      }

      /* 2. THE FLIGHT: nine visible command characters lift and resolve into the wordmark. */
      const fold = inOut(span(t, 0.847, 0.907));     // the Watchfloor fold to SQ
      const fly = inOut(span(t, 0.907, 0.994));      // the dock
      if (fly > 0 && land === undefined) land = dock ? landing(ctx, dock.el, dock.mono) : null;
      for (let i = 0; i < WORD.length; i++) {
        const flight = span(t, takeoff(i), takeoff(i) + 0.137);
        const k = inOut(flight);
        if (k <= 0) continue;
        const sx = cmdX + (from[i] as number) * cw + cw / 2, sy = cmdY + small * 0.42;
        let x = mix(sx, wordX[i] as number, k), y = mix(sy, wordY, k) - Math.sin(k * Math.PI) * H * (0.12 + (seeds[i] as number) * 0.06);
        const settle = span(t, takeoff(i) + 0.137, takeoff(i) + 0.167);
        y += big * 0.085 * Math.sin(settle * Math.PI * 2) * (1 - settle) ** 2;
        let fs = mix(small, big, k), a = 1;
        const keep = i === 0 || i === 5;              // S and Q
        if (dock?.mono) {
          if (!keep) { a = 1 - fold; x = mix(x, W / 2, fold * 0.5); }
          else { const sqW = (letterW[0] as number) + (letterW[5] as number);
            x = mix(x, i === 0 ? W / 2 - sqW / 2 + (letterW[0] as number) / 2 : W / 2 + sqW / 2 - (letterW[5] as number) / 2, fold); }
        }
        if (a <= 0.01) continue;
        /* drawn from the left edge and the baseline, the way the header lays its letters out */
        let lx = x - ((letterW[i] as number) * fs) / big / 2, by = y + fs * 0.36;
        const to = fly > 0 ? land?.at.get(i) : undefined;
        if (land && to) { fs = mix(fs, land.size, fly); lx = mix(lx, to.x, fly); by = mix(by, to.y, fly); }
        ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
        ctx.font = land && to ? land.font.replace('{S}', String(fs)) : `${k < 0.6 ? 500 : 700} ${fs}px ${k < 0.6 ? mono : display}`;
        if (s.beam === 'glow') { ctx.shadowColor = ink; ctx.shadowBlur = 18 * (1 - fly); }
        /* the colour shades into the header's own as it lands */
        const own = land && to ? fly : 0;
        if (k < 0.45) {
          ctx.globalAlpha = a * (1 - span(k, 0.12, 0.45));
          ctx.fillStyle = text;
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText(s.cmd[from[i] as number] as string, x, y);
          ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
        }
        if (own < 1) { ctx.globalAlpha = a * (1 - own) * span(k, 0.12, 0.45); ctx.fillStyle = k > 0.5 ? ink : text; ctx.fillText(WORD[i] as string, lx, by); }
        if (own > 0 && land) { ctx.globalAlpha = a * own; ctx.fillStyle = land.color; ctx.fillText(WORD[i] as string, lx, by); }
        ctx.shadowBlur = 0;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        /* the trail: glyph dust behind each letter while it moves */
        const tx = lx + ((letterW[i] as number) * fs) / big / 2, ty = by - fs * 0.36;   // the letter's centre, for its trail
        const moving = (k > 0 && k < 1) || (fly > 0 && fly < 1);
        if (moving) for (let j = 1; j <= 3; j++) {
          ctx.globalAlpha = a * 0.25 / j; ctx.fillStyle = sig; ctx.font = `500 ${small * 0.8}px ${mono}`;
          const back = fly > 0 ? fly : k;
          ctx.fillText(s.dust[(i + j) % s.dust.length] as string, tx - j * 10 * (1 - back) - (fly > 0 ? (tx - W / 2) * 0.05 * j : 0), ty + j * 9 * (1 - back));
        }
      }
      /* the line under the word: what this look is for */
      const sub = span(t, 0.515, 0.54) * (1 - span(t, 0.843, 0.876));
      if (sub > 0) {
        ctx.globalAlpha = sub;
        ctx.font = `500 ${Math.max(14, small)}px ${mono}`;
        ctx.fillStyle = text;
        ctx.fillText('LEARN · PRACTICE · APPLY · REVIEW', W / 2, wordY + big * 0.65 + small, W - 24);
        ctx.fillStyle = ink;
        ctx.fillRect(W / 2 - wordW / 2, wordY + big * 0.55, wordW * ease(span(t, 0.515, 0.55)), 2);
      }
    } else {
      /* CALM: the finished mark, still, fading away */
      ctx.globalAlpha = 1 - span(ms, CALM * 0.35, CALM);
      ctx.font = `700 ${big}px ${display}`; ctx.fillStyle = ink; ctx.fillText(WORD, W / 2, wordY);
    }
    ctx.globalAlpha = 1;
    if (ms >= total) { done(); return; }
    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);
  return () => { stopped = true; cancelAnimationFrame(raf); if (dock) dock.el.style.opacity = ''; };
}

/* the look-change answer: a frame in the new accent traces in from the top-left corner and fades, about half a second.
   It sits under any open panel and never takes the pointer. Calm skips it. */
function edgeCue() {
  const el = document.createElement('div');
  el.className = 'sq-lookedge'; el.setAttribute('aria-hidden', 'true');
  document.body.appendChild(el);
  const a = el.animate([
    { clipPath: 'inset(0 100% 100% 0)', opacity: 1 },
    { clipPath: 'inset(0 0 0 0)', opacity: 1, offset: .45 },
    { clipPath: 'inset(0 0 0 0)', opacity: 0 },
  ], { duration: 560, easing: 'cubic-bezier(.2,.7,.2,1)', fill: 'forwards' });
  a.onfinish = a.oncancel = () => el.remove();
}

export const REPLAY_OPENING = 'sq-replay-opening';

export function Opening() {
  const { prefs, osCalm } = useTheme();
  const calm = osCalm || prefs.motion === 'calm';
  const [run, setRun] = useState(0);
  const [live, setLive] = useState(true);
  const seen = useRef<string | null>(null);
  const canvas = useRef<HTMLCanvasElement>(null);

  /* launch plays it; a change of look gets the edge cue */
  useEffect(() => {
    if (seen.current === prefs.theme) return;
    const launch = seen.current === null;
    seen.current = prefs.theme;
    if (launch) setLive(true);
    else if (!calm) edgeCue();
  }, [prefs.theme]);   // eslint-disable-line react-hooks/exhaustive-deps

  /* an explicit replay from the Look panel */
  useEffect(() => {
    const go = () => { setLive(true); setRun(n => n + 1); };
    window.addEventListener(REPLAY_OPENING, go);
    return () => window.removeEventListener(REPLAY_OPENING, go);
  }, []);

  useEffect(() => {
    if (!live || !canvas.current) return;
    /* the top layer: the Look panel is a modal <dialog>, which no z-index can sit above. As a popover shown after it,
       the opening is drawn over the panel too, so a look change is seen and not hidden behind the panel. */
    const c = canvas.current;
    try { if (c.showPopover && !c.matches(':popover-open')) c.showPopover(); } catch { /* no popover support: z-index still covers the app */ }
    const end = () => setLive(false);
    const stop = play(canvas.current, prefs.theme, calm, run === 0, end);
    /* any key, click, touch or wheel ends it; the event is not stopped, so it still does its job in the app */
    const opts = { capture: true, passive: true } as const;
    const evs = ['keydown', 'pointerdown', 'wheel', 'resize'] as const;
    evs.forEach(e => window.addEventListener(e, end, opts));
    return () => { stop(); evs.forEach(e => window.removeEventListener(e, end, opts)); };
  }, [live, run, calm]);   // eslint-disable-line react-hooks/exhaustive-deps

  if (!live) return null;
  return <canvas ref={canvas} key={run} className="sq-opening" aria-hidden="true" popover="manual" />;
}
