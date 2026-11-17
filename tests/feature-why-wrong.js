// "Why your pick was wrong": a missed multiple-choice question names the option you picked and says why it is wrong,
// before the general explanation. The reasons live in q[6] (fixed QUIZ items) and d[6] (mcq() generators), lined up
// with the options; the right answer's slot is ''. This checks
//   1. shape: one reason slot per option, the right answer's slot empty, every reason a real sentence,
//   2. coverage that only goes up: every fixed Security+ question has a reason for each wrong option, and at least
//      FLOOR generators give one for every wrong option they show,
//   3. the computed subnetting reasons are true: each claim is worked out again from the question's own numbers,
//   4. whyWrongHTML shows the reason only for a wrong pick that has one.
// q[6] is a new trailing field, so saved progress (keyed by track + question text) is untouched.
const fs = require('fs');
const js = fs.readFileSync(__dirname + '/.tmp/script.js', 'utf8');
const line = name => { const i = js.indexOf('function ' + name + '('); return js.slice(i, js.indexOf('\n', i)); };
const block = name => { const i = js.indexOf('function ' + name + '('); return js.slice(i, js.indexOf('\n}', i) + 2); };
eval(js.split('/* ===================== STATE')[0] + ';' + line('shuffle') + ';' + line('esc') +
  ';function tableHTML(c, r){ return c.join(" ") + r.map(x => x.join(" ")).join(" "); }' +
  ';global.T = {QUIZ, GEN, TRACKS, maskOf};');
eval(block('whyWrongHTML') + ';global.whyWrongHTML = whyWrongHTML;');
let bad = 0; const fail = (...a) => { bad++; if (bad < 40) console.log('FAIL', ...a); };
const txt = h => String(h).replace(/<[^>]+>/g, '').trim();

/* the number of generators that give a reason for every wrong option they show: raise it as more are added, never lower it */
const FLOOR = 132;
/* tracks whose fixed QUIZ questions must all have reasons */
const COMPLETE = ['sec', 'linux', 'net', 'support', 'qa', 'code', 'sql', 'cloud', 'offsec'];

const shape = (where, opts, right, why) => {
  if (!Array.isArray(why)) return fail(where, 'reasons must be an array');
  if (why.length !== opts.length) fail(where, 'has', why.length, 'reasons for', opts.length, 'options');
  if (why[right] !== '') fail(where, 'the right answer must not have a reason');
  why.forEach((r, k) => { if (k === right || r === '') return;
    if (typeof r !== 'string' || txt(r).length < 10) fail(where, 'reason for "' + txt(opts[k]) + '" is too short:', r);
    else if (!/[.!?]$/.test(txt(r))) fail(where, 'reason for "' + txt(opts[k]) + '" should be a full sentence:', r);
    else if (txt(r).toLowerCase() === txt(opts[right]).toLowerCase()) fail(where, 'a reason just repeats the right answer');
  });
};

/* 1 + 2a. fixed QUIZ */
let fixed = 0;
T.QUIZ.forEach((q, i) => {
  if (q.length > 6) { fixed++; shape('QUIZ ' + i, q[3], q[4], q[6]);
    q[6].forEach((r, k) => { if (k !== q[4] && !r) fail('QUIZ ' + i, 'no reason for "' + txt(q[3][k]) + '"'); }); }
  else if (COMPLETE.includes(q[0])) fail('QUIZ ' + i, '(' + q[0] + ') has no reasons for its wrong options');
});

/* 1 + 2b. generators */
let gens = 0, full = 0;
for (const t of T.TRACKS) for (const lv of [1, 2]) ((T.GEN[t.id] || {})[lv] || []).forEach((f, k) => {
  gens++; let got = 0, shown = 0, named = 0;
  for (let i = 0; i < 300; i++) { let q = null; try { q = f(); } catch (e) {} if (!q || !q.d[6]) continue;
    got++; shape(t.id + ' L' + lv + ' #' + k + ' ' + f.sk, q.d[3], q.d[4], q.d[6]);
    q.d[6].forEach((r, j) => { if (j !== q.d[4]) { shown++; if (r) named++; } }); }
  if (got && named === shown) full++;
});
if (full < FLOOR) fail('only', full, 'generators give a reason for every wrong option; the floor is', FLOOR);

/* 3. subnetting reasons, re-derived from the numbers in each question */
const net1 = T.GEN.net[1].filter(f => f.sk === 'Subnetting'), net2 = T.GEN.net[2].filter(f => f.sk === 'Subnetting');
let derived = 0;
for (let i = 0; i < 3000; i++) for (const f of [...net1, ...net2]) {
  const q = f(); if (!q || !q.d[6]) continue;
  const Q = txt(q.d[2]), [opts, right, why] = [q.d[3], q.d[4], q.d[6]];
  opts.forEach((o, k) => { if (k === right || !why[k]) return; derived++; const r = why[k], ok = c => { if (!c) fail('subnetting:', Q, '| option', o, '| reason:', r); };
    let m;
    if (/usable host addresses/.test(Q)) { const p = +Q.match(/\/(\d+)/)[1];
      if ((m = r.match(/^that's a \/(\d+)/))) ok(Math.pow(2, 32 - +m[1]) - 2 === +o);
      else if (/every address in the block/.test(r)) ok(Math.pow(2, 32 - p) === +o);
      else if (/subtract 2, not 1/.test(r)) ok(Math.pow(2, 32 - p) - 1 === +o);
      else ok(false);
    } else if (/subnet mask/.test(Q)) { ok((m = r.match(/^that's \/(\d+)/)) && T.maskOf(+m[1]) === o); }
    else if (/(network|broadcast) address/.test(Q)) {
      const [, ip, p] = Q.match(/(\d+\.\d+\.\d+\.\d+)\/(\d+)/), d = +ip.split('.')[3], blk = Math.pow(2, 32 - p), net = d - d % blk, bc = net + blk - 1, x = +o.split('.')[3];
      if (/starts a different block/.test(r)) ok(x % blk === 0 && x !== net);
      else if (/first usable host/.test(r)) ok(x === net + 1);
      else if (/last usable host/.test(r)) ok(x === bc - 1);
      else if (/that's the broadcast address/.test(r)) ok(x === bc);
      else if (/that's the network address/.test(r)) ok(x === net);
      else if (/host itself/.test(r)) ok(x === d);
      else ok(false);
    }
  });
}
if (!derived) fail('no subnetting reasons were checked');

/* 4. the display */
const q = ['sec', 1, 'Q?', ['Right', 'Wrong A', 'Wrong B', 'Wrong C'], 0, 'General.', ['', 'reason A.', '', 'reason C.']];
if (!/You picked <b>Wrong A<\/b>: reason A\./.test(whyWrongHTML(q, 1))) fail('a wrong pick with a reason should show it');
if (whyWrongHTML(q, 2) !== '') fail('a wrong pick without a reason should show nothing extra');
if (whyWrongHTML(q, 0) !== '') fail('the right answer never gets a "why wrong" line');
if (whyWrongHTML(q, -1) !== '') fail('no pick (a typed answer that matches no option) shows nothing extra');
if (whyWrongHTML(q.slice(0, 6), 1) !== '') fail('a question without reasons shows nothing extra');

console.log('why-wrong | fixed questions with reasons', fixed, '| generators', gens, '(every wrong option explained:', full + ', floor', FLOOR + ') | subnetting reasons re-derived', derived, '| problems', bad);
process.exit(bad ? 1 : 0);
