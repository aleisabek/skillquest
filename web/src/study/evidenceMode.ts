/* WHEN THE EVIDENCE DRAWER SHOWS. One pure function, so the rule is in one place and a screen can't drift from it.

   The shell knows three modes (data-evidence on .sq-shell, placed by styles/shell.css):
     closed  hidden everywhere: the card has the whole stage and sits in the middle of it
     auto    shown where it has a column of its own (Watchfloor, 900px and wider); still hidden where it would be a
             sheet over the card
     open    shown everywhere: as that column, or as a sheet over the bottom of the stage */
export type EvidenceMode = 'auto' | 'open' | 'closed';

export interface EvidenceFacts {
  /** what the learner chose with Why (or the drawer's ✕) on THIS item; null if they have not touched it */
  pinned: EvidenceMode | null;
  /** null when there is no item (the session summary) */
  kind: 'card' | 'quiz' | null;
  hinted: boolean;
  /** card: flipped. question: answered. */
  revealed: boolean;
}

/**
 * TODO(Alei): this policy is yours to tune, like nextDensity() in fit.ts. It decides how often the card gets moved.
 * As written: an untouched item is alone on the stage. The first hint or flip brings the column in beside the card
 * but never a sheet over it; a verdict on a question opens it everywhere, because that is when the reason matters.
 * Why and ✕ win for the rest of the item, and the next item starts closed again.
 * The trade-off is in the last sentence: starting every item closed gives the most room, and costs one card shift
 * per item on a wide Watchfloor screen. To keep the column once it has been opened, have App.tsx stop tying the pin
 * to the item (drop `pinKey`), and this function needs no change.
 */
export function evidenceMode({ pinned, kind, hinted, revealed }: EvidenceFacts): EvidenceMode {
  if (pinned) return pinned;
  if (kind === 'quiz' && revealed) return 'open';
  if (kind && (hinted || revealed)) return 'auto';
  return 'closed';
}
