/* THE LINUX PERMISSIONS PATH (V4 3.1, 3.6): lesson → a short browser Terminal set → the WSL lab → review.
   Each activity stays directly reachable on its own screen; the path only adds a handoff at the end of each one.

   Review (3.1.4-5): the review schedule that exists for this skill is its flashcards (Linux cards with the topic
   "Users, processes & privilege"). The date shown is the earliest `due` the scheduler has RECORDED for one of them;
   with none recorded, no date is shown, only how to put them in the schedule (study them once).

   Security+ bridge (3.6): suggested once there is evidence the skill was practiced: the lab's code was accepted, or
   the Terminal skill has a right answer on record. The objective and its term are quoted from the objectives this
   project already checked word for word against CompTIA's SY0-801 document (src/exam.js, OBJECTIVES and
   OBJECTIVE_TERMS): 4.5, "Permissions assignments and implications". The scenario is original. It makes no claim
   about exam questions or wording. */
import { useState } from 'react';
import { cards } from '../data/model';
import { engine } from '../engine/engine';
import { PATHS } from '../drill/drills';

export const PERM = PATHS.perm;
const PERM_TOPIC = PERM.skill;   // the card topic and the Terminal skill share this name (content.js CARD_TOPICS.priv)
const termSkillId = () => engine.skillIdFor('term', 'linux', PERM.skill);

/** the earliest review date the scheduler has recorded for this skill's cards, and how many are scheduled */
export function permReview(): { due: string | null; scheduled: number; total: number } {
  const S = engine.getState();
  const mine = cards.filter(c => c.track.id === 'linux' && c.topic === PERM_TOPIC);
  const dues = mine.map(c => S.cards[c.id]?.due).filter((d): d is string => typeof d === 'string').sort();
  return { due: dues[0] ?? null, scheduled: dues.length, total: mine.length };
}

/** true when the Terminal skill has a right answer on record (evidence that it was practiced in the browser) */
export function termPracticed(): boolean {
  const m = (engine.getState().mastery as Record<string, { right?: number }> | undefined)?.[termSkillId() ?? ''];
  return !!m && (m.right ?? 0) > 0;
}

/** the bridge is offered once the skill has been practiced: the lab passed, or a right answer on the Terminal skill */
export function bridgeReady(labPassed: boolean): boolean {
  if (labPassed) return true;
  const m = (engine.getState().mastery as Record<string, { right?: number }> | undefined)?.[termSkillId() ?? ''];
  return !!m && (m.right ?? 0) > 0;
}

export const BRIDGE = {
  exam: 'CompTIA Security+ SY0-801',
  objective: '4.5',
  objectiveText: 'Given a scenario, apply concepts related to identity and access management.',
  term: 'Permissions assignments and implications',
  scenario: 'A shared folder of payroll exports on a Linux file server can be read by every account on the server. Only the payroll team needs it. What should change, and what is the risk of leaving it as it is?',
  answer: 'Remove read access for everyone outside the owner and the payroll group (in Linux terms: no permission bits for "others"). The implication of the current assignment: any account on the server, including a stolen one, can read payroll data.',
  connection: 'In the lab you removed access that was wider than the task needed. Objective 4.5 asks for the same judgment about permission assignments, described in words and situations rather than typed commands.',
};

/** "Apply this in Security+": the bridge, closed until asked for, in the surface it is shown in */
export function SecBridge() {
  const [open, setOpen] = useState(false);
  return (
    <div className="sq-note sq-bridge" data-bridge="perm">
      <span className="sq-label">Security+ bridge · {BRIDGE.exam} objective {BRIDGE.objective}</span>
      <button type="button" className="sq-linkbtn" aria-expanded={open} onClick={() => setOpen(v => !v)}>{open ? '▾' : '▸'} Apply this in Security+</button>
      {open && (
        <>
          <span><b>Objective {BRIDGE.objective}:</b> {BRIDGE.objectiveText} It lists “{BRIDGE.term}”.</span>
          <span><b>Scenario.</b> {BRIDGE.scenario}</span>
          <details><summary>Compare your answer</summary><span>{BRIDGE.answer}</span></details>
          <span className="sq-dsmall">{BRIDGE.connection} An original practice scenario, not an exam question.</span>
        </>
      )}
    </div>
  );
}

/* THE ACCESS-BITS INSPECTOR: the lab's two files as `ls -l` shows them, from labs/labs/permissions/lab.sh (setup:
   chmod 644 backup.sh, chmod 666 secrets.conf; check: backup.sh runs, secrets.conf is 600). Start and the fix are two
   states of the same row: the bits that differ flip over (sq-flap, nothing in Calm), are outlined, and say in words
   whether they were added or removed, so no state rests on colour. A passed lab opens on the fix. */
const PERM_FILES = [
  { name: 'backup.sh', from: 0o644, to: 0o744, fix: 'chmod u+x "backup.sh"', fault: 'The owner has no "x" bit, so "./backup.sh" says Permission denied.', fixed: 'The owner can now run it. Group and others still only read.' },
  { name: 'secrets.conf', from: 0o666, to: 0o600, fix: 'chmod 600 "secrets.conf"', fault: 'Group and others can read and change the passwords in "secrets.conf".', fixed: 'Only the owner can read and write. Nobody else can do anything.' },
] as const;
const WHO = ['owner', 'group', 'others'] as const;
const bitsOf = (m: number) => Array.from({ length: 9 }, (_, i) => (m >> (8 - i)) & 1 ? 'rwx'[i % 3]! : '-');
const octal = (m: number) => m.toString(8).padStart(3, '0');

export function PermInspector({ passed }: { passed: boolean }) {
  const [after, setAfter] = useState(passed);
  return (
    <section className="sq-perm" aria-label="The lab's two files, before and after the fix" data-view={after ? 'after' : 'before'}>
      <div className="sq-perm-head">
        <span className="sq-label">Inspect the access bits · <code>ls -l</code></span>
        <div className="sq-seg" role="group" aria-label="Which state to show">
          <button type="button" className="sq-btn" data-kind="quiet" aria-pressed={!after} onClick={() => setAfter(false)}>Start state</button>
          <button type="button" className="sq-btn" data-kind="quiet" aria-pressed={after} onClick={() => setAfter(true)}>After the fix</button>
        </div>
      </div>
      {PERM_FILES.map(f => {
        const now = after ? f.to : f.from, was = bitsOf(f.from), is = bitsOf(now), goal = bitsOf(f.to);
        return (
          <div key={f.name} className="sq-perm-row">
            <div className="sq-perm-line" role="img" aria-label={`${f.name}: -${is.join('')}, mode ${octal(now)}`}>
              <span className="sq-perm-type" aria-hidden="true">-</span>
              {WHO.map((who, g) => (
                <span key={who} className="sq-perm-trio" aria-hidden="true">
                  {[0, 1, 2].map(j => {
                    const i = g * 3 + j, changes = was[i] !== goal[i];
                    /* a cell that changes is keyed by what it shows, so it is re-made and flips when the state changes */
                    return <i key={`${i}:${is[i]}`} data-on={is[i] !== '-' || undefined} data-change={changes ? (goal[i] === '-' ? 'remove' : 'add') : undefined}
                      style={{ '--i': j + g * 3 }}>{is[i]}</i>;
                  })}
                  <small>{who}</small>
                </span>
              ))}
              <span className="sq-perm-meta" aria-hidden="true"><b>{octal(now)}</b> study study <b className="sq-perm-name">{f.name}</b></span>
            </div>
            <p className="sq-perm-say" data-tone={after ? 'ok' : 'bad'}>
              <span className="sq-mark" aria-hidden="true">{after ? '✓' : '✕'}</span>
              <span>{after ? <><code>{f.fix}</code> · {f.fixed}</> : f.fault}</span>
            </p>
          </div>
        );
      })}
    </section>
  );
}

const fmt = (day: string) => new Date(day + 'T12:00:00').toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });

/** the lab's end of the path: what was practiced, the review date (only when recorded), the bridge, one next action */
export function PermLabStep({ passed, onStudy }: { passed: string | undefined; onStudy?: () => void }) {
  const rv = permReview();
  return (
    <div className="sq-note sq-pathnote" data-path="perm">
      <span className="sq-label">{PERM.title} path · step 3 of 3{passed ? ' · done' : ''}</span>
      {passed ? (
        <>
          <span><b>Code accepted.</b> The completion code matched this lab, which sets least-privilege permissions on a script and a secrets file in Ubuntu. The app sees the code, not the Ubuntu session itself.</span>
          {rv.due
            ? <span>Review: your next card review for this skill is on <b>{fmt(rv.due)}</b> ({rv.scheduled} of {rv.total} cards scheduled).</span>
            : <span>Review: none of this skill’s {rv.total} cards is in your review schedule yet. Study them once to schedule a review.</span>}
          {!rv.due && onStudy && <button type="button" className="sq-linkbtn" onClick={onStudy}>Next: study the Linux cards ›</button>}
        </>
      ) : (
        /* R-03: "You practiced" only with evidence on record (a right answer on the skill's Terminal tasks) */
        termPracticed()
          ? <span>You practiced <b>{PERM.skill}</b> in the browser terminal. Next: run this lab in Ubuntu and enter its completion code below.</span>
          : <span>This lab practices least-privilege file permissions. Run it in Ubuntu and enter its completion code below.</span>
      )}
      {bridgeReady(!!passed) && <SecBridge />}
    </div>
  );
}
