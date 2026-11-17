/* SEMANTIC HIGHLIGHTING for the code a question shows: JSON (IAM policies above all), HTTP, SQL and command lines.
   It colors MEANING, not syntax for its own sake: in a policy "Deny" reads as a stop and "Allow" as a go, in HTTP the
   status class says success or error, on a command line the flags stand apart from the arguments.

   Safety: it only ever reads textContent and writes text nodes and <span class> elements. No string is parsed as
   HTML, so content can never become markup through here. Colors are tokens (--sq-syn-*, styles/tokens.css) built
   from each look's own accent, ok, bad and warn colors, so all seven looks get a matching palette. */

export type Kind = 'key' | 'str' | 'num' | 'kw' | 'flag' | 'method' | 'ok' | 'bad' | 'warn' | 'punct' | 'cmd' | 'com';
export type Tok = { t: string; k?: Kind };
export type Lang = 'json' | 'http' | 'sql' | 'cli';

const SQL_KW = /^(select|from|where|and|or|not|in|is|null|like|order|by|group|having|limit|join|left|right|inner|outer|on|as|insert|into|values|update|set|delete|create|table|drop|alter|distinct|count|sum|avg|min|max|union|asc|desc|begin|commit|rollback|case|when|then|else|end|primary|key|foreign|references|index|unique)$/i;
const HTTP_METHOD = /^(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)$/;

/** Which language a block of text is, or null when it is prose, a log or anything else left plain. */
export function detect(text: string): Lang | null {
  const s = text.trim();
  if (/^[{[]/.test(s) && /"\s*:/.test(s)) return 'json';
  if (/^(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS) \S+( HTTP\/[\d.]+)?$/m.test(s.split('\n')[0] ?? '') || /^HTTP\/[\d.]+ \d{3}/.test(s)) return 'http';
  if (/^(SELECT|INSERT|UPDATE|DELETE|CREATE|ALTER|DROP|BEGIN|WITH)\b/i.test(s) && /\b(FROM|INTO|SET|TABLE|TRANSACTION|WHERE)\b|;$/i.test(s)) return 'sql';
  if (/^\$ /m.test(s) || /^[a-z][\w.-]*(\s+\S+)*\s+--?[a-zA-Z]/.test(s) && !/[.!?]$/.test(s)) return 'cli';
  return null;
}

/* one regex per language: each alternative is a group, and its index picks the kind */
function scan(text: string, re: RegExp, kinds: (Kind | ((m: string) => Kind | undefined))[]): Tok[] {
  const out: Tok[] = []; let at = 0;
  for (const m of text.matchAll(re)) {
    const i = m.index ?? 0, g = m.slice(1).findIndex(x => x !== undefined);
    if (g < 0 || !m[0]) continue;
    if (i > at) out.push({ t: text.slice(at, i) });
    const k = kinds[g], kind = typeof k === 'function' ? k(m[0]) : k;
    out.push(kind ? { t: m[0], k: kind } : { t: m[0] });
    at = i + m[0].length;
  }
  if (at < text.length) out.push({ t: text.slice(at) });
  return out;
}

const jsonStr = (s: string): Kind => /^"(Deny)"$/.test(s) ? 'bad' : /^"(Allow)"$/.test(s) ? 'ok' : s === '"*"' || /:\*"$/.test(s) ? 'warn' : 'str';
const status = (s: string): Kind => (+s >= 500 || +s >= 400 ? 'bad' : +s >= 300 ? 'warn' : 'ok');

export function tokenize(text: string, lang: Lang): Tok[] {
  switch (lang) {
    case 'json':
      /* a key (a string followed by a colon), a value string, a number, true/false/null, punctuation */
      return scan(text, /("(?:[^"\\]|\\.)*"(?=\s*:))|("(?:[^"\\]|\\.)*")|(-?\b\d+(?:\.\d+)?\b)|(\btrue\b|\bfalse\b|\bnull\b)|([{}[\],:])/g,
        ['key', jsonStr, 'num', 'kw', 'punct']);
    case 'http':
      /* the method, an HTTP version, a 3-digit status right after it, a header name at the start of a line */
      return scan(text, /(\b(?:GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)\b)|(HTTP\/[\d.]+)(?: )?|((?<=HTTP\/[\d.]+ )\d{3}\b)|(^[A-Za-z][\w-]*(?=:))/gm,
        [m => (HTTP_METHOD.test(m) ? 'method' : undefined), 'kw', status, 'key']);
    case 'sql':
      /* a quoted string, a comment, a number, a word (a keyword when it is one) */
      return scan(text, /('(?:[^']|'')*')|(--[^\n]*)|(\b\d+(?:\.\d+)?\b)|(\b[A-Za-z_]+\b)/g,
        ['str', 'com', 'num', m => (SQL_KW.test(m) ? 'kw' : undefined)]);
    case 'cli':
      /* a prompt, a comment, a flag, a quoted string, the command at the start of a line or after a pipe */
      return scan(text, /(^\$ )|(#[^\n]*)|((?<=\s)--?[A-Za-z][\w-]*)|('[^'\n]*'|"[^"\n]*")|((?:^|(?<=\|\s*)|(?<=^\$ ))[a-z][\w.-]*)/gm,
        ['punct', 'com', 'flag', 'str', 'cmd']);
  }
}

/** Highlights every <pre> and <code> under root that holds one of the four languages. Safe to call again: a block
 *  already done is skipped. */
export function highlightIn(root: HTMLElement): void {
  for (const el of root.querySelectorAll<HTMLElement>('pre, code')) {
    if (el.dataset.syn || (el.tagName === 'CODE' && el.closest('pre')) || el.children.length) continue;
    const text = el.textContent ?? '', lang = detect(text);
    if (!lang) continue;
    const frag = document.createDocumentFragment();
    for (const tok of tokenize(text, lang)) {
      if (!tok.k) { frag.append(tok.t); continue; }
      const span = document.createElement('span'); span.className = 'sq-syn-' + tok.k; span.textContent = tok.t; frag.append(span);
    }
    el.replaceChildren(frag); el.dataset.syn = lang;
  }
}
