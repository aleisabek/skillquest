/* THE LABS, as data. Two sources, both first-party and fixed at build time:
     ../../src/labs.js          the list (id, title, level, completion code, the skills a pass credits, summary)
     ../../labs/labs/ID/lab.sh  each lab's own script: its goal, its mission text and its hints

   The labs RUN IN WSL through `sq-lab`, never in this app (spec section 8, workflow 4). This screen is the bench
   beside the terminal: it shows what to run, gives the same hints `sq-lab hint` gives, takes the completion code
   and records the pass through the engine's own completeLab().

   Everything read from a lab.sh is plain text and is rendered as text, never as HTML. */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { engine } from '../engine/engine';
import { labScripts, legacy, type LegacyLab } from '../legacy/loadLegacy';
import type { VerifyState } from '../motion/primitives';
import { showToast, useProgress } from '../state/store';

export interface Lab extends LegacyLab {
  /** what the lab teaches (GOAL in lab.sh) */
  goal: string;
  /** the mission, one line each, as `sq-lab start` prints it */
  mission: string[];
  /** the hints, in the order `sq-lab hint` reveals them */
  hints: string[];
  /** the names of the skills a pass gives credit to */
  credits: string[];
}

/* The first bash double-quoted string on a line -> the text the lab prints.
   Inside double quotes a backslash only escapes \ " $ and `. A command substitution, $( ... ), may hold quotes of its
   own (as in "pid $(cat "$DIR/.pid")"), so it is read as ONE unit and shown as an ellipsis: its value only exists in
   Ubuntu, when the lab runs. Reading up to the next quote instead cut that line off in the middle, which looked like
   the terminal clipping it. An escaped \$( is plain text and stays as written. */
const ESCAPABLE = '\\"$`';
function quoted(line: string): string | undefined {
  const start = line.indexOf('"');
  if (start < 0) return undefined;
  let out = '', depth = 0;
  for (let i = start + 1; i < line.length; i++) {
    const ch = line.charAt(i), next = line.charAt(i + 1);
    if (depth > 0) {                                   // inside $( ... ): skipped, counting brackets to find its end
      if (ch === '\\') i++; else if (ch === '(') depth++; else if (ch === ')') depth--;
    } else if (ch === '\\' && next && ESCAPABLE.includes(next)) { out += next; i++; }
    else if (ch === '$' && next === '(') { out += '…'; depth = 1; i++; }
    else if (ch === '"') return out;
    else out += ch;
  }
  return undefined;                                    // the quote never closed on this line
}
function parseScript(sh: string): Pick<Lab, 'goal' | 'mission' | 'hints'> {
  const goal = quoted(/^GOAL=(.*)$/m.exec(sh)?.[1] ?? '') ?? '';
  const hintBlock = /^HINTS=\(\n([\s\S]*?)^\)/m.exec(sh)?.[1] ?? '';
  const hints = hintBlock.split('\n').map(quoted).filter((h): h is string => h !== undefined);
  const missionBlock = /^lab_mission\(\) \{\n([\s\S]*?)^\}/m.exec(sh)?.[1] ?? '';
  const mission = missionBlock.split('\n').map(l => l.trim()).filter(l => /^echo\b/.test(l)).map(l => quoted(l) ?? '');
  return { goal, mission, hints };
}

/* The vanilla app's LAB_INSTALL names one machine's checkout (/mnt/c/Users/<name>/...). This app gives a PORTABLE
   command instead: it is run from the learner's own SkillQuest folder, and wsl.exe turns that Windows folder into
   the Linux working directory, so labs/install.sh resolves wherever the checkout is. install.sh finds its own files
   from its own location (dirname "$0"). The vanilla app's value stays as it is (shared behaviour, V4 1.1). */
export const LAB_SETUP = 'wsl bash labs/install.sh';
export const labs: Lab[] = legacy.LABS.map(l => {
  const names = l.skills.map(id => engine.skillById(id)?.sk ?? id);
  return { ...l, ...parseScript(labScripts.get(l.id) ?? ''), credits: names.filter((v, i) => names.indexOf(v) === i) };
});

/* ---------- the bench's terminal log ---------- */
/** One line of the run sheet. `text` is always rendered as text; `kind` only picks its color and its glyph. */
export interface TermLine { kind: 'note' | 'cmd' | 'out' | 'in' | 'ok' | 'err'; text: string }
/* The run sheet reads top to bottom in the order things happen: what to run (fixed for the lab), then what each code
   attempt added in this session, then one last line saying where the lab stands now. */
const sheet = (lab: Lab): TermLine[] => [
  { kind: 'note', text: `# Run these in Ubuntu (WSL). The lab runs there, not in this app.` },
  { kind: 'cmd', text: `sq-lab start ${lab.id}` },
  ...(lab.mission.length ? lab.mission : [`(the mission prints here; show it again with: sq-lab mission ${lab.id})`]).map((text): TermLine => ({ kind: 'out', text })),
  { kind: 'note', text: `# work in "~/sq-labs/${lab.id}"   stuck: sq-lab hint ${lab.id}   start over: sq-lab reset ${lab.id}` },
  { kind: 'cmd', text: `sq-lab check ${lab.id}` },
];
const standing = (passed: string | undefined): TermLine =>
  passed ? { kind: 'ok', text: `passed on ${passed}` } : { kind: 'note', text: '# a pass prints a completion code: enter it below' };

/* ---------- what this device remembers about the bench (not study progress: only which hints were opened here) ---------- */
const UI_KEY = 'skillquest-web:labs';
function readHints(): Record<string, number> {
  try {
    const p: unknown = JSON.parse(localStorage.getItem(UI_KEY) ?? '{}');
    const h = p && typeof p === 'object' ? (p as { hints?: unknown }).hints : null;
    if (!h || typeof h !== 'object') return {};
    return Object.fromEntries(Object.entries(h).filter(([k, v]) => labs.some(l => l.id === k) && Number.isInteger(v) && (v as number) > 0)) as Record<string, number>;
  } catch { return {}; }
}

/** UNVERIFIED until a completion code is accepted; VERIFYING while one is being checked (motion/primitives.tsx draws all three). */
export type { VerifyState };

/** how long the badge stays on VERIFYING: one status lock-in (0 in Calm, where the answer is immediate) */
const lockMs = () => {
  const v = getComputedStyle(document.documentElement).getPropertyValue('--sq-dur-4').trim();
  return v.endsWith('ms') ? parseFloat(v) : v.endsWith('s') ? parseFloat(v) * 1000 : 0;
};

export function useLabs() {
  const { S } = useProgress();
  const passedOn = useCallback((id: string) => S.labs?.[id], [S]);
  const [sel, setSel] = useState(() => (labs.find(l => !engine.getState().labs?.[l.id]) ?? labs[0])?.id ?? '');
  /** which pane a narrow card shows; a wide card shows both (CSS decides, see .sq-wb in shell.css) */
  const [view, setView] = useState<'list' | 'lab'>('list');
  const [hints, setHints] = useState<Record<string, number>>(readHints);
  const [code, setCode] = useState('');
  const [checking, setChecking] = useState<string | null>(null);
  /** what a code attempt added to each lab's log, this session only */
  const [extra, setExtra] = useState<Record<string, TermLine[]>>({});
  const [rejected, setRejected] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const lab = labs.find(l => l.id === sel) ?? labs[0];
  const passed = lab ? passedOn(lab.id) : undefined;
  const shown = lab ? Math.min(hints[lab.id] ?? 0, lab.hints.length) : 0;

  const base = useMemo(() => (lab ? sheet(lab) : []), [lab]);
  const added = (lab && extra[lab.id]) || [];
  const say = (id: string, ...lines: TermLine[]) => setExtra(x => ({ ...x, [id]: [...(x[id] ?? []), ...lines] }));

  const select = useCallback((id: string, open = true) => {
    clearTimeout(timer.current);
    setSel(id); setCode(''); setChecking(null); setRejected(null);
    if (open) setView('lab');
  }, []);

  /** one more hint, as `sq-lab hint` does. Remembered on this device, so the row can show the lab was started with help. */
  const hint = useCallback(() => {
    if (!lab || shown >= lab.hints.length) return;
    setHints(h => {
      const next = { ...h, [lab.id]: shown + 1 };
      try { localStorage.setItem(UI_KEY, JSON.stringify({ hints: next })); } catch { /* storage blocked: the hint still shows for this session */ }
      return next;
    });
    setView('lab');
  }, [lab, shown]);

  /** Check the typed completion code. The engine's completeLab() does the recording (date, skill credit, XP). */
  const verify = useCallback(() => {
    const typed = code.trim().toUpperCase();
    if (!lab || passed || checking || !typed) return;
    setChecking(lab.id); setRejected(null);
    say(lab.id, { kind: 'in', text: `code ${typed}` });
    const settle = () => {
      setChecking(null);
      if (typed === lab.code) {
        engine.completeLab(lab);
        say(lab.id, { kind: 'ok', text: `code accepted: ${lab.title} is verified` });
        setCode('');
      } else {
        const why = `That code doesn't match. In Ubuntu run: sq-lab check ${lab.id}`;
        say(lab.id, { kind: 'err', text: why });
        setRejected(why);
      }
    };
    const ms = lockMs();
    if (ms > 0) timer.current = setTimeout(settle, ms); else settle();
  }, [lab, passed, checking, code]);

  const copy = useCallback((text: string) => {
    const done = () => showToast('Copied');
    try { navigator.clipboard.writeText(text).then(done, () => showToast('Select the command and copy it')); } catch { showToast('Select the command and copy it'); }
  }, []);

  const nextOpen = labs.find(l => l.id !== lab?.id && !passedOn(l.id));
  const state: VerifyState = passed ? 'verified' : checking === lab?.id ? 'verifying' : 'unverified';
  return {
    labs, lab, sel, view, setView, select, passedOn, passed, state,
    hintsShown: shown, hintsOpened: (id: string) => hints[id] ?? 0, hint,
    code, setCode: (v: string) => { setCode(v.toUpperCase().replace(/[^0-9A-Z]/g, '').slice(0, 6)); setRejected(null); },
    verify, rejected, copy, nextOpen,
    /** the log, and where its newest lines start (only those are revealed a line at a time) */
    lines: lab ? [...base, ...added, standing(passed)] : [],
    from: added.length ? base.length + added.length - (state === 'verifying' ? 1 : Math.min(added.length, 2)) : 0,
    passedCount: labs.filter(l => passedOn(l.id)).length,
  };
}
export type Labs = ReturnType<typeof useLabs>;
