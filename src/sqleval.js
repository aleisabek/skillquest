/* ===================== SQL EVALUATOR =====================
   The SQL console grades by RESULT, not by how the query is written: your query and the model answer both run here, on
   the practice database and on a few reshuffled copies of it, and they must return the same rows (and, when the task
   sorts, in the same order). So WHERE status IN ('open'), a table alias, an extra pair of brackets or a different
   column order all count, and a query that only matches by luck on this data (picking tickets by id) does not.
   It covers the SQL the console teaches: SELECT [DISTINCT] ... FROM ... [INNER | LEFT [OUTER] | CROSS] JOIN ... ON,
   WHERE, GROUP BY, HAVING, ORDER BY, LIMIT/OFFSET, COUNT/SUM/AVG/MIN/MAX, = != <> < <= > >=, AND/OR/NOT, IN, LIKE,
   BETWEEN, IS [NOT] NULL, and UPDATE ... SET ... WHERE / DELETE FROM ... WHERE. It follows SQLite's rules where they
   matter: = compares text exactly, LIKE ignores case, anything compared with NULL is not true, NULLs sort first.
   tests/feature-sql-eval.js and sqlite_check.py check it against a real SQLite database. */
class SqlError extends Error {}
function sqlTokens(src){
  const out = []; let i = 0;
  while(i < src.length){
    const c = src[i];
    if(/\s/.test(c)){ i++; continue; }
    if(c === '-' && src[i+1] === '-'){ while(i < src.length && src[i] !== '\n') i++; continue; }
    if(c === "'" || c === '"'){ let j = i+1, s = '';
      for(;;){ if(j >= src.length) throw new SqlError('a quote is never closed'); if(src[j] === c){ if(src[j+1] === c){ s += c; j += 2; continue; } break; } s += src[j++]; }
      out.push({t: c === "'" ? 'str' : 'qid', v:s}); i = j+1; continue; }
    if(/[0-9]/.test(c) || (c === '.' && /[0-9]/.test(src[i+1]||''))){ const m = src.slice(i).match(/^[0-9]*\.?[0-9]+/); out.push({t:'num', v:+m[0]}); i += m[0].length; continue; }
    if(/[A-Za-z_]/.test(c)){ const m = src.slice(i).match(/^[A-Za-z_][A-Za-z0-9_]*/); out.push({t:'id', v:m[0], k:m[0].toLowerCase()}); i += m[0].length; continue; }
    const two = src.slice(i, i+2);
    if(['<=','>=','!=','<>','=='].includes(two)){ out.push({t:'op', v:two === '==' ? '=' : two === '<>' ? '!=' : two}); i += 2; continue; }
    if('=<>(),.*;+-/'.includes(c)){ out.push({t:'op', v:c}); i++; continue; }
    throw new SqlError('unexpected character "'+c+'"');
  }
  return out;
}
const SQL_KW = new Set('select distinct from where group by having order asc desc limit offset join inner left outer cross on and or not in like between is null as update set delete'.split(' '));
const SQL_AGG = ['count','sum','avg','min','max'];
function sqlParse(src){
  const T = sqlTokens(src); let p = 0;
  while(T.length && T[T.length-1].v === ';') T.pop();
  const peek = (o=0)=>T[p+o], kw = (k, o=0)=>{ const x = T[p+o]; return x && x.t === 'id' && x.k === k; };
  const isOp = v=>{ const x = T[p]; return x && x.t === 'op' && x.v === v; };
  const eat = k=>{ if(kw(k)){ p++; return true; } return false; };
  const need = k=>{ if(!eat(k)) throw new SqlError('expected '+k.toUpperCase()+(peek() ? ' near "'+(peek().v)+'"' : ' at the end')); };
  const needOp = v=>{ if(!isOp(v)) throw new SqlError('expected "'+v+'"'+(peek() ? ' near "'+peek().v+'"' : ' at the end')); p++; };
  const ident = what=>{ const x = peek(); if(x && (x.t === 'qid' || (x.t === 'id' && !SQL_KW.has(x.k)))){ p++; return x.t === 'qid' ? x.v : x.v; }
    throw new SqlError('expected '+what+(x ? ' near "'+x.v+'"' : ' at the end')); };
  /* expressions, lowest precedence first */
  const expr = ()=>orE();
  const orE = ()=>{ let a = andE(); while(eat('or')) a = {k:'or', a, b:andE()}; return a; };
  const andE = ()=>{ let a = notE(); while(eat('and')) a = {k:'and', a, b:notE()}; return a; };
  const notE = ()=>eat('not') ? {k:'not', a:notE()} : cmpE();
  const cmpE = ()=>{
    const a = addE();
    if(isOp('=') || isOp('!=') || isOp('<') || isOp('<=') || isOp('>') || isOp('>=')){ const op = T[p++].v; return {k:'cmp', op, a, b:addE()}; }
    if(kw('is')){ p++; const neg = eat('not'); need('null'); return {k:'isnull', a, neg}; }
    const neg = kw('not') && (kw('like',1) || kw('in',1) || kw('between',1)) ? (p++, true) : false;
    if(eat('like')) return {k:'like', a, b:addE(), neg};
    if(eat('in')){ needOp('('); const list = [expr()]; while(isOp(',')){ p++; list.push(expr()); } needOp(')'); return {k:'in', a, list, neg}; }
    if(eat('between')){ const lo = addE(); need('and'); return {k:'between', a, lo, hi:addE(), neg}; }
    if(neg) throw new SqlError('expected LIKE, IN or BETWEEN after NOT');
    return a;
  };
  const addE = ()=>{ let a = mulE(); while(isOp('+') || isOp('-')){ const op = T[p++].v; a = {k:'arith', op, a, b:mulE()}; } return a; };
  const mulE = ()=>{ let a = prim(); while(isOp('*') || isOp('/')){ const op = T[p++].v; a = {k:'arith', op, a, b:prim()}; } return a; };
  const prim = ()=>{
    const x = peek(); if(!x) throw new SqlError('the query ends too early');
    if(x.t === 'num'){ p++; return {k:'lit', v:x.v}; }
    if(x.t === 'str'){ p++; return {k:'lit', v:x.v}; }
    if(isOp('-')){ p++; const e = prim(); return {k:'arith', op:'-', a:{k:'lit', v:0}, b:e}; }
    if(isOp('(')){ p++; const e = expr(); needOp(')'); return e; }
    if(kw('null')){ p++; return {k:'lit', v:null}; }
    if(x.t === 'id' && SQL_AGG.includes(x.k) && T[p+1] && T[p+1].v === '('){
      p += 2; if(isOp('*')){ if(x.k !== 'count') throw new SqlError(x.k.toUpperCase()+'(*) is not allowed'); p++; needOp(')'); return {k:'agg', f:'count', star:true}; }
      const distinct = eat('distinct'), a = expr(); needOp(')'); return {k:'agg', f:x.k, a, distinct}; }
    if(x.t === 'id' && T[p+1] && T[p+1].v === '(') throw new SqlError('the function '+x.v+'() isn\'t supported here');
    if(x.t === 'qid' || (x.t === 'id' && !SQL_KW.has(x.k))){
      const a = ident('a column'); if(isOp('.')){ p++; if(isOp('*')){ p++; return {k:'star', q:a}; } return {k:'col', q:a, c:ident('a column name')}; }
      return {k:'col', q:null, c:a, quoted: x.t === 'qid'}; }
    throw new SqlError('unexpected "'+x.v+'"');
  };
  const table = ()=>{ const name = ident('a table name'); let alias = null;
    if(eat('as')) alias = ident('an alias'); else if(peek() && (peek().t === 'id' && !SQL_KW.has(peek().k))) alias = ident('an alias');
    return {name, alias}; };
  const limitN = ()=>{ const e = addE(); return e; };
  let st;
  if(eat('select')){
    st = {k:'select', distinct: eat('distinct'), items:[]};
    if(eat('all')){}
    do { if(isOp('*')){ p++; st.items.push({e:{k:'star', q:null}}); }
      else { const e = expr(); let as = null; if(eat('as')) as = ident('an alias'); else if(peek() && peek().t === 'id' && !SQL_KW.has(peek().k)) as = ident('an alias'); st.items.push({e, as}); }
    } while(isOp(',') && (p++, true));
    need('from'); st.from = [table()]; st.joins = [];
    for(;;){
      let type = null;
      if(kw('join')) type = 'inner'; else if(kw('inner') && kw('join',1)){ p++; type = 'inner'; }
      else if(kw('left')){ p++; eat('outer'); type = 'left'; } else if(kw('cross') && kw('join',1)){ p++; type = 'cross'; }
      else if(isOp(',')){ p++; st.joins.push({type:'cross', t:table(), on:null}); continue; }
      if(!type) break;
      need('join'); const t = table(); let on = null; if(type !== 'cross'){ need('on'); on = expr(); }
      st.joins.push({type, t, on});
    }
    if(eat('where')) st.where = expr();
    if(kw('group')){ p++; need('by'); st.group = [expr()]; while(isOp(',')){ p++; st.group.push(expr()); } }
    if(eat('having')) st.having = expr();
    if(kw('order')){ p++; need('by'); st.order = []; do { const e = expr(); const desc = eat('desc') ? true : (eat('asc'), false); st.order.push({e, desc}); } while(isOp(',') && (p++, true)); }
    if(eat('limit')){ const a = limitN(); if(isOp(',')){ p++; st.offset = a; st.limit = limitN(); } else { st.limit = a; if(eat('offset')) st.offset = limitN(); } }
  } else if(eat('update')){
    st = {k:'update', t:table(), set:[]}; need('set');
    do { const c = ident('a column name'); needOp('='); st.set.push({c, e:expr()}); } while(isOp(',') && (p++, true));
    if(eat('where')) st.where = expr();
  } else if(eat('delete')){
    need('from'); st = {k:'delete', t:table()}; if(eat('where')) st.where = expr();
  } else throw new SqlError('start with SELECT, UPDATE or DELETE');
  if(p < T.length) throw new SqlError('unexpected "'+T[p].v+'" (check the order of the clauses: SELECT, FROM, JOIN, WHERE, GROUP BY, HAVING, ORDER BY, LIMIT)');
  return st;
}
/* SQLite comparison: NULL < numbers < text; text compares by character code (= is case-sensitive) */
function sqlCmp(a, b){
  const rank = v=>v === null ? 0 : typeof v === 'number' ? 1 : 2, ra = rank(a), rb = rank(b);
  if(ra !== rb) return ra - rb; if(ra === 0) return 0;
  return a < b ? -1 : a > b ? 1 : 0;
}
const sqlTruth = v=>v === null ? null : typeof v === 'number' ? v !== 0 : (parseFloat(v) || 0) !== 0;
function sqlLike(v, pat){
  if(v === null || pat === null) return null;
  const re = new RegExp('^'+String(pat).replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/%/g, '[\\s\\S]*').replace(/_/g, '[\\s\\S]')+'$', 'i');
  return re.test(String(v)) ? 1 : 0;
}
function sqlRun(src, db){
  const st = typeof src === 'string' ? sqlParse(src) : src;
  const tbl = name=>{ const t = db[String(name).toLowerCase()]; if(!t) throw new SqlError('no such table: '+name); return t; };
  /* a row is a list of frames, one per table in FROM/JOIN: {name, alias, cols, vals} */
  const frameOf = (ref, vals)=>{ const t = tbl(ref.name); return {name:ref.name.toLowerCase(), alias:ref.alias ? ref.alias.toLowerCase() : null, cols:t.cols, vals}; };
  const lookup = (frames, e)=>{
    if(e.q){ const q = e.q.toLowerCase(), f = frames.find(f=>f.alias === q || f.name === q);
      if(!f) throw new SqlError('no such table or alias: '+e.q);
      const i = f.cols.indexOf(e.c.toLowerCase()); if(i < 0) throw new SqlError('no such column: '+e.q+'.'+e.c); return f.vals[i]; }
    const hits = frames.filter(f=>f.cols.includes(e.c.toLowerCase()));
    if(hits.length > 1) throw new SqlError('ambiguous column name: '+e.c+' (say which table, like tickets.'+e.c+')');
    if(!hits.length){ const al = aliasOf(e.c); if(al) return al(frames); if(e.quoted) return e.c; throw new SqlError('no such column: '+e.c); }
    return hits[0].vals[hits[0].cols.indexOf(e.c.toLowerCase())];
  };
  /* a result column's alias (COUNT(*) AS n) can be used in HAVING, as SQLite allows: set once the columns are known */
  let aliasOf = ()=>null, curGrp = null;
  /* ev(e, frames, group): group (a list of frame lists) is set while evaluating a grouped result */
  const ev = (e, fr, grp)=>{
    switch(e.k){
      case 'lit': return e.v;
      case 'col': { const prev = curGrp; curGrp = grp; try { return lookup(fr, e); } finally { curGrp = prev; } }
      case 'star': throw new SqlError('* only works as a whole column list');
      case 'agg': { if(!grp) throw new SqlError(e.f.toUpperCase()+'() can\'t be used in WHERE (use HAVING after GROUP BY)');
        if(e.star) return grp.length;
        let vs = grp.map(g=>ev(e.a, g, null)).filter(v=>v !== null);
        if(e.distinct) vs = [...new Map(vs.map(v=>[typeof v+':'+v, v])).values()];
        if(e.f === 'count') return vs.length;
        if(!vs.length) return null;
        if(e.f === 'min') return vs.reduce((a, b)=>sqlCmp(a, b) <= 0 ? a : b);
        if(e.f === 'max') return vs.reduce((a, b)=>sqlCmp(a, b) >= 0 ? a : b);
        const nums = vs.map(v=>typeof v === 'number' ? v : parseFloat(v) || 0), sum = nums.reduce((a, b)=>a+b, 0);
        return e.f === 'sum' ? sum : sum / nums.length; }
      case 'arith': { const a = ev(e.a, fr, grp), b = ev(e.b, fr, grp); if(a === null || b === null) return null;
        const x = typeof a === 'number' ? a : parseFloat(a) || 0, y = typeof b === 'number' ? b : parseFloat(b) || 0;
        if(e.op === '/'){ if(y === 0) return null; const q = x / y; return Number.isInteger(x) && Number.isInteger(y) ? Math.trunc(q) : q; }
        return e.op === '+' ? x+y : e.op === '-' ? x-y : x*y; }
      case 'cmp': { const a = ev(e.a, fr, grp), b = ev(e.b, fr, grp); if(a === null || b === null) return null; const c = sqlCmp(a, b);
        return +({'=':c === 0, '!=':c !== 0, '<':c < 0, '<=':c <= 0, '>':c > 0, '>=':c >= 0})[e.op]; }
      case 'isnull': { const v = ev(e.a, fr, grp); return +((v === null) !== !!e.neg); }
      case 'like': { const r = sqlLike(ev(e.a, fr, grp), ev(e.b, fr, grp)); return r === null ? null : e.neg ? 1-r : r; }
      case 'in': { const v = ev(e.a, fr, grp); if(v === null) return null; let sawNull = false;
        for(const x of e.list){ const w = ev(x, fr, grp); if(w === null){ sawNull = true; continue; } if(sqlCmp(v, w) === 0) return e.neg ? 0 : 1; }
        return sawNull ? null : e.neg ? 1 : 0; }
      case 'between': { const v = ev(e.a, fr, grp), lo = ev(e.lo, fr, grp), hi = ev(e.hi, fr, grp); if(v === null || lo === null || hi === null) return null;
        const r = +(sqlCmp(v, lo) >= 0 && sqlCmp(v, hi) <= 0); return e.neg ? 1-r : r; }
      case 'not': { const v = sqlTruth(ev(e.a, fr, grp)); return v === null ? null : +!v; }
      case 'and': { const a = sqlTruth(ev(e.a, fr, grp)), b = sqlTruth(ev(e.b, fr, grp)); if(a === false || b === false) return 0; return a === null || b === null ? null : 1; }
      case 'or': { const a = sqlTruth(ev(e.a, fr, grp)), b = sqlTruth(ev(e.b, fr, grp)); if(a === true || b === true) return 1; return a === null || b === null ? null : 0; }
    }
    throw new SqlError('unsupported expression');
  };
  const isTrue = v=>sqlTruth(v) === true;
  const hasAgg = e=>!!e && (e.k === 'agg' || ['a','b','lo','hi'].some(k=>e[k] && hasAgg(e[k])) || (e.list || []).some(hasAgg));
  if(st.k === 'update' || st.k === 'delete'){
    const t = tbl(st.t.name), rows = t.rows.map(r=>r.slice()), keep = [];
    let n = 0;
    rows.forEach(r=>{ const fr = [frameOf(st.t, r)];
      if(st.where && !isTrue(ev(st.where, fr, null))){ keep.push(r); return; }
      n++; if(st.k === 'delete') return;
      const nr = r.slice(); st.set.forEach(s=>{ const i = t.cols.indexOf(s.c.toLowerCase()); if(i < 0) throw new SqlError('no such column: '+s.c); nr[i] = ev(s.e, fr, null); });
      keep.push(nr); });
    return {kind:st.k, table:st.t.name.toLowerCase(), changed:n, cols:t.cols, rows:keep, noWhere:!st.where};
  }
  /* FROM and JOINs */
  let rows = tbl(st.from[0].name).rows.map(r=>[frameOf(st.from[0], r)]);
  for(const j of st.joins){
    const right = tbl(j.t.name), next = [];
    rows.forEach(fr=>{ let hit = false;
      right.rows.forEach(r=>{ const both = fr.concat([frameOf(j.t, r)]); if(!j.on || isTrue(ev(j.on, both, null))){ hit = true; next.push(both); } });
      if(!hit && j.type === 'left') next.push(fr.concat([frameOf(j.t, right.cols.map(()=>null))])); });
    rows = next;
  }
  if(st.where){ if(hasAgg(st.where)) throw new SqlError('COUNT() and other totals go in HAVING, not WHERE'); rows = rows.filter(fr=>isTrue(ev(st.where, fr, null))); }
  /* output columns (with * expanded) */
  const sample = rows[0] || [frameOf(st.from[0], tbl(st.from[0].name).cols.map(()=>null)), ...st.joins.map(j=>frameOf(j.t, tbl(j.t.name).cols.map(()=>null)))];
  const outs = [];
  st.items.forEach(it=>{
    if(it.e.k === 'star'){ sample.forEach((f, fi)=>{ if(it.e.q && f.alias !== it.e.q.toLowerCase() && f.name !== it.e.q.toLowerCase()) return;
        f.cols.forEach((c, ci)=>outs.push({name:c, get:fr=>fr[fi].vals[ci]})); });
      if(it.e.q && !sample.some(f=>f.alias === it.e.q.toLowerCase() || f.name === it.e.q.toLowerCase())) throw new SqlError('no such table or alias: '+it.e.q);
    } else outs.push({name:it.as || sqlText(it.e), alias:it.as ? it.as.toLowerCase() : null, e:it.e});
  });
  aliasOf = name=>{ const o = outs.find(x=>x.alias === String(name).toLowerCase()); return o && o.e ? fr=>ev(o.e, fr, curGrp) : null; };
  const grouped = !!st.group || st.items.some(it=>hasAgg(it.e)) || hasAgg(st.having) || (st.order || []).some(o=>hasAgg(o.e));
  if(st.having && !grouped) throw new SqlError('HAVING needs GROUP BY');
  /* each result row keeps its source (frames, or a group) so ORDER BY can use columns that are not selected */
  let res;
  if(grouped){
    const groups = new Map();
    /* GROUP BY 1 means the first result column, as in SQLite */
    const gx = (st.group || []).map(g=>{ if(g.k === 'lit' && typeof g.v === 'number'){ const o = outs[g.v - 1]; if(!o) throw new SqlError('GROUP BY '+g.v+' is not a column number in the result'); if(o.get || hasAgg(o.e)) throw new SqlError('GROUP BY '+g.v+' points at a total, not a column'); return o.e; } return g; });
    rows.forEach(fr=>{ const key = JSON.stringify(gx.map(g=>{ const v = ev(g, fr, null); return [typeof v, v]; }));
      if(!groups.has(key)) groups.set(key, []); groups.get(key).push(fr); });
    if(!st.group && !groups.size) groups.set('[]', []);
    res = [...groups.values()].map(g=>({src:g[0] || sample, grp:g}));
    if(st.having) res = res.filter(r=>isTrue(ev(st.having, r.src, r.grp)));
  } else res = rows.map(fr=>({src:fr, grp:null}));
  res.forEach(r=>{ r.out = outs.map(o=>o.get ? o.get(r.src) : ev(o.e, r.src, r.grp)); });
  if(st.distinct){ const seen = new Set(); res = res.filter(r=>{ const k = JSON.stringify(r.out.map(v=>[typeof v, v])); if(seen.has(k)) return false; seen.add(k); return true; }); }
  if(st.order){
    const keyOf = (o, r)=>{
      if(o.e.k === 'lit' && typeof o.e.v === 'number'){ const i = o.e.v - 1; if(i < 0 || i >= outs.length) throw new SqlError('ORDER BY '+o.e.v+' is not a column number in the result'); return r.out[i]; }
      if(o.e.k === 'col' && !o.e.q){ const i = outs.findIndex(x=>x.alias === o.e.c.toLowerCase()); if(i >= 0) return r.out[i]; }
      return ev(o.e, r.src, r.grp); };
    res = res.map((r, i)=>({r, i, k:st.order.map(o=>keyOf(o, r))}))
      .sort((a, b)=>{ for(let j=0; j<st.order.length; j++){ const c = sqlCmp(a.k[j], b.k[j]); if(c) return st.order[j].desc ? -c : c; } return a.i - b.i; }).map(x=>x.r);
  }
  if(st.limit){ const n = ev(st.limit, [], null), off = st.offset ? ev(st.offset, [], null) : 0;
    res = res.slice(Math.max(0, off|0), n < 0 ? undefined : Math.max(0, off|0) + (n|0)); }
  return {kind:'select', cols:outs.map(o=>o.name), rows:res.map(r=>r.out), ordered:!!st.order, limited:!!st.limit};
}
/* a readable column name for an expression (the result table header) */
function sqlText(e){
  switch(e.k){
    case 'col': return (e.q ? e.q+'.' : '')+e.c;
    case 'lit': return e.v === null ? 'NULL' : typeof e.v === 'number' ? String(e.v) : "'"+e.v+"'";
    case 'agg': return e.f+'('+(e.star ? '*' : (e.distinct ? 'distinct ' : '')+sqlText(e.a))+')';
    case 'arith': return sqlText(e.a)+' '+e.op+' '+sqlText(e.b);
    default: return 'expr';
  }
}
/* Same result? Values must match; column order may differ (title, status = status, title); row order counts only when
   the model sorts (ordered). Returns '' when they match, else a short reason. */
function sqlSame(mine, model, ordered){
  if(mine.kind !== model.kind) return model.kind === 'select' ? 'the task asks for a SELECT' : 'the task asks you to '+model.kind.toUpperCase()+' rows';
  if(mine.kind !== 'select'){
    if(mine.table !== model.table) return 'it changes the '+mine.table+' table, not '+model.table;
    /* what counts is the table it leaves behind (WHERE id = 105 AND status <> 'closed' is fine), not how many rows it touched */
    const k = r=>JSON.stringify(r.map(v=>[typeof v, v]));
    const a = mine.rows.map(k).sort().join('\n'), b = model.rows.map(k).sort().join('\n');
    if(a === b) return '';
    return mine.changed !== model.changed ? 'it '+(mine.kind === 'update' ? 'updates' : 'deletes')+' '+mine.changed+' row'+(mine.changed === 1 ? '' : 's')+', and the task needs '+model.changed
      : 'it changes different rows or values than the task asks for';
  }
  if(mine.rows.length !== model.rows.length) return 'it returns '+mine.rows.length+' row'+(mine.rows.length === 1 ? '' : 's')+', and the task needs '+model.rows.length;
  if(mine.cols.length !== model.cols.length) return 'it returns '+mine.cols.length+' column'+(mine.cols.length === 1 ? '' : 's')+', and the task needs '+model.cols.length;
  const val = v=>typeof v === 'number' ? 'n:'+(Math.round(v * 1e9) / 1e9) : JSON.stringify(v);
  const n = mine.cols.length, perms = [];
  const permute = (left, acc)=>{ if(perms.length > 5040) return; if(!left.length){ perms.push(acc); return; } left.forEach((x, i)=>permute(left.filter((_, j)=>j !== i), acc.concat([x]))); };
  permute([...Array(n).keys()], []);
  /* try column orders that line up column by column first (cheap), then compare whole rows */
  const colVals = (rows, j)=>rows.map(r=>val(r[j])).sort().join('|');
  const mineCols = [...Array(n).keys()].map(j=>colVals(mine.rows, j)), modelCols = [...Array(n).keys()].map(j=>colVals(model.rows, j));
  let sameSet = false;
  for(const pm of perms){
    if(pm.some((src, j)=>mineCols[src] !== modelCols[j])) continue;
    const rowsOf = rs=>rs.map(r=>pm.map(src=>val(r[src])).join('\u0001'));
    const a = rowsOf(mine.rows), b = model.rows.map(r=>r.map(val).join('\u0001'));
    if([...a].sort().join('\n') !== [...b].sort().join('\n')) continue;
    sameSet = true;
    if(!ordered || a.join('\n') === b.join('\n')) return '';
  }
  return sameSet ? 'the rows are right but in a different order' : 'it returns different values';
}
/* Reshuffled copies of the practice database, so a query has to mean the right thing, not just fit these few rows.
   Fixed seeds: the same copies every time. Ids, titles and names stay (tasks name them); the other values move, and
   a few extra tickets are added. Dates stay unique, so "newest first" never has ties. */
function sqlVariants(db){
  const seeds = [7, 19, 42, 101];
  return seeds.map(seed=>{
    let s = seed; const rnd = ()=>(s = (s * 1103515245 + 12345) % 2147483648) / 2147483648, pickR = a=>a[Math.floor(rnd() * a.length)];
    const T = db.tickets, U = db.users, ci = n=>T.cols.indexOf(n), ui = n=>U.cols.indexOf(n);
    const users = U.rows.map(r=>{ const n = r.slice(); n[ui('department')] = pickR(U.rows)[ui('department')]; n[ui('location')] = pickR(U.rows)[ui('location')]; return n; });
    const ids = users.map(u=>u[ui('id')]), dates = [];
    for(let d = 1; d <= 28; d++) dates.push('2026-10-'+String(d).padStart(2, '0'));
    for(let i = dates.length - 1; i > 0; i--){ const j = Math.floor(rnd() * (i + 1)); [dates[i], dates[j]] = [dates[j], dates[i]]; }
    const vals = c=>[...new Set(T.rows.map(r=>r[ci(c)]))];
    const titles = T.rows.map(r=>r[ci('title')]);
    const make = (id, title, k)=>{ const r = T.cols.map(()=>null);
      r[ci('id')] = id; r[ci('title')] = title; r[ci('priority')] = pickR(vals('priority')); r[ci('status')] = pickR(vals('status'));
      r[ci('assigned_to')] = rnd() < .3 ? null : pickR(ids); r[ci('created_at')] = dates[k]; return r; };
    const tickets = T.rows.map((r, k)=>make(r[ci('id')], r[ci('title')], k));
    const maxId = Math.max(...T.rows.map(r=>r[ci('id')]));
    for(let k = 0; k < 4; k++) tickets.push(make(maxId + 1 + k, pickR(titles), T.rows.length + k));
    return {tickets:{cols:T.cols, rows:tickets}, users:{cols:U.cols, rows:users}};
  });
}
/* The practice database as the evaluator wants it: lower-case table and column names */
function sqlDB(){ const low = t=>({cols:t.cols.map(c=>c.toLowerCase()), rows:t.rows}); return {tickets:low(DB.tickets), users:low(DB.users)}; }
let SQL_DBS = null;
/* Grade a learner's query against a model answer.
   -> {ok:true, mine} | {ok:false, why, mine?, error?} ; mine is the learner's result on the real data (for display) */
function sqlGrade(query, model){
  const real = sqlDB(); SQL_DBS = SQL_DBS || sqlVariants(real);
  let st; try { st = sqlParse(query); } catch(e){ if(e instanceof SqlError) return {ok:false, error:e.message}; throw e; }
  const ms = sqlParse(model);
  let mine; try { mine = sqlRun(st, real); } catch(e){ if(e instanceof SqlError) return {ok:false, error:e.message}; throw e; }
  const exp = sqlRun(ms, real);
  /* a sorted task needs your own ORDER BY: rows that happen to come out in the right order don't count */
  const needOrder = ms.k === 'select' && !!ms.order;
  if(needOrder && !st.order) return {ok:false, mine, why:'the task asks for a sorted result, so the query needs ORDER BY'};
  if(ms.k === 'select' && ms.joins.length && st.k === 'select' && !st.joins.length) return {ok:false, mine, why:'the task is JOIN practice, so join the users table instead of using the id numbers'};
  let why = sqlSame(mine, exp, needOrder);
  if(why) return {ok:false, mine, why};
  for(const db of SQL_DBS){
    let a; try { a = sqlRun(st, db); } catch(e){ if(e instanceof SqlError) return {ok:false, mine, why:'it fails on other data: '+e.message}; throw e; }
    /* order is checked on the real data only: on these copies two rows can tie, and any tiebreaker is fine */
    why = sqlSame(a, sqlRun(ms, db), false);
    if(why) return {ok:false, mine, why:'it matches these rows by luck, not by meaning: on a different set of tickets '+why+'. Write the condition the task describes (not, for example, a list of ids).', luck:true};
  }
  return {ok:true, mine};
}
