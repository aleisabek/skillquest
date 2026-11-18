/* PRACTICE RANK (V4 4.3). The engine's own rank (rankOf over RANKS in src/content.js, thresholds and names unchanged)
   shown in the strip's XP slot. It is labelled "Practice rank" because it counts earned XP, and reusable activities
   award XP: it measures activity, not what you retain. A promotion is the engine's one toast ("Rank up"), unchanged.
   Wide strip: XP, then the rank inline. Narrow strip (the XP slot is dropped there): a small ★ button. Either way, a
   click opens a short detail popover with the next threshold and where retention and lab evidence are. */
import { PopClose } from './PopClose';
import { engine } from '../engine/engine';
import type { Stat } from './AppShell';

export function PracticeRank({ stat }: { stat: Stat }) {
  const xp = Number(stat.value) || 0;
  const { r, next } = engine.rankOf(xp);
  const name = r[1];
  return (
    <>
      <button type="button" className="sq-stat sq-rankstat" data-priority={stat.priority ?? 1} popoverTarget="sq-rank"
        aria-label={`${xp} XP. Practice rank: ${name}. Details`}>
        <span className="sq-label">XP</span><b>{xp}</b>
        <span className="sq-rankinline" aria-hidden="true"><span className="sq-label">Practice rank</span><b>{name}</b></span>
      </button>
      <button type="button" className="sq-btn sq-rankbtn" data-kind="quiet" popoverTarget="sq-rank" aria-label={`Practice rank: ${name}. Details`} title="Practice rank">★</button>
      <div id="sq-rank" popover="auto" className="sq-popover sq-panel sq-rankpop sq-haspopclose" aria-label="Practice rank">
        <PopClose target="sq-rank" label="Practice rank" />
        <span className="sq-label">Practice rank</span>
        <p className="m-0"><b>{name}</b> · <span className="sq-tnum">{xp}</span> XP earned</p>
        <p className="sq-dsmall m-0 sq-tnum">{next ? `${next[0] - xp} XP to ${next[1]} (at ${next[0]} XP).` : 'This is the top rank.'}</p>
        <p className="sq-dsmall m-0">Rank counts earned XP, and practice you repeat earns XP again, so it measures activity. What you retain is on Today and Review; lab evidence is on Hands-on.</p>
      </div>
    </>
  );
}
