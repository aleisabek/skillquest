/* TEACH IT BACK (V4 3.5, a pilot on ten recall cards). After the flip, the answer panel lists two or three core points
   under "Your answer should include", so a spoken or silent answer can be checked against them. Again and Got it stay
   the learner's own rating; the scheduler and scoring are unchanged. No microphone, no automatic grading.

   Cards are keyed by their id (c + index into CARDS; the arrays are append-only, so an index never moves) AND the
   start of the prompt as plain text. If a card's prompt ever changes, its points are not shown, rather than being
   shown on the wrong card. Every point restates the card's own answer; none adds a fact the card does not teach. */
import { plain, type Flashcard } from '../data/model';

const POINTS: Record<string, { front: string; points: string[] }> = {
  c26: { front: 'MFA factors', points: ['Uses factors from different categories: something you know, have, or are', 'Two passwords both count as knowledge, so that is not MFA'] },
  c27: { front: 'Least privilege', points: ['Only the access needed to do the job, nothing more', 'It applies to programs as well as people'] },
  c7: { front: 'Permissions rwxr-xr--', points: ['Three groups in order: owner, group, others', 'Owner rwx, group r-x, others r-- only', 'As a number, r=4, w=2, x=1 per group: 754'] },
  c9: { front: 'chmod +x script.sh', points: ['Adds the execute permission to the file', 'Then run it as ./script.sh'] },
  c377: { front: 'See the permissions of every folder on a path', points: ['namei -l lists owner and permissions for each part of the path', 'ls -ld shows one folder itself, not what is inside it'] },
  /* the second wave (Codex review 05: where recognising an answer can hide shallow understanding): what a new file
     starts with, DNS output, and a change query that can hit the wrong rows. Same rule: each point is the card's own answer. */
  c288: { front: 'What does umask 022 do?', points: ['New files start at 644 and new folders at 755', 'Group and others lose write; the owner keeps it'] },
  c278: { front: 'Set the setuid, setgid and sticky bits', points: ['u+s goes on a file, g+s and +t go on a directory', 'Sticky on /tmp: only a file’s owner can delete it'] },
  c101: { front: 'DNS record types', points: ['A maps a name to IPv4, AAAA to IPv6, PTR an IP back to a name', 'CNAME is an alias, MX names the mail server', 'TXT carries SPF, DKIM and verification text'] },
  c271: { front: 'Look up the IP address of a domain', points: ['dig example.com +short, or nslookup example.com', 'In PowerShell: Resolve-DnsName example.com'] },
  c159: { front: 'UPDATE and DELETE', points: ['Always include a WHERE', 'Run the same WHERE as a SELECT first to see exactly which rows will change'] },
};

/** the core points for a card, or null when it is not in the pilot (or its prompt no longer matches) */
export function teachBack(card: Flashcard): string[] | null {
  const e = POINTS[card.id];
  if (!e) return null;
  return plain(card.front).replace(/\s+/g, ' ').trim().startsWith(e.front) ? e.points : null;
}
export const TEACH_BACK_IDS = Object.keys(POINTS);
