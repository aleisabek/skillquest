/* THE LIST TAB (Dec 12, Alei): every page with a list beside its content (Guide, Labs, Terminal and SQL, Review, Job
   prep, an exam's results) can hide the list, so the content takes the whole card: the tab on the list's edge, or the
   [ key (App.tsx clicks whichever tab is showing). Each page remembers its own choice. The tab only shows on a wide
   card: a narrow card shows one pane at a time already (shell.css, .sq-wb[data-menu]). */
import { useCallback, useState } from 'react';

const keyOf = (page: string) => `skillquest-web:list-menu:${page}`;

/** whether this page's list shows beside its content on a wide card, saved per page */
export function useListMenu(page: string): [boolean, (open: boolean) => void] {
  const [open, setState] = useState(() => { try { return localStorage.getItem(keyOf(page)) !== 'closed'; } catch { return true; } });
  const set = useCallback((on: boolean) => {
    setState(on);
    try { localStorage.setItem(keyOf(page), on ? 'open' : 'closed'); } catch { /* storage blocked: it holds for this visit */ }
  }, [page]);
  return [open, set];
}

/** the tab on the list's edge. `controls` is the list's id; `noun` names it ("lesson list", "lab list"). */
export function ListTab({ open, onToggle, controls, noun, word }: { open: boolean; onToggle: (open: boolean) => void; controls: string; noun: string; word: string }) {
  const toggle = () => {
    /* closing a list that holds the focus would leave the focus on a hidden row: it moves to the tab instead */
    const list = document.getElementById(controls), tab = document.activeElement;
    onToggle(!open);
    if (open && list?.contains(tab)) requestAnimationFrame(() => document.querySelector<HTMLElement>(`.sq-wb-tab[aria-controls="${controls}"]`)?.focus());
  };
  return (
    <button type="button" className="sq-wb-tab" aria-controls={controls} aria-expanded={open}
      aria-label={open ? `Hide the ${noun}` : `Show the ${noun}`} title={open ? `Hide the ${noun}  [` : `Show the ${noun}  [`} onClick={toggle}>
      <span className="sq-wb-tabarrow" aria-hidden="true">{open ? '‹' : '›'}</span>
      <span className="sq-wb-tabword" aria-hidden="true">{word}</span>
    </button>
  );
}
