/* THE EDITION: two complete versions of the app over the same saved data (progress, questions, lessons, labs and the
   review schedule all live in the engine's storage, which neither edition owns).
   - Stable: the current app, its layout, styles and seven looks, untouched.
   - Beta: the 3D glass build (src/beta), with its own shell, pages and styles and one look.
   The choice is made once, before anything renders: a link (?edition=stable / ?edition=beta) wins and is remembered,
   then the saved choice, then Stable. Switching saves and reloads, so only one edition's styles are ever on the page. */
export type Edition = 'stable' | 'beta';
export const EDITION_KEY = 'skillquest-web:edition';

/* THE LANES (Dec 6): the Study app (npm run build, then publish:local) is Stable only, with no Version switch, so
   studying never turns into testing a build. A saved or linked Beta choice is ignored and left where it is (the same
   storage keys, so no progress moves). The Workshop's Preview (npm run preview:file) and npm run dev keep both. */
export const STUDY_ONLY: boolean = import.meta.env.VITE_SQ_LANE !== 'workshop' && !import.meta.env.DEV;

const valid = (v: string | null): v is Edition => v === 'stable' || v === 'beta';

export function resolveEdition(): Edition {
  if (STUDY_ONLY) return 'stable';
  let fromLink: string | null = null;
  try { fromLink = new URLSearchParams(location.search).get('edition'); } catch { /* no location */ }
  if (valid(fromLink)) {
    try { localStorage.setItem(EDITION_KEY, fromLink); } catch { /* storage blocked: the link still works */ }
    return fromLink;
  }
  try { const saved = localStorage.getItem(EDITION_KEY); if (valid(saved)) return saved; } catch { /* blocked */ }
  return 'stable';
}

/* Codex 150: Orbital's Practise lands on the chosen skill. Beta leaves the skill's name for this tab only
   (sessionStorage survives the reload), and Stable starts that skill's drill once, then forgets it. */
const PRACTISE_KEY = 'sq-practise-skill';
export function practiseInStable(skill: string) {
  try { sessionStorage.setItem(PRACTISE_KEY, skill); } catch { /* blocked: Stable just opens as usual */ }
  switchEdition('stable');
}
export function takePractiseSkill(): string | null {
  try { const s = sessionStorage.getItem(PRACTISE_KEY); sessionStorage.removeItem(PRACTISE_KEY); return s; } catch { return null; }
}

/** Save the choice and reload into it. A link that named an edition is rewritten, or it would win over the choice. */
export function switchEdition(to: Edition) {
  try { localStorage.setItem(EDITION_KEY, to); } catch { /* blocked: the link below still carries it */ }
  const url = new URL(location.href);
  if (url.searchParams.has('edition')) { url.searchParams.set('edition', to); location.replace(url.href); }
  else location.reload();
}
