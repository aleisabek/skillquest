// Mixed practice: the older skill mixed in next to today's lessons is a lookalike. In the sec track (which spans all
// five SY0-801 domains) that means the same domain when both skills are tagged with one, else the same track.
const fs = require('fs');
const js = fs.readFileSync(__dirname + '/.tmp/script.js', 'utf8');
const grab = n => { const i = js.indexOf('function ' + n + '('); if (i < 0) throw new Error('missing ' + n); return js.slice(i, js.indexOf('\n}', i) + 2); };
const dayStr = () => '2026-11-17', save = () => {}, toast = () => {};
let S = { mastery: {}, lessons: {}, quiz: {}, miss: {}, journal: [] };
eval(js.split('/* ===================== STATE')[0] + ';' + grab('skillDomains') + ';' + grab('mixOlder') +
  ';global.M = {skillDomains, mixOlder, genSkills};');
let bad = 0; const fail = (...a) => { bad++; console.log('FAIL', ...a); };

const skills = ['sec', 'net'].flatMap(t => M.genSkills(t).map(([sk]) => ({ id: 'quiz:' + t + ':' + sk, kind: 'quiz', tid: t, sk })));
global.pathSkills = () => skills; global.trackOpen = () => true;
global.skillById = id => skills.find(s => s.id === id);
global.hashStr = s => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 0);
global.daysSince = d => d === '2026-11-10' ? 7 : 1;
global.skillScore = id => (S.mastery[id] || {}).s || 0;
const id = sk => 'quiz:sec:' + sk;
const D = sk => M.skillDomains(skillById(id(sk)));

/* the domains come from the generators' own tags */
if (D('Threat actors').join() !== '2') fail('Threat actors should be domain 2, got', D('Threat actors'));
if (D('CIA triad').length) fail('an untagged skill should have no domains, got', D('CIA triad'));

/* plan: a domain 4 skill. Older: a weaker domain 2 skill and a stronger domain 4 skill, both in sec. Same domain wins. */
S.mastery = { [id('Threat actors')]: { s: 20, last: '2026-11-10' }, [id('Vulnerability management')]: { s: 70, last: '2026-11-10' },
  ['quiz:net:' + M.genSkills('net')[0][0]]: { s: 5, last: '2026-11-10' } };
let got = M.mixOlder([id('Monitoring & alerting')], 1);
if (!got[0] || got[0].sk !== 'Vulnerability management') fail('a same-domain older skill should be picked first, got', got[0] && got[0].sk);

/* no same-domain skill started: fall back to the same track (sec), not the weakest skill overall (net) */
delete S.mastery[id('Vulnerability management')];
got = M.mixOlder([id('Monitoring & alerting')], 1);
if (!got[0] || got[0].tid !== 'sec') fail('with no same-domain skill, the same track should win, got', got[0] && got[0].id);

/* an untagged plan skill keeps the old rule: same track first */
got = M.mixOlder([id('CIA triad')], 1);
if (!got[0] || got[0].tid !== 'sec') fail('an untagged plan skill should still prefer its own track, got', got[0] && got[0].id);

/* n older skills: the lookalike first, then the rest by the usual ranking, no repeats */
got = M.mixOlder([id('Monitoring & alerting')], 2);
if (got.length !== 2 || new Set(got.map(s => s.id)).size !== 2) fail('two older skills should be two different skills', got.map(s => s.id));

console.log('mixed practice lookalikes | problems', bad);
process.exitCode = bad ? 1 : 0;
