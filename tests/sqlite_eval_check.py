"""Referee for the SQL console's result grading (src/sqleval.js), called by feature-sql-eval.js.
For each case (a learner query, the model answer, and the verdict the app gave) it runs both queries in a real
SQLite database, on the practice data and on each reshuffled copy, and works out the verdict SQLite's results give:
  - SELECT: the same rows on every database (column order may differ; row order counts on the practice data when the
    model sorts, and then the query must have its own ORDER BY); a JOIN task needs a JOIN;
  - UPDATE/DELETE: the table ends up the same on every database.
A query SQLite can't run must have been rejected. Any disagreement with the app's verdict fails."""
import itertools, json, os, re, sqlite3
d = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".tmp", "sql_eval_dump.json"), encoding="utf-8"))

def load(db):
    con = sqlite3.connect(":memory:")
    for name, t in db.items():
        con.execute("CREATE TABLE %s (%s)" % (name, ", ".join(t["cols"])))
        con.executemany("INSERT INTO %s VALUES (%s)" % (name, ",".join("?" * len(t["cols"]))), t["rows"])
    return con

def run(db, q):
    con = load(db)
    cur = con.execute(q)
    if re.match(r"\s*(update|delete)\b", q, re.I):
        table = re.match(r"\s*(?:update|delete\s+from)\s+(\w+)", q, re.I).group(1).lower()
        return ("change", table, cur.rowcount, sorted(map(repr, con.execute("SELECT * FROM %s" % table).fetchall())))
    return ("select", [list(r) for r in cur.fetchall()], len(cur.description))

def key(v):
    return repr(round(v, 9)) if isinstance(v, float) else repr(v)

def same(a, b, ordered):
    if a[0] != b[0]:
        return False
    if a[0] == "change":
        return a[1] == b[1] and a[3] == b[3]   # same table, same rows after (not the count touched)
    ra, rb = a[1], b[1]
    if len(ra) != len(rb) or a[2] != b[2]:
        return False
    target = [tuple(key(v) for v in r) for r in rb]
    for perm in itertools.permutations(range(a[2])):
        mine = [tuple(key(r[i]) for i in perm) for r in ra]
        if sorted(mine) == sorted(target) and (not ordered or mine == target):
            return True
    return False

bad, n = 0, 0
for c in d["cases"]:
    n += 1
    model, q = c["model"], c["q"]
    ordered = bool(re.search(r"\border\s+by\b", model, re.I))
    truth = True
    try:
        for i, db in enumerate(d["dbs"]):
            if not same(run(db, q), run(db, model), ordered and i == 0):
                truth = False
                break
    except sqlite3.Error:
        truth = False
    if ordered and not re.search(r"\border\s+by\b", q, re.I):
        truth = False
    if re.search(r"\bjoin\b", model, re.I) and re.match(r"\s*select\b", q, re.I) and not re.search(r"\bjoin\b", q, re.I):
        truth = False
    if truth != c["ok"]:
        bad += 1
        if bad <= 10:
            print("DISAGREE app says", "pass" if c["ok"] else "fail", "| SQLite says", "pass" if truth else "fail", "|", q, "| model:", model)
print("%d cases, %d disagreements" % (n, bad))
raise SystemExit(1 if bad else 0)
