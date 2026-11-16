// SQL console grading by result (src/sqleval.js). Checks that
//   1. the evaluator reproduces every model answer's expected result (fixed SQLT and generated SGEN challenges),
//   2. correct queries written another way pass (IN, aliases, brackets, column order, LIMIT ... OFFSET, GROUP BY 1, ...),
//   3. wrong ones fail with a reason (= NULL, wrong sort, INNER for LEFT, ids picked by hand, no ORDER BY, ...),
//   4. the evaluator agrees with real SQLite: every query above plus hundreds of mutated model answers are run in SQLite
//      (sqlite_eval_check.py) on the practice data and its reshuffled copies, and SQLite's results must give the same
//      verdict the app gives. Skips step 4 (passing) when Python is missing, except in CI.
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const js = fs.readFileSync(__dirname + '/.tmp/script.js', 'utf8');
const line = name => { const i = js.indexOf('function ' + name + '('); return js.slice(i, js.indexOf('\n', i)); };
eval(js.split('/* ===================== STATE')[0] + ';' + line('shuffle') + ';' + line('esc') +
  ';function tableHTML(c, r){ return ""; }' +
  ';global.X = {SQLT, SGEN, sqlRun, sqlGrade, sqlDB, sqlVariants, sqlSame, sqlParse, SqlError};');
let bad = 0; const fail = (...a) => { bad++; if (bad < 40) console.log('FAIL', ...a); };
const real = X.sqlDB();
const sameRows = (a, b, ordered) => { const k = r => JSON.stringify(r); const A = a.map(k), B = b.map(k); return ordered ? A.join('\n') === B.join('\n') : A.sort().join('\n') === B.sort().join('\n'); };

/* 1. model answers */
const models = new Map();   /* model SQL -> a challenge using it */
X.SQLT.forEach(t => models.set(t[3], t));
for (const g of X.SGEN) for (let k = 0; k < 400; k++) { const t = g.f(); if (t) models.set(t[3], t); }
for (const [m, t] of models) {
  let r; try { r = X.sqlRun(m, real); } catch (e) { fail('model does not run:', m, '|', e.message); continue; }
  const e = t[5]();
  if (e.msg) { if (r.kind === 'select' || r.changed !== 1) fail('model should change exactly 1 row:', m, r.changed); }
  else if (!sameRows(r.rows, e.rows, /order by/i.test(m))) fail('model result differs from the app\'s expected result:', m, JSON.stringify(r.rows), JSON.stringify(e.rows));
  if (!X.sqlGrade(m, m).ok) fail('a model answer must pass its own grading:', m);
}

/* 2 + 3. written another way (must pass) and wrong (must fail) */
const OPEN = "SELECT * FROM tickets WHERE status = 'open';", NEW5 = 'SELECT * FROM tickets ORDER BY created_at DESC LIMIT 5;';
const LEFTJ = 'SELECT tickets.title, users.name FROM tickets LEFT JOIN users ON tickets.assigned_to = users.id;';
const PRIOC = 'SELECT priority, COUNT(*) AS total FROM tickets GROUP BY priority ORDER BY total DESC;';
const CLOSE = "UPDATE tickets SET status = 'closed' WHERE id = 105;", UNASG = 'SELECT * FROM tickets WHERE assigned_to IS NULL;';
const HAV = 'SELECT status, COUNT(*) FROM tickets GROUP BY status HAVING COUNT(*) > 1;', DIST = 'SELECT DISTINCT location FROM users;';
const TS = 'SELECT title, status FROM tickets;', IT = "SELECT * FROM users WHERE department = 'IT';", PRN = "SELECT * FROM tickets WHERE title LIKE '%printer%';";
const HIOPEN = "SELECT * FROM tickets WHERE priority = 'high' AND status = 'open';";
const PASS = [
  [OPEN, "SELECT * FROM tickets WHERE status IN ('open')"], [OPEN, "select * from tickets t where (t.status='open')"],
  [OPEN, "SELECT id, title, priority, status, assigned_to, created_at FROM tickets WHERE status = 'open'"],
  [OPEN, "SELECT * FROM tickets WHERE NOT status <> 'open'"], [OPEN, 'SELECT * FROM tickets WHERE status = "open"'],
  [HIOPEN, "SELECT * FROM tickets WHERE status = 'open' AND (priority = 'high')"], [HIOPEN, "SELECT * FROM tickets WHERE priority IN ('high') AND status IN ('open')"],
  [TS, 'SELECT status, title FROM tickets'], [TS, 'SELECT t.title, t.status FROM tickets AS t'],
  [NEW5, 'SELECT * FROM tickets ORDER BY created_at DESC LIMIT 5 OFFSET 0'], [NEW5, 'SELECT * FROM tickets ORDER BY created_at DESC, id LIMIT 5'],
  [NEW5, 'SELECT * FROM tickets ORDER BY 6 DESC LIMIT 5'],
  [LEFTJ, 'SELECT t.title, u.name FROM tickets t LEFT JOIN users u ON u.id = t.assigned_to'], [LEFTJ, 'SELECT title, name FROM tickets LEFT OUTER JOIN users ON assigned_to = users.id'],
  [PRIOC, 'SELECT priority, COUNT(id) AS n FROM tickets GROUP BY 1 ORDER BY n DESC'], [PRIOC, 'SELECT priority, COUNT(*) FROM tickets GROUP BY priority ORDER BY COUNT(*) DESC, priority'],
  [PRIOC, 'SELECT COUNT(*) AS c, priority FROM tickets GROUP BY priority ORDER BY c DESC'],
  [CLOSE, "update tickets set status='closed' where id in (105)"], [CLOSE, "UPDATE tickets SET status = 'closed' WHERE id = 105 AND status <> 'closed'"],
  [UNASG, 'SELECT * FROM tickets WHERE NOT assigned_to IS NOT NULL'], [HAV, 'SELECT status, COUNT(*) AS n FROM tickets GROUP BY status HAVING n >= 2'],
  [HAV, 'SELECT status, COUNT(*) FROM tickets GROUP BY status HAVING COUNT(id) > 1'], [DIST, 'SELECT location FROM users GROUP BY location'],
  [IT, "SELECT * FROM users u WHERE u.department = 'IT'"], [PRN, "SELECT * FROM tickets WHERE title LIKE '%Printer%'"],
];
const FAIL = [
  [OPEN, 'SELECT * FROM tickets WHERE id IN (101, 103, 105, 106)'], [OPEN, "SELECT * FROM tickets WHERE status = 'Open'"],
  [OPEN, "SELECT * FROM tickets WHERE status <> 'closed'"], [OPEN, 'SELECT * FROM tickets'], [OPEN, "SELECT title FROM tickets WHERE status = 'open'"],
  [UNASG, 'SELECT * FROM tickets WHERE assigned_to = NULL'], [UNASG, "SELECT * FROM tickets WHERE status = 'open' AND id > 104"],
  [NEW5, 'SELECT * FROM tickets ORDER BY created_at LIMIT 5'], [NEW5, 'SELECT * FROM tickets LIMIT 5'], [NEW5, 'SELECT * FROM tickets ORDER BY id DESC LIMIT 5'],
  [NEW5, 'SELECT * FROM tickets ORDER BY created_at DESC LIMIT 4'],
  [LEFTJ, 'SELECT t.title, u.name FROM tickets t JOIN users u ON u.id = t.assigned_to'], [LEFTJ, 'SELECT title FROM tickets'],
  [PRIOC, 'SELECT priority, COUNT(*) FROM tickets GROUP BY priority'], [PRIOC, 'SELECT priority, COUNT(*) AS n FROM tickets GROUP BY priority ORDER BY n'],
  [CLOSE, "UPDATE tickets SET status = 'closed'"], [CLOSE, "UPDATE tickets SET status = 'closed' WHERE id = 104"],
  [CLOSE, "UPDATE tickets SET status = 'closed' WHERE title LIKE '%jam%'"], [CLOSE, 'SELECT * FROM tickets WHERE id = 105'],
  [HAV, 'SELECT status, COUNT(*) FROM tickets GROUP BY status'], [DIST, 'SELECT location FROM users'],
  [IT, "SELECT * FROM users WHERE department = 'it'"], [PRN, "SELECT * FROM tickets WHERE title = 'printer'"],
  [OPEN, 'SELECT * FROM tickets WHERE'], [OPEN, 'SELECT * FROM tickest'], [OPEN, 'SELECT nosuch FROM tickets'],
  [LEFTJ, 'SELECT id FROM tickets LEFT JOIN users ON assigned_to = users.id'],
];
for (const [m, q] of PASS) { const g = X.sqlGrade(q, m); if (!g.ok) fail('a correct query was rejected:', q, '| for', m, '|', g.why || g.error); }
for (const [m, q] of FAIL) { const g = X.sqlGrade(q, m); if (g.ok) fail('a wrong query was accepted:', q, '| for', m); else if (!(g.why || g.error)) fail('a rejection needs a reason:', q); }
/* "Using a JOIN" tasks need the join */
const joinTask = X.SGEN.find(g => g.sk === 'Joins').f();
if (X.sqlGrade('SELECT title FROM tickets WHERE assigned_to = 1', joinTask[3]).ok) fail('a JOIN task passed without a JOIN');

/* 4. mutations, to be judged by SQLite as well */
const STR = ['open', 'closed', 'in_progress', 'high', 'medium', 'low', 'IT', 'Finance', 'Katy', 'Houston', 'Maria Lopez', '%printer%', 'P%', '2026-10-21'];
const mutate = m => {
  const out = new Set(), s = m.replace(/;\s*$/, '');
  out.add(s.replace(/\bDESC\b/, 'ASC')); out.add(s.replace(/ ORDER BY [^;]*?( LIMIT|$)/, '$1'));
  out.add(s.replace(/\bLEFT JOIN\b/, 'JOIN')); out.add(s.replace(/(?<!LEFT )\bJOIN\b/, 'LEFT JOIN'));   /* not "LEFT LEFT JOIN": SQLite reads that first LEFT as a table alias */
  out.add(s.replace(/ WHERE .*?( GROUP BY| ORDER BY| LIMIT|$)/, '$1'));
  out.add(s.replace(/LIMIT (\d+)/, (x, n) => 'LIMIT ' + (+n + 1))); out.add(s.replace(/= (\d+)/, (x, n) => '= ' + (+n + 1)));
  out.add(s.replace(/>= '/, "> '")); out.add(s.replace(/ AND /, ' OR ')); out.add(s.replace(/COUNT\(\*\)/, 'COUNT(assigned_to)'));
  out.add(s.replace(/'([^']*)'/, () => "'" + STR[Math.floor(Math.random() * STR.length)] + "'"));
  out.add(s.replace(/'([^']*)'/, (x, v) => "'" + v.toUpperCase() + "'"));
  out.add(s.replace(/^SELECT \*/, 'SELECT id')); out.add(s.replace(/= '([^']*)'/, "IN ('$1')")); out.add(s.replace(/= '([^']*)'/, "LIKE '$1'"));
  out.delete(s); return [...out];
};
const cases = [];
for (const [m] of models) for (const q of mutate(m)) cases.push({ model: m, q, ok: X.sqlGrade(q, m).ok });
for (const [m, q] of PASS.concat(FAIL)) cases.push({ model: m, q, ok: X.sqlGrade(q, m).ok });
const dbs = [real].concat(X.sqlVariants(real));
fs.writeFileSync(__dirname + '/.tmp/sql_eval_dump.json', JSON.stringify({ dbs, cases }));
let sqlite = 'skipped';
try { sqlite = execFileSync('python', [path.join(__dirname, 'sqlite_eval_check.py')], { encoding: 'utf8' }).trim(); }
catch (e) {
  if (e.code === 'ENOENT') { if (process.env.CI) fail('python is needed in CI for the SQLite check'); }
  else { bad++; console.log(String(e.stdout || '').trim().split('\n').slice(0, 12).join('\n')); sqlite = 'FAILED'; }
}
const accepted = cases.filter(c => c.ok).length;
console.log('sql-eval | models', models.size, '| correct rewrites', PASS.length, '| wrong queries', FAIL.length, '| mutations judged', cases.length, '(' + accepted + ' accepted) | SQLite:', sqlite, '| problems', bad);
process.exit(bad ? 1 : 0);
