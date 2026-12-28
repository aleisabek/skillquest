/* ===================== PROBLEM GENERATORS =====================
   Each generator builds a brand-new question with random values, and computes the
   correct answer from those values, so you practice the skill instead of memorizing. */
const rnd = (a,b)=>a+Math.floor(Math.random()*(b-a+1));
const pick = arr=>arr[Math.floor(Math.random()*arr.length)];
/* From a long list of wrong answers, keep the 4 worded most like the right one (shared words, then similar length), so the
   options can't be ruled out at a glance. Short lists and plain numbers are left alone: those were chosen as real mistakes. */
function closest(r, ws){
  const plain = s=>s.replace(/<[^>]+>/g, ' ').toLowerCase(), words = s=>new Set((plain(s).match(/[a-z]{4,}/g) || []));
  const R = words(r); if(ws.length <= 4 || !R.size) return ws;
  const len = plain(r).length, score = o=>[...words(o)].filter(x=>R.has(x)).length + 1 - Math.min(1, Math.abs(plain(o).length - len) / len);
  return ws.map(o=>[score(o), o]).sort((a,b)=>b[0]-a[0]).slice(0, 4).map(x=>x[1]);
}
/* Multiple choice: right answer + distinct wrong answers (needs 3 different wrongs).
   why (optional): what each wrong option means, so a miss is told why *its* pick was wrong. A map {option: reason} or a
   function option => reason; an others() explanation brings its own. Stored as d[6], lined up with the options (d[6][0],
   the right answer, is ''); options without a reason get ''. */
function mcq(track, lv, q, right, wrongs, e, why){
  const r = String(right);
  const w = shuffle(closest(r, shuffle([...new Set(wrongs.map(String))].filter(x=>x!==r)))).slice(0,3);
  if(w.length < 3) return null;
  const d = [track, lv, q, [r, ...w], 0, typeof e === 'function' ? e(w) : e];
  const src = why || (typeof e === 'function' && e.why) || null;
  if(src){ const get = typeof src === 'function' ? src : o=>src instanceof Map ? src.get(o) : src[o];
    const ws = w.map(o=>{ const x = get(o); return x ? String(x) : ''; });
    if(ws.some(Boolean)) d.push(['', ...ws]); }
  return {gen:true, d};
}
/* lowercase a sentence's first letter, but leave names and acronyms (OK, IMAP, Task Manager) alone */
const lc1 = s=>{ s = String(s); return /^[A-Z][a-z]+ [a-z]/.test(s) || /^[A-Z][a-z]*$/.test(s) || /^A /.test(s) ? s.charAt(0).toLowerCase()+s.slice(1) : s; };
/* For lookup questions: the answer, then what each wrong option on screen is for. pairs = [[option as shown, what it means], ...] */
function others(lead, pairs){ const m = new Map(pairs.map(([o, d])=>[String(o), d]));
  const f = w=>lead+' The others: '+w.map(o=>o+' = '+lc1(m.get(o) || '')).join('; ')+'.';
  /* the same meanings, one per option, for "why your pick was wrong" (mcq stores them as d[6]) */
  f.why = o=>m.get(String(o)) ? 'that\'s '+lc1(m.get(String(o)))+'.' : '';
  return f;
}
const DAYS = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
const pad2 = n=>String(n).padStart(2,'0');
const ipStr = a=>a.join('.');
function maskOf(p){ const m=[]; for(let i=0;i<4;i++){ const b=Math.max(0,Math.min(8,p-i*8)); m.push(256-Math.pow(2,8-b)); } return m.join('.'); }
function permSym(n){ return [4,2,1].map((b,k)=>(n&b)?'rwx'[k]:'-').join(''); }
function permStr(d){ return d.split('').map(x=>permSym(+x)).join(''); }
/* rwxr-x--- back to 750, for the why-wrong reasons */
function permNum(s){ return [0,1,2].map(i=>s.slice(i*3, i*3+3).split('').reduce((n,c,k)=>n + (c !== '-' ? [4,2,1][k] : 0), 0)).join(''); }
/* why a public address is not private: names the look-alike trap when there is one */
const notPrivate = ip=>{ const [a,b] = ip.split('.').map(Number);
  return a === 172 ? ip+' is public: only 172.16.x.x to 172.31.x.x is private, and '+b+' is outside that.'
    : a === 192 ? ip+' is public: only 192.168.x.x is private, not 192.'+b+'.x.x.'
    : ip+' is public: private addresses start with 10, 172.16 to 172.31, or 192.168.'; };
function privIP(){ return pick([()=>[10,rnd(0,255),rnd(0,255),rnd(1,254)], ()=>[172,rnd(16,31),rnd(0,255),rnd(1,254)], ()=>[192,168,rnd(0,255),rnd(1,254)]])(); }
function pubIP(){ return pick([()=>[pick([8,23,34,52,66,98,104,151,185,203]),rnd(0,255),rnd(0,255),rnd(1,254)], ()=>[172,pick([15,32,33,40]),rnd(0,255),rnd(1,254)], ()=>[192,pick([167,169,170]),rnd(0,255),rnd(1,254)], ()=>[11,rnd(0,255),rnd(0,255),rnd(1,254)]])(); }
const PORTS = [[21,'FTP'],[22,'SSH'],[25,'SMTP'],[53,'DNS'],[67,'DHCP (server)'],[80,'HTTP'],[110,'POP3'],[123,'NTP'],[143,'IMAP'],[161,'SNMP'],[389,'LDAP'],[443,'HTTPS'],[445,'SMB (file sharing)'],[3306,'MySQL'],[3389,'RDP (Remote Desktop)']];
const HTTP = [[200,'OK: the request worked'],[201,'Created: a new item was made'],[204,'No Content: worked, nothing to return'],[301,'Moved Permanently: redirect'],[400,'Bad Request: the input is invalid'],[401,'Unauthorized: not logged in or bad token'],[403,'Forbidden: logged in but not allowed'],[404,'Not Found'],[409,'Conflict: clashes with the current state'],[429,'Too Many Requests: rate limited'],[500,'Internal Server Error'],[502,'Bad Gateway: an upstream server failed'],[503,'Service Unavailable: overloaded or down']];
const DNSR = [['A','Maps a name to an IPv4 address'],['AAAA','Maps a name to an IPv6 address'],['MX','Says which server receives the domain\'s email'],['CNAME','Makes one name an alias of another'],['TXT','Holds text, such as SPF or verification codes'],['PTR','Reverse lookup: IP address back to a name'],['NS','Lists the domain\'s authoritative name servers']];
const FILES = ['notes.txt','app.log','users.csv','report.md','backup.tar','config.yml','access.log','todo.txt'];
const WORDS = ['error','timeout','denied','admin','failed','printer','vpn'];

/* sk(skill, generator, {noType, lookup}): labels a quiz generator with its skill. noType = keep multiple choice even when
   typed answers are on. lookup = its answer comes from a fixed table, not a calculation (tests re-derive every other one).
   obj = the CompTIA exam objectives it covers, {'SY0-701':['5.2'], ...}: the practice exams pick their questions by it. */
function sk(skill, f, o){ f.sk = skill; if(o && o.noType) f.noType = true; if(o && o.lookup) f.lookup = true; if(o && o.obj) f.obj = o.obj; return f; }
const GEN = {
 net:{1:[
  sk('Ports & services', ()=>{ const [p,s] = pick(PORTS); return Math.random()<.5
      ? mcq('net',1,'Which service uses port <code>'+p+'</code> by default?', s, PORTS.map(x=>x[1]), others('Port '+p+' = '+s+'.', PORTS.map(([q, v])=>[v, 'port '+q])))
      : mcq('net',1,'Which port does <b>'+s+'</b> use by default?', p, PORTS.map(x=>x[0]), others(s+' = port '+p+'.', PORTS.map(([q, v])=>[q, v]))); }, {lookup:true}),
  sk('IP addressing', ()=>{ const r = ipStr(privIP()); return mcq('net',1,'Which of these is a <b>private</b> IP address?', r, [ipStr(pubIP()),ipStr(pubIP()),ipStr(pubIP()),ipStr(pubIP())],
      '<code>'+r+'</code> is private. Private ranges: 10.0.0.0/8, 172.16.0.0 to 172.31.255.255, and 192.168.0.0/16. Watch for look-alikes such as 172.32.x.x or 192.169.x.x, which are public.', notPrivate); }, {noType:true}),
  sk('Subnetting', ()=>{ const p = rnd(22,30), h = Math.pow(2,32-p)-2;
      return mcq('net',1,'How many usable host addresses are in a <code>/'+p+'</code> network?', h, [h+2, Math.pow(2,33-p)-2, Math.pow(2,31-p)-2, h+1],
      'Usable hosts = 2^(32 − '+p+') − 2 = '+(h+2)+' − 2 = '+h+'. The 2 removed are the network and broadcast addresses.',
      {[h+2]:'that\'s every address in the block. The network and broadcast addresses can\'t be given to hosts, so subtract 2.',
       [Math.pow(2,33-p)-2]:'that\'s a /'+(p-1)+': one host bit too many, which doubles the block.',
       [Math.pow(2,31-p)-2]:'that\'s a /'+(p+1)+': one host bit too few, which halves the block.',
       [h+1]:'subtract 2, not 1: the network address and the broadcast address are both unusable.'}); }),
  sk('Subnetting', ()=>{ const p = rnd(20,30); return mcq('net',1,'Which subnet mask is the same as <code>/'+p+'</code>?', maskOf(p), [maskOf(p-1),maskOf(p+1),maskOf(p+2),maskOf(p-2)],
      '/'+p+' means '+p+' ones in the mask, which is '+maskOf(p)+'.',
      Object.fromEntries([-2,-1,1,2].map(k=>[maskOf(p+k), 'that\'s /'+(p+k)+' ('+(p+k)+' ones), '+Math.abs(k)+' bit'+(Math.abs(k)>1?'s':'')+' '+(k<0?'short':'too many')+'.']))); }),
  sk('IP addressing', ()=>{ const kinds = [[()=>[127,0,0,rnd(1,9)],'Loopback: the device talking to itself'],[()=>[169,254,rnd(0,255),rnd(1,254)],'APIPA: the device could not reach a DHCP server'],[privIP,'A normal private address on a local network'],[pubIP,'A public address on the internet']];
      const [f,m] = pick(kinds); const ip = ipStr(f());
      return mcq('net',1,'A device shows the address <code>'+ip+'</code>. What does that tell you?', m, kinds.map(k=>k[1]), '<code>'+ip+'</code>: '+m+'. How to tell: 127.x.x.x is loopback; 169.254.x.x is APIPA (no DHCP server answered); 10.x.x.x, 172.16.x.x to 172.31.x.x and 192.168.x.x are private; everything else is public.', {'Loopback: the device talking to itself':'Loopback addresses are 127.x.x.x only, and this is not one.',
        'APIPA: the device could not reach a DHCP server':'APIPA addresses are 169.254.x.x only, and this is not one.',
        'A normal private address on a local network':'Private addresses are 10.x.x.x, 172.16.x.x to 172.31.x.x and 192.168.x.x, and this is not one of those.',
        'A public address on the internet':'This address sits in a reserved range (loopback, APIPA or private), so it is not a public address.'}); }, {lookup:true})
 ],2:[
  sk('Subnetting', ()=>{ const p = rnd(25,29), blk = Math.pow(2,32-p), a=[192,168,rnd(0,255),rnd(1,254)], net = a[3]-a[3]%blk, bc = net+blk-1, wantNet = Math.random()<.5;
      const pre = a.slice(0,3).join('.')+'.'; const right = pre+(wantNet?net:bc);
      return mcq('net',2,'What is the <b>'+(wantNet?'network':'broadcast')+' address</b> of <code>'+ipStr(a)+'/'+p+'</code>?', right,
        [pre+(wantNet?bc:net), pre+((net+blk)%256), pre+Math.max(0,net-blk), pre+(wantNet?net+1:bc-1), pre+a[3]],
        '/'+p+' makes blocks of '+blk+' addresses. '+a[3]+' falls in the block '+net+' to '+bc+', so the network address is '+pre+net+' and the broadcast is '+pre+bc+'.',
        /* later entries win when two wrongs are the same address, so the most specific reason is kept */
        Object.fromEntries([
          [pre+((net+blk)%256), 'that address starts a different block. '+a[3]+' is in the block '+net+' to '+bc+'.'],
          [pre+Math.max(0,net-blk), 'that address starts a different block. '+a[3]+' is in the block '+net+' to '+bc+'.'],
          [pre+(wantNet?net+1:bc-1), 'that\'s the '+(wantNet?'first':'last')+' usable host. The '+(wantNet?'network':'broadcast')+' address is one '+(wantNet?'below':'above')+' it.'],
          [pre+(wantNet?bc:net), 'that\'s the '+(wantNet?'broadcast':'network')+' address: the '+(wantNet?'last':'first')+' address in the block, not the '+(wantNet?'first':'last')+'.'],
          [pre+a[3], 'that\'s the host itself. Find the block of '+blk+' it falls in.']])); }),
  sk('Subnetting', ()=>{ const p = rnd(26,28), blk = Math.pow(2,32-p), c = rnd(0,255), d = rnd(1,254), net = d-d%blk;
      let inSame = d; while(inSame===d) inSame = net + rnd(1, blk-2);
      const others = [];
      for(let s=0;s<256;s+=blk) if(s!==net) others.push(s + rnd(1, blk-2));
      return mcq('net',2,'Which host is in the same subnet as <code>10.1.'+c+'.'+d+'/'+p+'</code>?', '10.1.'+c+'.'+inSame, shuffle(others).slice(0,5).map(x=>'10.1.'+c+'.'+x),
        '/'+p+' makes blocks of '+blk+'. '+d+' is in the block '+net+' to '+(net+blk-1)+', and so is '+inSame+'.',
        o=>{ const x = +o.split('.')[3], s = x - x % blk; return o+' is in the block '+s+' to '+(s+blk-1)+', not '+net+' to '+(net+blk-1)+'.'; }); }, {noType:true}),
  sk('DNS records', ()=>{ const [t,m] = pick(DNSR); return Math.random()<.5
      ? mcq('net',2,'What does a DNS <b>'+t+'</b> record do?', m, DNSR.map(x=>x[1]), others(t+': '+m+'.', DNSR.map(([k, v])=>[v, 'the '+k+' record'])))
      : mcq('net',2,'Which DNS record type: "'+m+'"?', t, DNSR.map(x=>x[0]), others(t+': '+m+'.', DNSR)); }, {lookup:true})
 ]},
 linux:{1:[
  sk('Permissions', ()=>{ const d = [7,pick([7,5,4,6]),pick([5,4,0,6,1])].join(''), r = permStr(d);
      const wr = [permStr([d[0],d[2],d[1]].join('')), permStr('7'+d[1]+'7'), permStr(String(+d[0]-1 >= 0 ? (+d[0]===7?6:7) : 7)+d.slice(1)), permStr(d[1]+d[0]+d[2]), permStr('6'+d[1]+d[2])];
      return mcq('linux',1,'What permissions does <code>chmod '+d+' file</code> set?', r, wr,
        'Each digit is owner, group, others. r=4, w=2, x=1. '+d.split('').map(x=>x+' = '+permSym(+x)).join(', ')+'.', o=>'That is what chmod '+permNum(o)+' sets, not chmod '+d+'.'); }),
  sk('Permissions', ()=>{ const d = [pick([7,6]),pick([5,4,6,0]),pick([4,0,5])].join(''), s = permStr(d);
      return mcq('linux',1,'Which number matches the permissions <code>'+s+'</code>?', d, [d[0]+d[2]+d[1], d[1]+d[0]+d[2], '7'+d.slice(1), d.slice(0,2)+'7', '777'],
        'Add r=4, w=2, x=1 for each group of three: '+[0,1,2].map(i=>s.slice(i*3,i*3+3)+' = '+d[i]).join(', ')+'.', o=>o+' gives '+permStr(o)+', not '+s+'.'); }),
  sk('Everyday commands', ()=>{ const f = pick(FILES), w = pick(WORDS);
      const T = [['Show the contents of '+f,'cat '+f],['Count the lines in '+f,'wc -l '+f],['Show the first 10 lines of '+f,'head '+f],['Show the last 10 lines of '+f,'tail '+f],['Delete '+f,'rm '+f],['Rename '+f+' to old_'+f,'mv '+f+' old_'+f],['Find lines containing "'+w+'" in '+f,'grep '+w+' '+f],['Copy '+f+' into /tmp','cp '+f+' /tmp/']];
      const [task, ans] = pick(T);
      return mcq('linux',1,'Task: <b>'+task+'</b>. Which command does it?', '<code>'+ans+'</code>', T.map(x=>'<code>'+x[1]+'</code>'), others('<code>'+ans+'</code> does it.', T.map(([t, a])=>['<code>'+a+'</code>', t]))); }, {lookup:true}),
  sk('Filesystem layout', ()=>{ const P = [['/etc','Configuration files'],['/var/log','Log files'],['/home','Each user\'s personal folder'],['/tmp','Temporary files, often cleared on reboot'],['/usr/bin','Installed programs (commands)'],['/root','The root (admin) user\'s home folder']];
      const [d,m] = pick(P); return Math.random()<.5
      ? mcq('linux',1,'What usually lives in <code>'+d+'</code>?', m, P.map(x=>x[1]), others(d+': '+m+'.', P.map(([k, v])=>[v, 'what lives in '+k])))
      : mcq('linux',1,'Where would you look for '+lc1(m)+'?', '<code>'+d+'</code>', P.map(x=>'<code>'+x[0]+'</code>'), others(d+': '+m+'.', P.map(([k, v])=>['<code>'+k+'</code>', v]))); }, {lookup:true})
 ],2:[
  sk('Permissions', ()=>{ const b = pick(['r--','--x','r-x','-wx','rwx','rw-','-w-']), r = b[0]==='r', x = b[2]==='x', w = b[1]==='w' && x;
      const can = (r,x,w)=>!r && !x ? 'Nothing: not list, open or create' : [r ? 'List the names' : 'Not list the names', x ? 'open a file by its name' : 'not open any file', w ? 'create or delete files' : 'not create or delete'].join(', ');
      const all = [], bitsOf = new Map(); for(const R of [0,1]) for(const X of [0,1]) for(const W of [0,1]) if(!W || X){ const o = can(R,X,W); all.push(o);
        bitsOf.set(o, !R && !X ? '--- (or -w-, since w does nothing without x)' : (R?'r':'-')+(W?'w':'-')+(X?'x':'-')); }
      return mcq('linux',2,'You own the folder <code>reports</code>; its owner permissions are <code>'+b+'</code>. The files inside are readable by you. What can you do in it?', can(r,x,w), all,
        'On a folder, r lists the names, x lets you pass through to an entry by name, and w (only together with x) creates or deletes entries. '+b+': '+can(r,x,w).toLowerCase()+'.', o=>'That is what '+bitsOf.get(o)+' would allow on a folder, and these are '+b+'.'); }),
  sk('Scheduling (cron)', ()=>{ const m = rnd(0,59), h = rnd(0,23), dw = Math.random()<.5 ? '*' : rnd(0,6);
      const when = (x,y)=>'At '+pad2(x)+':'+pad2(y)+(dw==='*'?' every day':' every '+DAYS[dw]);
      const line = m+' '+h+' * * '+dw, cronWhy = new Map();
      const note = (o, r)=>{ if(!cronWhy.has(o)) cronWhy.set(o, r); };
      if(h<60&&m<24) note(when(m,h), 'That swaps the fields: cron lists the minute first ('+m+'), then the hour ('+h+').');
      else note('Every '+m+' minutes', 'Every few minutes would need */N in the minute field; '+m+' is one fixed minute.');
      note('Every '+(m||5)+' minutes', 'Every few minutes would need */N in the minute field; '+m+' is one fixed minute.');
      note(when(h,m).replace(dw==='*'?'every day':'every '+DAYS[dw], dw==='*'?'every Monday':'every day'), dw==='*' ? 'The weekday field is *, so it runs every day, not only on Mondays.' : 'The weekday field is '+dw+' ('+DAYS[dw]+'), so it runs only on that day.');
      note('On day '+(h||1)+' of every month at '+pad2(0)+':'+pad2(m), 'The day-of-month field is *, so this is not a monthly job: '+h+' is the hour.');
      note('At '+pad2((h+12)%24)+':'+pad2(m)+(dw==='*'?' every day':' every '+DAYS[dw]), 'Cron uses a 24-hour clock: the hour field '+h+' means '+pad2(h)+':'+pad2(m)+', not '+pad2((h+12)%24)+':'+pad2(m)+'.');
      return mcq('linux',2,'When does the cron line <code>'+line+' /opt/job.sh</code> run?', when(h,m),
        [h<60&&m<24?when(m,h):'Every '+m+' minutes', 'Every '+(m||5)+' minutes', when(h,m).replace(dw==='*'?'every day':'every '+DAYS[dw], dw==='*'?'every Monday':'every day'), 'On day '+(h||1)+' of every month at '+pad2(0)+':'+pad2(m), 'At '+pad2((h+12)%24)+':'+pad2(m)+(dw==='*'?' every day':' every '+DAYS[dw])],
        'Cron fields: minute ('+m+'), hour ('+h+'), day of month (*), month (*), weekday ('+dw+(dw==='*'?' = any':' = '+DAYS[dw])+').', cronWhy); }),
  sk('Admin tools', ()=>{ const T = [['See which filesystem is full','df -h'],['Find which folders use the most space','du -sh /var/* | sort -h'],['Check memory usage','free -h'],['See which programs listen on which ports','ss -tulpn'],['Restart a service','systemctl restart nginx'],['Read a service\'s log','journalctl -u nginx'],['Edit scheduled jobs','crontab -e'],['Change a file\'s owner','chown user:group file']];
      const [t,a] = pick(T); return mcq('linux',2,'Task: <b>'+t+'</b>. Which command does it?', '<code>'+a+'</code>', T.map(x=>'<code>'+x[1]+'</code>'), others('<code>'+a+'</code> does it.', T.map(([k, v])=>['<code>'+v+'</code>', k]))); }, {lookup:true})
 ]},
 code:{1:[
  sk('HTTP & APIs', ()=>{ const [c,m] = pick(HTTP); return Math.random()<.5
      ? mcq('code',1,'An API returns status <code>'+c+'</code>. What does it mean?', m, HTTP.map(x=>x[1]), c+' = '+m+'. 2xx success, 3xx redirect, 4xx client error, 5xx server error.', o=>{ const h = HTTP.find(x=>x[1]===o); return h ? 'That meaning is status '+h[0]+', not '+c+'.' : ''; })
      : mcq('code',1,'Which status code means: "'+m+'"?', c, HTTP.map(x=>x[0]), others(c+' = '+m+'.', HTTP)); }, {lookup:true}),
  sk('Python', ()=>{ const kind = rnd(0,4);
      /* rank rows by a computed score (the "score a CSV, sort it" scripting pattern): the answer is worked out from the rows */
      if(kind===4){ const hosts = shuffle(['web1','db1','vpn1','dns1','mail1','pos1']).slice(0,4), w = rnd(2,3);
        const rows = hosts.map(h=>[h, rnd(0,6), rnd(0,6)]), score = r=>r[1]*w + r[2], top = Math.max(...rows.map(score));
        if(rows.filter(r=>score(r) === top).length > 1) return null;   /* a tie would make sorted()'s order the real lesson */
        const best = rows.find(r=>score(r) === top)[0];
        return mcq('code',1,'What does this print?<br><code>rows = ['+rows.map(r=>'("'+r[0]+'", '+r[1]+', '+r[2]+')').join(', ')+']</code><br><code>top = sorted(rows, key=lambda r: r[1]*'+w+' + r[2], reverse=True)[0]</code><br><code>print(top[0])</code>',
          best, hosts, 'Each row is (host, failed logins, alerts). The key scores each row: '+rows.map(r=>r[0]+' = '+r[1]+'×'+w+' + '+r[2]+' = '+score(r)).join(', ')+'. reverse=True puts the highest score first, so [0] is '+best+'.', o=>{ const r = rows.find(x=>x[0]===o); return r ? o+' scores '+score(r)+', lower than '+best+'\'s '+top+'.' : ''; }); }
      if(kind===0){ const a = rnd(7,40), b = rnd(2,6), r = Math.floor(a/b); return mcq('code',1,'What does Python print? <code>print('+a+' // '+b+')</code>', r, [r+1, r-1, (a/b).toFixed(1), a%b], '// is floor division: '+a+' ÷ '+b+' = '+(a/b).toFixed(2)+', rounded down to '+r+'.',
        new Map([[String(r+1), 'That rounds up, and // always rounds down.'], [(a/b).toFixed(1), 'That is ordinary division (/), and // drops the fraction.'], [String(a%b), 'That is the remainder ('+a+' % '+b+'), not the quotient.'], [String(r-1), 'That is one less than '+a+' ÷ '+b+' rounded down.']])); }
      if(kind===1){ const a = rnd(7,40), b = rnd(2,6), r = a%b; return mcq('code',1,'What does Python print? <code>print('+a+' % '+b+')</code>', r, [Math.floor(a/b), r+1, b-r===r?r+2:b-r, 0, 1], '% gives the remainder: '+a+' = '+b+' × '+Math.floor(a/b)+' + '+r+'.',
        o=>+o === Math.floor(a/b) ? 'That is the quotient ('+a+' // '+b+'), not the remainder.' : 'The remainder is what is left over: '+a+' − '+b+' × '+Math.floor(a/b)+' = '+r+'.'); }
      if(kind===2){ const xs = shuffle(['web','db','vpn','dns','mail','pos']).slice(0,rnd(3,5)), i = rnd(-1, xs.length-1), r = xs[(i+xs.length)%xs.length];
        return mcq('code',1,'What does this print?<br><code>items = ['+xs.map(x=>'"'+x+'"').join(', ')+']</code><br><code>print(items['+i+'])</code>', r, xs, 'Python counts from 0'+(i<0?', and -1 means the last item':'')+', so items['+i+'] is "'+r+'" and print shows it without quotes.',
        o=>'"'+o+'" is items['+xs.indexOf(o)+'], counting from 0.'); }
      const xs = Array.from({length:rnd(2,6)},()=>rnd(1,9)); return mcq('code',1,'What does Python print? <code>print(len(['+xs.join(', ')+']))</code>', xs.length, [xs.length+1, xs.length-1, xs.reduce((s,x)=>s+x,0), Math.max(...xs)], 'len() counts the items: '+xs.length+'.',
        new Map([[String(xs.reduce((s,x)=>s+x,0)), 'That is the sum of the items, and len() counts them.'], [String(Math.max(...xs)), 'That is the largest item, and len() counts the items.'],
          [String(xs.length+1), 'Count the items again: there are '+xs.length+'.'], [String(xs.length-1), 'Count the items again: there are '+xs.length+'.']])); }),
  sk('Git', ()=>{ const T = [['Save a snapshot of staged changes','git commit -m "message"'],['Stage every changed file','git add .'],['Send your commits to GitHub','git push'],['Get teammates\' latest commits','git pull'],['See what changed and what is staged','git status'],['Create a branch and switch to it','git switch -c new-feature'],['See commit history in short form','git log --oneline'],['Safely undo a pushed commit','git revert &lt;commit&gt;']];
      const [t,a] = pick(T); return mcq('code',1,'Task: <b>'+t+'</b>. Which Git command does it?', '<code>'+a+'</code>', T.map(x=>'<code>'+x[1]+'</code>'), others('<code>'+a+'</code> does it.', T.map(([k, v])=>['<code>'+v+'</code>', k]))); }, {lookup:true})
 ],2:[
  sk('Regex', ()=>{ const n = rnd(100,999), msg = pick(['disk full','timeout','service stopped','login failed']);
      const P = [
        ['^ERROR', 'ERROR '+msg, ['INFO ERROR '+msg, 'error '+msg, ' ERROR '+msg]],
        ['\\d{3}$', 'code '+n, ['code '+n+' ok', 'code '+(n%100), 'code 12a']],
        ['^\\d{1,3}(\\.\\d{1,3}){3}$', ipStr(privIP()), ['10.0.'+rnd(0,255), 'host 10.0.0.'+rnd(1,254), '192.168.1.x']],
        ['\\.log$', 'app'+rnd(1,9)+'.log', ['app.log.1', 'app_log', 'log.txt']],
        ['^#', '# '+msg, ['echo # '+msg, msg+' #', ' x# '+msg]],
        ['^\\d{4}-\\d{2}-\\d{2}', '2026-10-'+pad2(rnd(10,28))+' '+msg, ['26-10-2026 '+msg, '2026/10/27 '+msg, 'on 2026-10-27 '+msg]],
        ['(failed|denied)', 'login '+pick(['failed','denied'])+' for root', ['login ok for root', 'Failed login', 'ACCESS DENIED']],
        ['^(GET|POST) /', pick(['GET','POST'])+' /login', ['get /login', 'PUT /login', ' GET /login']],
        ['^[A-Z]{3}-\\d{4}$', 'INC-'+rnd(1000,9999), ['inc-'+rnd(1000,9999), 'INC-'+rnd(10000,99999), 'INC '+rnd(1000,9999)]],
        ['\\bport (22|443)\\b', 'open port '+pick([22,443]), ['open port 2222', 'port 4430', 'open port 80']]];
      const WHY = {'^ERROR':'the line has to start with ERROR, in capitals (regex is case-sensitive unless told otherwise).',
        '\\d{3}$':'the line has to end with three digits.', '^\\d{1,3}(\\.\\d{1,3}){3}$':'four groups of 1 to 3 digits joined by dots, and nothing else on the line.',
        '\\.log$':'the line has to end with .log (\\. is a literal dot).', '^#':'the line has to start with #.',
        '^\\d{4}-\\d{2}-\\d{2}':'the line has to start with a date written YYYY-MM-DD.', '(failed|denied)':'it needs failed or denied in lowercase somewhere in the line.',
        '^(GET|POST) /':'it has to start with GET or POST in capitals, then a space and /.', '^[A-Z]{3}-\\d{4}$':'three capital letters, a hyphen, exactly four digits, and nothing else.',
        '\\bport (22|443)\\b':'the word port, then 22 or 443 as a whole number (\\b marks the edge of a word).'};
      const [re, ok, bad] = pick(P), R = new RegExp(re);
      if(!R.test(ok) || bad.some(b=>R.test(b))) return null;
      return mcq('code',2,'Which line matches the regex <code>'+esc(re)+'</code>?', '<code>'+esc(ok)+'</code>', bad.map(b=>'<code>'+esc(b)+'</code>'),
        esc(ok)+' matches: '+WHY[re]+' Symbols: ^ = start of line, $ = end of line, \\d = a digit, {n} = exactly n.', ()=>'It does not match: '+WHY[re]); }, {lookup:true}),
  sk('Logging', ()=>{ const L = [['Disk is 90% full','WARNING'],['Payment service crashed','ERROR'],['User logged in','INFO'],['Variable x = 42 inside loop','DEBUG'],['Database is unreachable; nothing works','CRITICAL'],
        ['Retrying connection, attempt 2 of 5','WARNING'],['Server started on port 8080','INFO'],['Config file missing; using defaults','WARNING'],
        ['Order 1234 failed to save','ERROR'],['Request headers dumped for troubleshooting','DEBUG'],['Every server in the cluster is down','CRITICAL'],
        ['Nightly backup finished','INFO'],['Disk write failed; file not saved','ERROR'],['Function called with a=1, b=2','DEBUG'],['TLS certificate expires in 7 days','WARNING']];
      const [m,l] = pick(L); return mcq('code',2,'Which logging level fits: "'+m+'"?', l, ['DEBUG','INFO','WARNING','ERROR','CRITICAL'], m+' = '+l+'. DEBUG < INFO < WARNING < ERROR < CRITICAL.', LEVEL_DEF); }, {lookup:true})
 ]},
 sql:{1:[], 2:[]}
};
/* ---- Security, IT Support and Testing generators ---- */
const CIA = [
  ["Attackers copy a payroll database. The original stays online and unchanged", "Confidentiality"],
  ["An employee emails accurate salary figures to the wrong person, and payroll still runs on time", "Confidentiality"],
  ["A stolen laptop held a second, unencrypted copy of patient files. The clinic still has the originals", "Confidentiality"],
  ["A user with approved access quietly changes one price in a database that stays online", "Integrity"],
  ["A backup restores on time and nobody else saw it, but some of its values are wrong", "Integrity"],
  ["A report's totals are edited after approval, and it still reaches the right people on time", "Integrity"],
  ["A flood of traffic takes a website down for hours. Its data is neither read nor changed", "Availability"],
  ["Every file is intact and encrypted, but the only server that holds them has lost power", "Availability"],
  ["An administrator deletes a shared folder by mistake. It is restored exactly as it was, two days later", "Availability"]
];
const FACTORS = {'Something you know':['a password','a PIN','the answer to a security question'],'Something you have':['a code from an authenticator app','a hardware security key','a smart card','a code texted to your phone'],'Something you are':['a fingerprint','a face scan','a voice print']};
const CRYPTO = {hash:['SHA-256','SHA-1','MD5','bcrypt','Argon2'], sym:['AES','ChaCha20','3DES'], asym:['RSA','ECC']};
const EVENTS = [[4624,'A successful logon'],[4625,'A failed logon'],[4634,'A logoff'],[4720,'A user account was created'],[4726,'A user account was deleted'],[4740,'A user account was locked out'],[4672,'A logon with special (admin) privileges']];
const STEPS = ['Identify the problem','Establish a theory of probable cause','Test the theory','Make a plan of action','Implement the fix or escalate','Verify it works and prevent repeats','Document everything'];
const STLC = ['Requirement analysis','Test planning','Test case design','Test environment setup','Test execution','Test closure'];
const BUGFLOW = ['New','Assigned','Open','Fixed','Retest','Verified','Closed'];
/* why-wrong reasons for the support, QA and code lookups */
const STEP_DEF = {'Identify the problem':'Identifying the problem is gathering facts: asking the user, checking who else is affected, reproducing it.',
  'Establish a theory of probable cause':'Establishing a theory is naming a likely cause before changing anything.',
  'Test the theory':'Testing the theory is checking that one cause, for example by swapping a part or rolling back one PC.',
  'Make a plan of action':'Making a plan is deciding how and when to fix it, and who to warn.',
  'Implement the fix or escalate':'Implementing is doing the fix, or handing it to the team that can.',
  'Verify it works and prevent repeats':'Verifying is confirming the fix works and adding checks so it does not come back.',
  'Document everything':'Documenting is writing the cause and the fix in the ticket.'};
const PRIO_NEEDS = {P1:'high impact and high urgency', P2:'one high and one medium', P3:'medium and medium, or high and low', P4:'something lower than medium and medium'};
const ITIL_DEF = {Incident:'An incident is something broken that needs service restored.',
  'Service request':'A service request is a standard ask, such as access or new equipment, where nothing is broken.',
  Problem:'A problem is the hidden root cause behind repeated incidents.',
  Change:'A change is a planned, approved modification to a system.'};
const LEVEL_DEF = {DEBUG:'DEBUG is for detail only a developer needs while troubleshooting.', INFO:'INFO records normal events that went as expected.',
  WARNING:'WARNING flags something odd or risky while the app still works.', ERROR:'ERROR means one operation failed, but the app keeps running.',
  CRITICAL:'CRITICAL means the whole app or service is down or unusable.'};
const RESEARCH_WHY = ['A sound test fixes its rules and pass mark before seeing results, and reports every run, which is not what happened here.',
  'Moving the goalposts means changing the pass mark after seeing results, which is not what happened here.',
  'Cherry-picking means reporting only the best runs or dropping bad data, which is not what happened here.',
  'Overfitting means tuning rules until the past looks perfect, which is not what happened here.'];
const HOLDOUT_WHY = ['A clean holdout is used once, after the rules are frozen, which is not the case here.',
  'That contamination comes from looking at the holdout to choose or tweak rules, which is not what happened here.',
  'That contamination comes from running the holdout again after changes, which is not what happened here.',
  'That contamination comes from training on the holdout data, which is not what happened here.'];
const TOOLS = [['See which program is using all the CPU','Task Manager'],['Read system and application error logs','Event Viewer'],['Restart the Print Spooler','Services'],['Update or roll back a driver','Device Manager'],['Clear the DNS cache','ipconfig /flushdns'],['Pull the latest Group Policy now','gpupdate /force'],['Scan for and repair damaged system files','sfc /scannow'],['See drives and partitions','Disk Management']];
const ITIL = [['A laptop will not turn on','Incident'],['Outlook crashes every time it opens','Incident'],['The Wi-Fi is down in the break room','Incident'],['A new hire needs a laptop and accounts','Service request'],['Someone asks for access to a shared mailbox','Service request'],['A user asks to have Adobe Reader installed','Service request'],
  ['Find out why the VPN drops every Monday morning','Problem'],['The same printer fails every week; find the root cause','Problem'],['Upgrade the firewall firmware this weekend, with approval','Change'],['Move email to a new server next month','Change']];
const ADMIN = [['Reset a user\'s password or assign a license','Microsoft 365 admin center'],['Read a user\'s sign-in logs and Conditional Access results','Microsoft Entra admin center'],['Push an app or a policy to company laptops','Microsoft Intune admin center'],['Trace why an email never arrived (message trace)','Exchange admin center'],['Manage Teams policies and meeting settings','Teams admin center'],
  ['Change who outside the company can open SharePoint and OneDrive links','SharePoint admin center'],['Investigate a phishing alert on a user\'s laptop','Microsoft Defender portal'],
  ['Set a data loss prevention (DLP) or retention policy','Microsoft Purview portal'],['Require MFA for everyone with a Conditional Access policy','Microsoft Entra admin center'],
  ['Wipe a lost company phone','Microsoft Intune admin center'],['Add a new user and give them a Microsoft 365 license','Microsoft 365 admin center'],
  ['Create a shared mailbox for the front desk','Exchange admin center'],['See which Windows laptops are missing updates (compliance)','Microsoft Intune admin center']];
const TESTTYPES = [['A quick check that a new build\'s main features work','Smoke testing'],['Re-running existing tests after a change','Regression testing'],['Checking that the app and the payment API work together','Integration testing'],['Business users confirm it meets their needs before go-live','User acceptance testing (UAT)'],['Seeing how the site handles 1,000 users at once','Load / performance testing'],['Testing one function on its own','Unit testing'],['Time-boxed, unscripted testing to find surprises','Exploratory testing'],
  ['Checking that the login page works on Chrome, Safari and Firefox','Cross-browser testing'],['Trying SQL injection and weak passwords against the app','Security testing'],
  ['Checking a screen reader can use every form','Accessibility testing'],['Testing a single calculateTax() function with a test framework','Unit testing'],
  ['Running the full checkout flow end to end on a staging server','System testing'],['After a hotfix, re-running the old test suite to check nothing else broke','Regression testing']];
const LV3 = ['High','Medium','Low'];
/* why-wrong reasons for the Security+ L1/L2 lookups below (mcq stores them as d[6]) */
const CIA_WHY = {Confidentiality:'Confidentiality is about who can see the data, and the main harm here is not that the wrong people saw it.',
  Integrity:'Integrity is about data staying accurate and unchanged, and the main harm here is not altered data.',
  Availability:'Availability is about systems working when they are needed, and the main harm here is not an outage.',
  Authentication:'Authentication is not one of the three: it proves who someone is, which supports the triad but is not part of it.',
  'Non-repudiation':'Non-repudiation is not one of the three: it means someone cannot deny an action they took, such as signing a message.'};
const FACTOR_WHY = {'Something you know':'Something you know is a secret in your head, such as a password, a PIN or a security answer.',
  'Something you have':'Something you have is a physical thing you hold, such as a phone with an authenticator app, a smart card or a security key.',
  'Something you are':'Something you are is a body trait (biometric), such as a fingerprint, a face or a voice.',
  'Somewhere you are':'Somewhere you are is a location factor, judged from where you log in (GPS or network location).'};
const CRYPTO_IS = {hash:'a hashing algorithm (one-way, no key to reverse it)', sym:'symmetric encryption (one shared key)', asym:'asymmetric encryption (a public/private key pair)'};
const cryptoKindOf = alg=>Object.keys(CRYPTO).find(k=>CRYPTO[k].includes(alg));
const CVSS_RANGE = {None:'a score of 0.0', Low:'0.1 to 3.9', Medium:'4.0 to 6.9', High:'7.0 to 8.9', Critical:'9.0 to 10.0'};
GEN.sec = {1:[
  sk('CIA triad', ()=>{ const [s,a] = pick(CIA); return mcq('sec',1,'"'+s+'." Which part of the CIA triad is hurt most?', a, ['Confidentiality','Integrity','Availability','Authentication','Non-repudiation'],
      'Confidentiality = who can see it. Integrity = whether it is accurate and unchanged. Availability = whether it works when needed. Here: '+a+'.', CIA_WHY); }, {lookup:true}),
  sk('Authentication & MFA', ()=>{ const types = Object.keys(FACTORS), t = pick(types), item = pick(FACTORS[t]);
      return mcq('sec',1,'Logging in with <b>'+item+'</b> is which type of authentication factor?', t, [...types, 'Somewhere you are'], item+' = '+t.toLowerCase()+'.', o=>FACTOR_WHY[o]+' '+item.charAt(0).toUpperCase()+item.slice(1)+' is '+t.toLowerCase()+'.'); }, {lookup:true}),
  sk('Authentication & MFA', ()=>{ const types = Object.keys(FACTORS), [t1,t2] = shuffle(types).slice(0,2), right = pick(FACTORS[t1])+' + '+pick(FACTORS[t2]);
      const kind = {}, same = ()=>{ const t = pick(types.filter(x=>FACTORS[x].length>1)); const [a,b] = shuffle(FACTORS[t]).slice(0,2); kind[a+' + '+b] = t; return a+' + '+b; };
      return mcq('sec',1,'Which login combination is true multi-factor authentication (MFA)?', right, [same(), same(), same(), same()],
        'MFA needs two DIFFERENT factor types. '+right+' combines '+t1.toLowerCase()+' and '+t2.toLowerCase()+'. Two of the same type is not MFA.',
        o=>kind[o] ? 'Both parts are '+kind[o].toLowerCase()+', and two of the same factor type is still single-factor.' : ''); }),
  sk('Cryptography', ()=>{ const k = pick(['hash','sym','asym']), right = pick(CRYPTO[k]);
      const others = Object.entries(CRYPTO).filter(([x])=>x!==k).flatMap(([,v])=>v);
      const name = {hash:'a <b>hashing</b> algorithm (one-way)', sym:'<b>symmetric</b> encryption (one shared key)', asym:'<b>asymmetric</b> encryption (public/private key pair)'}[k];
      return mcq('sec',1,'Which of these is '+name+'?', right, others,
        'Hashing: SHA-256, SHA-1, MD5, bcrypt, Argon2. Symmetric: AES, ChaCha20, 3DES. Asymmetric: RSA, ECC.', o=>o+' is '+CRYPTO_IS[cryptoKindOf(o)]+'.'); }, {noType:true})
 ],2:[
  sk('Windows logs', ()=>{ const [id,m] = pick(EVENTS); return Math.random()<.5
      ? mcq('sec',2,'Windows Security Event ID <code>'+id+'</code> means:', m, EVENTS.map(x=>x[1]), id+' = '+m.toLowerCase()+'.', o=>{ const e = EVENTS.find(x=>x[1]===o); return e ? 'That one is Event ID '+e[0]+', not '+id+'.' : ''; })
      : mcq('sec',2,'Which Windows Event ID records: <b>'+m.toLowerCase()+'</b>?', id, EVENTS.map(x=>x[0]), others(m+' = '+id+'.', EVENTS)); }, {lookup:true}),
  sk('Vulnerabilities', ()=>{ const s = (rnd(1,100)/10).toFixed(1), v = +s, r = v>=9?'Critical':v>=7?'High':v>=4?'Medium':'Low';
      return mcq('sec',2,'A vulnerability has a CVSS score of <b>'+s+'</b>. What is its severity rating?', r, ['Low','Medium','High','Critical','None'],
        'CVSS ratings: 0.1–3.9 Low, 4.0–6.9 Medium, 7.0–8.9 High, 9.0–10.0 Critical. '+s+' is '+r+'.', o=>o+' covers '+CVSS_RANGE[o]+', and '+s+' is outside that range.'); }),
  sk('Backups', ()=>{ const fail = rnd(0,3), copies = fail===1 ? rnd(1,2) : rnd(3,4), media = fail===2 ? 1 : rnd(2,3), off = fail===3 ? 0 : 1;
      const right = ['Yes, it meets 3-2-1','No: it needs at least 3 copies','No: it needs 2 different types of storage','No: it needs 1 copy offsite'][fail];
      return mcq('sec',2,'A backup plan keeps <b>'+copies+'</b> cop'+(copies===1?'y':'ies')+' of the data, on <b>'+media+'</b> type'+(media===1?'':'s')+' of storage, with <b>'+(off?'one copy offsite':'no copy offsite')+'</b>. Does it meet the 3-2-1 rule?', right,
        ['Yes, it meets 3-2-1','No: it needs at least 3 copies','No: it needs 2 different types of storage','No: it needs 1 copy offsite'],
        '3-2-1 = 3 copies, 2 types of storage, 1 offsite. This plan: '+copies+' copies, '+media+' type'+(media===1?'':'s')+', '+(off?'1':'0')+' offsite.',
        o=>({'Yes, it meets 3-2-1':'It misses one part of 3-2-1: count the copies, the storage types and the offsite copy again.',
          'No: it needs at least 3 copies':'It already keeps '+copies+' copies, so the copy count is fine.',
          'No: it needs 2 different types of storage':'It already uses '+media+' types of storage, so that part is fine.',
          'No: it needs 1 copy offsite':'It already keeps one copy offsite, so that part is fine.'})[o]); })
 ]};
GEN.support = {1:[
  sk('Troubleshooting method', ()=>{ const i = rnd(0, STEPS.length-2); return mcq('support',1,'Troubleshooting method: what comes right after "<b>'+STEPS[i]+'</b>"?', STEPS[i+1], STEPS.filter((x,k)=>k!==i),
      'The 7 steps: '+STEPS.map((s,k)=>(k+1)+'. '+s).join(' '), o=>'"'+o+'" is step '+(STEPS.indexOf(o)+1)+' of 7, and the step after "'+STEPS[i]+'" is step '+(i+2)+'.'); }),
  sk('Windows tools', ()=>{ const [t,a] = pick(TOOLS); return mcq('support',1,'Task: <b>'+t+'</b>. Which Windows tool or command does it?', a, TOOLS.map(x=>x[1]), others(a+' does it.', TOOLS.map(([k, v])=>[v, k]))); }, {lookup:true}),
  sk('Ticket priority', ()=>{ const im = rnd(0,2), ur = rnd(0,2), score = (3-im)+(3-ur), p = score>=6?'P1':score===5?'P2':score===4?'P3':'P4';
      const who = ['The whole restaurant (many users)','One team of about 5 people','One user'][im], how = ['Work is completely stopped right now','Work is slowed, but there is a workaround','It can wait; nothing is blocked'][ur];
      return mcq('support',1,'Using a standard impact × urgency matrix, what priority is this ticket?<br>• <b>Who is affected:</b> '+who+'<br>• <b>Urgency:</b> '+how, p, ['P1','P2','P3','P4'],
        'Impact '+LV3[im]+' + urgency '+LV3[ur]+'. High + High = P1. One High and one Medium = P2. Medium + Medium, or High + Low = P3. Lower than that = P4.',
        o=>o+' needs '+PRIO_NEEDS[o]+', and this is impact '+LV3[im]+' with urgency '+LV3[ur]+'.'); })
 ],2:[
  sk('ITIL', ()=>{ const [s,a] = pick(ITIL); return mcq('support',2,'In ITIL terms, "'+s+'" is:', a, ['Incident','Service request','Problem','Change'],
      'Incident: something broke, restore service. Service request: a standard ask. Problem: find the root cause of repeat incidents. Change: a planned, approved modification.', ITIL_DEF); }, {lookup:true}),
  sk('Microsoft 365 admin', ()=>{ const [t,a] = pick(ADMIN); return mcq('support',2,'Task: <b>'+t+'</b>. Where do you go to do it?', a, ADMIN.map(x=>x[1]), others(a+'.', ADMIN.map(([k, v])=>[v, k]))); }, {lookup:true})
 ]};
GEN.qa = {1:[
  sk('Test design', ()=>{ const lo = rnd(1,50), hi = lo + rnd(5,100), mid = Math.round((lo+hi)/2);
      return mcq('qa',1,'A field accepts whole numbers from <b>'+lo+'</b> to <b>'+hi+'</b>. Which set is the best boundary-value test?', [lo-1,lo,hi,hi+1].join(', '),
        /* every choice is four values, so the right one can't be spotted by being the only full set */
        [[lo,lo+1,hi-1,hi].join(', '), [lo-1,lo+1,hi-1,hi+1].join(', '), [lo-2,lo,hi,hi+2].join(', '), [lo-1,mid,mid+1,hi+1].join(', '), [lo+1,lo+2,hi-2,hi-1].join(', ')],
        'Test just outside and just inside each edge: '+(lo-1)+' (invalid), '+lo+' (valid), '+hi+' (valid), '+(hi+1)+' (invalid).',
        {[[lo,lo+1,hi-1,hi].join(', ')]:'Those are all valid values, so nothing tests just outside the range.',
         [[lo-1,lo+1,hi-1,hi+1].join(', ')]:'It skips the edges themselves ('+lo+' and '+hi+'), which is where off-by-one bugs hide.',
         [[lo-2,lo,hi,hi+2].join(', ')]:'It tests two away from each edge ('+(lo-2)+' and '+(hi+2)+') instead of just outside it.',
         [[lo-1,mid,mid+1,hi+1].join(', ')]:'The middle values are not boundaries, and it misses the edges '+lo+' and '+hi+'.',
         [[lo+1,lo+2,hi-2,hi-1].join(', ')]:'Those are all inside the range, away from the edges.'}); }),
  sk('Test design', ()=>{ const lo = rnd(10,60), hi = lo + rnd(10,80), grp = pick(['valid','too low','too high']);
      const v = {valid:()=>rnd(lo+1,hi-1), 'too low':()=>rnd(Math.max(0,lo-30),lo-1), 'too high':()=>rnd(hi+1,hi+40)};
      const right = v[grp](), wrongs = Object.keys(v).filter(g=>g!==grp).flatMap(g=>[v[g](), v[g]()]);
      return mcq('qa',1,'A field accepts '+lo+' to '+hi+'. Using equivalence partitioning, which value belongs to the <b>'+grp+'</b> group?', right, wrongs,
        'The groups are: too low (below '+lo+'), valid ('+lo+' to '+hi+'), too high (above '+hi+'). '+right+' is '+grp+'.', o=>o+' is in the '+(+o<lo?'too low':+o>hi?'too high':'valid')+' group, not the '+grp+' group.'); }, {noType:true}),
  sk('Test types', ()=>{ const [s,a] = pick(TESTTYPES); return mcq('qa',1,'What is this called? "'+s+'"', a, TESTTYPES.map(x=>x[1]), others(a+'.', TESTTYPES.map(([k, v])=>[v, k]))); }, {lookup:true})
 ],2:[
  sk('Testing process', ()=>{ const i = rnd(0, STLC.length-2); return mcq('qa',2,'In the Software Testing Life Cycle, what comes right after "<b>'+STLC[i]+'</b>"?', STLC[i+1], STLC.filter((x,k)=>k!==i),
      'STLC order: '+STLC.join(' → ')+'.', o=>o+' is phase '+(STLC.indexOf(o)+1)+' of 6, and the phase after '+STLC[i]+' is phase '+(i+2)+'.'); }),
  sk('Defect life cycle', ()=>{ const reopen = Math.random()<.3;
      if(reopen) return mcq('qa',2,'A bug is in <b>Retest</b>, and the retest <b>fails</b>. What happens next?', 'Reopened', ['Closed','Verified','New','Deferred'], 'If the fix does not work, the bug is Reopened and goes back to the developer.',
        {Closed:'A bug is Closed only after its retest passes, and this one failed.', Verified:'Verified means the retest passed, and this one failed.',
         New:'New is for a bug that has just been reported, not one that was already fixed once.', Deferred:'Deferred means the fix is postponed on purpose, not that the fix failed.'});
      const i = rnd(0, BUGFLOW.length-2); return mcq('qa',2,'In the defect life cycle, a bug is in <b>'+BUGFLOW[i]+'</b>. What is the next state (when everything goes well)?', BUGFLOW[i+1], BUGFLOW.filter((x,k)=>k!==i).concat(['Reopened']),
        'Life cycle: '+BUGFLOW.join(' → ')+' (or Reopened if the retest fails).',
        o=>o === 'Reopened' ? 'Reopened is only for a fix that fails its retest, and here everything goes well.' : o+' is not the state after '+BUGFLOW[i]+': the order is '+BUGFLOW.join(' → ')+'.'); }, {lookup:true})
 ]};

/* ---- More question types for skills that had only a few (2026-10-27) ---- */
const CRYPTO_USE = [
  ["Show that a downloaded file wasn't changed, with no key involved", "Hashing"],
  ["Store passwords so that nobody, not even an admin with every key, can turn them back", "Hashing"],
  ["Compare two large log files quickly by their fixed-length fingerprints", "Hashing"],
  ["Encrypt a whole laptop disk quickly with one key", "Symmetric encryption"],
  ["Encrypt a large backup that two offices can both open with the same secret", "Symmetric encryption"],
  ["Protect the bulk traffic in a VPN tunnel, after the two sides have agreed on a shared key", "Symmetric encryption"],
  ["Let a browser and a website that share no secret yet set one up over the internet", "Asymmetric encryption"],
  ["Sign an email so that others can check it came from you, without being able to sign as you", "Asymmetric encryption"],
  ["Log in to a server that stores only the half of your key that is safe to share", "Asymmetric encryption"],
  ["Turn an image into plain text characters for an email, where anyone may turn it back", "Encoding (not encryption)"]
];
const CRYPTO_KIND = {hash:'Hashing (one-way)', sym:'Symmetric encryption', asym:'Asymmetric encryption'};
const CRYPTO_USE_WHY = {Hashing:'Hashing is a one-way fingerprint: it checks integrity or stores passwords, and nothing can be decrypted back from it.',
  'Symmetric encryption':'Symmetric encryption uses one shared key for fast bulk encryption, and that key has to be agreed safely first.',
  'Asymmetric encryption':'Asymmetric encryption uses a key pair for key exchange and signatures, and is too slow for bulk data.',
  'Encoding (not encryption)':'Encoding only changes the format (such as Base64) and keeps nothing secret.'};
const STLC_OUT = [['The test plan: scope, schedule and who tests what','Test planning'],['Detailed test cases with steps and expected results','Test case design'],
  ['A requirements traceability matrix','Requirement analysis'],['A list of questions about unclear requirements','Requirement analysis'],
  ['A ready test server with test data loaded','Test environment setup'],['Bug reports from running the tests','Test execution'],
  ['A test summary report and lessons learned','Test closure'],['Pass/fail results recorded against each test case','Test execution']];
const TS_ACTS = [['You ask the user what changed and when the problem started','Identify the problem'],['You check whether others on the same floor have the issue','Identify the problem'],
  ['You reproduce the error on your own account','Identify the problem'],['Only one PC is offline, so you suspect its network cable','Establish a theory of probable cause'],
  ['You think last night\'s Windows update broke the printer driver','Establish a theory of probable cause'],['You swap the cable to see if the PC comes back online','Test the theory'],
  ['You roll the update back on one test PC to check','Test the theory'],['You schedule the server reboot for after closing and warn the users','Make a plan of action'],
  ['You replace the bad switch port, or hand it to the network team','Implement the fix or escalate'],['You confirm the user can print again and add the printer to monitoring','Verify it works and prevent repeats'],
  ['You write the cause and the fix in the ticket','Document everything']];
GEN.sec[1].push(
  sk('Cryptography', ()=>{ const [t,a] = pick(CRYPTO_USE); return mcq('sec',1,'Which fits this job best: <b>'+t+'</b>?', a, ['Hashing','Symmetric encryption','Asymmetric encryption','Encoding (not encryption)'],
      'Hashing = one-way fingerprint (integrity, passwords). Symmetric = one shared key, fast (disks, bulk data). Asymmetric = key pair (key exchange, signatures, SSH). Encoding = format only, no secrecy.', CRYPTO_USE_WHY); }, {lookup:true}),
  sk('Cryptography', ()=>{ const k = pick(Object.keys(CRYPTO)), alg = pick(CRYPTO[k]); return mcq('sec',1,'<b>'+alg+'</b> is which kind of algorithm?', CRYPTO_KIND[k], [...Object.values(CRYPTO_KIND), 'Encoding (not encryption)'],
      alg+' is '+CRYPTO_KIND[k].toLowerCase()+'. Hashing: SHA-256, SHA-1, MD5, bcrypt, Argon2. Symmetric: AES, ChaCha20, 3DES. Asymmetric: RSA, ECC.', o=>alg+' is not '+o.replace(/ \(.*\)$/, '').toLowerCase()+': it is '+CRYPTO_KIND[k].toLowerCase()+'.'); }, {lookup:true})
);
GEN.qa[2].push(
  sk('Testing process', ()=>{ const [t,a] = pick(STLC_OUT); return mcq('qa',2,'Which Software Testing Life Cycle phase produces: <b>'+t+'</b>?', a, STLC, t+' comes out of '+a+'. Order: '+STLC.join(' → ')+'.',
      o=>{ const x = STLC_OUT.find(y=>y[1]===o); return x ? o+' produces other things, such as '+lc1(x[0])+'.' : ''; }); }, {lookup:true})
);
GEN.support[1].push(
  sk('Troubleshooting method', ()=>{ const [t,a] = pick(TS_ACTS); return mcq('support',1,'Which troubleshooting step is this: <b>'+t+'</b>?', a, STEPS, 'This is "'+a+'". The 7 steps: '+STEPS.map((x,k)=>(k+1)+'. '+x).join(' '), STEP_DEF); }, {lookup:true})
);

/* ---- Research discipline (from the trading research lab) and secrets handling ---- */
const RESEARCH_VERDICTS = ['Sound: rules fixed before results','Moving the goalposts','Cherry-picking','Overfitting'];
const PREREG = [
  ['You write the entry rules and the pass mark, run the test once, and report the result.', 0],
  ['You test 10 variants and publish all 10 results, losers included.', 0],
  ['After seeing the results, you lower the pass mark so the strategy passes.', 1],
  ['The test failed, so you change what "success" means and call it a pass.', 1],
  ['You try 200 settings and only report the best one.', 2],
  ['You drop the worst month from the results because it "looks unusual".', 2],
  ['You keep adjusting the stop-loss until last year\'s results look great.', 3],
  ['You add rules until the strategy wins every trade in your test data.', 3]
];
const HOLDOUT_VERDICTS = ['Still clean','Contaminated: it chose the rules','Contaminated: tested more than once','Contaminated: mixed into training'];
const HOLDOUT = [
  ['Rules are frozen, then the strategy runs once on the sealed months.', 0],
  ['The sealed months stay untouched while you develop on earlier years.', 0],
  ['You glance at the sealed months\' chart, then pick a different moving average.', 1],
  ['You pick the best of 5 strategies by their score on the sealed months.', 1],
  ['It failed on the sealed months, so you tweak it and run them again.', 2],
  ['You add the sealed months to the training data to get more examples.', 3]
];
const SECRET_ACTIONS = ['Revoke and rotate it first, then remove it from the code and history','Read it without running it until it has been reviewed','Keep it outside the repo, in an environment variable or secrets manager','Stop the commit and move the secret out of the file'];
const SECRET_ACTIONS_WHY = ['Revoking and rotating is for a secret that has already been exposed, which is not this situation.',
  'Reading before running is for untrusted code, which is not what this situation is about.',
  'That says where a secret should live long term, which does not answer this situation.',
  'Stopping a commit only helps before the secret is committed, which is not this situation.'];
const SECRETS = [
  ['A teammate finds a live API key that was committed to GitHub last week.', 0],
  ['An access token was pasted into a public chat by mistake.', 0],
  ['You download a script from a forum and want to know what it does.', 1],
  ['Someone sends you a "quick fix" script to run on the server.', 1],
  ['Your app needs an API key to run. Where should the key live?', 2],
  ['Where should the production database password be stored?', 2],
  ['A pre-commit scan flags a password in a file you are about to commit.', 3],
  ['Your preflight check finds a .env file with a key staged for commit.', 3]
];
const MON = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const monthName = (m,y)=>{ while(m<0){ m+=12; y--; } while(m>11){ m-=12; y++; } return MON[m]+' '+y; };
GEN.qa[2].push(
  sk('Pre-registration', ()=>{ const [s,v] = pick(PREREG); return mcq('qa',2,'A trading-strategy backtest: "'+s+'" Which describes it?', RESEARCH_VERDICTS[v], RESEARCH_VERDICTS,
      ['Fixing the rules and the pass mark before seeing results, and reporting every run, is what makes a test honest.','Changing the pass mark after seeing results is moving the goalposts: the test can no longer fail.','Reporting only the best run, or removing bad data, is cherry-picking: luck looks like skill.','Tuning rules until the past looks perfect is overfitting: it memorizes history and fails on new data.'][v], o=>RESEARCH_WHY[RESEARCH_VERDICTS.indexOf(o)]); }, {lookup:true}),
  sk('Walk-forward testing', ()=>{ const y0 = rnd(2012,2018), span = rnd(6,10), y1 = y0+span-1, tr = rnd(2,4), folds = span-tr;
      if(Math.random()<.5){ const fw = new Map([[String(span), 'That counts every year, but the first '+tr+' are training only.'], [String(tr), 'That is the number of training years, not test years.']]);
        [folds-1, folds+1, folds+2].map(String).forEach(x=>{ if(!fw.has(x)) fw.set(x, 'Count again: the test years run from '+(y0+tr)+' to '+y1+'.'); });
        return mcq('qa',2,'Walk-forward test on yearly data from <b>'+y0+'</b> to <b>'+y1+'</b>: train on <b>'+tr+'</b> years, test on the <b>next 1</b> year, then roll forward 1 year. How many test years (folds) are there?', folds, [folds-1, folds+1, folds+2, span, tr],
        'The first test year is '+(y0+tr)+', right after '+tr+' training years. Test years run from '+(y0+tr)+' to '+y1+': '+folds+' folds.', fw); }
      const k = rnd(1,folds), ts = y0+tr+k-1;
      return mcq('qa',2,'Walk-forward on '+y0+' to '+y1+', training on '+tr+' years and testing on the next 1, rolling forward 1 year. In fold <b>'+k+'</b>, which year is the <b>test</b> year?', ts, [ts-1, ts+1, y0+k-1, y1],
        'Fold '+k+' trains on '+(ts-tr)+' to '+(ts-1)+', then tests on the next unseen year: '+ts+'. A test year is never in its own training data.',
        new Map([[String(ts-1), 'That is the last training year of fold '+k+'.'], [String(y0+k-1), 'That is the first training year of fold '+k+'.'], [String(ts+1), 'That is the test year of fold '+(k+1)+'.'], [String(y1), 'That is the last year in the data, the test year of fold '+folds+'.']])); }),
  sk('Holdout data', ()=>{ if(Math.random()<.5){ const [s,v] = pick(HOLDOUT); return mcq('qa',2,'Holdout ("sealed") data: "'+s+'" Is the holdout still a fair test?', HOLDOUT_VERDICTS[v], HOLDOUT_VERDICTS,
        ['Still clean: the holdout is used once, after the rules are frozen.','Looking at the holdout to choose or tweak rules lets it shape the strategy, so it no longer tests anything new.','Re-running the holdout after changes turns it into a second training set.','Data used for training can never be a fair test of the same model.'][v], o=>HOLDOUT_WHY[HOLDOUT_VERDICTS.indexOf(o)]); }
      const endY = rnd(2023,2026), endM = rnd(0,11), k = rnd(3,9), right = monthName(endM-k+1, endY);
      return mcq('qa',2,'Your data runs through <b>'+MON[endM]+' '+endY+'</b>. You seal the last <b>'+k+' months</b> as a holdout nobody looks at until the rules are frozen. What is the <b>first</b> sealed month?', right,
        [monthName(endM-k, endY), monthName(endM-k+2, endY), monthName(endM-k+1, endY-1), monthName(endM-k-1, endY)],
        'Count back '+k+' months ending in '+MON[endM]+' '+endY+': the sealed period starts in '+right+'. Everything before it is development data.',
        {[monthName(endM-k, endY)]:'That is one month too early: it would seal '+(k+1)+' months.', [monthName(endM-k+2, endY)]:'That is one month too late: it would seal only '+(k-1)+' months.',
         [monthName(endM-k+1, endY-1)]:'That is the right month but a year too early.', [monthName(endM-k-1, endY)]:'That is two months too early: it would seal '+(k+2)+' months.'}); }, {lookup:true})
);
GEN.sec[2].push(
  sk('Secrets & untrusted code', ()=>{ const [s,v] = pick(SECRETS); return mcq('sec',2,'"'+s+'" What is the right move?', SECRET_ACTIONS[v], SECRET_ACTIONS,
      ['Once a secret is exposed, deleting it is not enough: anyone may have copied it. Revoke and rotate first, then clean the code and history.','Untrusted code is read and reviewed before it ever runs; running it is how malware gets in.','Secrets live outside the code (environment variables or a secrets manager), so the repo never holds them.','Catch it before it is committed: stop, move the secret out, and only then commit.'][v], o=>SECRET_ACTIONS_WHY[SECRET_ACTIONS.indexOf(o)]); }, {lookup:true})
);

/* ---- Security foundations: access control, attack types, firewalls, incident response ---- */
const ACM = [
  ["A nurse changes jobs, and an admin moves them from the Nurses group to the Billing group. Every permission changes with the group.", "RBAC (role-based)"],
  ["Everyone in Support gets the same tools at any hour and from any device, because of the job they do.", "RBAC (role-based)"],
  ["A Finance employee can open payroll at the office, but the same person is refused from a personal tablet at night.", "ABAC (attribute-based)"],
  ["An HR app checks the job title, the country and whether the laptop is managed, and needs all three to match.", "ABAC (attribute-based)"],
  ["The person who created a folder lets one coworker in and keeps their own manager out. No admin is involved.", "DAC (discretionary)"],
  ["You choose who can open your own document from its Share menu.", "DAC (discretionary)"],
  ["The author of a report can't share it with a colleague, because the report's label is higher than the colleague's clearance.", "MAC (mandatory)"],
  ["Files are labelled Secret or Top Secret by the system, and not even a file's creator can change its label.", "MAC (mandatory)"]
];
const ACM_ALL = ['RBAC (role-based)','ABAC (attribute-based)','DAC (discretionary)','MAC (mandatory)'];
const PRINC = [
  ["One employee can both add a vendor and approve payments to it. Paying vendors is that employee's job, and every action is logged.", "Separation of duties"],
  ["An admin writes a firewall change and then approves it. The change is logged under the admin's own name.", "Separation of duties"],
  ["An intern has their own logged account with domain admin rights, but only needs to reset passwords.", "Least privilege"],
  ["A backup program's service account only reads files, but is a full admin on every server.", "Least privilege"],
  ["Each account has only the rights it needs, but a single firewall is the only thing protecting the servers.", "Defense in depth"],
  ["Five technicians need the same rights for their job, so they share one login.", "Accountability"]
];
const PRINC_ALL = ['Least privilege','Separation of duties','Defense in depth','Accountability'];
const ATK = [
  ["A text message from \"your bank\" asks you to call a number about a blocked card. How was the victim first contacted?", "Smishing",[],"",["Vishing", "Phishing", "Trojan"]],
  ["A caller who knows your name and manager says they are from the help desk and asks for your MFA code.", "Vishing",[],"",["Smishing", "Phishing", "On-path (man-in-the-middle)"]],
  ["A flawless email with the CEO's name asks you to buy gift cards. It has no link and no attachment.", "Phishing",[],"",["Smishing", "Vishing", "Trojan"]],
  ["Files on a shared drive become unreadable, and a note gives a deadline for payment.", "Ransomware",[],"",["Trojan", "DDoS", "On-path (man-in-the-middle)"]],
  ["A website stops responding. Its server has no malware, but thousands of addresses are each sending it requests.", "DDoS",[],"",["Ransomware", "On-path (man-in-the-middle)", "SQL injection"]],
  ["On public Wi-Fi, a user reaches the real website, but someone else reads every message on the way.", "On-path (man-in-the-middle)",[],"",["Phishing", "Trojan", "Cross-site scripting (XSS)"]],
  ["A free PDF converter works exactly as promised, and quietly installs a remote-access tool.", "Trojan",[],"",["Ransomware", "Phishing", "On-path (man-in-the-middle)"]],
  ["Typing a certain string into a login form makes the server's database return every user.", "SQL injection",[],"",["Cross-site scripting (XSS)", "On-path (man-in-the-middle)", "Trojan"]],
  ["A comment saved on a website runs as code in the browser of everyone who reads it. The database itself isn't attacked.", "Cross-site scripting (XSS)",[],"",["SQL injection", "On-path (man-in-the-middle)", "Trojan"]]
];
const ATK_ALL = ATK.map(a=>a[1]).filter((v,i,a)=>a.indexOf(v)===i);
/* why-wrong reasons: what each option means, so a wrong pick is told what it would have looked like */
const ACM_WHY = {'RBAC (role-based)':'RBAC grants access by job role or group alone, and a role is not what decides here.',
  'ABAC (attribute-based)':'ABAC decides from conditions such as department, device, time and location, and those are not what decides here.',
  'DAC (discretionary)':'DAC lets the owner of a resource decide who may use it, and here the owner is not the one deciding.',
  'MAC (mandatory)':'MAC uses labels and clearances set by policy that users cannot change, and there are no such labels here.'};
const PRINC_WHY = {'Separation of duties':'Separation of duties breaks when one person can both do and approve risky work, which is not the gap here.',
  'Least privilege':'Least privilege breaks when an account has more access than its job needs, which is not the main gap here.',
  'Defense in depth':'Defense in depth breaks when one control is the only layer, which is not what happened here.',
  'Accountability':'Accountability breaks when shared logins or missing logs hide who did what, which is not the gap here.'};
const ATK_WHY = {'Smishing':'Smishing is phishing by text message (SMS).', 'Vishing':'Vishing is phishing by phone call (voice).',
  'Phishing':'Phishing is a fake email that tricks you into clicking, paying or giving something away.',
  'Ransomware':'Ransomware encrypts files and demands payment to unlock them.',
  'DDoS':'A DDoS floods a service with traffic from many machines until it goes down.',
  'On-path (man-in-the-middle)':'An on-path attacker sits between two parties and relays or reads their traffic.',
  'Trojan':'A Trojan is malware hidden inside something that looks useful.',
  'SQL injection':'SQL injection puts input into a database query so the input changes the query.',
  'Cross-site scripting (XSS)':'XSS gets script saved or reflected into a page so it runs in other visitors\' browsers.'};
const LOGIN_CAUSE_WHY = {'Brute force':'Brute force is many passwords against one account, which does not match these counts.',
  'Password spraying':'Password spraying is one password tried across many accounts, which does not match these counts.',
  'Credential stuffing':'Credential stuffing is many accounts, each tried once with its own leaked password, which does not match these counts.',
  'A user mistyping their password':'A mistyped password is two or three failures on one account, which does not match these counts.'};
const LOGIN_CAUSE = {brute:'Brute force', spray:'Password spraying', stuff:'Credential stuffing', typo:'A user mistyping their password'};
const LOGIN_WHY = {
  brute:'One account, many passwords: brute force. Defense: account lockout or throttling, MFA, strong passwords.',
  spray:'Many accounts, one password: password spraying. It stays under per-account lockout limits, so count distinct accounts per source.',
  stuff:'Many accounts, each tried once with its own password: credential stuffing with pairs leaked elsewhere. Defense: MFA and blocking breached passwords.',
  typo:'A couple of failures on one account is normal: someone mistyping. No incident, but watch for it repeating.'
};
const ipNum = s=>s.split('.').reduce((a,b)=>a*256 + +b, 0);
function inCidr(ip, cidr){ const [n,b] = cidr.split('/'), m = +b === 0 ? 0 : (0xFFFFFFFF << (32 - +b)) >>> 0; return ((ipNum(ip) & m) >>> 0) === ((ipNum(n) & m) >>> 0); }
const FW_STATEFUL = ['Lets reply traffic back in automatically because it tracks connections.', 'Keeps a table of active connections and checks packets against it.', 'Most cloud security groups: responses to allowed requests return without an extra rule.'];
const FW_STATELESS = ['Judges every packet on its own, so return traffic needs its own rule.', 'A basic router ACL (access control list) that checks only each packet\'s header.', 'An AWS network ACL, which needs rules for traffic in both directions.'];
const IR_STEPS = ['Preparation','Detection','Analysis','Containment','Eradication','Recovery','Lessons learned'];
const IR_DEF = {Preparation:'Preparation is the work done before any incident: plans, call lists, logging and tested backups.',
  Detection:'Detection is noticing something may be wrong: an alert fires or a user reports it.',
  Analysis:'Analysis is confirming the incident is real and working out how far it reaches.',
  Containment:'Containment stops the spread, for example by isolating a machine or disabling an account.',
  Eradication:'Eradication removes the cause: the malware and the hole it came in through.',
  Recovery:'Recovery brings systems back from clean sources and watches for the problem to return.',
  'Lessons learned':'Lessons learned is the review afterward that decides what to change.'};
const IR_ACTS = [
  ["Before any incident, a team writes a call list for the next one", "Preparation",[],"",["Detection", "Analysis", "Lessons learned"]],
  ["With no incident open, a team tests that its backups can really be restored", "Preparation",[],"",["Recovery", "Analysis", "Lessons learned"]],
  ["An alert for mass file encryption has just fired, and nobody has looked at it yet", "Detection",[],"",["Preparation", "Analysis", "Containment"]],
  ["A user calls to report a ransom note. It is the first anyone has heard of it", "Detection",[],"",["Analysis", "Containment", "Preparation"]],
  ["An alert has fired, and an analyst is checking whether it is real and which machines are involved", "Analysis",[],"",["Detection", "Containment", "Lessons learned"]],
  ["The team traces how far an attacker got, before deciding what to disconnect", "Analysis",[],"",["Detection", "Containment", "Eradication"]],
  ["An infected laptop is cut off from the network, with the malware still on it", "Containment",[],"",["Eradication", "Analysis", "Recovery"]],
  ["A compromised account is disabled so that the attacker can't use it while the investigation goes on", "Containment",[],"",["Eradication", "Analysis", "Recovery"]],
  ["On a laptop that is already isolated, the team deletes the malware and patches the hole it used", "Eradication",[],"",["Containment", "Recovery", "Analysis"]],
  ["The malware is already gone. The team restores clean files and watches the server closely", "Recovery",[],"",["Eradication", "Containment", "Lessons learned"]],
  ["With every system back to normal, the team agrees to change how alerts are handled", "Lessons learned",[],"",["Preparation", "Recovery", "Analysis"]]
];
GEN.sec[1].push(
  sk('Least privilege & access control', ()=>{ const [s,a] = pick(ACM); return mcq('sec',1,'"'+s+'" Which access control model is this?', a, ACM_ALL,
      'RBAC = by job role. ABAC = by attributes (department, device, time, location). DAC = the owner decides. MAC = labels set by policy that users cannot change. Here: '+a+'.', ACM_WHY); }, {lookup:true}),
  sk('Least privilege & access control', ()=>{ const [s,a] = pick(PRINC); return mcq('sec',1,'"'+s+'" Which principle does this break?', a, PRINC_ALL,
      {'Separation of duties':'Risky work should need two people, so one person can\'t both do and approve it.', 'Least privilege':'Give only the access the job needs, for as long as it is needed.',
       'Defense in depth':'Layer several controls so one failure isn\'t fatal.', 'Accountability':'Individual accounts and logs show who did what; shared logins hide it.'}[a], PRINC_WHY); }, {lookup:true, noType:true}),
  sk('Attack types', ()=>{ const {s, a, wrongs} = pickSc(ATK, ATK_ALL); return mcq('sec',1,scAsk(s, 'What kind of attack is this?'), a, wrongs,
      a+'. Recognizing the attack tells you the first move: report and block phishing, isolate for ransomware, fix input handling for injection.', ATK_WHY); }, {lookup:true, noType:true}),
  sk('Attack types', ()=>{ const kind = pick(Object.keys(LOGIN_CAUSE)); let fails, users, pws;
      if(kind==='brute'){ users = 1; fails = rnd(25,90); pws = fails; }
      else if(kind==='spray'){ users = rnd(15,80); fails = users; pws = 1; }
      else if(kind==='stuff'){ users = rnd(15,80); fails = users; pws = users; }
      else { users = 1; fails = rnd(2,3); pws = rnd(1,2); }
      return mcq('sec',1,'In 10 minutes from one IP address: <b>'+fails+'</b> failed logins, across <b>'+users+'</b> account'+(users>1?'s':'')+', using <b>'+pws+'</b> '+(pws>1?'different passwords':'password')+'. What is the most likely cause?',
        LOGIN_CAUSE[kind], Object.values(LOGIN_CAUSE), LOGIN_WHY[kind], LOGIN_CAUSE_WHY); }),
  sk('Firewalls', ()=>{ const admin = '10.'+rnd(0,9)+'.'+rnd(0,255)+'.0/24', svc = pick([22,3389,3306,445]), web = pick([80,443]);
      const rules = [['allow', admin, svc], ['deny', 'any', svc], ['allow', 'any', web], ['deny', 'any', 'any']];
      if(Math.random() < .35){ const t = rules[0]; rules[0] = rules[1]; rules[1] = t; }   /* sometimes the deny sits first and blocks the admins too */
      const insider = admin.replace('.0/24', '.'+rnd(2,250)), outsider = pick(['198.51.100.','203.0.113.'])+rnd(2,250);
      const src = pick([insider, outsider]), port = pick([svc, svc, web, 8080]);
      const hit = rules.findIndex(r=>(r[1]==='any' || inCidr(src, r[1])) && (r[2]==='any' || r[2]===port));
      const say = i=>(rules[i][0]==='allow' ? 'Allowed' : 'Denied')+' by rule '+(i+1);
      const srcOk = r=>r[1]==='any' || inCidr(src, r[1]);
      const notIt = i=>i > hit ? 'Rule '+(hit+1)+' matches first, so rule '+(i+1)+' never runs.'
        : 'Rule '+(i+1)+' does not match: '+(!srcOk(rules[i]) ? src+' is not in '+rules[i][1] : 'it is for port '+rules[i][2]+', not '+port)+'.';
      return mcq('sec',1,'Firewall rules (checked top to bottom, first match wins):'+tableHTML(['#','Action','Source','Port'], rules.map((r,i)=>[i+1, r[0], r[1], r[2]]))+
        'A packet from <code>'+src+'</code> to port <code>'+port+'</code> arrives. What happens?', say(hit), rules.map((r,i)=>say(i)),
        'Rule '+(hit+1)+' is the first one that matches source '+src+' and port '+port+', so the packet is '+(rules[hit][0]==='allow'?'allowed':'denied')+'. Rules below it never run.', o=>{ const i = rules.findIndex((r,k)=>say(k)===o); return i < 0 || i === hit ? '' : notIt(i); }); }, {obj:{'N10-009':['4.3']}}),
  sk('Firewalls', ()=>{ const stateful = Math.random() < .5, right = pick(stateful ? FW_STATEFUL : FW_STATELESS);
      return mcq('sec',1,'Which statement describes a <b>'+(stateful?'stateful':'stateless')+'</b> firewall?', right, stateful ? FW_STATELESS : FW_STATEFUL,
        'Stateful firewalls track connections, so replies to allowed traffic come back in. Stateless ones judge each packet alone and need rules for both directions.',
        ()=>'That describes a '+(stateful?'stateless':'stateful')+' firewall, the opposite kind.'); }, {lookup:true})
);
GEN.sec[2].push(
  sk('Incident response', ()=>{ const {s, a, wrongs} = pickSc(IR_ACTS, IR_STEPS); return mcq('sec',2,'"'+s+'." Which incident response step is this?', a, wrongs,
      'Preparation, Detection, Analysis, Containment, Eradication, Recovery, Lessons learned. This one is '+a+'.', IR_DEF); }, {lookup:true}),
  sk('Incident response', ()=>{ const i = rnd(0, IR_STEPS.length-2); return mcq('sec',2,'In incident response, what comes right after "'+IR_STEPS[i]+'"?', IR_STEPS[i+1], IR_STEPS.filter((x,k)=>k!==i && k!==i+1).sort((a,b)=>Math.abs(IR_STEPS.indexOf(a)-i-1)-Math.abs(IR_STEPS.indexOf(b)-i-1)).slice(0,3),
      'The order: '+IR_STEPS.join(' → ')+'. Contain before you eradicate, and recover only once the cause is gone.',
      o=>o+' is step '+(IR_STEPS.indexOf(o)+1)+' of 7, and the step after '+IR_STEPS[i]+' is step '+(i+2)+'.'); })
);
/* SSH hardening (Phase 5, with the ssh-harden lab). OpenSSH uses the FIRST value it reads for a setting; Ubuntu's
   sshd_config includes sshd_config.d/*.conf at the top, in name order, so a drop-in beats the main file. */
const SSH_SETTINGS = [
  ['PermitRootLogin no', 'Nobody can sign in directly as root'],
  ['PasswordAuthentication no', 'Plain password sign-in is off (keyboard-interactive/PAM is a separate setting to check)'],
  ['MaxAuthTries 3', 'A connection is dropped after 3 failed attempts'],
  ['AllowUsers deploy admin', 'Only these two accounts may sign in over SSH'],
  ['PubkeyAuthentication yes', 'Signing in with an SSH key is allowed']
];
const SSH_DROPINS = ['10-hardening.conf', '50-cloud-init.conf', '60-admin.conf', '90-local.conf'];
GEN.sec[2].push(
  sk('SSH hardening', ()=>{ const files = shuffle(SSH_DROPINS).slice(0, 3).sort(), lines = {};
      files.forEach(f=>{ lines[f] = Math.random() < .5 ? ['PasswordAuthentication '+pick(['yes','no'])] : ['MaxAuthTries '+pick([3,4,6])]; });
      if(!files.some(f=>lines[f][0].startsWith('Password')) && Math.random() < .5) lines[files[2]] = ['PasswordAuthentication yes'];
      const main = ['Include /etc/ssh/sshd_config.d/*.conf', 'PermitRootLogin no', 'PasswordAuthentication '+pick(['yes','no'])];
      const right = files.find(f=>lines[f][0].startsWith('PasswordAuthentication')) || 'sshd_config';
      const show = files.map(f=>'== sshd_config.d/'+f+' ==\n'+lines[f].join('\n')).join('\n')+'\n== sshd_config ==\n'+main.join('\n');
      return mcq('sec',2,'An Ubuntu server\'s SSH config:<pre>'+show+'</pre>Which file\'s line decides whether passwords are allowed?', right, files.concat('sshd_config'),
        'sshd keeps the first value it reads. The Include at the top pulls in sshd_config.d/*.conf in name order before the rest of sshd_config, so the first drop-in that sets PasswordAuthentication wins.',
        o=>o === 'sshd_config' ? 'sshd_config is read after the drop-ins its Include line pulls in, so a drop-in\'s value comes first and wins.'
          : !lines[o][0].startsWith('PasswordAuthentication') ? o+' does not set PasswordAuthentication, so it cannot decide it.'
          : o+' sets it too, but it is read after '+right+' (name order), and the first value wins.'); }, {noType:true}),
  sk('SSH hardening', ()=>{ const [l, e] = pick(SSH_SETTINGS); return mcq('sec',2,'What does <code>'+l+'</code> do in sshd_config?', e, SSH_SETTINGS.map(x=>x[1]),
      'Typical hardening: keys instead of passwords, no direct root login, a limited list of allowed users, few attempts per connection.',
      o=>{ const x = SSH_SETTINGS.find(y=>y[1]===o); return x ? 'That is what '+x[0]+' does.' : ''; }); }, {lookup:true, noType:true})
);

/* ---- Cloud Security (path track; opens once Security and Networking foundations are solid) ---- */
const RESP = [
  ['IaaS (a virtual server you rent)', 'Patching the server\'s operating system', 'You (the customer)'],
  ['IaaS (a virtual server you rent)', 'Physical security of the data center', 'The cloud provider'],
  ['IaaS (a virtual server you rent)', 'Patching the hypervisor the servers run on', 'The cloud provider'],
  ['IaaS (a virtual server you rent)', 'Deciding which ports are open in the firewall rules', 'You (the customer)'],
  ['PaaS (a managed database service)', 'Patching the database engine', 'The cloud provider'],
  ['PaaS (a managed database service)', 'Choosing who is allowed to read the data', 'You (the customer)'],
  ['SaaS (a hosted email service)', 'Patching the email application servers', 'The cloud provider'],
  ['SaaS (a hosted email service)', 'Turning on MFA for your users', 'You (the customer)'],
  ['Any service model', 'Classifying and protecting your own data', 'You (the customer)']
];
const RESP_ALL = ['You (the customer)', 'The cloud provider', 'Neither: the service handles it on its own', 'The internet service provider'];
const IAM_TERMS = [
  ['Temporary credentials that an app or server takes on, instead of a stored key', 'Role'],
  ['The account\'s first, all-powerful login: protect it with MFA and don\'t use it day to day', 'Root user'],
  ['A long-lived ID and secret pair used by scripts; avoid it when a role can be used', 'Access key'],
  ['A JSON document that lists Effect, Action and Resource', 'Policy'],
  ['A collection of users who get the same permissions', 'Group']
];
const IAM_ALL = IAM_TERMS.map(t=>t[1]);
const IAM_RESULTS = ['Allowed', 'Denied: an explicit Deny matches', 'Denied: nothing allows it (implicit deny)', 'It depends on the order of the statements'];
const IAM_ACTIONS = ['s3:GetObject', 's3:PutObject', 's3:DeleteObject'];
const iamMatch = (pattern, value)=>pattern === '*' || (pattern.endsWith('*') ? value.startsWith(pattern.slice(0, -1)) : pattern === value);
const LOG_SOURCES = [
  ['Who deleted a storage bucket yesterday (AWS)', 'AWS CloudTrail'],
  ['Which user signed in from a new country (Microsoft cloud)', 'Microsoft Entra sign-in logs'],
  ['Who deleted a virtual machine (Azure)', 'Azure Activity Log'],
  ['Which IP addresses talked to a server, and on which ports (AWS)', 'VPC Flow Logs']
];
const LOG_ALL = LOG_SOURCES.map(l=>l[1]);
const TRAIL_USERS = ['j.lee', 'm.ortiz', 'build-bot', 'a.khan', 's.patel', 'backup-svc'];
const MISCONF = [
  ['A storage bucket with customer files allows public read.', 'Turn on Block Public Access and remove the public policy'],
  ['SSH (port 22) on a web server is open to 0.0.0.0/0.', 'Limit port 22 to an admin range, or use a managed access tool instead'],
  ['Audit logging (CloudTrail) is turned off in one region.', 'Turn on a multi-region trail for the whole organization'],
  ['Database snapshots are shared publicly.', 'Make the snapshots private and find out who shared them'],
  ['An access key is 400 days old and hasn\'t been used in months.', 'Deactivate and then delete the unused key'],
  ['Disks holding customer data are not encrypted.', 'Turn on encryption by default and move the data to encrypted disks']
];
const MISCONF_ALL = MISCONF.map(m=>m[1]);
const SG_RESULTS = ['Yes: a rule allows it from 0.0.0.0/0', 'No: that port is allowed only from a private range', 'No: no inbound rule allows that port', 'Yes: security groups allow all inbound traffic by default'];
const NACL_FACTS = ['Applies to a whole subnet', 'Stateless: return traffic needs its own rule', 'Rules are numbered and the lowest matching number wins', 'Can have explicit deny rules'];
const SG_FACTS = ['Attached to an individual server\'s network interface', 'Stateful: replies to allowed traffic come back automatically', 'Allow rules only, and every rule is considered', 'Can use another security group as a rule\'s source'];
const KEY_STEPS = ['Deactivate the key and issue a new one', 'Check the audit log for everything the key did', 'Remove the key from the code and its history', 'Turn on secret scanning so it can\'t happen again'];
const KEY_ACTS = [
  ['The key works right now and anyone could use it', 'Deactivate the key and issue a new one'],
  ['You need to know whether someone already used the key', 'Check the audit log for everything the key did'],
  ['The key still sits in an old commit in the repository', 'Remove the key from the code and its history'],
  ['You want the next leaked key caught before it is pushed', 'Turn on secret scanning so it can\'t happen again']
];
const ENC_TERMS = [
  ['Encryption keys created and controlled by you in the provider\'s key service, with your own key policy', 'Customer managed key'],
  ['Encrypting data with a data key, then encrypting that data key with a key held in the key service', 'Envelope encryption'],
  ['Replacing key material on a schedule so one key protects less data over time', 'Key rotation'],
  ['Protecting data as it travels over the network', 'Encryption in transit'],
  ['Protecting data stored on disks, databases and backups', 'Encryption at rest']
];
const ENC_ALL = ENC_TERMS.map(t=>t[1]);
/* why-wrong reasons for the cloud lookups */
const RESP_WHY = {'You (the customer)':'For this service model that task sits on the provider\'s side, not yours.',
  'The cloud provider':'For this service model that task sits on your side: the provider does not do it for you.',
  'Neither: the service handles it on its own':'Security tasks never handle themselves: either you or the provider is responsible.',
  'The internet service provider':'The internet service provider only carries traffic and has no part in the cloud shared responsibility model.'};
const IAM_DEF = {Role:'A role gives temporary credentials that an app or server takes on.', 'Root user':'The root user is the account\'s first, all-powerful login.',
  'Access key':'An access key is a long-lived ID and secret pair used by scripts.', Policy:'A policy is the JSON permission document (Effect, Action, Resource).',
  Group:'A group is a set of users who share the same permissions.'};
const LOG_WHY = {'AWS CloudTrail':'CloudTrail records who did what through the AWS API, in AWS.', 'Microsoft Entra sign-in logs':'Entra sign-in logs record sign-ins to Microsoft cloud accounts.',
  'Azure Activity Log':'The Azure Activity Log records who changed resources in Azure.', 'VPC Flow Logs':'VPC Flow Logs record network connections (addresses and ports), not who made changes.'};
const ENC_WHY = {'Customer managed key':'A customer managed key is a key you create and control in the provider\'s key service.',
  'Envelope encryption':'Envelope encryption encrypts data with a data key, then encrypts that data key with a key in the key service.',
  'Key rotation':'Key rotation replaces key material on a schedule.', 'Encryption in transit':'Encryption in transit protects data moving over the network.',
  'Encryption at rest':'Encryption at rest protects stored data on disks, databases and backups.'};
GEN.cloud = {1:[
  sk('Shared responsibility', ()=>{ const [model, task, who] = pick(RESP); return mcq('cloud',1,'<b>'+model+'</b>: who is responsible for <b>'+lc1(task)+'</b>?', who, RESP_ALL,
      'The provider secures the cloud itself (buildings, hardware, the virtualization layer, and more of the stack as you go from IaaS to PaaS to SaaS). You always own your data, your users\' access and your settings.', RESP_WHY); }, {lookup:true, noType:true}),
  sk('IAM & least privilege', ()=>{ const [d, t] = pick(IAM_TERMS); return mcq('cloud',1,'"'+d+'." What is this called in cloud IAM?', t, IAM_ALL,
      'Role = temporary credentials. Root user = the all-powerful first login. Access key = a long-lived secret for scripts. Policy = the JSON permission document. Group = users who share permissions.', IAM_DEF); }, {lookup:true}),
  sk('IAM & least privilege', ()=>{ const res = ['arn:aws:s3:::reports/*', 'arn:aws:s3:::payroll/*', '*'], acts = ['s3:GetObject', 's3:PutObject', 's3:DeleteObject', 's3:Get*', 's3:*'];
      const n = rnd(1,3), stmts = [];
      for(let i=0;i<n;i++) stmts.push({Effect: i===0 ? 'Allow' : pick(['Allow','Deny']), Action: pick(acts), Resource: pick(res)});
      const action = pick(IAM_ACTIONS), resource = 'arn:aws:s3:::'+pick(['reports/q3.pdf', 'payroll/june.csv']);
      const hits = stmts.filter(s=>iamMatch(s.Action, action) && iamMatch(s.Resource, resource));
      const right = hits.some(s=>s.Effect==='Deny') ? IAM_RESULTS[1] : hits.some(s=>s.Effect==='Allow') ? IAM_RESULTS[0] : IAM_RESULTS[2];
      return mcq('cloud',1,'This is the only policy on a user (same account; no bucket policy, SCP or permissions boundary applies):<pre>'+JSON.stringify({Version:'2012-10-17', Statement:stmts}, null, 1)+'</pre>Request: <code>'+action+'</code> on <code>'+resource+'</code>. What happens?', right, IAM_RESULTS,
        'IAM checks every statement: an explicit Deny that matches always wins; otherwise a matching Allow allows it; if nothing matches, the default is deny. Statement order never matters.',
        o=>o === IAM_RESULTS[3] ? 'Statement order never matters in IAM: every statement is checked.'
          : o === IAM_RESULTS[2] ? 'At least one statement matches this request, so it is not an implicit deny.'
          : o === IAM_RESULTS[1] ? 'No Deny statement matches this request.'
          : hits.length ? 'A matching Deny always beats a matching Allow.' : 'No statement matches both '+action+' and '+resource+', so nothing allows it.'); }, {noType:true}),
  sk('Audit logging', ()=>{ const [q, src] = pick(LOG_SOURCES); return mcq('cloud',1,'Which log answers this: <b>'+q+'</b>?', src, LOG_ALL,
      'CloudTrail and the Azure Activity Log record control-plane actions (who changed what). Entra sign-in logs record sign-ins. VPC Flow Logs record network connections, not who made changes.', LOG_WHY); }, {lookup:true, noType:true}),
  sk('Audit logging', ()=>{ const user = pick(TRAIL_USERS), ip = pick(['198.51.100.','203.0.113.'])+rnd(2,250), ev = pick(['DeleteBucket','CreateAccessKey','StopLogging','AttachUserPolicy']);
      const rec = {eventTime:'2026-10-'+pad2(rnd(1,28))+'T'+pad2(rnd(0,23))+':'+pad2(rnd(0,59))+':00Z', eventName:ev, userIdentity:{type:'IAMUser', userName:user}, sourceIPAddress:ip, awsRegion:'us-east-1'};
      /* wrong "who" options come from the record itself, so the answer can't be found by spotting the only familiar name */
      const askWho = Math.random() < .5, others = askWho ? [user, 'IAMUser', ev, 'us-east-1'] : [ip, '10.0.0.'+rnd(2,250), '198.51.100.'+rnd(2,250), '203.0.113.'+rnd(2,250), '192.0.2.'+rnd(2,250)];
      return mcq('cloud',1,'A CloudTrail record:<pre>'+JSON.stringify(rec, null, 1)+'</pre>'+(askWho ? 'Who made this call?' : 'From which IP address was the call made?'), askWho ? user : ip, others,
        'In a CloudTrail record, userIdentity says who made the call, sourceIPAddress where it came from, eventName what they did, and eventTime when.',
        o=>!askWho ? o+' is not in the record: sourceIPAddress is '+ip+'.' : o === 'IAMUser' ? 'IAMUser is the type of identity, not who it was.'
          : o === ev ? 'That is the eventName: what was done, not who did it.' : o === 'us-east-1' ? 'That is the region the call went to, not who made it.' : ''); }),
  sk('Misconfigurations', ()=>{ const [f, fix] = pick(MISCONF); return mcq('cloud',1,'A posture scan reports: "'+f+'" What is the right fix?', fix, MISCONF_ALL,
      'Misconfigurations are among the most common causes of cloud breaches. Posture tools find them; the fix removes the exposure at its source.', o=>{ const m = MISCONF.find(x=>x[1]===o); return m ? 'That fix is for a different finding: '+lc1(m[0]) : ''; }); }, {lookup:true, noType:true}),
  sk('Security groups & NACLs', ()=>{ const port = pick([22, 3389, 443, 3306]), other = pick([80, 8080, 5432].filter(p=>p!==port));
      const kind = pick(['open', 'private', 'none']);
      const rules = [[other===80?'HTTP':'Custom TCP', other, '0.0.0.0/0']];
      if(kind==='open') rules.push(['Custom TCP', port, '0.0.0.0/0']);
      if(kind==='private') rules.push(['Custom TCP', port, '10.'+rnd(0,9)+'.0.0/16']);
      const right = {open:SG_RESULTS[0], private:SG_RESULTS[1], none:SG_RESULTS[2]}[kind];
      return mcq('cloud',1,'A security group\'s inbound rules:'+tableHTML(['Type','Port','Source'], shuffle(rules))+'Does this security group allow inbound traffic from anywhere on the internet to port <code>'+port+'</code>?', right, SG_RESULTS,
        'Security groups deny inbound traffic unless a rule allows it. 0.0.0.0/0 means every IPv4 address; a private range such as 10.x.0.0/16 covers only your own network. (Actually reaching the server also needs a public IP, a route and the network ACL.)',
        o=>o === SG_RESULTS[3] ? 'Security groups deny inbound traffic by default: only rules let it in.'
          : o === SG_RESULTS[2] ? 'There is a rule for port '+port+'.'
          : o === SG_RESULTS[1] ? (kind==='open' ? 'The rule for port '+port+' allows 0.0.0.0/0, not just a private range.' : 'No rule mentions port '+port+' at all.')
          : kind==='private' ? 'The rule for port '+port+' allows only a private range, not 0.0.0.0/0.' : 'No rule mentions port '+port+'; the 0.0.0.0/0 rule is for port '+other+'.'); }),
  sk('Security groups & NACLs', ()=>{ const nacl = Math.random() < .5, right = pick(nacl ? NACL_FACTS : SG_FACTS);
      return mcq('cloud',1,'Which statement is true of an AWS <b>'+(nacl ? 'network ACL' : 'security group')+'</b>?', right, nacl ? SG_FACTS : NACL_FACTS,
        'Security groups: per server, stateful, allow-only, every rule considered. Network ACLs: per subnet, stateless, numbered rules where the lowest match wins, allow and deny.',
        ()=>'That describes a '+(nacl ? 'security group' : 'network ACL')+', not a '+(nacl ? 'network ACL' : 'security group')+'.'); }, {lookup:true})
], 2:[
  sk('Leaked key response', ()=>{ const [s, a] = pick(KEY_ACTS); return mcq('cloud',2,'A cloud access key was pushed to a public repository. "'+s+'." Which step handles that?', a, KEY_STEPS,
      'Order: deactivate and replace the key, check the audit log for what it did, clean it out of the code and history, then add secret scanning.', o=>{ const k = KEY_ACTS.find(x=>x[1]===o); return k ? 'That step is for a different need: '+lc1(k[0])+'.' : ''; }); }, {lookup:true, noType:true}),
  sk('Leaked key response', ()=>{ const i = rnd(0, KEY_STEPS.length-2); return mcq('cloud',2,'After a key leak, what comes right after "'+KEY_STEPS[i]+'"?', KEY_STEPS[i+1], KEY_STEPS.filter((x,k)=>k!==i+1),
      'Contain first (deactivate), then investigate (audit log), then clean up (code and history), then prevent (secret scanning).',
      o=>o === KEY_STEPS[i] ? 'That is the step you just finished.' : 'That is step '+(KEY_STEPS.indexOf(o)+1)+' of 4, and the one you need is step '+(i+2)+'.'); }, {noType:true}),
  sk('Encryption & key management', ()=>{ const [d, t] = pick(ENC_TERMS); return mcq('cloud',2,'"'+d+'." What is this called?', t, ENC_ALL,
      'At rest = stored data; in transit = data on the network (TLS). A customer managed key gives you control over its policy and rotation; envelope encryption wraps data keys with a KMS key.', ENC_WHY); }, {lookup:true, noType:true})
]};

/* ---- Offensive Security: concepts, authorization and defense only (no payloads or tool commands; see
   tests/feature-offsec-safety.js). OWASP categories by name, never by rank number. ---- */
const ROE_RESULTS = ['Yes: in scope and inside the testing window', 'No: the target is out of scope', 'No: the target is explicitly excluded', 'No: outside the testing window'];
const SCOPE_ACTS = [
  ['The client\'s website runs on a marketing agency\'s server', 'Get the hosting agency\'s own written permission before touching its server'],
  ['A system you are testing starts failing in production', 'Stop and call the emergency contact in the rules of engagement'],
  ['You notice a server outside the agreed address ranges', 'Don\'t test it; note it and tell the client contact'],
  ['The client says "just test whatever you can reach"', 'Turn the verbal OK into a signed scope listing exact targets, exclusions and a window'],
  ['You come across files full of customer personal data', 'Stop viewing them, keep only minimal redacted evidence, and follow the data-handling rules']
];
const ENGAGE = [
  ['An automated tool checks 2,000 servers for missing patches every quarter', 'Vulnerability scan'],
  ['Testers have two weeks to prove which weaknesses in one web app can really be exploited', 'Penetration test'],
  ['A small team spends a month trying to reach payroll data while the defenders aren\'t told', 'Red team exercise'],
  ['Attackers and defenders sit together, run a technique, and tune the alert until it fires', 'Purple team exercise'],
  ['Outside researchers are paid for each valid issue they report under a published policy', 'Bug bounty program']
];
const INJ_FIX = [
  ['User input is joined into the text of a SQL query', 'Use parameterized queries'],
  ['A filename typed by the user is pasted into a shell command the server runs', 'Run the program without a shell, pass arguments as a list, and validate the filename'],
  ['Comments are shown on the page exactly as typed, and some run as script in other users\' browsers', 'Encode output for the page context and add a Content Security Policy'],
  ['An error page shows the full database error to every visitor', 'Show a generic error and log the details on the server']
];
const SQL_STYLES = {concat:'Vulnerable: the input is concatenated into the query text', fstring:'Vulnerable: an f-string builds the query from the input', percent:'Vulnerable: %-formatting puts the input into the query text', param:'Safe: the value is passed separately as a parameter'};
const OWASP_CASES = [
  ['Any logged-in user can open /admin/users by typing the address', 'Broken access control'],
  ['Changing the order number in the URL shows another customer\'s order', 'Broken access control'],
  ['The login form allows unlimited guesses and has no MFA', 'Authentication failures'],
  ['Sessions stay valid after the user logs out', 'Authentication failures'],
  ['Sample apps that ship with the web server were never removed from production', 'Security misconfiguration'],
  ['Comments run as script in other users\' browsers because the page shows them exactly as typed', 'Injection'],
  ['Customer card data is sent over plain HTTP', 'Cryptographic failures']
];
const OWASP_ALL = ['Broken access control', 'Authentication failures', 'Security misconfiguration', 'Cryptographic failures', 'Injection'];
const AC_RESULTS = ['Yes: it is the user\'s own invoice', 'Yes: support admins may view any invoice', 'No: it belongs to another customer', 'Yes: the user is logged in, so any invoice is allowed'];
const PW_DEF = [
  ['Password hashes were stolen and are being guessed offline at full speed', 'Store passwords with a salted, slow hash such as bcrypt or Argon2'],
  ['A user gets 14 MFA push prompts at 2 a.m. and finally taps Approve', 'Turn on number matching and alert on bursts of denied prompts'],
  ['Hundreds of wrong passwords hit one account within a minute', 'Rate-limit sign-ins to that account and alert on the burst'],
  ['Several users\' passwords appear in a public breach list', 'Block breached passwords and make those users reset'],
  ['Users change passwords every 90 days as Spring1, Summer1, Fall1', 'Drop forced rotation; require long passphrases and breached-password checks']
];
const CRACK_TIME = ['Under a minute', 'Under a day', 'Under a year', 'A year or more'];
/* a duration in words, for explanations */
const ago = t=>{ const u = [[31536000,'year'],[86400,'day'],[3600,'hour'],[60,'minute'],[1,'second']].find(([d])=>t >= d) || [1,'second'];
  const v = t / u[0], r = v >= 1e6 ? v.toExponential(1).replace('e+', ' × 10^') : v >= 10 ? Math.round(v).toLocaleString('en-US') : v.toFixed(1); return r+' '+u[1]+(r === '1.0' ? '' : 's'); };
const TACTICS = [
  ['Researching employees on professional networking sites before an attack', 'Reconnaissance'],
  ['A malicious attachment arrives in a user\'s inbox', 'Initial Access'],
  ['Creating a new local account to keep access later', 'Persistence'],
  ['Listing domain users and groups to find the admins', 'Discovery'],
  ['Copying password hashes out of a computer\'s memory', 'Credential Access'],
  ['Moving from one server to the next with Remote Desktop and stolen admin credentials', 'Lateral Movement'],
  ['Gathering files of interest into one folder before taking them', 'Collection'],
  ['Malware checking in with an outside server every 5 minutes for instructions', 'Command and Control'],
  ['Uploading stolen files to an attacker\'s cloud storage account', 'Exfiltration'],
  ['Encrypting files on every server and leaving a ransom note', 'Impact']
];
/* ATT&CK v19 (April 2026) split Defense Evasion into Stealth and Defense Impairment; those tactics are left out of the
   options here so no question depends on which version a learner studied */
const TACTIC_ALL = ['Reconnaissance', 'Resource Development', 'Initial Access', 'Execution', 'Persistence', 'Privilege Escalation', 'Credential Access', 'Discovery', 'Lateral Movement', 'Collection', 'Command and Control', 'Exfiltration', 'Impact'];
const KILL = ['Reconnaissance', 'Weaponization', 'Delivery', 'Exploitation', 'Installation', 'Command and Control', 'Actions on Objectives'];
/* why-wrong reasons for the offensive security lookups (definitions only; no attack steps) */
const ENGAGE_DEF = {'Vulnerability scan':'A vulnerability scan is automated and broad: it lists likely weaknesses without proving them.',
  'Penetration test':'A penetration test is scoped and time-boxed, and proves which weaknesses can really be exploited.',
  'Red team exercise':'A red team exercise pursues one goal over time while the defenders are not told, so it tests detection too.',
  'Purple team exercise':'A purple team exercise has attackers and defenders working together to tune detections.',
  'Bug bounty program':'A bug bounty pays outside researchers for each valid issue reported under a published policy.'};
const SQL_STYLE_SAYS = {concat:'concatenation (+)', fstring:'an f-string', percent:'%-formatting'};
const OWASP_DEF = {'Broken access control':'Broken access control means the server does not check what this user may reach.',
  'Authentication failures':'Authentication failures are weak sign-in and session handling.',
  'Security misconfiguration':'Security misconfiguration is unsafe settings or leftover defaults.',
  'Cryptographic failures':'Cryptographic failures leave data unprotected, for example sent unencrypted.',
  Injection:'Injection is input treated as code, such as SQL or script.'};
const TACTIC_DEF = {Reconnaissance:'Reconnaissance is gathering information before any access.', 'Resource Development':'Resource Development is setting up infrastructure or tools before the attack.',
  'Initial Access':'Initial Access is getting the first foothold inside.', Execution:'Execution is running the attacker\'s code on a system.',
  Persistence:'Persistence is keeping access across reboots and password changes.', 'Privilege Escalation':'Privilege Escalation is gaining higher permissions, such as admin rights.',
  'Credential Access':'Credential Access is stealing passwords, hashes or tokens.', Discovery:'Discovery is looking around once inside: users, groups and hosts.',
  'Lateral Movement':'Lateral Movement is moving from one system to another.', Collection:'Collection is gathering the data of interest before taking it.',
  'Command and Control':'Command and Control is the channel the attacker uses to send instructions to malware.', Exfiltration:'Exfiltration is moving stolen data out of the network.',
  Impact:'Impact is disrupting or destroying, such as encrypting files for ransom.'};
const REPORT_PARTS = [
  ['A one-page overview of the results for leadership, with no jargon', 'Executive summary'],
  ['Which hosts were tested, when, how, and what was off-limits', 'Scope and methodology'],
  ['The request and response that prove the issue, with customer data redacted', 'Evidence'],
  ['What the issue would let an attacker do to the business', 'Business impact'],
  ['The specific change that fixes the issue', 'Remediation'],
  ['Confirming the fix works after the client deploys it', 'Retest']
];
GEN.offsec = {1:[
  sk('Scoping & authorization', ()=>{ const third = rnd(0,8), excl = rnd(2,60), start = pick([20,21,22]), end = pick([5,6,7]);
      const kind = pick(['ok','out','excl','time']), inside = ()=>pick([...Array(24-start).keys()].map(h=>h+start).concat([...Array(end).keys()]));
      const ip = kind==='excl' ? '10.20.'+third+'.'+excl : kind==='out' ? '10.20.'+(third+1)+'.'+rnd(2,250) : '10.20.'+third+'.'+rnd(61,250);
      const hour = kind==='time' ? rnd(end, start-1) : inside();
      const roe = 'In scope:  10.20.'+third+'.0/24\nExcluded:  10.20.'+third+'.'+excl+' (production database)\nWindow:    '+pad2(start)+':00-'+pad2(end)+':00 UTC, every night';
      return mcq('offsec',1,'From the rules of engagement:<pre>'+roe+'</pre>May you test <code>'+ip+'</code> at <code>'+pad2(hour)+':30 UTC</code>?', ROE_RESULTS[{ok:0, out:1, excl:2, time:3}[kind]], ROE_RESULTS,
        'Check in order: is the target explicitly excluded, is it inside the scoped range, is it inside the window? A /24 covers only the last number (0 to 255) of that one range. When in doubt, stop and ask in writing.',
        o=>{ const win = pad2(start)+':00-'+pad2(end)+':00';
          if(o === ROE_RESULTS[0]) return {out:ip+' is outside the scoped range 10.20.'+third+'.0/24.', excl:ip+' is on the excluded list.', time:pad2(hour)+':30 UTC is outside the '+win+' window.'}[kind] || '';
          if(o === ROE_RESULTS[1]) return ip+' is inside 10.20.'+third+'.0/24, so it is in scope.';
          if(o === ROE_RESULTS[2]) return 'Only 10.20.'+third+'.'+excl+' is excluded, and the target is '+ip+'.';
          return pad2(hour)+':30 UTC is inside the '+win+' window.'; }); }, {noType:true}),
  sk('Scoping & authorization', ()=>{ const [s, a] = pick(SCOPE_ACTS); return mcq('offsec',1,'During a penetration test: <b>'+s+'</b>. What is the right move?', a, SCOPE_ACTS.map(x=>x[1]),
      'Authorization and scope come first: only test what the owner has approved in writing, stop when something breaks, and handle sensitive data minimally.', o=>{ const x = SCOPE_ACTS.find(y=>y[1]===o); return x ? 'That move is for a different situation: '+lc1(x[0])+'.' : ''; }); }, {lookup:true, noType:true}),
  sk('Engagement types', ()=>{ const [d, t] = pick(ENGAGE); return mcq('offsec',1,'"'+d+'." What kind of assessment is this?', t, ENGAGE.map(x=>x[1]),
      'Scan = automated and broad. Pentest = scoped, time-boxed, proves what can be exploited. Red team = goal-based adversary emulation that also tests detection. Purple team = attack and defense together. Bug bounty = paid outside reports under a policy.', ENGAGE_DEF); }, {lookup:true, noType:true}),
  sk('Injection', ()=>{ const [t, c] = pick([['users','name'], ['orders','id'], ['tickets','email']]), style = pick(Object.keys(SQL_STYLES));
      const base = 'SELECT * FROM '+t+' WHERE '+c+' = ';
      const code = {concat:'cur.execute("'+base+'\'" + '+c+' + "\'")', fstring:'cur.execute(f"'+base+'\'{'+c+'}\'")', percent:'cur.execute("'+base+'\'%s\'" % '+c+')',
        param:'cur.execute("'+base+pick(['%s','?'])+'", ('+c+',))'}[style];
      return mcq('offsec',1,'<code>'+c+'</code> comes from a web form. Is this Python database call safe from SQL injection?<pre>'+code+'</pre>', SQL_STYLES[style], Object.values(SQL_STYLES),
        'Only a parameter keeps the input as data: the query text and the value travel separately. Concatenation, f-strings and %-formatting all paste the input into the SQL before the database sees it.',
        o=>style === 'param' ? 'Here the value is passed separately as a parameter, so the input never becomes part of the query text.'
          : o === SQL_STYLES.param ? 'The input is pasted into the query text before the database sees it, so it is not a parameter.'
          : 'It is vulnerable, but this line uses '+SQL_STYLE_SAYS[style]+'.'); }, {noType:true}),
  sk('Injection', ()=>{ const [s, f] = pick(INJ_FIX); return mcq('offsec',1,'<b>'+s+'</b>. What is the right fix?', f, INJ_FIX.map(x=>x[1]),
      'Injection is input treated as code. Keep data separate: parameters for SQL, no shell for commands, output encoding for pages. And never show raw errors to visitors.', o=>{ const x = INJ_FIX.find(y=>y[1]===o); return x ? 'That fix is for a different problem: '+lc1(x[0])+'.' : ''; }); }, {lookup:true, noType:true}),
  sk('Access control failures', ()=>{ const name = pick(['alice','omar','mei','dev']), uid = rnd(10,40), role = pick(['customer','customer','support admin']);
      const own = role==='customer' && Math.random() < .5, owner = own ? uid : uid + rnd(1,30), inv = rnd(1000,1999);
      const right = role==='support admin' ? AC_RESULTS[1] : own ? AC_RESULTS[0] : AC_RESULTS[2];
      return mcq('offsec',1,'Policy: customers may see only their own invoices; support admins may see any invoice.<pre>user='+name+' (id '+uid+', role '+role+')  GET /api/invoices/'+inv+'  owner='+owner+'</pre>Should the server return this invoice?', right, AC_RESULTS,
        'Being logged in isn\'t enough: the server must check the role or the ownership of the record on every request. Returning someone else\'s invoice is broken access control (an IDOR).',
        o=>o === AC_RESULTS[0] ? 'The invoice owner is '+owner+' and the user is '+uid+', so it is not their own.'
          : o === AC_RESULTS[1] ? 'The user\'s role is customer, not support admin.'
          : o === AC_RESULTS[2] ? (role === 'support admin' ? 'Support admins may see any invoice, whoever owns it.' : 'The owner id '+owner+' matches the user\'s id '+uid+'.')
          : 'Being logged in is not enough: the server must check the role or who owns the record.'); }, {noType:true}),
  sk('Access control failures', ()=>{ const [s, c] = pick(OWASP_CASES); return mcq('offsec',1,'Which OWASP Top 10 category fits? <b>'+s+'</b>', c, OWASP_ALL,
      'Broken access control = the server doesn\'t check what this user may reach. Authentication failures = weak login and session handling. Security misconfiguration = unsafe settings. Cryptographic failures = data not properly protected, such as sent unencrypted.', OWASP_DEF); }, {lookup:true, noType:true})
], 2:[
  sk('Password attacks & detection', ()=>{ const [s, d] = pick(PW_DEF); return mcq('offsec',2,'<b>'+s+'</b>. What is the best defense or detection?', d, PW_DEF.map(x=>x[1]),
      'Online attacks are stopped by MFA, lockouts and monitoring; offline attacks only by strong, slow, salted hashing. Length and breached-password checks beat forced rotation.', o=>{ const x = PW_DEF.find(y=>y[1]===o); return x ? 'That defense is for a different problem: '+lc1(x[0])+'.' : ''; }); }, {lookup:true, noType:true}),
  sk('Password attacks & detection', ()=>{ const [cs, set] = pick([[26,'lowercase letters only'], [62,'upper- and lowercase letters and digits']]), len = pick([6,8,10,12,14]);
      const [rate, hash] = pick([[1e10,'a fast, unsalted hash (10,000,000,000 guesses a second)'], [1e4,'bcrypt (10,000 guesses a second)']]);
      const secs = Math.pow(cs, len) / rate, right = CRACK_TIME[secs < 60 ? 0 : secs < 86400 ? 1 : secs < 31536000 ? 2 : 3];
      return mcq('offsec',2,'A password hash leaks. It was made with '+hash+'. The password is '+len+' characters of '+set+', chosen at random. About how long would it take to try every possible password?', right, CRACK_TIME,
        'Possible passwords = '+cs+' characters to the power of '+len+' = '+Math.pow(cs, len).toExponential(1).replace('e+', ' × 10^')+'. At '+rate.toLocaleString('en-US')+' guesses a second that is about '+ago(secs)+'. Each extra character multiplies the work by '+cs+', and a slow hash like bcrypt cuts the guessing rate by about a million.', o=>'Trying them all takes about '+ago(secs)+', which is not '+o.toLowerCase()+'.'); }, {noType:true}),
  sk('MITRE ATT&CK & kill chain', ()=>{ const [a, t] = pick(TACTICS); return mcq('offsec',2,'Which MITRE ATT&CK tactic (the attacker\'s goal) fits this? <b>'+a+'</b>', t, TACTIC_ALL,
      'Tactics are the why. Reconnaissance happens before access; Discovery is looking around once inside. Others: Initial Access, Persistence, Credential Access, Lateral Movement, Collection, Command and Control, Exfiltration, Impact. Techniques are the how.', TACTIC_DEF); }, {lookup:true}),
  sk('MITRE ATT&CK & kill chain', ()=>{ const i = rnd(0, KILL.length-2); return mcq('offsec',2,'In the Cyber Kill Chain, what comes right after "'+KILL[i]+'"?', KILL[i+1], KILL.filter((x,k)=>k!==i),
      'Reconnaissance, Weaponization, Delivery, Exploitation, Installation, Command and Control, Actions on Objectives. Breaking any link stops the attack.', o=>o+' is stage '+(KILL.indexOf(o)+1)+' of 7, and the stage after '+KILL[i]+' is stage '+(i+2)+'.'); }),
  sk('Findings report', ()=>{ const scores = shuffle([5.3, 6.5, 7.2, 7.5, 8.1, 8.8, 9.1, 9.8]).slice(0, 4);
      const rows = scores.map((c, i)=>({id:'F-0'+(i+1), c, net:Math.random() < .5, kev:Math.random() < .3}));
      const first = rows.slice().sort((a,b)=>(b.kev - a.kev) || (b.net - a.net) || (b.c - a.c))[0].id;
      return mcq('offsec',2,'Team rule: anything in CISA\'s Known Exploited Vulnerabilities (KEV) catalog first, then internet-facing, then higher CVSS.'+
        tableHTML(['Finding','CVSS','Internet-facing','In KEV'], rows.map(r=>[r.id, r.c.toFixed(1), r.net ? 'Yes' : 'No', r.kev ? 'Yes' : 'No']))+'Which finding gets fixed first?', first, rows.map(r=>r.id),
        'CVSS measures technical severity. Exposure and active exploitation (KEV) decide what is most likely to hurt you first, so a lower score can outrank a higher one.',
        o=>{ const r = rows.find(x=>x.id===o), f = rows.find(x=>x.id===first); if(!r || !f) return '';
          return f.kev && !r.kev ? o+' is not in KEV, and '+first+' is.' : f.net && !r.net ? o+' is not internet-facing, and '+first+' is (both have the same KEV status).'
            : o+' has a lower CVSS ('+r.c.toFixed(1)+') than '+first+' ('+f.c.toFixed(1)+'), and they tie on KEV and exposure.'; }); }),
  sk('Findings report', ()=>{ const [c, p] = pick(REPORT_PARTS); return mcq('offsec',2,'Which part of a penetration test report holds this? <b>'+c+'</b>', p, REPORT_PARTS.map(x=>x[1]),
      'Executive summary for leaders, scope and methodology for context, then per finding: evidence, business impact, remediation and retest status.', o=>{ const x = REPORT_PARTS.find(y=>y[1]===o); return x ? 'That part holds '+lc1(x[0])+'.' : ''; }); }, {lookup:true, noType:true})
]};

/* SQL generators use a fresh random tickets table every time */
function randTickets(){
  const n = rnd(5,8), rows = [];
  for(let i=0;i<n;i++) rows.push([201+i, pick(['high','medium','low']), pick(['open','closed','in_progress']), pick([1,2,3,null])]);
  return rows;
}
function miniTable(rows){ return tableHTML(['id','priority','status','assigned_to'], rows); }
/* Dec 8 (Alei): an explanation names the rows behind a count, so the count can be checked against the table */
function rowsWord(n){ return n===1 ? '1 row' : n+' rows'; }
function ticketIds(rows){ return (rows.length===1 ? 'ticket ' : 'tickets ')+rows.map(r=>r[0]).join(', '); }
/* status → its ticket ids, in the order the statuses first appear in the table */
function statusGroups(rows){ const g = {}; rows.forEach(r=>(g[r[2]] = g[r[2]] || []).push(r[0])); return g; }
function groupsText(g){ return Object.entries(g).map(([s,ids])=>s+' → '+(ids.length===1?'ticket ':'tickets ')+ids.join(', ')+' = '+ids.length).join('; '); }
const ONE_TICKET = '<p class="ps">Each row is one ticket.</p>';
function countWrongs(right, n){ return Array.from({length:n+2},(_,i)=>i).filter(x=>x!==right); }
GEN.sql[1].push(
  sk('Filtering', ()=>{ const rows = randTickets(), col = pick([1,2]), val = rows[rnd(0,rows.length-1)][col], name = col===1?'priority':'status', c = rows.filter(r=>r[col]===val).length;
      return mcq('sql',1,'Using this tickets table:'+miniTable(rows)+'How many rows does <code>SELECT * FROM tickets WHERE '+name+' = \''+val+'\';</code> return?', c, countWrongs(c, rows.length), rowsWord(c)+' '+(c===1?'has':'have')+' '+name+' = \''+val+'\': '+ticketIds(rows.filter(r=>r[col]===val))+'.',
        o=>+o === rows.length ? 'That is every row in the table, but WHERE keeps only the rows with '+name+' = \''+val+'\'.'
          : +o > c ? 'That is more than match: only '+c+' rows have '+name+' = \''+val+'\'.' : 'That misses some: '+c+' rows have '+name+' = \''+val+'\'.'); }),
  sk('Filtering', ()=>{ const rows = randTickets(), c = rows.filter(r=>r[3]===null).length;
      return mcq('sql',1,'Using this tickets table:'+miniTable(rows)+'How many rows does <code>SELECT * FROM tickets WHERE assigned_to IS NULL;</code> return?', c, countWrongs(c, rows.length), c ? rowsWord(c)+' '+(c===1?'has':'have')+' no assignee (NULL): '+ticketIds(rows.filter(r=>r[3]===null))+'.' : 'No ticket here has a NULL assignee, so 0 rows.',
        o=>+o === rows.length ? 'That is every row, but IS NULL keeps only the rows with no assignee.'
          : +o > c ? 'That is more than match: only '+c+' rows have no assignee.' : 'That misses some: '+c+' rows have no assignee (NULL).'); }),
  sk('Grouping', ()=>{ const rows = randTickets(), c = new Set(rows.map(r=>r[2])).size;
      return mcq('sql',1,'Using this tickets table:'+miniTable(rows)+ONE_TICKET+'How many rows does <code>SELECT status, COUNT(*) FROM tickets GROUP BY status;</code> return?', c, [1,2,3,4,rows.length],
        'GROUP BY makes one row per different status, and COUNT(*) counts the tickets in each: '+groupsText(statusGroups(rows))+'. That is '+rowsWord(c)+'.',
        o=>+o === rows.length ? 'That is one row per ticket, but GROUP BY makes one row per different status.' : 'GROUP BY makes one row per different status, and this table has '+c+'.'); }),
  sk('Sorting & limiting', ()=>{ const rows = randTickets(), want = pick(['high','low']), f = rows.filter(r=>r[1]===want);
      if(!f.length) return null; const top = Math.max(...f.map(r=>r[0]));
      return mcq('sql',1,'Using this tickets table:'+miniTable(rows)+'What id does <code>SELECT id FROM tickets WHERE priority = \''+want+'\' ORDER BY id DESC LIMIT 1;</code> return?', top, rows.map(r=>r[0]), 'Filter to '+want+' priority ('+ticketIds(f)+'), sort the ids from biggest to smallest, take the first: '+top+'.',
        o=>{ const r = rows.find(x=>String(x[0])===String(o)); if(!r) return '';
          return r[1] !== want ? 'Ticket '+o+' has priority '+r[1]+', so the WHERE drops it.' : 'Ticket '+o+' is '+want+' too, but '+top+' is bigger, and DESC puts the biggest first.'; }); })
);
GEN.sql[2].push(
  sk('Joins', ()=>{ const rows = randTickets(), left = Math.random()<.5, c = left ? rows.length : rows.filter(r=>r[3]!==null).length;
      return mcq('sql',2,'Using this tickets table (every assigned_to value exists in users):'+miniTable(rows)+'How many rows does <code>SELECT * FROM tickets '+(left?'LEFT ':'')+'JOIN users ON tickets.assigned_to = users.id;</code> return?', c, countWrongs(c, rows.length),
        (()=>{ const none = rows.filter(r=>r[3]===null), un = none.length ? ' ('+ticketIds(none)+(none.length===1?' has':' have')+' no assignee)' : ' (every ticket here has an assignee)';
          return (left ? 'LEFT JOIN keeps every ticket, even unassigned ones' : 'An inner JOIN drops tickets with no assignee')+un+': '+rowsWord(c)+'.'; })(),
        o=>{ const assigned = rows.filter(r=>r[3]!==null).length;
          if(!left && +o === rows.length) return 'That counts every ticket, but an inner JOIN drops the ones with no assignee.';
          if(left && +o === assigned) return 'That drops the unassigned tickets, but LEFT JOIN keeps them.';
          return left ? 'LEFT JOIN keeps all '+rows.length+' tickets, one row each here.' : 'Only the '+c+' tickets with an assignee find a matching user.'; }); }),
  sk('Grouping', ()=>{ const rows = randTickets(), groups = statusGroups(rows), counts = {}; Object.entries(groups).forEach(([k,ids])=>counts[k]=ids.length);
      const c = Object.values(counts).filter(v=>v>1).length;
      return mcq('sql',2,'Using this tickets table:'+miniTable(rows)+ONE_TICKET+'How many rows does <code>SELECT status, COUNT(*) FROM tickets GROUP BY status HAVING COUNT(*) &gt; 1;</code> return?', c, [0,1,2,3,4],
        'COUNT(*) counts the tickets (table rows) in each status group: '+groupsText(groups)+'. HAVING COUNT(*) &gt; 1 keeps the groups with more than 1 ticket: '+rowsWord(c)+'.',
        o=>+o === Object.keys(counts).length ? 'That counts every status, but HAVING keeps only those with more than 1 ticket.' : 'HAVING keeps the statuses with more than 1 ticket, and there are '+c+'.'); })
);
/* ---- Randomized Terminal tasks, grouped by skill. Each returns [task, accepted patterns, model answer, hint, level]. ---- */
const reEsc = s=>s.replace(/[.*+?^${}()|[\]\\\/]/g,'\\$&');
const R_ = s=>new RegExp('^'+s+'$');
/* a word in any letter case, as character classes (no /i: that would also accept the wrong case of a flag, like -I) */
const anyCase = w=>w.replace(/[a-z]/gi, c=>'['+c.toLowerCase()+c.toUpperCase()+']');
/* grep flags that still print the matching lines: line numbers, whole words, ignore case (never -v, -c, -l, -q, -o) */
const GREP_OK = '(-[nwi]{1,3} )?';
const SVCS = ['nginx','apache2','ssh','cron','mysql','docker'];
const DIRS = ['logs','backups','reports','scripts','archive'];
const UNAMES = ['deploy','www-data','appuser','alei'];
const LOGF = ['app.log','access.log','error.log'];
const TGEN = [
 {sk:'Reading & identifying', lv:1, f:()=>{ const f = pick(FILES); return ['Print the contents of '+f+'.', [R_('(cat|less|more) '+reEsc(f))], 'cat '+f, 'The command that sounds like an animal.', 1]; }},
 {sk:'Reading & identifying', lv:1, f:()=>{ const f = pick(FILES); return ['Count how many lines are in '+f+'.', [R_('wc -l '+reEsc(f)), R_('cat '+reEsc(f)+' \\| wc -l')], 'wc -l '+f, 'wc = word count; -l counts lines.', 1]; }},
 {sk:'Reading & identifying', lv:1, f:()=>{ const f = pick(FILES), n = rnd(3,50); return ['Show the last '+n+' lines of '+f+'.', [R_('tail -n ?'+n+' '+reEsc(f)), R_('tail -'+n+' '+reEsc(f))], 'tail -n '+n+' '+f, 'tail, with -n and a number.', 1]; }},
 {sk:'Reading & identifying', lv:1, f:()=>{ const f = pick(FILES), n = rnd(3,50); return ['Show the first '+n+' lines of '+f+'.', [R_('head -n ?'+n+' '+reEsc(f)), R_('head -'+n+' '+reEsc(f))], 'head -n '+n+' '+f, 'head, with -n and a number.', 1]; }},
 {sk:'Files & names', lv:1, f:()=>{ const d = pick(DIRS)+rnd(1,9); return ['Make a new folder named '+d+'.', [R_('mkdir '+reEsc(d)+'/?')], 'mkdir '+d, '"make directory"', 1]; }},
 {sk:'Files & names', lv:1, f:()=>{ const f = pick(FILES), d = pick(DIRS); return ['Copy '+f+' into the folder '+d+'.', [R_('cp '+reEsc(f)+' '+reEsc(d)+'/?')], 'cp '+f+' '+d+'/', 'cp SOURCE DESTINATION', 1]; }},
 {sk:'Files & names', lv:1, f:()=>{ const f = pick(FILES), g = 'old_'+f; return ['Rename '+f+' to '+g+'.', [R_('mv '+reEsc(f)+' '+reEsc(g))], 'mv '+f+' '+g, 'Renaming is moving: mv OLD NEW', 1]; }},
 {sk:'Filtering text', lv:1, f:()=>{ const f = pick(FILES), w = pick(WORDS); return ['Show every line containing the word '+w+' in '+f+'.', [R_('grep '+GREP_OK+w+' '+reEsc(f)), R_('cat '+reEsc(f)+' \\| grep '+GREP_OK+w)], 'grep "'+w+'" '+f, 'grep PATTERN FILE', 1]; }},
 {sk:'Finding', lv:1, f:()=>{ const f = pick(FILES); return ['Find every file named '+f+', starting from your home folder.', [R_('find (~|\\$HOME)/? -name '+reEsc(f))], 'find ~ -name "'+f+'"', 'find WHERE -name NAME', 1]; }},
 {sk:'Users, processes & privilege', lv:1, f:()=>{ const s = pick(['deploy','backup','cleanup','report'])+'.sh'; return ['Make '+s+' executable.', [R_('chmod (\\+x|u\\+x|a\\+x|7[0-7][0-7]) '+reEsc(s))], 'chmod +x '+s, 'chmod plus x', 1]; }},
 {sk:'Users, processes & privilege', lv:2, f:()=>{ const u = pick(UNAMES), p = pick(['/var/www','/opt/app','/srv/data']); return ['Make '+u+' the owner and group of '+p+' and everything inside it.', [R_('(sudo )?chown -R '+reEsc(u)+':'+reEsc(u)+' '+reEsc(p)+'/?')], 'sudo chown -R '+u+':'+u+' '+p, 'chown -R USER:GROUP PATH', 2]; }},
 {sk:'Networking', lv:1, f:()=>{ const h = pick(['google.com','10.0.0.'+rnd(1,254),'db01.internal']), n = rnd(2,9); return ['Ping '+h+' exactly '+n+' times.', [R_('ping -c ?'+n+' '+reEsc(h))], 'ping -c '+n+' '+h, 'On Linux, -c sets the count.', 1]; }},
 {sk:'Networking', lv:2, f:()=>{ const u = pick(UNAMES), ip = '10.'+rnd(0,255)+'.'+rnd(0,255)+'.'+rnd(1,254); return ['Connect to '+ip+' as the user '+u+' over SSH.', [R_('ssh '+reEsc(u)+'@'+reEsc(ip)), R_('ssh -l '+reEsc(u)+' '+reEsc(ip))], 'ssh '+u+'@'+ip, 'ssh USER@HOST', 2]; }},
 {sk:'Admin', lv:2, f:()=>{ const s = pick(SVCS), a = pick(['restart','stop','start','status']); return [{restart:'Restart',stop:'Stop',start:'Start',status:'Check the status of'}[a]+' the '+s+' service.', [R_('(sudo )?systemctl '+a+' '+reEsc(s)+'(\\.service)?')], (a==='status'?'':'sudo ')+'systemctl '+a+' '+s, 'systemctl ACTION SERVICE', 2]; }},
 {sk:'Admin', lv:2, f:()=>{ const s = pick(SVCS); return ['Make the '+s+' service start automatically at boot.', [R_('(sudo )?systemctl enable (--now )?'+reEsc(s)+'(\\.service)?')], 'sudo systemctl enable '+s, 'systemctl enable SERVICE', 2]; }},
 {sk:'Admin', lv:2, f:()=>{ const s = pick(SVCS); return ['Show the systemd log for the '+s+' service.', [R_('(sudo )?journalctl -u '+reEsc(s)+'(\\.service)?')], 'journalctl -u '+s, 'journalctl, with -u for "unit"', 2]; }},
 {sk:'Filtering text', lv:2, f:()=>{ const f = pick(LOGF), w = pick(['ERROR','timeout','denied']); return ['Follow '+f+' live and show only lines containing '+w+'.', [R_('tail -f '+reEsc(f)+' \\| grep (-[nw]{1,2} )?'+w), R_('tail -f '+reEsc(f)+' \\| grep -[nw]*i[nwi]* '+anyCase(w))], 'tail -f '+f+' | grep '+w, 'tail -f, piped into grep', 2]; }},
 {sk:'Admin', lv:2, f:()=>{ const f = pick(LOGF); return ['Empty '+f+' without deleting the file.', [R_('(sudo )?truncate -s ?0 '+reEsc(f)), R_(':? ?> ?'+reEsc(f))], 'truncate -s 0 '+f, 'truncate the file to size 0', 2]; }},
 {sk:'Admin', lv:2, f:()=>{ const p = pick(['/var/log','/home','/opt','/srv']); return ['Show the size of each item inside '+p+', human-readable.', [R_('(sudo )?du -(sh|hs) '+reEsc(p)+'/\\*( \\| sort -h)?'), R_('(sudo )?du -h (--max-depth=1|-d ?1) '+reEsc(p)+'/?( \\| sort -h)?')], 'du -sh '+p+'/*', 'du with -s (summary) and -h (human)', 2]; }},
 {sk:'Archives', lv:2, f:()=>{ const d = pick(DIRS); return ['Compress the folder '+d+' into '+d+'.tar.gz.', [R_('tar -?(czf|zcf|czvf|cvzf|zcvf) '+reEsc(d)+'\\.tar\\.gz '+reEsc(d)+'/?')], 'tar -czf '+d+'.tar.gz '+d+'/', 'tar with c (create), z (gzip), f (file name)', 2]; }},
 {sk:'Admin', lv:2, f:()=>{ const m = rnd(0,59), h = rnd(0,23), dw = Math.random()<.5 ? null : rnd(0,6);
     return ['Type just the 5 cron time fields for a job that runs at '+pad2(h)+':'+pad2(m)+(dw===null?' every day':' every '+DAYS[dw])+'.', [R_(m+' '+h+' \\* \\* '+(dw===null?'\\*':'('+dw+(dw===0?'|7':'')+')'))], m+' '+h+' * * '+(dw===null?'*':dw), 'Order: minute hour day-of-month month weekday. Sunday = 0.', 2]; }}
];

/* ---- More Terminal tasks (2026-10-27): every command family in the Linux deck and lessons, grouped by the deck's topics.
   tg(skill, level, () => [task, accepted patterns, model answer, hint]). Answers are checked after termNorm(): quotes removed and spaces collapsed, but a quote that merges words
   (a quoted command name like 'ls -la', or a quoted group of flags) never matches. Accept only flags that keep the
   task's meaning (GREP_OK, never a blanket (-\w+ )?). ---- */
/* A 5th item, if given, is output shown above the prompt (lines of a previous command and its result):
   used by "read the output" and "fix the command" tasks. */
const tg = (sk, lv, f)=>TGEN.push({sk, lv, f:()=>{ const t = f(), out = Array.isArray(t[4]) ? t.splice(4, 1)[0] : null; t.push(lv); if(out) t.out = out; return t; }});
const BIN = ['data.bin','dump.raw','blob.dat','firmware.img'];
const SPACED = ['my notes.txt','q3 report.md','old backup.log','spaces in this filename'];
const FOLDERS = ['inhere','projects','site','logs','scripts'];
const EXT = ['log','conf','sh','txt','csv'];
const PROGS = ['python3','nginx','git','ssh','tar','curl'];
const fileArg = f=>'(\\./)?'+reEsc(f);

/* Files & names */
tg('Files & names', 1, ()=>{ const f = pick(FILES); return ['Create an empty file named '+f+'.', [R_('touch '+fileArg(f)), R_('> ?'+fileArg(f))], 'touch '+f, 'The command that "touches" a file into existence.']; });
tg('Files & names', 1, ()=>{ const f = pick(FILES); return ['Delete the file '+f+'.', [R_('rm (-[fiv]+ )?'+fileArg(f))], 'rm '+f, 'rm = remove. There is no recycle bin.']; });
tg('Files & names', 1, ()=>{ const d = pick(FOLDERS); return ['Delete the folder '+d+' and everything inside it.', [R_('rm -(r|rf|fr|R|Rf|fR|rv|vr) '+fileArg(d)+'/?')], 'rm -r '+d, 'rm needs -r (recursive) for folders.']; });
tg('Files & names', 1, ()=>{ const d = pick(FOLDERS); return ['Copy the whole folder '+d+' to '+d+'_backup.', [R_('cp -(r|R|a|rv|vr) '+fileArg(d)+'/? '+reEsc(d)+'_backup/?')], 'cp -r '+d+' '+d+'_backup', 'cp copies folders only with -r.']; });
tg('Files & names', 1, ()=>{ const n = pad2(rnd(0,9)); return ['Print the file named -file'+n+' (its name starts with a dash).', [R_('cat (\\./-file'+n+'|-- -file'+n+')')], 'cat ./-file'+n, 'Put ./ in front so cat doesn\'t read the dash as an option.']; });
tg('Files & names', 1, ()=>{ const f = pick(SPACED); return ['Print the file named "'+f+'" (the name has spaces).', [R_('cat '+fileArg(f)), R_('cat '+fileArg(f.replace(/ /g,'\\ ')))], 'cat "'+f+'"', 'Wrap the name in quotes, or put a backslash before each space.']; });
tg('Files & names', 1, ()=>['Print the file whose name is just a dash ( - ).', [R_('cat \\./-'), R_('cat < ?-')], 'cat ./-', 'A bare - means "read the keyboard"; ./- makes it a path.']);
tg('Files & names', 2, ()=>{ const t = pick(['/opt/app/current','/etc/nginx/sites-available/site','/var/www/html']), l = pick(['current','site','web']); return ['Create a symbolic link named '+l+' that points to '+t+'.', [R_('ln -s '+reEsc(t)+'/? '+reEsc(l))], 'ln -s '+t+' '+l, 'ln -s TARGET LINKNAME (target first).']; });
tg('Files & names', 2, ()=>{ const p = pick(['projects','backups','site'])+'/'+pick(['2026','archive','old'])+'/'+pick(['jan','logs','tmp']); return ['Create the folder path '+p+', including any parent folders that are missing.', [R_('mkdir -p '+reEsc(p)+'/?'), R_('mkdir --parents '+reEsc(p)+'/?')], 'mkdir -p '+p, 'mkdir with -p (parents).']; });

/* Reading & identifying */
tg('Reading & identifying', 1, ()=>{ const f = pick(BIN.concat(['mystery','file07','-file03'].map(x=>x))); const a = f[0]==='-' ? './'+f : f; return ['Find out what kind of data is in '+f+' (text, gzip, image…).', [R_('file '+(f[0]==='-' ? '(\\./'+reEsc(f)+'|-- '+reEsc(f)+')' : fileArg(f)))], 'file '+a, 'The command is literally called file.']; });
tg('Reading & identifying', 1, ()=>{ const d = pick(FOLDERS); return ['List everything in '+d+', including hidden files, with details.', [R_('ls -(la|al|lA|Al|lah|alh|lha|ahl) '+fileArg(d)+'/?')], 'ls -la '+d, 'ls with -l (long) and -a (all, including dot files).']; });
tg('Reading & identifying', 1, ()=>['Check whether every file in the current folder is text or data, in one command.', [R_('file (\\./)?\\*'), R_('file \\./-?\\*'), R_('file -- \\*')], 'file ./*', 'file accepts many names; ./* means everything here.']);
tg('Reading & identifying', 2, ()=>{ const f = pick(FILES); return ['Show the size, permissions, owner and timestamps of '+f+'.', [R_('stat '+fileArg(f))], 'stat '+f, 'stat shows a file\'s metadata.']; });
tg('Reading & identifying', 2, ()=>{ const f = pick(BIN); return ['Show only the human-readable text hidden inside '+f+'.', [R_('strings '+fileArg(f)), R_('cat '+fileArg(f)+' \\| strings')], 'strings '+f, 'strings pulls readable text out of binary data.']; });
tg('Reading & identifying', 2, ()=>{ const f = pick(FILES), n = rnd(5,40); return ['Print only line '+n+' of '+f+'.', [R_('sed -n '+n+'p '+fileArg(f)), R_('head -n ?'+n+' '+fileArg(f)+' \\| tail -n ?1'), R_('head -'+n+' '+fileArg(f)+' \\| tail -1'), R_('awk NR==?'+n+' '+fileArg(f))], 'sed -n '+n+'p '+f, 'sed -n NUMp prints just that line (or head then tail -n 1).']; });

/* Finding */
tg('Finding', 1, ()=>{ const d = pick(FOLDERS), e = pick(EXT); return ['Find every .'+e+' file under the folder '+d+'.', [R_('find '+fileArg(d)+'/? -name \\*\\.'+e), R_('find '+fileArg(d)+'/? -type f -name \\*\\.'+e)], 'find '+d+' -name "*.'+e+'"', 'find WHERE -name "*.EXT" (quote the star).']; });
tg('Finding', 1, ()=>{ const p = pick(PROGS); return ['Show the full path of the '+p+' program.', [R_('which '+p), R_('command -v '+p), R_('type -p '+p)], 'which '+p, 'which NAME searches your PATH.']; });
tg('Finding', 2, ()=>{ const d = pick(FOLDERS), n = rnd(100,4096); return ['Find files under '+d+' that are exactly '+n+' bytes.', [R_('find '+fileArg(d)+'/? (-type f )?-size '+n+'c( -type f)?')], 'find '+d+' -size '+n+'c', '-size with c means bytes (k = KB, M = MB).']; });
tg('Finding', 2, ()=>{ const k = rnd(5,9), u = 'bandit'+k, g = 'bandit'+(k-1); return ['Search the whole system for files owned by user '+u+' and group '+g+', hiding "Permission denied" errors.', [R_('find / (-user '+u+' -group '+g+'|-group '+g+' -user '+u+')( -type f)? 2> ?/dev/null')], 'find / -user '+u+' -group '+g+' 2>/dev/null', '-user and -group, then send errors (2>) to /dev/null.']; });
tg('Finding', 2, ()=>{ const d = pick(['/var/log','/home','/etc','/tmp']), n = rnd(1,14); return ['Find files under '+d+' changed in the last '+n+' day'+(n>1?'s':'')+'.', [R_('(sudo )?find '+reEsc(d)+'/? (-type f )?-mtime -'+n)], 'find '+d+' -mtime -'+n, '-mtime -N = modified less than N days ago.']; });
tg('Finding', 2, ()=>{ const d = pick(FOLDERS); return ['Find regular files under '+d+' that are NOT executable.', [R_('find '+fileArg(d)+'/? (-type f (!|-not) -executable|(!|-not) -executable -type f)')], 'find '+d+' -type f ! -executable', '-type f for files; ! (or -not) flips the test after it.']; });

/* Filtering text */
tg('Filtering text', 1, ()=>{ const f = pick(FILES), w = pick(WORDS); return ['Show the lines in '+f+' that do NOT contain '+w+'.', [R_('grep -v '+w+' '+fileArg(f)), R_('cat '+fileArg(f)+' \\| grep -v '+w)], 'grep -v "'+w+'" '+f, 'grep -v inverts the match.']; });
tg('Filtering text', 1, ()=>{ const f = pick(LOGF), w = pick(WORDS); return ['Count how many lines in '+f+' contain '+w+'.', [R_('grep -c '+w+' '+fileArg(f)), R_('grep '+w+' '+fileArg(f)+' \\| wc -l'), R_('cat '+fileArg(f)+' \\| grep -c '+w)], 'grep -c "'+w+'" '+f, 'grep -c counts matching lines.']; });
tg('Filtering text', 1, ()=>{ const f = pick(LOGF), w = pick(WORDS); return ['Show lines in '+f+' containing '+w+', ignoring upper/lower case.', [R_('grep -i '+w+' '+fileArg(f)), R_('cat '+fileArg(f)+' \\| grep -i '+w)], 'grep -i "'+w+'" '+f, '-i = ignore case.']; });
tg('Filtering text', 1, ()=>{ const f = pick(['data.txt','passwords.txt','lines.txt']); return ['Sort '+f+' alphabetically.', [R_('sort '+fileArg(f)), R_('cat '+fileArg(f)+' \\| sort')], 'sort '+f, 'The command is sort.']; });
tg('Filtering text', 2, ()=>{ const d = pick(['/etc/nginx','/etc/ssh','/opt/app','/var/www']), w = pick(['8080','listen','password','PermitRootLogin']); return ['Search every file under '+d+' for '+w+', showing file names and line numbers.', [R_('(sudo )?grep -(rn|nr|Rn|nR|rni|rin|nri|inr) '+w+' '+reEsc(d)+'/?')], 'grep -rn "'+w+'" '+d, 'grep -r searches folders; -n adds line numbers.']; });
tg('Filtering text', 2, ()=>{ const f = pick(['data.txt','passwords.txt','lines.txt']); return ['Show the only line in '+f+' that appears exactly once.', [R_('sort '+fileArg(f)+' \\| uniq -u'), R_('cat '+fileArg(f)+' \\| sort \\| uniq -u')], 'sort '+f+' | uniq -u', 'uniq only compares neighbours, so sort first; -u keeps unique lines.']; });
tg('Filtering text', 2, ()=>{ const f = pick(['ips.txt','users.txt','errors.txt']); return ['Count how many times each line appears in '+f+', most common first.', [R_('sort '+fileArg(f)+' \\| uniq -c \\| sort -(nr|rn|n -r|r -n)'), R_('cat '+fileArg(f)+' \\| sort \\| uniq -c \\| sort -(nr|rn)')], 'sort '+f+' | uniq -c | sort -nr', 'sort | uniq -c counts; sort -nr puts the biggest numbers first.']; });
tg('Filtering text', 2, ()=>{ const n = rnd(1,4); return ['Show only column '+n+' of the comma-separated file users.csv.', [R_('cut -d ?, -f ?'+n+' users\\.csv'), R_('cut -f ?'+n+' -d ?, users\\.csv'), R_('awk -F ?, \\{ ?print \\$'+n+' ?\\} users\\.csv')], 'cut -d, -f'+n+' users.csv', 'cut -d sets the separator, -f picks the field.']; });
tg('Filtering text', 2, ()=>{ const f = pick(LOGF), n = rnd(1,3); return ['Print just the '+['first','second','third'][n-1]+' space-separated word of every line in '+f+'.', [R_('awk \\{ ?print \\$'+n+' ?\\} '+fileArg(f)), R_('cut -d ? -f ?'+n+' '+fileArg(f))], "awk '{print $"+n+"}' "+f, "awk '{print $N}' prints field N."]; });
tg('Filtering text', 2, ()=>{ const f = pick(['config.yml','notes.txt','report.md']), [a,b] = pick([['http','https'],['8080','8443'],['dev','prod'],['old','new']]); return ['Print '+f+' with every "'+a+'" replaced by "'+b+'" (don\'t change the file itself).', [R_('sed s/'+a+'/'+b+'/g '+fileArg(f)), R_('sed -e s/'+a+'/'+b+'/g '+fileArg(f)), R_('cat '+fileArg(f)+' \\| sed s/'+a+'/'+b+'/g')], "sed 's/"+a+"/"+b+"/g' "+f, "sed 's/OLD/NEW/g' FILE; g = every match on the line."]; });

/* Encoding & hashing */
tg('Encoding & hashing', 1, ()=>{ const f = pick(['data.b64','secret.txt','token.b64']); return ['Decode the base64 text in '+f+'.', [R_('base64 (-d|--decode|-D) '+fileArg(f)), R_('cat '+fileArg(f)+' \\| base64 (-d|--decode)')], 'base64 -d '+f, 'base64 with -d (decode).']; });
tg('Encoding & hashing', 1, ()=>{ const f = pick(FILES); return ['Base64-encode '+f+'.', [R_('base64 '+fileArg(f)), R_('cat '+fileArg(f)+' \\| base64')], 'base64 '+f, 'base64 with no option encodes.']; });
tg('Encoding & hashing', 1, ()=>{ const f = pick(['note.txt','data.txt','key.txt']); return ['Show a hex dump of '+f+'.', [R_('xxd '+fileArg(f)), R_('hexdump -C '+fileArg(f)), R_('od -A x -t x1z '+fileArg(f))], 'xxd '+f, 'xxd prints bytes as hex.']; });
tg('Encoding & hashing', 1, ()=>{ const [alg, cmd] = pick([['SHA-256','sha256sum'],['MD5','md5sum'],['SHA-1','sha1sum']]), f = pick(['installer.iso','backup.tar','report.pdf']); return ['Show the '+alg+' hash of '+f+'.', [R_(cmd+' '+fileArg(f))], cmd+' '+f, 'The hash name plus "sum".']; });
tg('Encoding & hashing', 2, ()=>{ const f = pick(['data.txt','rot.txt','secret.txt']); return [f+' is ROT13-encoded (letters shifted 13 places). Decode it with tr.', [R_('cat '+fileArg(f)+' \\| tr A-Za-z N-ZA-Mn-za-m'), R_('tr A-Za-z N-ZA-Mn-za-m < ?'+fileArg(f)), R_('cat '+fileArg(f)+' \\| tr a-zA-Z n-za-mN-ZA-M'), R_('tr a-zA-Z n-za-mN-ZA-M < ?'+fileArg(f))], "cat "+f+" | tr 'A-Za-z' 'N-ZA-Mn-za-m'", "tr maps one set of letters onto another: A-Za-z to N-ZA-Mn-za-m."]; });
tg('Encoding & hashing', 2, ()=>{ const f = pick(['data.txt','dump.hex']), o = pick(['data.bin','out.gz','restored']); return ['Turn the hex dump '+f+' back into the original binary file '+o+'.', [R_('xxd -r '+fileArg(f)+' (> ?)?'+reEsc(o))], 'xxd -r '+f+' > '+o, 'xxd -r reverses a hex dump.']; });
tg('Encoding & hashing', 2, ()=>{ const [alg, cmd] = pick([['SHA-256','sha256sum'],['MD5','md5sum']]); return ['Check every file listed in checksums.txt against its '+alg+' hash.', [R_(cmd+' -c checksums\\.txt'), R_(cmd+' --check checksums\\.txt')], cmd+' -c checksums.txt', 'Add -c (check) and give it the list.']; });

/* Archives */
tg('Archives', 1, ()=>{ const a = pick(DIRS); return ['Extract '+a+'.tar.gz into the current folder.', [R_('tar -?(xzf|zxf|xvzf|xzvf|zxvf|vxzf|xf|xvf) '+reEsc(a)+'\\.tar\\.gz')], 'tar -xzf '+a+'.tar.gz', 'x = extract, z = gzip, f = file.']; });
tg('Archives', 1, ()=>{ const a = pick(DIRS); return ['List what\'s inside '+a+'.tar without extracting it.', [R_('tar -?(tf|tvf|vtf) '+reEsc(a)+'\\.tar')], 'tar -tf '+a+'.tar', 't = list (table of contents).']; });
tg('Archives', 1, ()=>{ const f = pick(['data','app.log','backup','notes']); return ['Decompress '+f+'.gz.', [R_('gunzip '+reEsc(f)+'\\.gz'), R_('gzip -d '+reEsc(f)+'\\.gz')], 'gunzip '+f+'.gz', 'gunzip, or gzip -d.']; });
tg('Archives', 1, ()=>{ const f = pick(['data','archive','dump']); return ['Decompress '+f+'.bz2.', [R_('bunzip2 '+reEsc(f)+'\\.bz2'), R_('bzip2 -d '+reEsc(f)+'\\.bz2')], 'bzip2 -d '+f+'.bz2', 'bzip2 -d (or bunzip2).']; });
tg('Archives', 1, ()=>{ const f = pick(['data','logs','export']); return ['Unzip '+f+'.zip.', [R_('unzip '+reEsc(f)+'\\.zip')], 'unzip '+f+'.zip', 'The opposite of zip.']; });
tg('Archives', 2, ()=>{ const f = pick(['data','image','dump']); return ['Decompress '+f+'.xz.', [R_('unxz '+reEsc(f)+'\\.xz'), R_('xz -d '+reEsc(f)+'\\.xz')], 'xz -d '+f+'.xz', 'xz -d (or unxz).']; });
tg('Archives', 2, ()=>{ const f = pick(LOGF); return ['Read the compressed log '+f+'.gz without unpacking it to disk.', [R_('zcat '+reEsc(f)+'\\.gz'), R_('gzip -dc '+reEsc(f)+'\\.gz'), R_('gunzip -c '+reEsc(f)+'\\.gz'), R_('zless '+reEsc(f)+'\\.gz')], 'zcat '+f+'.gz', 'zcat = cat for .gz files.']; });
tg('Archives', 2, ()=>{ const d = pick(DIRS); return ['Extract '+d+'.tar.bz2.', [R_('tar -?(xjf|jxf|xvjf|xjvf|xf|xvf) '+reEsc(d)+'\\.tar\\.bz2')], 'tar -xjf '+d+'.tar.bz2', 'j = bzip2 (z is gzip, J is xz).']; });
tg('Archives', 2, ()=>['Make a scratch folder with a random name under /tmp and print its path.', [R_('mktemp -d'), R_('mktemp -d -p /tmp'), R_('mktemp -d /tmp/\\S*X{3,}\\S*')], 'mktemp -d', 'mktemp -d makes a unique temporary folder (Bandit uses this a lot).']);

/* Redirection */
tg('Redirection', 1, ()=>{ const c = pick(['ls -la','ps aux','df -h']), f = pick(['listing.txt','out.txt','snapshot.txt']); return ['Save the output of '+c+' into '+f+' (replace whatever is there).', [R_(reEsc(c)+' > ?'+reEsc(f))], c+' > '+f, '> writes (and overwrites).']; });
tg('Redirection', 1, ()=>{ const w = pick(['done','checked','backup ok']), f = pick(['log.txt','notes.txt','todo.txt']); return ['Add the line "'+w+'" to the end of '+f+'.', [R_('echo '+reEsc(w)+' >> ?'+reEsc(f))], 'echo "'+w+'" >> '+f, '>> appends.']; });
tg('Redirection', 1, ()=>['Count how many items are in the current folder, using ls and a pipe.', [R_('ls( -1| -A)? \\| wc -l')], 'ls | wc -l', 'Pipe ls into wc -l.']);
tg('Redirection', 1, ()=>{ const f = pick(['input.txt','names.txt','list.txt']); return ['Feed '+f+' into sort as its input, using a redirect (no pipe, no file argument).', [R_('sort < ?'+reEsc(f))], 'sort < '+f, '< sends a file into a command\'s input.']; });
tg('Redirection', 2, ()=>{ const s = pick(['build','deploy','test']); return ['Run ./'+s+'.sh and save both normal output and errors to '+s+'.log.', [R_('\\./'+s+'\\.sh > ?'+s+'\\.log 2>&1'), R_('\\./'+s+'\\.sh &> ?'+s+'\\.log')], './'+s+'.sh > '+s+'.log 2>&1', '2>&1 sends errors to the same place as output.']; });
tg('Redirection', 2, ()=>{ const s = pick(['build','deploy','backup']); return ['Run ./'+s+'.sh, showing its output on screen and also saving it to '+s+'.log.', [R_('\\./'+s+'\\.sh \\| tee '+s+'\\.log'), R_('\\./'+s+'\\.sh 2>&1 \\| tee '+s+'\\.log')], './'+s+'.sh | tee '+s+'.log', 'tee splits output: screen and file.']; });
tg('Redirection', 2, ()=>{ const c = pick(['./backup.sh','./cleanup.sh','./sync.sh']); return ['Run '+c+' and throw away all of its output, normal and errors.', [R_(reEsc(c)+' > ?/dev/null 2>&1'), R_(reEsc(c)+' &> ?/dev/null')], c+' > /dev/null 2>&1', '/dev/null discards anything written to it.']; });
tg('Redirection', 2, ()=>{ const p = rnd(30000,31000); return ['Send the contents of pass.txt to port '+p+' on localhost with netcat.', [R_('cat pass\\.txt \\| (nc|ncat) (localhost|127\\.0\\.0\\.1) '+p), R_('(nc|ncat) (localhost|127\\.0\\.0\\.1) '+p+' < ?pass\\.txt')], 'nc localhost '+p+' < pass.txt', 'nc HOST PORT, with the file redirected in (or piped in).']; });

/* Networking */
tg('Networking', 1, ()=>{ const n = rnd(1,33); return ['Log in to bandit'+n+' on bandit.labs.overthewire.org, which listens for SSH on port 2220.', [R_('ssh (-p ?2220 )?bandit'+n+'@bandit\\.labs\\.overthewire\\.org( -p ?2220)?'), R_('ssh -p ?2220 -l bandit'+n+' bandit\\.labs\\.overthewire\\.org')], 'ssh bandit'+n+'@bandit.labs.overthewire.org -p 2220', 'ssh USER@HOST -p PORT (SSH normally uses 22).']; });
tg('Networking', 1, ()=>{ const d = pick(['uhd.edu','github.com','acchouston.org','example.com']); return ['Look up the IP address (A record) of '+d+'.', [R_('dig '+reEsc(d)+'( A)?( \\+short)?'), R_('dig \\+short '+reEsc(d)), R_('nslookup '+reEsc(d)), R_('host '+reEsc(d))], 'dig '+d, 'dig (or nslookup / host) asks DNS.']; });
tg('Networking', 1, ()=>{ const u = pick(['https://example.com','https://uhd.edu','http://localhost:8080']); return ['Fetch only the HTTP response headers from '+u+'.', [R_('curl -I '+reEsc(u)+'/?'), R_('curl --head '+reEsc(u)+'/?'), R_('curl -sI '+reEsc(u)+'/?')], 'curl -I '+u, 'curl -I (capital i) = headers only.']; });
tg('Networking', 1, ()=>['Show which TCP and UDP ports are listening, with numbers instead of names.', [R_('(sudo )?ss -(tuln|tunl|ltun|lntu|nltu|tulpn|tunlp|ltunp|tlnu|ulnt|untl|lnut)'), R_('(sudo )?netstat -(tuln|tunl|ltun|tulpn|tunlp|plunt|lntu)')], 'ss -tuln', 'ss: t = TCP, u = UDP, l = listening, n = numbers.']);
tg('Networking', 1, ()=>{ const h = pick(['8.8.8.8','github.com','10.0.0.1']); return ['Show every router hop between you and '+h+'.', [R_('traceroute '+reEsc(h)), R_('tracepath '+reEsc(h)), R_('mtr '+reEsc(h))], 'traceroute '+h, 'traceroute lists each hop.']; });
tg('Networking', 2, ()=>{ const p = rnd(30000,31999); return ['Connect to port '+p+' on localhost and type to it directly.', [R_('(nc|ncat|netcat) (localhost|127\\.0\\.0\\.1) '+p), R_('telnet (localhost|127\\.0\\.0\\.1) '+p)], 'nc localhost '+p, 'nc HOST PORT opens a raw TCP connection.']; });
tg('Networking', 2, ()=>{ const p = rnd(30000,31999); return ['Open an SSL/TLS connection to port '+p+' on localhost.', [R_('openssl s_client (-ign_eof |-quiet )?-connect (localhost|127\\.0\\.0\\.1):'+p+'( -ign_eof| -quiet)?'), R_('(ncat|nc) --ssl (localhost|127\\.0\\.0\\.1) '+p)], 'openssl s_client -connect localhost:'+p, 'openssl s_client -connect HOST:PORT (or ncat --ssl).']; });
tg('Networking', 2, ()=>{ const a = rnd(31000,31500), b = a + rnd(200,500); return ['Scan localhost for open ports from '+a+' to '+b+'.', [R_('(sudo )?nmap (-sV )?-p ?'+a+'-'+b+' (localhost|127\\.0\\.0\\.1)( -sV)?'), R_('(sudo )?nmap (localhost|127\\.0\\.0\\.1) -p ?'+a+'-'+b)], 'nmap -p '+a+'-'+b+' localhost', 'nmap -p FIRST-LAST HOST.']; });
tg('Networking', 2, ()=>{ const p = rnd(30000,31999); return ['Listen for a connection on port '+p+' (you\'ll be the server).', [R_('(nc|ncat|netcat) -(l|lv|vl|lp|lvp|nlvp|lnvp|vlp) ?'+p), R_('(nc|ncat|netcat) -l -p ?'+p)], 'nc -l '+p, 'nc -l = listen mode.']; });
tg('Networking', 2, ()=>{ const n = rnd(13,26), k = pick(['sshkey.private','id_rsa','bandit.key']); return ['Log in to localhost as bandit'+n+' using the private key file '+k+'.', [R_('ssh -i '+fileArg(k)+' bandit'+n+'@(localhost|127\\.0\\.0\\.1)( -p ?2220)?'), R_('ssh bandit'+n+'@(localhost|127\\.0\\.0\\.1) -i '+fileArg(k)+'( -p ?2220)?')], 'ssh -i '+k+' bandit'+n+'@localhost', 'ssh -i KEYFILE USER@HOST.']; });
tg('Networking', 2, ()=>{ const u = pick(UNAMES), h = pick(['10.0.0.'+rnd(2,254),'web01','backup.internal']), f = pick(FILES); return ['Copy '+f+' to the /tmp folder on '+h+', logging in as '+u+'.', [R_('scp '+fileArg(f)+' '+reEsc(u)+'@'+reEsc(h)+':/tmp/?'), R_('rsync (-[avzrhP]{1,6} )?'+fileArg(f)+' '+reEsc(u)+'@'+reEsc(h)+':/tmp/?')], 'scp '+f+' '+u+'@'+h+':/tmp/', 'scp FILE USER@HOST:PATH (note the colon).']; });

/* Users, processes & privilege */
tg('Users, processes & privilege', 1, ()=>['Show your user ID, group ID and every group you belong to.', [R_('id')], 'id', 'A two-letter command.']);
tg('Users, processes & privilege', 1, ()=>['Show which user you are logged in as.', [R_('whoami'), R_('id -un')], 'whoami', 'Ask the system "who am I".']);
tg('Users, processes & privilege', 1, ()=>{ const p = pick(['python3','nginx','node','sshd','cron']); return ['Find the running process(es) for '+p+'.', [R_('ps (aux|-ef|-aux) \\| grep (-i )?'+p), R_('pgrep (-a |-l |-fa |-af )?'+p)], 'ps aux | grep '+p, 'ps aux lists everything; grep narrows it (or use pgrep).']; });
tg('Users, processes & privilege', 1, ()=>{ const n = rnd(1000,9999); return ['Stop the process with ID '+n+'.', [R_('(sudo )?kill (-15 |-TERM |-SIGTERM )?'+n)], 'kill '+n, 'kill PID sends a polite stop signal.']; });
tg('Users, processes & privilege', 1, ()=>{ const [m, d] = pick([['600','only the owner can read and write it; nobody else gets any access'],['644','the owner can read and write, everyone else can only read'],['700','only the owner can read, write and run it'],['755','the owner can do everything, everyone else can read and run it'],['640','the owner can read and write, the group can read, others get nothing']]), f = pick(['notes.txt','deploy.sh','id_rsa','config.yml']); return ['Set the permissions on '+f+' so that '+d+'.', [R_('chmod '+m+' '+fileArg(f))], 'chmod '+m+' '+f, 'r = 4, w = 2, x = 1; add them for owner, group, others.']; });
tg('Users, processes & privilege', 1, ()=>{ const u = 'bandit'+rnd(10,30); return ['Switch to the user '+u+' (you\'ll be asked for '+u+'\'s password).', [R_('su -? ?'+u), R_('su -l '+u)], 'su '+u, 'su = switch user.']; });
tg('Users, processes & privilege', 2, ()=>{ const n = rnd(1000,9999); return ['Process '+n+' ignores a normal kill. Force it to stop.', [R_('(sudo )?kill (-9|-KILL|-SIGKILL|-s KILL|-s 9) '+n)], 'kill -9 '+n, 'Signal 9 (KILL) can\'t be ignored.']; });
tg('Users, processes & privilege', 2, ()=>['List which commands you are allowed to run with sudo.', [R_('sudo -l')], 'sudo -l', 'sudo with -l (list).']);
tg('Users, processes & privilege', 2, ()=>{ const u = pick(['jsmith','intern1','svc_backup','mlopez']); return ['Create the user '+u+' with a home folder.', [R_('sudo useradd -m( -s /bin/bash)? '+u), R_('sudo useradd( -s /bin/bash)? -m '+u), R_('sudo adduser '+u)], 'sudo useradd -m '+u, 'useradd -m creates the home folder (adduser asks questions).']; });
tg('Users, processes & privilege', 2, ()=>{ const u = pick(['deploy','appuser','alei','jsmith']), g = pick(['docker','sudo','www-data','developers']); return ['Add '+u+' to the '+g+' group without removing them from their other groups.', [R_('sudo usermod -(aG|a -G) '+reEsc(g)+' '+reEsc(u)), R_('sudo gpasswd -a '+reEsc(u)+' '+reEsc(g))], 'sudo usermod -aG '+g+' '+u, '-a (append) matters: -G alone replaces their groups.']; });
tg('Users, processes & privilege', 2, ()=>{ const p = pick([80,443,3000,5432,8080]); return ['Show which process is using port '+p+'.', [R_('(sudo )?lsof -i ?(tcp)?:'+p), R_('(sudo )?ss -(ltnp|lntp|tlnp|tulpn|tunlp|ltunp) \\| grep (:)?'+p), R_('(sudo )?fuser '+p+'/tcp')], 'sudo lsof -i :'+p, 'lsof -i :PORT lists the program holding it.']; });
tg('Users, processes & privilege', 2, ()=>{ const f = pick(['/usr/bin/passwd','./bandit20-do','/usr/bin/sudo']); return ['Show the permissions of '+f+' and check for the setuid bit (an s where the owner\'s x would be).', [R_('ls -(l|la|al|lh) '+reEsc(f)), R_('stat '+reEsc(f))], 'ls -l '+f, 'ls -l shows the mode, like -rwsr-xr-x.']; });

/* Git */
tg('Git', 1, ()=>['Show the commit history of this repository, one line per commit.', [R_('git log --oneline( --all| --graph)*'), R_('git log --pretty=oneline')], 'git log --oneline', 'git log, made compact with --oneline.']);
tg('Git', 1, ()=>{ const h = Math.random().toString(16).slice(2,9); return ['Show what changed in commit '+h+'.', [R_('git show '+h)], 'git show '+h, 'git show COMMIT.']; });
tg('Git', 1, ()=>['List all branches, including the ones on the remote.', [R_('git branch (-a|--all)'), R_('git branch -r')], 'git branch -a', 'git branch with -a (all).']);
tg('Git', 1, ()=>{ const b = pick(['dev','feature/login','hotfix','staging']); return ['Switch to the existing branch '+b+'.', [R_('git (checkout|switch) '+reEsc(b))], 'git switch '+b, 'git switch BRANCH (older: git checkout).']; });
tg('Git', 1, ()=>['List the tags in this repository.', [R_('git tag( -l| --list)?'), R_('git show-ref --tags')], 'git tag', 'git tag with no arguments lists them.']);
tg('Git', 1, ()=>['See which files are changed, staged or untracked.', [R_('git status( -s| --short)?')], 'git status', 'The command you run most in git.']);
tg('Git', 2, ()=>{ const n = rnd(27,31), p = 2220; return ['Clone the repository at ssh://bandit'+n+'-git@localhost:'+p+'/home/bandit'+n+'-git/repo.', [R_('git clone ssh://bandit'+n+'-git@localhost:'+p+'/home/bandit'+n+'-git/repo( \\S+)?')], 'git clone ssh://bandit'+n+'-git@localhost:'+p+'/home/bandit'+n+'-git/repo', 'git clone URL (the port goes after the host).']; });
tg('Git', 2, ()=>['Show the commit history along with the actual changes in each commit.', [R_('git log (-p|--patch)'), R_('git log -p --all')], 'git log -p', '-p (patch) shows the diff of each commit.']);
tg('Git', 2, ()=>['List the changes you have stashed away.', [R_('git stash list')], 'git stash list', 'git stash, then list.']);
tg('Git', 2, ()=>{ const f = pick(['README.md','app.py','config.yml']); return ['Show who last changed each line of '+f+'.', [R_('git blame '+reEsc(f))], 'git blame '+f, 'git blame FILE.']; });

/* Shell & environment */
tg('Shell & environment', 1, ()=>{ const v = pick(['HOME','PATH','USER','SHELL']); return ['Print the value of the '+v+' environment variable.', [R_('echo \\$\\{?'+v+'\\}?'), R_('printenv '+v)], 'echo $'+v, 'Variables are read with a $ in front.']; });
tg('Shell & environment', 1, ()=>{ const [v, x] = pick([['EDITOR','nano'],['APP_ENV','prod'],['DEBUG','1'],['LANG','en_US.UTF-8']]); return ['Set '+v+' to '+x+' for this shell and the programs it starts.', [R_('export '+v+'='+reEsc(x))], 'export '+v+'='+x, 'export NAME=VALUE (no spaces around =).']; });
tg('Shell & environment', 1, ()=>{ const [a, c] = pick([['ll','ls -la'],['gs','git status'],['la','ls -A']]); return ['Make '+a+' a shortcut for '+c+'.', [R_('alias '+a+'='+reEsc(c))], "alias "+a+"='"+c+"'", "alias NAME='COMMAND'."]; });
tg('Shell & environment', 1, ()=>['Reload your shell settings from ~/.bashrc without logging out.', [R_('(source|\\.) (~|\\$HOME)/\\.bashrc')], 'source ~/.bashrc', 'source (or a single dot) runs it in this shell.']);
tg('Shell & environment', 1, ()=>{ const c = pick(['find','tar','chmod','grep','ssh']); return ['Open the manual page for '+c+'.', [R_('man '+c)], 'man '+c, 'man = manual.']; });
tg('Shell & environment', 1, ()=>['Show the commands you have run before.', [R_('history( \\| (less|tail))?')], 'history', 'Your shell keeps a history.']);
tg('Shell & environment', 2, ()=>{ const n = rnd(3,12); return ['Use a for loop to print the numbers 1 to '+n+'.', [R_('for (\\w+) in \\{1\\.\\.'+n+'\\} ?; ?do echo \\$\\{?\\1\\}? ?; ?done'), R_('for (\\w+) in \\$\\(seq '+n+'\\) ?; ?do echo \\$\\{?\\1\\}? ?; ?done'), R_('for (\\w+) in \\$\\(seq 1 '+n+'\\) ?; ?do echo \\$\\{?\\1\\}? ?; ?done')], 'for i in {1..'+n+'}; do echo $i; done', 'for VAR in {1..N}; do ...; done']; });
tg('Shell & environment', 2, ()=>{ const [a, b] = pick([['make','./install.sh'],['./build.sh','./deploy.sh'],['npm test','git push']]); return ['Run '+a+', and only if it succeeds, run '+b+'.', [R_(reEsc(a)+' && '+reEsc(b))], a+' && '+b, '&& runs the next command only on success.']; });
tg('Shell & environment', 2, ()=>{ const s = pick(['long_job.sh','sync.sh','train.sh']); return ['Start ./'+s+' so it keeps running after you log out.', [R_('nohup \\./'+reEsc(s)+'( > ?\\S+)?( 2>&1)? ?&'), R_('nohup \\./'+reEsc(s)+'( &)?')], 'nohup ./'+s+' &', 'nohup ignores the hang-up; & puts it in the background.']; });
tg('Shell & environment', 2, ()=>{ const c = pick(['./backup.sh','make','npm test']); return ['Measure how long '+c+' takes to run.', [R_('time '+reEsc(c))], 'time '+c, 'Put time in front of the command.']; });
tg('Shell & environment', 2, ()=>{ const n = rnd(2,5), c = pick(['df -h','free -h','ls -l /tmp']); return ['Re-run '+c+' every '+n+' seconds and watch the output change.', [R_('watch -n ?'+n+' '+reEsc(c))], 'watch -n '+n+' '+c, 'watch -n SECONDS COMMAND.']; });

/* Admin */
tg('Admin', 1, ()=>['Show free disk space on every mounted drive, human-readable.', [R_('df -h( -T|T)?'), R_('df -hT')], 'df -h', 'df = disk free, -h = human sizes.']);
tg('Admin', 1, ()=>['Show memory use, human-readable.', [R_('free -(h|m|mh)')], 'free -h', 'The command is free.']);
tg('Admin', 1, ()=>['Show how long the system has been running and its load.', [R_('uptime( -p)?'), R_('w')], 'uptime', 'up + time.']);
tg('Admin', 1, ()=>['Show the kernel version and system details.', [R_('uname -(a|r|sr|rs)'), R_('hostnamectl')], 'uname -a', 'uname -a (all).']);
tg('Admin', 1, ()=>['Show who is logged in right now.', [R_('who'), R_('w'), R_('users')], 'who', 'who (or w for more detail).']);
tg('Admin', 1, ()=>['Refresh the list of available packages on Ubuntu.', [R_('sudo apt(-get)? update')], 'sudo apt update', 'apt update (before installing).']);
tg('Admin', 2, ()=>{ const p = pick(['nmap','htop','tree','curl','net-tools']); return ['Install the '+p+' package on Ubuntu.', [R_('sudo apt(-get)? install (-y )?'+reEsc(p)+'( -y)?')], 'sudo apt install '+p, 'sudo apt install NAME.']; });
tg('Admin', 2, ()=>{ const p = pick([22,80,443,8080,3306]); return ['Allow incoming traffic on port '+p+' through the Ubuntu firewall.', [R_('sudo ufw allow '+p+'(/tcp)?')], 'sudo ufw allow '+p, 'ufw = uncomplicated firewall.']; });
tg('Admin', 2, ()=>['List your scheduled cron jobs.', [R_('crontab -l')], 'crontab -l', 'crontab with -l (list).']);
tg('Admin', 2, ()=>['Open your cron jobs in an editor to change them.', [R_('crontab -e')], 'crontab -e', 'crontab with -e (edit).']);
tg('Admin', 2, ()=>{ const s = pick(SVCS); return ['Show only the last 50 log lines for the '+s+' service.', [R_('(sudo )?journalctl -u '+reEsc(s)+'(\\.service)? -n ?50'), R_('(sudo )?journalctl -n ?50 -u '+reEsc(s)+'(\\.service)?')], 'journalctl -u '+s+' -n 50', 'journalctl -u UNIT -n LINES.']; });
tg('Admin', 2, ()=>['List the disks and their partitions.', [R_('lsblk( -f)?'), R_('sudo fdisk -l')], 'lsblk', 'lsblk = list block devices.']);
tg('Admin', 2, ()=>{ const n = rnd(10,50); return ['Show the last '+n+' lines of the Ubuntu login log (where sudo and SSH logins are recorded).', [R_('(sudo )?tail -n ?'+n+' /var/log/auth\\.log'), R_('(sudo )?tail -'+n+' /var/log/auth\\.log')], 'sudo tail -n '+n+' /var/log/auth.log', 'Logins are logged in /var/log/auth.log on Ubuntu.']; });

/* ---- Read the output: the task shows what a command printed; your answer uses what you read ---- */
const PIDN = ()=>rnd(1200,9800);
tg('Users, processes & privilege', 2, ()=>{ const port = pick([3000,5000,8000,8080]), a = PIDN(), b = PIDN(), c = PIDN(), prog = pick(['python3','node','java']);
  return ['Stop the program that is listening on port '+port+'.', [R_('(sudo )?kill (-15 |-9 |-TERM |-KILL )?'+b)], 'kill '+b, 'Read the pid= next to port '+port+'.',
  ['$ sudo ss -ltnp', 'State   Local Address:Port   Process', 'LISTEN  0.0.0.0:22           users:(("sshd",pid='+a+',fd=3))', 'LISTEN  0.0.0.0:'+port+'         users:(("'+prog+'",pid='+b+',fd=5))', 'LISTEN  127.0.0.1:5432       users:(("postgres",pid='+c+',fd=7))']]; });
tg('Users, processes & privilege', 2, ()=>{ const a = PIDN(), b = PIDN(), c = PIDN(), hog = pick(['backup.sh','python3 train.py','node server.js']);
  return ['One process is eating the CPU. Stop it.', [R_('(sudo )?kill (-15 |-9 |-TERM |-KILL )?'+b)], 'kill '+b, 'Look at the %CPU column.',
  ['$ ps aux --sort=-%cpu | head -4', 'USER   PID   %CPU %MEM COMMAND', 'alei   '+b+'  98.7  4.1 '+hog, 'root   '+a+'   1.2  0.3 /usr/sbin/sshd', 'alei   '+c+'   0.4  1.0 bash']]; });
tg('Reading & identifying', 1, ()=>{ const n = shuffle([0,1,2,3,4,5,6,7,8,9]).slice(0,5).sort(), hit = pick(n);
  return ['Print the only file here that contains readable text.', [R_('cat (\\./-file0'+hit+'|-- -file0'+hit+')')], 'cat ./-file0'+hit, 'The one that says ASCII text. The name starts with a dash.',
  ['$ file ./*'].concat(n.map(i=>'./-file0'+i+': '+(i===hit ? 'ASCII text' : pick(['data','data','Non-ISO extended-ASCII text','PGP Secret Sub-key']))))]; });
tg('Admin', 2, ()=>{ const mounts = shuffle([['/','78%'],['/var','100%'],['/home','41%'],['/srv','63%']]), full = mounts.find(m=>m[1]==='100%')[0];
  return ['One drive is full. Show the size of each item inside it, human-readable.', [R_('(sudo )?du -(sh|hs) '+reEsc(full)+'/\\*( \\| sort -h)?'), R_('(sudo )?du -h (--max-depth=1|-d ?1) '+reEsc(full)+'/?( \\| sort -h)?')], 'sudo du -sh '+full+'/*', 'Find the 100% line, then du -sh MOUNT/*.',
  ['$ df -h', 'Filesystem  Size  Used Avail Use% Mounted on'].concat(mounts.map((m,i)=>'/dev/sda'+(i+1)+'   50G   ..    ..  '+m[1].padStart(4)+' '+m[0]))]; });
tg('Users, processes & privilege', 1, ()=>{ const f = pick(['deploy.sh','backup.sh','cleanup.sh']);
  return ['Look at the permissions. Make the script runnable.', [R_('chmod (\\+x|u\\+x|a\\+x|7[0-7][0-7]) '+fileArg(f))], 'chmod +x '+f, 'There is no x in -rw-r--r--.',
  ['$ ls -l '+f, '-rw-r--r-- 1 alei alei 812 Oct 27 09:14 '+f]]; });
tg('Networking', 2, ()=>{ const ports = shuffle([rnd(31000,31099), rnd(31100,31299), rnd(31300,31499), rnd(31500,31699), rnd(31700,31999)]).sort((a,b)=>a-b), kinds = shuffle(['echo','ssl/echo','echo','ssl/unknown','echo']), target = ports[kinds.indexOf('ssl/unknown')];
  return ['Two ports speak SSL. Connect with TLS to the one that is NOT just an echo service.', [R_('openssl s_client (-ign_eof |-quiet )?-connect (localhost|127\\.0\\.0\\.1):'+target+'( -ign_eof| -quiet)?'), R_('(ncat|nc) --ssl (localhost|127\\.0\\.0\\.1) '+target)], 'openssl s_client -connect localhost:'+target, 'The ssl/unknown line.',
  ['$ nmap -sV -p 31000-32000 localhost', 'PORT      STATE SERVICE'].concat(ports.map((p,i)=>p+'/tcp open  '+kinds[i]))]; });
tg('Filtering text', 2, ()=>{ const ips = shuffle(['203.0.113.'+rnd(2,99), '198.51.100.'+rnd(2,99), '192.0.2.'+rnd(2,99)]), n = [rnd(150,400), rnd(20,90), rnd(1,15)];
  return ['Block the IP with the most failed logins using the Ubuntu firewall.', [R_('sudo ufw deny from '+reEsc(ips[0])), R_('sudo ufw insert 1 deny from '+reEsc(ips[0]))], 'sudo ufw deny from '+ips[0], 'The biggest count is at the top. ufw deny from IP.',
  ['$ grep "Failed password" /var/log/auth.log | awk \'{print $11}\' | sort | uniq -c | sort -nr', '    '+n[0]+' '+ips[0], '     '+n[1]+' '+ips[1], '      '+n[2]+' '+ips[2]]]; });
tg('Git', 2, ()=>{ const h = ()=>Math.random().toString(16).slice(2,9), hs = [h(),h(),h(),h()], k = rnd(1,2);
  const msgs = ['update README','fix login redirect','add config template','initial commit']; msgs[k] = pick(['remove leaked password','delete API key from config','oops, remove credentials']);
  return ['Show the changes made in the commit that removed the secret.', [R_('git show '+hs[k])], 'git show '+hs[k], 'git show HASH shows what that commit changed, including the removed line.',
  ['$ git log --oneline'].concat(hs.map((x,i)=>x+' '+msgs[i]))]; });
tg('Git', 1, ()=>{ const other = pick(['dev','staging','feature/notes','secret-branch']);
  return ['Switch to the branch that isn\'t master.', [R_('git (checkout|switch) '+reEsc(other)), R_('git checkout (remotes/)?origin/'+reEsc(other))], 'git switch '+other, 'git switch NAME (or git checkout NAME).',
  ['$ git branch -a', '* master', '  remotes/origin/HEAD -> origin/master', '  remotes/origin/master', '  remotes/origin/'+other]]; });
tg('Admin', 2, ()=>{ const script = pick(['/usr/local/bin/backup.sh','/opt/jobs/sync.sh']);
  return ['The cron job never runs. Fix the script so cron can run it.', [R_('(sudo )?chmod (\\+x|u\\+x|a\\+x|7[0-7]5|755) '+reEsc(script))], 'sudo chmod +x '+script, 'Cron can\'t run a file without x.',
  ['$ crontab -l', '*/15 * * * * '+script, '$ ls -l '+script, '-rw-r--r-- 1 root root 1.2K Oct 20 '+script]]; });
tg('Finding', 2, ()=>{ const d = pick(['maybehere0','dir0','box0'])+rnd(0,9), f = pick(['.file2','-file1','.hidden']);
  return ['The find found it. Print that file.', [R_('cat (\\./)?inhere/'+reEsc(d)+'/'+reEsc(f))], 'cat ./inhere/'+d+'/'+f, 'Copy the path find printed.',
  ['$ find inhere -type f -size 1033c ! -executable', './inhere/'+d+'/'+f]]; });
tg('Networking', 1, ()=>{ const ip = '10.0.'+rnd(0,9)+'.'+rnd(2,250), u = pick(UNAMES);
  return ['You found the server\'s address. Log in to it as '+u+'.', [R_('ssh '+reEsc(u)+'@'+reEsc(ip)), R_('ssh -l '+reEsc(u)+' '+reEsc(ip))], 'ssh '+u+'@'+ip, 'ssh USER@ADDRESS.',
  ['$ dig +short db01.internal', ip]]; });

/* ---- Fix the command: it failed; type the version that works ---- */
tg('Files & names', 1, ()=>{ const n = pad2(rnd(0,9));
  return ['That failed. Type the command that prints the file.', [R_('cat (\\./-file'+n+'|-- -file'+n+')')], 'cat ./-file'+n, 'The dash looks like an option. Make it a path.',
  ['$ cat -file'+n, 'cat: invalid option -- \'f\'', 'Try \'cat --help\' for more information.']]; });
tg('Files & names', 1, ()=>{ const f = pick(SPACED), w = f.split(' ');
  return ['That failed. Type the command that prints the file.', [R_('cat '+fileArg(f)), R_('cat '+fileArg(f.replace(/ /g,'\\ ')))], 'cat "'+f+'"', 'The spaces split it into several names. Quote it.',
  ['$ cat '+f].concat(w.map(x=>'cat: '+x+': No such file or directory'))]; });
tg('Files & names', 1, ()=>{ const d = pick(FOLDERS);
  return ['That failed. Copy the folder properly.', [R_('cp -(r|R|a|rv) '+fileArg(d)+'/? '+reEsc(d)+'_backup/?')], 'cp -r '+d+' '+d+'_backup', 'cp needs -r for folders.',
  ['$ cp '+d+' '+d+'_backup', 'cp: -r not specified; omitting directory \''+d+'\'']]; });
tg('Archives', 1, ()=>{ const d = pick(DIRS);
  return ['That failed. Extract the archive with the right compression letter.', [R_('tar -?(xjf|jxf|xvjf|xjvf|xf|xvf) '+reEsc(d)+'\\.tar\\.bz2')], 'tar -xjf '+d+'.tar.bz2', '.bz2 is bzip2: use j instead of z (or let tar detect it with -xf).',
  ['$ tar -xzf '+d+'.tar.bz2', 'gzip: stdin: not in gzip format', 'tar: Child returned status 1', 'tar: Error is not recoverable: exiting now']]; });
tg('Archives', 2, ()=>{ const d = pick(DIRS);
  return ['That failed (the names are in the wrong order). Type it correctly.', [R_('tar -?(czf|zcf|czvf|cvzf) '+reEsc(d)+'\\.tar\\.gz '+reEsc(d)+'/?')], 'tar -czf '+d+'.tar.gz '+d, 'f must be followed by the archive name; the folder comes last.',
  ['$ tar -czf '+d+' '+d+'.tar.gz', 'tar: '+d+'.tar.gz: Cannot stat: No such file or directory', 'tar: Exiting with failure status due to previous errors']]; });
tg('Users, processes & privilege', 1, ()=>{ const f = pick(['deploy.sh','backup.sh','setup.sh']);
  return ['That failed. Make the script runnable (then you could run it).', [R_('chmod (\\+x|u\\+x|a\\+x|7[0-7][0-7]) '+fileArg(f))], 'chmod +x '+f, 'Permission denied on your own script = missing x.',
  ['$ ./'+f, 'bash: ./'+f+': Permission denied']]; });
tg('Users, processes & privilege', 2, ()=>{ const u = pick(['alei','deploy','jsmith']), g = pick(['docker','developers']);
  return ['That removed '+u+' from every other group. Type the safe version.', [R_('sudo usermod -(aG|a -G) '+g+' '+u), R_('sudo gpasswd -a '+u+' '+g)], 'sudo usermod -aG '+g+' '+u, '-a means append.',
  ['$ sudo usermod -G '+g+' '+u, '$ id '+u, 'uid=1001('+u+') gid=1001('+u+') groups=1001('+u+'),998('+g+')']]; });
tg('Admin', 1, ()=>{ const s = pick(SVCS);
  return ['That failed. Restart the service properly.', [R_('sudo systemctl restart '+reEsc(s)+'(\\.service)?')], 'sudo systemctl restart '+s, 'Changing services needs admin rights.',
  ['$ systemctl restart '+s, 'Failed to restart '+s+'.service: Access denied', 'See system logs and \'systemctl status '+s+'.service\' for details.']]; });
tg('Filtering text', 1, ()=>{ const ip = ['10.0.0.5','10.0.0.9','10.0.0.5','10.0.0.9','10.0.0.5'];
  return ['uniq didn\'t group the repeats. Count each IP in ips.txt properly.', [R_('sort (\\./)?ips\\.txt \\| uniq -c( \\| sort -(nr|rn))?'), R_('cat ips\\.txt \\| sort \\| uniq -c( \\| sort -(nr|rn))?')], 'sort ips.txt | uniq -c', 'uniq only merges neighbours: sort first.',
  ['$ uniq -c ips.txt'].concat(ip.map(x=>'      1 '+x))]; });
tg('Encoding & hashing', 1, ()=>{ const f = pick(['secret.b64','data.b64']);
  return ['That encoded it again instead of decoding. Fix it.', [R_('base64 (-d|--decode) '+fileArg(f)), R_('cat '+fileArg(f)+' \\| base64 (-d|--decode)')], 'base64 -d '+f, 'Add -d.',
  ['$ base64 '+f, 'VkdobElIQmhjM04zYjNKa0lHbHpJR2hwWkdSbGJnbz0K']]; });
tg('Shell & environment', 1, ()=>{ const [v, x] = pick([['APP_ENV','prod'],['EDITOR','vim'],['PORT','8080']]);
  return ['That failed. Set the variable correctly.', [R_('export '+v+'='+reEsc(x))], 'export '+v+'='+x, 'No spaces around =.',
  ['$ export '+v+' = '+x, 'bash: export: `=\': not a valid identifier']]; });
tg('Networking', 1, ()=>{ const n = rnd(0,20);
  return ['That failed: the server doesn\'t use the normal SSH port. Bandit uses 2220.', [R_('ssh (-p ?2220 )?bandit'+n+'@bandit\\.labs\\.overthewire\\.org( -p ?2220)?')], 'ssh bandit'+n+'@bandit.labs.overthewire.org -p 2220', 'Add -p 2220.',
  ['$ ssh bandit'+n+'@bandit.labs.overthewire.org', 'ssh: connect to host bandit.labs.overthewire.org port 22: Connection refused']]; });
tg('Networking', 1, ()=>{ const h = pick(['10.0.0.5','db01.internal','8.8.8.8']);
  return ['That ping never stops (you pressed Ctrl+C). Send exactly 4 pings instead.', [R_('ping -c ?4 '+reEsc(h))], 'ping -c 4 '+h, '-c sets the count.',
  ['$ ping '+h, '64 bytes from '+h+': icmp_seq=1 ttl=63 time=0.8 ms', '64 bytes from '+h+': icmp_seq=2 ttl=63 time=0.7 ms', '... (still going) ^C']]; });
tg('Redirection', 1, ()=>{ const f = pick(['log.txt','notes.txt','history.txt']), w = pick(['done','deployed','checked']);
  return ['Oops: that erased everything in '+f+'. What should you have typed to add the line instead?', [R_('echo '+w+' >> ?'+reEsc(f))], 'echo "'+w+'" >> '+f, '>> appends; > overwrites.',
  ['$ echo "'+w+'" > '+f, '$ wc -l '+f, '1 '+f]]; });
tg('Finding', 1, ()=>{ const f = pick(['flag.txt','password.txt','notes.bak']);
  return ['Too much noise. Run the same search but hide the error messages.', [R_('find / -name '+reEsc(f)+' 2> ?/dev/null')], 'find / -name '+f+' 2>/dev/null', 'Errors go to stream 2. Send them to /dev/null.',
  ['$ find / -name '+f, 'find: \'/root\': Permission denied', 'find: \'/proc/1/task\': Permission denied', 'find: \'/etc/ssl/private\': Permission denied', '... 400 more lines ...']]; });
tg('Git', 1, ()=>{ const b = pick(['dev','staging','hotfix']);
  return ['That failed because the branch already exists. Just switch to it.', [R_('git (checkout|switch) '+b)], 'git switch '+b, 'Drop -b (that means "create").',
  ['$ git checkout -b '+b, 'fatal: a branch named \''+b+'\' already exists']]; });
tg('Admin', 2, ()=>{ const p = pick(['nmap','htop','tree']);
  return ['That failed. Install it the right way.', [R_('sudo apt(-get)? install (-y )?'+p+'( -y)?')], 'sudo apt install '+p, 'Installing software needs sudo.',
  ['$ apt install '+p, 'E: Could not open lock file /var/lib/dpkg/lock-frontend - open (13: Permission denied)', 'E: Unable to acquire the dpkg frontend lock, are you root?']]; });

/* ---- Multi-step scenarios (Bandit-style chains). Each step is [task, patterns, model, hint, output it prints];
   the next step shows that output, so you work from what you just "ran". Techniques only, never real level answers. ---- */
const TCHAIN = [];
const tgc = (sk, lv, title, f)=>TCHAIN.push({sk, lv, title, f});
function buildChain(c){
  const steps = c.f(), n = steps.length;
  return steps.map((st, i)=>{
    const t = st.slice(0, 4); t.push(c.lv); t.sk = c.sk; t.chain = {title:c.title, i, n};
    if(i > 0) t.out = ['$ '+steps[i-1][2]].concat(steps[i-1][4] || []);
    return t;
  });
}
const chainKey = steps=>steps[0].chain.title+'|'+steps.map(s=>s[2]).join('|');
function chainSet(n, lv, sk, recent){
  return freshSet(TCHAIN.filter(c=>(!lv || c.lv===lv) && (!sk || c.sk===sk)), n, buildChain, chainKey, recent);
}

tgc('Archives', 2, 'Peel a file compressed many times', ()=>{
  const layers = shuffle([['gzip compressed data','gz','gunzip data.gz','(gunzip|gzip -d) data\\.gz'], ['bzip2 compressed data','bz2','bzip2 -d data.bz2','(bunzip2|bzip2 -d) data\\.bz2'], ['XZ compressed data','xz','xz -d data.xz','(unxz|xz -d) data\\.xz']]).slice(0, 2);
  const steps = [];
  steps.push(['Check what kind of data the file "data" really is.', [R_('file (\\./)?data')], 'file data', 'file NAME', ['data: '+layers[0][0]]]);
  layers.forEach((L, i)=>{
    steps.push(['It\'s '+L[0].split(' ')[0]+'. Rename data to data.'+L[1]+' so the tool accepts it.', [R_('mv (\\./)?data (\\./)?data\\.'+L[1])], 'mv data data.'+L[1], 'mv OLD NEW', []]);
    steps.push(['Decompress data.'+L[1]+'.', [R_(L[3])], L[2], 'The matching tool with -d.', []]);
    steps.push(['Check the type again.', [R_('file (\\./)?data')], 'file data', 'file data', ['data: '+(layers[i+1] ? layers[i+1][0] : 'ASCII text')]]);
  });
  steps.push(['Plain text at last. Print it.', [R_('cat (\\./)?data'), R_('less (\\./)?data')], 'cat data', 'cat data', ['The password is <hidden in practice mode>']]);
  return steps;
});

tgc('Finding', 2, 'Find the one file that matches the clues', ()=>{
  const n = rnd(900,1200), d = 'maybehere'+pad2(rnd(0,19)), f = pick(['.file2','-file1','.hidden']);
  return [
    ['The clue: under inhere there is a regular file of exactly '+n+' bytes that is not executable. Find it.', [R_('find (\\./)?inhere/? (-type f -size '+n+'c (!|-not) -executable|-size '+n+'c -type f (!|-not) -executable|-type f (!|-not) -executable -size '+n+'c|(!|-not) -executable -type f -size '+n+'c|-size '+n+'c (!|-not) -executable -type f)')], 'find inhere -type f -size '+n+'c ! -executable', '-type f, -size Nc, ! -executable', ['inhere/'+d+'/'+f]],
    ['Check it really is human-readable.', [R_('file (\\./)?inhere/'+reEsc(d)+'/'+reEsc(f))], 'file inhere/'+d+'/'+f, 'file PATH', ['inhere/'+d+'/'+f+': ASCII text, with very long lines']],
    ['Print it.', [R_('cat (\\./)?inhere/'+reEsc(d)+'/'+reEsc(f))], 'cat inhere/'+d+'/'+f, 'cat PATH (copy it from the output)', []]
  ];
});

tgc('Filtering text', 2, 'Who is attacking the SSH server?', ()=>{
  const ips = ['203.0.113.'+rnd(2,99), '198.51.100.'+rnd(2,99), '192.0.2.'+rnd(2,99)], c = [rnd(200,500), rnd(30,90), rnd(2,15)];
  return [
    ['Count the failed SSH logins in /var/log/auth.log (lines with "Failed password").', [R_('(sudo )?grep -c Failed password /var/log/auth\\.log'), R_('(sudo )?grep Failed password /var/log/auth\\.log \\| wc -l')], 'grep -c "Failed password" /var/log/auth.log', 'grep -c "TEXT" FILE', [String(c[0]+c[1]+c[2])]],
    ['That\'s a lot. The source IPs are already saved one per line in ips.txt. Count each IP, most common first.', [R_('sort (\\./)?ips\\.txt \\| uniq -c \\| sort -(nr|rn)'), R_('cat ips\\.txt \\| sort \\| uniq -c \\| sort -(nr|rn)')], 'sort ips.txt | uniq -c | sort -nr', 'sort | uniq -c | sort -nr', ['    '+c[0]+' '+ips[0], '     '+c[1]+' '+ips[1], '      '+c[2]+' '+ips[2]]],
    ['Block the top offender with the Ubuntu firewall.', [R_('sudo ufw deny from '+reEsc(ips[0])), R_('sudo ufw insert 1 deny from '+reEsc(ips[0]))], 'sudo ufw deny from '+ips[0], 'sudo ufw deny from IP', ['Rule added']],
    ['Confirm the rule is active.', [R_('sudo ufw status( verbose| numbered)?')], 'sudo ufw status', 'ufw status', []]
  ];
});

tgc('Admin', 2, 'The website is down', ()=>{
  const pid = rnd(1000,9999), other = pick(['apache2','lighttpd']);
  return [
    ['Users say the site is down. Check the nginx service.', [R_('(sudo )?systemctl status nginx(\\.service)?')], 'systemctl status nginx', 'systemctl status NAME', ['● nginx.service - A high performance web server', '     Active: failed (Result: exit-code)']],
    ['It failed. Read the last 20 lines of its log.', [R_('(sudo )?journalctl -u nginx(\\.service)? -n ?20( --no-pager)?'), R_('(sudo )?journalctl -n ?20 -u nginx(\\.service)?')], 'journalctl -u nginx -n 20', 'journalctl -u NAME -n 20', ['nginx: [emerg] bind() to 0.0.0.0:80 failed (98: Address already in use)']],
    ['Something else holds port 80. Find out what.', [R_('sudo lsof -i ?(tcp)?:80'), R_('sudo ss -(ltnp|lntp|tlnp) \\| grep :80'), R_('sudo fuser 80/tcp')], 'sudo lsof -i :80', 'lsof -i :PORT', ['COMMAND   PID  USER  FD  TYPE NODE NAME', other.padEnd(9)+' '+pid+' root  4u  IPv4  TCP *:http (LISTEN)']],
    ['It\'s '+other+'. Stop that service.', [R_('sudo systemctl stop '+other+'(\\.service)?')], 'sudo systemctl stop '+other, 'sudo systemctl stop NAME', []],
    ['Stop it from coming back at boot too.', [R_('sudo systemctl disable (--now )?'+other+'(\\.service)?')], 'sudo systemctl disable '+other, 'systemctl disable NAME', []],
    ['Now start nginx.', [R_('sudo systemctl (start|restart) nginx(\\.service)?')], 'sudo systemctl start nginx', 'sudo systemctl start NAME', ['(no output means it worked)']]
  ];
});

tgc('Networking', 2, 'Find the TLS port that answers', ()=>{
  const ports = [rnd(31000,31199), rnd(31200,31399), rnd(31400,31599), rnd(31600,31799), rnd(31800,31999)], kinds = shuffle(['echo','ssl/echo','echo','ssl/unknown','echo']), t = ports[kinds.indexOf('ssl/unknown')];
  return [
    ['Scan localhost ports 31000 to 32000 and identify the services.', [R_('(sudo )?nmap (-sV )?-p ?31000-32000 (localhost|127\\.0\\.0\\.1)( -sV)?'), R_('(sudo )?nmap (localhost|127\\.0\\.0\\.1) (-sV )?-p ?31000-32000( -sV)?')], 'nmap -sV -p 31000-32000 localhost', 'nmap -sV -p FIRST-LAST HOST', ['PORT      STATE SERVICE'].concat(ports.map((p,i)=>p+'/tcp open  '+kinds[i]))],
    ['Connect with TLS to the SSL port that isn\'t a plain echo.', [R_('openssl s_client (-ign_eof |-quiet )?-connect (localhost|127\\.0\\.0\\.1):'+t+'( -ign_eof| -quiet)?'), R_('(ncat|nc) --ssl (localhost|127\\.0\\.0\\.1) '+t)], 'openssl s_client -connect localhost:'+t, 'The ssl/unknown one.', ['CONNECTED(00000003)', '---', '(type the current password and press Enter)']],
    ['It sent back a private key. Save it as key.pem, then lock its permissions so SSH will use it (owner read/write only).', [R_('chmod (600|400) (\\./)?key\\.pem'), R_('chmod (u=rw,go=|go-rwx) (\\./)?key\\.pem')], 'chmod 600 key.pem', 'SSH refuses keys others can read.', []],
    ['Log in to localhost as the next user (call them next) with that key.', [R_('ssh -i (\\./)?key\\.pem next@(localhost|127\\.0\\.0\\.1)( -p ?2220)?'), R_('ssh next@(localhost|127\\.0\\.0\\.1) -i (\\./)?key\\.pem( -p ?2220)?')], 'ssh -i key.pem next@localhost', 'ssh -i KEY USER@HOST', []]
  ];
});

tgc('Git', 2, 'A password was committed to the repo', ()=>{
  const h = ()=>Math.random().toString(16).slice(2,9), hs = [h(),h(),h()], b = pick(['dev','old-config']);
  return [
    ['Look at the commit history, one line each.', [R_('git log --oneline( --all)?')], 'git log --oneline', 'git log --oneline', [hs[0]+' remove password from config', hs[1]+' add config file', hs[2]+' initial commit']],
    ['Show the changes in the commit that removed the password.', [R_('git show '+hs[0])], 'git show '+hs[0], 'git show HASH', ['-db_password=<hidden in practice mode>', '+db_password=CHANGE_ME']],
    ['It\'s still in history. Check the other branches too.', [R_('git branch (-a|--all)')], 'git branch -a', 'git branch -a', ['* master', '  remotes/origin/'+b]],
    ['Switch to '+b+'.', [R_('git (checkout|switch) '+reEsc(b)), R_('git checkout (remotes/)?origin/'+reEsc(b))], 'git switch '+b, 'git switch NAME', []],
    ['Search the whole history with its changes for the word password.', [R_('git log -p( --all)? \\| grep (-i )?password'), R_('git log -p( --all)? -S ?password'), R_('git log (--all )?-p -S ?password')], 'git log -p | grep password', 'git log -p, piped into grep', []]
  ];
});

tgc('Encoding & hashing', 2, 'Unwrap an encoded message', ()=>{
  const f = pick(['message.b64','note.b64']);
  return [
    ['Decode '+f+' from base64 and save the result as step1.txt.', [R_('base64 (-d|--decode) (\\./)?'+reEsc(f)+' > ?step1\\.txt'), R_('cat '+reEsc(f)+' \\| base64 (-d|--decode) > ?step1\\.txt')], 'base64 -d '+f+' > step1.txt', 'base64 -d FILE > OUT', []],
    ['Look at step1.txt.', [R_('cat (\\./)?step1\\.txt')], 'cat step1.txt', 'cat', ['Gur cnffjbeq vf uvqqra va cenpgvpr zbqr']],
    ['The letters are shifted 13 places (ROT13). Decode step1.txt with tr.', [R_('cat (\\./)?step1\\.txt \\| tr A-Za-z N-ZA-Mn-za-m'), R_('tr A-Za-z N-ZA-Mn-za-m < ?(\\./)?step1\\.txt'), R_('cat (\\./)?step1\\.txt \\| tr a-zA-Z n-za-mN-ZA-M'), R_('tr a-zA-Z n-za-mN-ZA-M < ?(\\./)?step1\\.txt')], "tr 'A-Za-z' 'N-ZA-Mn-za-m' < step1.txt", "tr 'A-Za-z' 'N-ZA-Mn-za-m'", ['The password is hidden in practice mode']]
  ];
});

tgc('Users, processes & privilege', 1, 'The script won\'t run', ()=>{
  const f = pick(['backup.sh','report.sh','cleanup.sh']);
  return [
    ['Run ./'+f+'.', [R_('\\./'+reEsc(f)), R_('bash '+reEsc(f))], './'+f, 'Type ./ then the name.', ['bash: ./'+f+': Permission denied']],
    ['Denied. Look at its permissions.', [R_('ls -(l|la|al|lh) (\\./)?'+reEsc(f)), R_('stat (\\./)?'+reEsc(f))], 'ls -l '+f, 'ls -l FILE', ['-rw-r--r-- 1 alei alei 640 Oct 27 08:02 '+f]],
    ['No x anywhere. Make it executable for you.', [R_('chmod (\\+x|u\\+x|a\\+x|7[0-7][0-7]) (\\./)?'+reEsc(f))], 'chmod +x '+f, 'chmod +x', []],
    ['Run it again.', [R_('\\./'+reEsc(f))], './'+f, './'+f, ['Done. Report written to /tmp/out.txt']],
    ['Read what it wrote.', [R_('cat /tmp/out\\.txt'), R_('less /tmp/out\\.txt')], 'cat /tmp/out.txt', 'cat PATH', []]
  ];
});

/* ---- Randomized SQL console challenges, grouped by skill. Each returns [level, task, patterns, model, hint, result()] like SQLT. ---- */
const JT = '(tickets|t)', JU = '(users|u)';
const ON = 'from tickets( as t| t)? (inner )?join users( as u| u)? on ('+JT+'\\.assigned_to='+JU+'\\.id|'+JU+'\\.id='+JT+'\\.assigned_to)';
const both = (a,b)=>'('+a+','+b+'|'+b+','+a+')';
const STAT = ['open','closed','in_progress'], PRIO = ['high','medium','low'];
const SGEN = [
 {sk:'Filtering (WHERE)', lv:1, f:()=>{ const v = pick(STAT); return [1,'Show all tickets whose status is \''+v+'\'.',[R_("select\\*from tickets where status='"+v+"'")],"SELECT * FROM tickets WHERE status = '"+v+"';",'WHERE column = \'value\'',()=>({cols:TK.cols, rows:TK.rows.filter(r=>r[3]===v)})]; }},
 {sk:'Filtering (WHERE)', lv:1, f:()=>{ const v = pick(PRIO); return [1,'Show all tickets with priority \''+v+'\'.',[R_("select\\*from tickets where priority='"+v+"'")],"SELECT * FROM tickets WHERE priority = '"+v+"';",'WHERE column = \'value\'',()=>({cols:TK.cols, rows:TK.rows.filter(r=>r[2]===v)})]; }},
 {sk:'Filtering (WHERE)', lv:1, f:()=>{ const p = pick(PRIO), v = pick(STAT); return [1,'Show tickets with priority \''+p+'\' AND status \''+v+'\'.',[R_("select\\*from tickets where (priority='"+p+"' and status='"+v+"'|status='"+v+"' and priority='"+p+"')")],"SELECT * FROM tickets WHERE priority = '"+p+"' AND status = '"+v+"';",'Join two conditions with AND.',()=>({cols:TK.cols, rows:TK.rows.filter(r=>r[2]===p&&r[3]===v)})]; }},
 {sk:'Filtering (WHERE)', lv:1, f:()=>{ const [c,v] = pick([['department','IT'],['department','Finance'],['department','Operations'],['location','Houston'],['location','Katy']]);
     return [1,'Show all users whose '+c+' is \''+v+'\'.',[R_("select\\*from users where "+c+"='"+v+"'")],"SELECT * FROM users WHERE "+c+" = '"+v+"';",'This one uses the users table.',()=>({cols:US.cols, rows:US.rows.filter(r=>r[col(US,c)]===v)})]; }},
 {sk:'Filtering (WHERE)', lv:1, f:()=>{ const d = pick(TK.rows)[5]; return [1,'Show tickets created on or after '+d+'.',[R_("select\\*from tickets where created_at>='"+d+"'")],"SELECT * FROM tickets WHERE created_at >= '"+d+"';",'Dates compare like text in quotes. "On or after" is >=.',()=>({cols:TK.cols, rows:TK.rows.filter(r=>r[5]>=d)})]; }},
 {sk:'Searching text (LIKE)', lv:1, f:()=>{ const w = pick(['printer','password','pos','vpn','laptop','offline','frozen','setup','jam','reset','hire','terminal']); return [1,'Find tickets with "'+w+'" anywhere in the title.',[R_("select\\*from tickets where title like '%"+w+"%'")],"SELECT * FROM tickets WHERE title LIKE '%"+w+"%';",'LIKE with % on both sides.',()=>({cols:TK.cols, rows:TK.rows.filter(r=>r[1].toLowerCase().includes(w))})]; }},
 {sk:'Searching text (LIKE)', lv:1, f:()=>{ const l = pick(['P','N','V']); return [1,'Find tickets whose title starts with the letter '+l+'.',[R_("select\\*from tickets where title like '"+l.toLowerCase()+"%'")],"SELECT * FROM tickets WHERE title LIKE '"+l+"%';",'% only at the end means "starts with".',()=>({cols:TK.cols, rows:TK.rows.filter(r=>r[1].toLowerCase().startsWith(l.toLowerCase()))})]; }},
 {sk:'Searching text (LIKE)', lv:1, f:()=>{ const w = pick(['reset','frozen','setup','office','connecting']); return [1,'Find tickets whose title ends with "'+w+'".',[R_("select\\*from tickets where title like '%"+w+"'")],"SELECT * FROM tickets WHERE title LIKE '%"+w+"';",'% only at the start means "ends with".',()=>({cols:TK.cols, rows:TK.rows.filter(r=>r[1].toLowerCase().endsWith(w))})]; }},
 {sk:'Sorting & limiting', lv:1, f:()=>{ const n = rnd(1,5), desc = Math.random()<.5;
     return [1,'Show the '+n+' '+(desc?'newest':'oldest')+' ticket'+(n>1?'s':'')+' (by created_at).',[R_('select\\*from tickets order by created_at '+(desc?'desc ':'(asc )?')+'limit '+n)],'SELECT * FROM tickets ORDER BY created_at '+(desc?'DESC ':'')+'LIMIT '+n+';',(desc?'Newest first = DESC':'Oldest first is the default (ASC)')+', then LIMIT.',
       ()=>({cols:TK.cols, rows:TK.rows.slice().sort((a,b)=>desc?b[5].localeCompare(a[5]):a[5].localeCompare(b[5])).slice(0,n)})]; }},
 {sk:'Choosing columns', lv:1, f:()=>{ const [a,b] = shuffle(['title','priority','status','created_at']).slice(0,2);
     return [1,'Show only the '+a+' and '+b+' of every ticket.',[R_('select '+both(a,b)+' from tickets')],'SELECT '+a+', '+b+' FROM tickets;','List the columns, separated by commas.',()=>proj(TK,[a,b],TK.rows)]; }},
 {sk:'Counting & grouping', lv:1, f:()=>{ const v = pick(STAT); return [1,'How many tickets have status \''+v+'\'?',[new RegExp('^select '+CNT+"from tickets where status='"+v+"'$")],"SELECT COUNT(*) FROM tickets WHERE status = '"+v+"';",'COUNT(*) plus a WHERE.',()=>({cols:['count(*)'], rows:[[TK.rows.filter(r=>r[3]===v).length]]})]; }},
 {sk:'Counting & grouping', lv:1, f:()=>{ const v = pick(PRIO); return [1,'How many tickets have priority \''+v+'\'?',[new RegExp('^select '+CNT+"from tickets where priority='"+v+"'$")],"SELECT COUNT(*) FROM tickets WHERE priority = '"+v+"';",'COUNT(*) plus a WHERE.',()=>({cols:['count(*)'], rows:[[TK.rows.filter(r=>r[2]===v).length]]})]; }},
 {sk:'Counting & grouping', lv:1, f:()=>[1,'How many tickets have no one assigned?',[new RegExp('^select '+CNT+'from tickets where assigned_to is null$')],'SELECT COUNT(*) FROM tickets WHERE assigned_to IS NULL;','Empty values are NULL, and you test them with IS NULL (not = NULL).',()=>({cols:['count(*)'], rows:[[TK.rows.filter(r=>r[4]===null).length]]})]},
 {sk:'Counting & grouping', lv:2, f:()=>{ const c = pick(['status','priority']); return [2,'Show each '+c+' with how many tickets have it.',[new RegExp('^select '+c+','+CNT+'from tickets group by '+c+'$')],'SELECT '+c+', COUNT(*) FROM tickets GROUP BY '+c+';','GROUP BY the column, COUNT(*) per group.',()=>{ const m = new Map(); TK.rows.forEach(r=>m.set(r[col(TK,c)], (m.get(r[col(TK,c)])||0)+1)); return {cols:[c,'count(*)'], rows:[...m]}; }]; }},
 {sk:'Counting & grouping', lv:2, f:()=>{ const n = rnd(0,2); return [2,'Show each priority with its ticket count, keeping only priorities with more than '+n+' ticket'+(n===1?'':'s')+'.',[new RegExp('^select priority,'+CNT+'from tickets group by priority having count\\((\\*|id)\\)>'+n+'$')],'SELECT priority, COUNT(*) FROM tickets GROUP BY priority HAVING COUNT(*) > '+n+';','GROUP BY, then HAVING to filter the groups.',()=>({cols:['priority','count(*)'], rows:countBy(TK.rows,2).filter(x=>x[1]>n)})]; }},
 {sk:'Joins', lv:2, f:()=>{ const u = pick(US.rows.filter(r=>TK.rows.some(t=>t[4]===r[0])));
     return [2,'Using a JOIN, show the titles of tickets assigned to '+u[1]+'.',[new RegExp('^select ('+JT+'\\.)?title '+ON+' where ('+JU+'\\.)?name=\''+u[1]+'\'$')],'SELECT tickets.title FROM tickets JOIN users ON tickets.assigned_to = users.id WHERE users.name = \''+u[1]+'\';','JOIN users ON tickets.assigned_to = users.id, then WHERE on the name.',()=>({cols:['title'], rows:TK.rows.filter(t=>t[4]===u[0]).map(t=>[t[1]])})]; }},
 {sk:'Joins', lv:2, f:()=>[2,'Using a JOIN, show each person\'s name with how many tickets are assigned to them.',[new RegExp('^select ('+JU+'\\.)?name,'+CNT+ON+' group by ('+JU+'\\.)?name$')],'SELECT users.name, COUNT(*) FROM tickets JOIN users ON tickets.assigned_to = users.id GROUP BY users.name;','JOIN, then GROUP BY the name and COUNT(*).',
     ()=>{ const m = new Map(); TK.rows.filter(t=>t[4]!==null).forEach(t=>{ const nm = userName(t[4]); m.set(nm, (m.get(nm)||0)+1); }); return {cols:['name','count(*)'], rows:[...m]}; }]},
 {sk:'Joins', lv:2, f:()=>{ const p = pick(['high','low']); return [2,'Show the title and assignee name of every \''+p+'\' priority ticket that has an assignee.',[new RegExp('^select '+JT+'\\.title,'+JU+'\\.name '+ON+' where ('+JT+'\\.)?priority=\''+p+'\'$')],'SELECT tickets.title, users.name FROM tickets JOIN users ON tickets.assigned_to = users.id WHERE tickets.priority = \''+p+'\';','JOIN first, then WHERE tickets.priority.',
     ()=>({cols:['title','name'], rows:TK.rows.filter(t=>t[4]!==null && t[2]===p).map(t=>[t[1], userName(t[4])])})]; }},
 {sk:'Joins', lv:2, f:()=>[2,'Show every ticket\'s title with its assignee\'s name, keeping tickets that have no assignee.',[new RegExp('^select '+JT+'\\.title,'+JU+'\\.name '+ON.replace('(inner )?join','left (outer )?join')+'$')],'SELECT tickets.title, users.name FROM tickets LEFT JOIN users ON tickets.assigned_to = users.id;','LEFT JOIN keeps every row from the first table.',
     ()=>({cols:['title','name'], rows:TK.rows.map(t=>[t[1], userName(t[4])])})]},
 {sk:'Joins', lv:2, f:()=>{ const d = pick(['IT','Finance','Operations']); return [2,'Using a JOIN, show the titles of tickets assigned to people in the '+d+' department.',[new RegExp('^select ('+JT+'\\.)?title '+ON+' where ('+JU+'\\.)?department=\''+d+'\'$')],'SELECT tickets.title FROM tickets JOIN users ON tickets.assigned_to = users.id WHERE users.department = \''+d+'\';','JOIN users, then WHERE users.department.',
     ()=>({cols:['title'], rows:TK.rows.filter(t=>t[4]!==null && US.rows.find(u=>u[0]===t[4])[2]===d).map(t=>[t[1]])})]; }},
 {sk:'Joins', lv:2, f:()=>{ const loc = pick(['Houston','Katy']);
     return [2,'Show each ticket title with its assignee\'s name, only for people located in '+loc+'.',[new RegExp('^select '+JT+'\\.title,'+JU+'\\.name '+ON+' where ('+JU+'\\.)?location=\''+loc+'\'$')],'SELECT tickets.title, users.name FROM tickets JOIN users ON tickets.assigned_to = users.id WHERE users.location = \''+loc+'\';','JOIN first, then filter with WHERE users.location.',
       ()=>({cols:['title','name'], rows:TK.rows.filter(t=>t[4]!==null && US.rows.find(u=>u[0]===t[4])[3]===loc).map(t=>[t[1], userName(t[4])])})]; }},
 {sk:'Changing data (UPDATE / DELETE)', lv:2, f:()=>{ const id = pick(TK.rows)[0], p = pick(PRIO);
     return [2,'Change ticket '+id+'\'s priority to \''+p+'\'.',[R_("update tickets set priority='"+p+"' where id="+id)],"UPDATE tickets SET priority = '"+p+"' WHERE id = "+id+";",'UPDATE table SET column = value WHERE id = ...',()=>({msg:'1 row updated: ticket '+id+' now has priority '+p+'. (Practice only; the database resets.)'})]; }},
 {sk:'Changing data (UPDATE / DELETE)', lv:2, f:()=>{ const id = pick(TK.rows)[0];
     return [2,'Delete ticket '+id+' (and only that ticket).',[R_('delete from tickets where id='+id)],'DELETE FROM tickets WHERE id = '+id+';','DELETE FROM table WHERE ... (never forget the WHERE).',()=>({msg:'1 row deleted: ticket '+id+'. (Practice only; the database resets.)'})]; }}
];
const skillsOf = list=>[...new Set(list.map(g=>g.sk))];
function genTask(list, lv, sk){
  const pool = list.filter(g=>(!lv || g.lv===lv) && (!sk || g.sk===sk)); if(!pool.length) return null;
  const g = pick(pool), t = g.f(); if(t) t.sk = g.sk; return t;
}

/* ---- CompTIA gap-filling: Security+ domain 5 (governance, risk, compliance) and Network+ domain 4 (network security) ----
   Each generator records the objectives it covers ({obj:{exam code: [objective numbers]}}), checked against CompTIA's own
   exam objectives documents (see OBJECTIVES in exam.js). A term is only ever the right answer where that objective lists it;
   near-synonyms that would make a second option defensible are never offered together (the "not" lists). */
const S701_801 = (a, b)=>({'SY0-701':a, 'SY0-801':b});
/* scenario tables: [situation, answer, options that must not appear beside this answer, why the answer fits, close options].
   Close options are the lookalikes an exam would offer: when a row lists them, they are the only wrong options shown. The
   situation must then hold the one detail that rules each of them out (the "not" list is for pairs no wording can separate). */
const pickSc = (T, ALL)=>{ const [s, a, not, , near] = pick(T); return {s, a, wrongs:near || ALL.filter(x=>x!==a && !(not||[]).includes(x))}; };
/* a situation that already ends in its own question is shown as it is */
const scAsk = (s, q)=>/\?$/.test(s) ? s : '"'+s+'" '+q;
const money = n=>'$'+Math.round(n).toLocaleString('en-US');

const GOV_DOCS = [
  ["A signed two-page document says all customer data must be protected and that breaking the rules can lead to dismissal. It names no settings, tools or steps.", "Policy"],
  ["Leadership publishes a mandatory statement that remote work is allowed only on company-managed devices. How devices are managed is left to other documents.", "Policy"],
  ["A mandatory document lists the minimum: 14-character passwords, 256-bit AES on laptops, TLS 1.2 or newer. It doesn't say how to set any of them up.", "Standard"],
  ["Every server build must meet the same measurable settings, and a build that misses one fails review. The document says what the values are, not how to apply them.", "Standard"],
  ["To meet the encryption requirement, a technician opens a document and works through it: turn on BitLocker, save the recovery key, confirm the status, record the asset number.", "Procedure"],
  ["HR and IT follow the same ordered checklist each time someone leaves: disable the account, collect the badge, transfer the files.", "Procedure"],
  ["A document describes 16-character passphrases as good practice. The required minimum, set in another document, is 14, and nobody is penalized for stopping there.", "Guideline"],
  ["The security team publishes numbered tips for safer home Wi-Fi. Staff are encouraged to follow them, but nobody checks and there is no penalty.", "Guideline"]
];
const GOV_ALL = ['Policy', 'Standard', 'Procedure', 'Guideline'];
const GOV_WHY = {Policy:'A policy is management\'s high-level statement of what must happen and why.', Standard:'A standard is a specific, mandatory, measurable requirement that supports a policy.',
  Procedure:'A procedure is the step-by-step how-to for a task.', Guideline:'A guideline is recommended advice: helpful, but optional.'};
const DATA_ROLES = [
  ["A hospital hires a cloud company to store patient records. The hospital decides what is collected and why. Which role does the hospital have as an organization?", "Data controller"],
  ["A shop never touches its mailing list directly; an agency sends every email. The shop alone chose to collect birthdays and what to use them for. What is the shop?", "Data controller"],
  ["A payroll company stores, backs up and calculates with a client's staff data every month, but may only do what the client's contract instructs. What is the payroll company?", "Data processor"],
  ["An outside analytics firm runs reports on a retailer's customer data. It chooses its own software, but the retailer decides the purpose. What is the firm?", "Data processor"],
  ["The head of sales has never logged in to the database server, yet is the person accountable for the customer data and approves who gets access.", "Data owner"],
  ["Inside the company, a finance director sets the classification of the accounts data. IT then applies the matching controls. Which role is the director?", "Data owner"]
];
const ROLE_ALL = ['Data controller', 'Data processor', 'Data owner', 'Data custodian'];
const ROLE_WHY = {'Data controller':'The controller is the organization that decides why and how personal data is processed.',
  'Data processor':'The processor handles personal data on the controller\'s behalf and only on its instructions.',
  'Data owner':'The data owner is the senior person accountable for a set of data: they classify it and approve access.',
  'Data custodian':'The custodian looks after the data day to day: backups, storage, applying the access rules the owner sets.'};
const CUSTODY = [
  ["An administrator grants and removes access to the HR database every day, but only as the HR director has approved.", "Data custodian"],
  ["An employee encrypts, backs up and restores the sales data, and can read all of it, but can't decide its classification.", "Data custodian"],
  ["The HR director asks IT to give a new manager access to salary records. IT makes the change. Which role does the director have?", "Data owner"],
  ["A marketing lead decides the mailing list is Confidential. A database administrator then applies the encryption that label requires. Which role is the marketing lead?", "Data owner"]
];
const TREAT = [
  ["The company keeps running the risky service unchanged, but buys a policy that pays out if it is breached.", "Transfer"],
  ["A contract makes the hosting vendor cover the losses from an outage. The chance of an outage stays the same.", "Transfer"],
  ["Securing an old file-sharing service would cost too much, so the company shuts it down and stops offering it.", "Avoid"],
  ["After a risk review, leadership cancels a planned launch in one country, so the exposure never exists.", "Avoid"],
  ["The company keeps the internet-facing service, but adds MFA and patches it, knowing some risk remains.", "Mitigate"],
  ["Backups are tested monthly so that ransomware, if it still happens, would cost hours instead of weeks.", "Mitigate"],
  ["Insurance and a fix would each cost more than the likely loss, so management signs a document and changes nothing.", "Accept"],
  ["An old machine can't be patched for six months. The exception is approved in writing, with no extra controls and no insurance.", "Accept"]
];
const TREAT_ALL = ['Transfer', 'Accept', 'Avoid', 'Mitigate'];
const TREAT_WHY = {Transfer:'Transfer moves the financial impact to someone else (insurance, a contract). The organization is still accountable.',
  Avoid:'Avoid removes the risk by not doing the risky activity at all.', Mitigate:'Mitigate adds controls that lower the likelihood or the impact.',
  Accept:'Accept means a documented, approved decision to live with the risk, usually because fixing it costs more than it saves.'};
const RISK_TERMS = [
  ["A team scores each risk from 1 to 5 for likelihood and impact using expert judgment, then multiplies the two to rank them. No money is involved.", "Qualitative analysis", [], "", ["Quantitative analysis", "Risk register", "Business impact analysis"]],
  ["A team multiplies the value of an asset by the share lost in one incident, then by how many incidents it expects a year.", "Quantitative analysis", [], "", ["Qualitative analysis", "Business impact analysis", "Risk register"]],
  ["A document that management reviews monthly shows each threat, its rating, who owns it and which treatment was chosen.", "Risk register", [], "", ["Business impact analysis", "Qualitative analysis", "Risk appetite"]],
  ["The board states that it will pursue fast growth and accept moderate risk to get it, but almost none with patient safety.", "Risk appetite", [], "", ["Risk register", "Qualitative analysis", "Business impact analysis"]],
  ["A team interviews each department to learn which processes can't stop, and what each hour of downtime would cost. It isn't looking at how likely an outage is.", "Business impact analysis", [], "", ["Risk register", "Quantitative analysis", "Qualitative analysis"]]
];
const RISK_TERMS_ALL = [...new Set(RISK_TERMS.map(x=>x[1]))];
const RISK_TERMS_WHY = {'Qualitative analysis':'Qualitative analysis rates risks in words (High, Medium, Low); quantitative analysis puts money on them.',
  'Quantitative analysis':'Quantitative analysis uses numbers: SLE, ARO and ALE in dollars. Rating High, Medium or Low would be qualitative.',
  'Risk register':'The risk register is the list that tracks each risk, its owner and its treatment. A business impact analysis looks at functions, not individual risks.',
  'Risk appetite':'Risk appetite is how much risk leadership is willing to take on. The register records the risks; the appetite decides which ones are acceptable.',
  'Business impact analysis':'A business impact analysis (BIA) finds the critical functions and what an outage costs; it sets targets such as the RTO and RPO.'};
const RECOVERY = [
  ["The order system fails at 9:00. The plan says it must be taking orders again by 13:00, however long the repair itself usually takes.", "RTO (recovery time objective)"],
  ["Management sets four hours as the longest acceptable outage. It is a goal, not an average of past repairs.", "RTO (recovery time objective)"],
  ["The plan says that after any failure, the restored database may be at most 15 minutes behind. That number decides how often to copy the data.", "RPO (recovery point objective)"],
  ["A failure at noon is acceptable only if everything entered before 11:00 comes back.", "RPO (recovery point objective)"],
  ["Over the last year, a failed switch was back in service 3 hours after it broke, on average.", "MTTR (mean time to repair)"],
  ["Records show a drive model that can be repaired runs about 40,000 hours after each fix before it breaks again.", "MTBF (mean time between failures)"]
];
const RECOVERY_ALL = [...new Set(RECOVERY.map(x=>x[1]))];
const RECOVERY_WHY = {'RTO (recovery time objective)':'RTO is the target time to get service working again.',
  'RPO (recovery point objective)':'RPO is the most data, measured in time, the business can afford to lose.',
  'MTTR (mean time to repair)':'MTTR is the average time it takes to fix a failed device.',
  'MTBF (mean time between failures)':'MTBF is the average time a device runs between one failure and the next.'};
const AGREE_WHY = {'SLA (service-level agreement)':'An SLA sets measured service levels, such as uptime or response times, often with credits when they are missed.',
  'MOU (memorandum of understanding)':'An MOU records shared intent between parties and is not legally binding.',
  'NDA (non-disclosure agreement)':'An NDA is a promise to keep shared information secret.',
  'MSA (master service agreement)':'An MSA sets the general terms (payment, liability, confidentiality) for all future work with a vendor.',
  'SOW (statement of work)':'A SOW lists one project\'s deliverables, timeline and price.'};
const AUDIT_WHY = {'Right to be forgotten':'The right to be forgotten is a person asking an organization to erase the personal data it holds about them.',
  'Data retention':'Data retention is the rule for how long records are kept before they are deleted.',
  Attestation:'Attestation is a formal signed statement that the required controls are in place.',
  'Internal audit':'An internal audit is done by the organization\'s own audit team.',
  'External audit':'An external audit is done from outside, by regulators or an independent firm.'};
const PENTEST_WHY = {'Known environment':'In a known environment test the testers get full information: diagrams, code and credentials.',
  'Partially known environment':'In a partially known environment test the testers get some information, such as IP ranges or one account.',
  'Unknown environment':'In an unknown environment test the testers start with almost nothing, like an outside attacker.',
  'Passive reconnaissance':'Passive reconnaissance gathers public information without touching the target\'s systems.',
  'Active reconnaissance':'Active reconnaissance interacts with the target\'s systems, for example by scanning them.'};
const AGREE = [
  ["A signed document says support tickets must be answered within 15 minutes, and that the customer gets a credit in any month this is missed.", "SLA (service-level agreement)", [], "", ["SOW (statement of work)", "MSA (master service agreement)", "MOU (memorandum of understanding)"]],
  ["A cloud provider commits to 99.9% uptime, measured monthly. The document covers no project and no general legal terms.", "SLA (service-level agreement)", [], "", ["MSA (master service agreement)", "SOW (statement of work)", "MOU (memorandum of understanding)"]],
  ["Two universities sign a document describing how they plan to cooperate on security research. Neither could sue the other for not doing it.", "MOU (memorandum of understanding)", [], "", ["MSA (master service agreement)", "NDA (non-disclosure agreement)", "SOW (statement of work)"]],
  ["Before any work, price or cooperation is agreed, a consultant signs a binding promise about the network diagrams they are about to see.", "NDA (non-disclosure agreement)", [], "", ["MOU (memorandum of understanding)", "MSA (master service agreement)", "SOW (statement of work)"]],
  ["A binding contract sets payment terms, liability and confidentiality for every future project with a vendor. It names no project, deliverable or date.", "MSA (master service agreement)", [], "", ["SOW (statement of work)", "SLA (service-level agreement)", "MOU (memorandum of understanding)"]],
  ["Under general terms signed last year, a new document says: migrate 40 mailboxes by June 30 for $6,000.", "SOW (statement of work)", [], "", ["MSA (master service agreement)", "SLA (service-level agreement)", "MOU (memorandum of understanding)"]]
];
const AGREE_ALL = ['SLA (service-level agreement)', 'MOU (memorandum of understanding)', 'NDA (non-disclosure agreement)', 'MSA (master service agreement)', 'SOW (statement of work)'];
const VENDOR = [
  ["A year after signing, the bank inspects a vendor's controls. The vendor can't refuse, because of a line in the contract. What is that line?", "Right-to-audit clause", [], "", ["Due diligence", "Rules of engagement", "Penetration testing"]],
  ["A team reviews a vendor's finances, breach history and audit reports to decide whether to sign with it at all.", "Due diligence", [], "", ["Right-to-audit clause", "Conflict of interest", "Penetration testing"]],
  ["The review of two vendors was thorough and well documented, but the reviewer's spouse is a director at the winning one.", "Conflict of interest", [], "", ["Due diligence", "Right-to-audit clause", "Rules of engagement"]],
  ["Before anyone tries to break in, both sides sign a document listing the systems in scope, the allowed hours and an emergency contact.", "Rules of engagement", [], "", ["Penetration testing", "Right-to-audit clause", "Due diligence"]],
  ["With written permission and inside the agreed limits, a hired team exploits a flaw in the vendor's portal to see how far it leads.", "Penetration testing", [], "", ["Rules of engagement", "Right-to-audit clause", "Due diligence"]]
];
const VENDOR_ALL = [...new Set(VENDOR.map(x=>x[1]))];
const VENDOR_WHY = {'Right-to-audit clause':'A right-to-audit clause is a contract term that lets you check the vendor later. Due diligence is the checking you do before signing.',
  'Due diligence':'Due diligence is the research before choosing a vendor: finances, breach history, certifications.',
  'Conflict of interest':'A conflict of interest is a personal stake (shares, family, gifts) that could bias whoever chooses the vendor.',
  'Rules of engagement':'Rules of engagement set what testers may do, when, and how to stop: the limits, not the testing itself.',
  'Penetration testing':'Penetration testing actively tries to break in, with permission. A right-to-audit clause only gives you the right to check.'};
const CONSEQ = [
  ["After a breach, a data protection authority orders the company to pay 2% of its yearly revenue. It may keep operating, and its clients stay.", "Financial penalty (fines)"],
  ["No regulator acts and no contract is broken, but new sign-ups fall by a third after the breach is in the news.", "Reputational damage"],
  ["A payment firm pays no penalty, but the authority says it may no longer process cards.", "Loss of license"],
  ["A client invokes a security clause and claims agreed damages after the firm failed to encrypt its data. No regulator is involved.", "Contractual impacts"]
];
const CONSEQ_ALL = [...new Set(CONSEQ.map(x=>x[1]))];
const CONSEQ_WHY = {'Financial penalty (fines)':'A regulator ordering a payment is a financial penalty, a fine.',
  'Reputational damage':'Losing customers\' trust after bad news is reputational damage: nobody ordered it, but it costs business.',
  'Loss of license':'Losing a permit or license means the firm may no longer do that business at all.',
  'Contractual impacts':'A client ending or penalizing a contract because its security terms were broken is a contractual impact.'};
const AUDIT = [
  ["A former customer writes to a shop, and the shop must delete their data now, although its own schedule would keep it for two more years.", "Right to be forgotten", [], "", ["Data retention", "Attestation", "External audit"]],
  ["Records are securely deleted after 7 years, whether or not anyone asks for it.", "Data retention", [], "", ["Right to be forgotten", "Attestation", "Internal audit"]],
  ["No testing is done this month. An executive signs a formal statement that the required controls are in place, and is accountable if it is false.", "Attestation", [], "", ["Internal audit", "External audit", "Data retention"]],
  ["An independent team that reports to the board, not to IT, tests who has admin access. Its members are company employees.", "Internal audit", [], "", ["External audit", "Attestation", "Data retention"]],
  ["A regulator's examiners spend a week inside the bank, testing its controls against banking rules.", "External audit", ["Attestation"], "", ["Internal audit", "Data retention", "Right to be forgotten"]],
  ["The company chooses and pays an accounting firm to test its payment controls and report the results.", "External audit", ["Attestation"], "", ["Internal audit", "Data retention", "Right to be forgotten"]]
];
const AUDIT_ALL = ['Right to be forgotten', 'Data retention', 'Attestation', 'Internal audit', 'External audit'];
const PENTEST = [
  ["Testers receive source code, diagrams and admin credentials, so no time is spent on discovery.", "Known environment", [], "", ["Partially known environment", "Unknown environment", "Active reconnaissance"]],
  ["Testers get a signed contract and the company's name. They must find the addresses and systems themselves.", "Unknown environment", [], "", ["Partially known environment", "Known environment", "Passive reconnaissance"]],
  ["Testers get an ordinary user account and the in-scope IP ranges, but must work out the network layout themselves.", "Partially known environment", [], "", ["Known environment", "Unknown environment", "Active reconnaissance"]],
  ["A tester lists the company's subdomains from public certificate logs and job adverts. The company's servers never see a packet.", "Passive reconnaissance", [], "", ["Active reconnaissance", "Unknown environment", "Partially known environment"]],
  ["A tester connects to each public server just long enough to read the version in its banner, and exploits nothing.", "Active reconnaissance", [], "", ["Passive reconnaissance", "Unknown environment", "Partially known environment"]],
  ["Before trying any exploit, a tester sends packets to the company's web server to see which ports answer.", "Active reconnaissance", [], "", ["Passive reconnaissance", "Unknown environment", "Partially known environment"]]
];
const PENTEST_ALL = ['Known environment', 'Partially known environment', 'Unknown environment', 'Passive reconnaissance', 'Active reconnaissance'];
const AWARE = [
  ["An email that looks like it is from IT asks you to sign in through a link. You aren't sure whether it is real.", "Report it with the report-phishing button, without clicking",["Reply and ask IT whether it is real", "Delete it, so nobody clicks it by mistake", "Type the link's address in by hand instead"]],
  ["You find a USB stick labelled \"Salaries 2026\" in the parking lot.", "Hand it to security without plugging it in",["Scan it with antivirus before opening any file", "Open it on a PC that has no network connection", "Leave it there, so its owner can find it"]],
  ["Someone in a company jacket follows you through a badge-controlled door without badging in. They say they forgot their badge.", "Take them to reception to be checked in",["Let them in, and report it to security afterward", "Ask for their name and team, then let them in", "Badge them in yourself, so the entry is logged"]],
  ["Working in a café, you notice that the person behind you can see your screen.", "Move so that nobody is behind you",["Turn on the company VPN", "Shorten the screen lock time", "Switch from the café Wi-Fi to your phone's hotspot"]],
  ["A caller from \"the help desk\" knows your name, manager and laptop model. They ask for the code in your authenticator app.", "Hang up and call the help desk on its known number",["Ask for their employee number before you give it", "Call back on the number they called from", "Give the code, then change your password at once"]],
  ["A colleague is locked out before a deadline and asks to use your login for ten minutes, while you watch.", "Decline, and help them reach the help desk",["Sign in for them and stay beside them", "Share it, then change your password right after", "Ask your manager to approve it first"]]
];
const AWARE_WHY = {
  "Reply and ask IT whether it is real": "A reply goes to whoever sent the email, and an attacker will simply say yes.",
  "Delete it, so nobody clicks it by mistake": "Deleting protects only you. Security needs the report to find and warn the others who got it.",
  "Type the link's address in by hand instead": "Typing the same address leads to the same fake page as clicking it.",
  "Scan it with antivirus before opening any file": "The stick can attack the moment it is plugged in, and antivirus can miss new malware.",
  "Open it on a PC that has no network connection": "The stick can still infect that PC, and the malware can spread when the PC is used again.",
  "Leave it there, so its owner can find it": "The next person may plug it in. Security needs to have it.",
  "Let them in, and report it to security afterward": "By the time security reads the report, the stranger has been inside for a while.",
  "Ask for their name and team, then let them in": "Names and teams are easy to find online, so a right answer proves nothing.",
  "Badge them in yourself, so the entry is logged": "The log would show you, not them, and an unchecked person would still be inside.",
  "Turn on the company VPN": "A VPN protects data on the network. It doesn't hide the screen from someone behind you.",
  "Shorten the screen lock time": "The lock only helps when you stop working. The person can read the screen while you use it.",
  "Switch from the café Wi-Fi to your phone's hotspot": "A hotspot protects the connection, but the person behind you can still read the screen.",
  "Ask for their employee number before you give it": "An attacker can invent a number, and the real help desk never needs your code.",
  "Call back on the number they called from": "That number belongs to the caller, and caller ID can be faked. Use the number you already know.",
  "Give the code, then change your password at once": "The code lets them in within seconds, so a later password change is too late.",
  "Sign in for them and stay beside them": "Everything they do would still be recorded under your name.",
  "Share it, then change your password right after": "During those ten minutes nobody could tell who did what, and sharing logins breaks policy.",
  "Ask your manager to approve it first": "A manager can't make a shared login accountable. The help desk can unlock the colleague's own account."
};
const NET_ATK = [
  ["A switch suddenly sends every frame out of every port, because its address table was filled with fake entries.", "MAC flooding", [], "", ["ARP poisoning (spoofing)", "VLAN hopping", "Rogue DHCP server"]],
  ["On one subnet, PCs send traffic for the gateway's IP address to an attacker's network card. Names and IP settings are all correct.", "ARP poisoning (spoofing)", ["On-path attack"], "", ["DNS poisoning (spoofing)", "MAC flooding", "VLAN hopping"]],
  ["Users type the bank's correct address and reach a fake site. Their gateway and IP settings are correct, but the name gives the wrong IP address.", "DNS poisoning (spoofing)", ["On-path attack"], "", ["ARP poisoning (spoofing)", "Rogue DHCP server", "MAC flooding"]],
  ["An attacker's laptop persuades a switch to treat its port as a trunk, and then reaches the finance network.", "VLAN hopping", [], "", ["MAC flooding", "ARP poisoning (spoofing)", "Rogue DHCP server"]],
  ["A frame carries two 802.1Q tags. The first switch removes one, and the frame arrives in a network its sender isn't on.", "VLAN hopping", [], "", ["ARP poisoning (spoofing)", "MAC flooding", "Rogue DHCP server"]],
  ["New laptops on a floor get a wrong default gateway along with their IP address. Laptops with fixed settings are fine.", "Rogue DHCP server", ["On-path attack", "ARP poisoning (spoofing)"], "", ["DNS poisoning (spoofing)", "MAC flooding", "VLAN hopping"]],
  ["An employee, meaning no harm, plugs a home wireless router into a desk port and gives it its own network name.", "Rogue access point (AP)", ["Evil twin", "Rogue DHCP server"], "", ["MAC flooding", "VLAN hopping", "Tailgating"]],
  ["Outside an office, a stranger's laptop broadcasts the company's Wi-Fi name with a stronger signal, and phones join it by themselves.", "Evil twin", ["Rogue access point (AP)", "On-path attack"], "", ["DNS poisoning (spoofing)", "Rogue DHCP server", "ARP poisoning (spoofing)"]],
  ["A shop's site stops responding. Each of 50,000 addresses sent only a few ordinary-looking requests a second.", "DDoS (distributed denial of service)", [], "", ["MAC flooding", "DNS poisoning (spoofing)", "Rogue DHCP server"]],
  ["A user reaches the real website and everything works, but someone in the middle reads and passes on each message.", "On-path attack", ["ARP poisoning (spoofing)", "DNS poisoning (spoofing)", "Evil twin", "Rogue DHCP server"], "", ["MAC flooding", "VLAN hopping", "DDoS (distributed denial of service)"]],
  ["An employee badges in. A stranger carrying boxes slips through the same door behind them.", "Tailgating", [], "", ["Shoulder surfing", "Dumpster diving", "Evil twin"]],
  ["On a train, a stranger films a worker's screen and learns their password. No device was touched.", "Shoulder surfing", [], "", ["Tailgating", "Dumpster diving", "On-path attack"]],
  ["A printed network diagram was thrown away whole, and an attacker finds it that night.", "Dumpster diving", [], "", ["Shoulder surfing", "Tailgating", "On-path attack"]]
];
const NET_ATK_ALL = [...new Set(NET_ATK.map(x=>x[1]))];
const NET_ATK_WHY = {'MAC flooding':'MAC flooding overfills the switch\'s address table so it floods frames everywhere. ARP poisoning instead lies about which MAC owns an IP.',
  'ARP poisoning (spoofing)':'ARP poisoning sends forged ARP replies that tie the attacker\'s MAC to another device\'s IP; it is a common way to get on-path.',
  'DNS poisoning (spoofing)':'DNS poisoning plants a forged record, so a name resolves to the attacker\'s address. It works on names, not on MAC or IP tables.',
  'VLAN hopping':'VLAN hopping reaches another VLAN by forming a trunk (switch spoofing) or by double tagging frames.',
  'Rogue DHCP server':'A rogue DHCP server hands out wrong settings, such as an attacker\'s gateway. A rogue access point adds unapproved Wi-Fi instead.',
  'Rogue access point (AP)':'A rogue access point is unapproved wireless hardware on your own network. An evil twin is a fake network that imitates yours.',
  'Evil twin':'An evil twin copies a real network\'s name to lure devices onto the attacker\'s Wi-Fi. A rogue access point is just unapproved hardware.',
  'DDoS (distributed denial of service)':'A DDoS floods a service from many machines at once until it stops answering.',
  'On-path attack':'On-path means relaying and reading traffic between two parties; ARP poisoning, DNS spoofing, rogue DHCP servers and evil twins are ways to get there.',
  'Tailgating':'Tailgating is following someone through a controlled door without badging in.', 'Shoulder surfing':'Shoulder surfing is watching someone type or read sensitive information.',
  'Dumpster diving':'Dumpster diving is searching rubbish or recycling for useful information.'};
const NET_DEF = [
  ["Four wall jacks in an empty meeting room are live. Nobody needs them. What is the simplest fix?", "Disable unused ports", ["Port security", "802.1X", "MAC filtering", "Network segmentation"], "", ["Change default passwords", "ACL (access control list)", "URL filtering"]],
  ["A new, fully patched switch accepts a login that is printed in its public manual.", "Change default passwords", [], "", ["Disable unused ports", "ACL (access control list)", "MAC filtering"]],
  ["A switch port must stay blocked until the user proves who they are to a central server.", "802.1X", ["Port security", "MAC filtering"], "", ["ACL (access control list)", "Network segmentation", "URL filtering"]],
  ["A desk port must accept one hardware address and shut down if a second one appears.", "Port security", ["MAC filtering", "802.1X"], "", ["ACL (access control list)", "Network segmentation", "Disable unused ports"]],
  ["A small office's Wi-Fi should let in only devices whose hardware addresses are listed. Everyone uses the same password.", "MAC filtering", ["Port security", "802.1X"], "", ["ACL (access control list)", "URL filtering", "Network segmentation"]],
  ["A public web server must be reachable from the internet. If it is hacked, the internal LAN must stay protected.", "Screened subnet", ["Network segmentation", "ACL (access control list)"], "", ["Honeypot", "URL filtering", "802.1X"]],
  ["Staff may use the web, but not certain categories of site, such as gambling. The sites' IP addresses change often.", "URL filtering", [], "", ["ACL (access control list)", "Screened subnet", "Network segmentation"]],
  ["Smart cameras can't be patched. If one is hacked, it must not be able to reach the finance PCs.", "Network segmentation", ["Screened subnet", "ACL (access control list)"], "", ["802.1X", "Port security", "URL filtering"]],
  ["A team wants to learn how attackers behave once inside, without risking any real system.", "Honeypot", [], "", ["Screened subnet", "Network segmentation", "URL filtering"]],
  ["A router must drop everything from the guest network to 10.0.0.0/8, except DNS on port 53.", "ACL (access control list)", ["Network segmentation", "Screened subnet"], "", ["URL filtering", "802.1X", "Port security"]]
];
const NET_DEF_ALL = [...new Set(NET_DEF.map(x=>x[1]))];
const NET_DEF_WHY = {'Disable unused ports':'A port nobody needs should simply be off: shutting it down beats trying to control who plugs in.',
  'Change default passwords':'Default logins are published online, so changing them is the first hardening step.',
  '802.1X':'802.1X makes the port wait until the user or device authenticates, usually against a RADIUS server. Port security only looks at MAC addresses.',
  'Port security':'Port security limits a switch port to known MAC addresses and can shut it down on a violation. 802.1X checks credentials instead.',
  'MAC filtering':'MAC filtering allowlists hardware addresses. It is easy to fake, so treat it as a weak control.',
  'Screened subnet':'A screened subnet holds public-facing servers between the internet and the internal network.',
  'URL filtering':'URL filtering blocks web addresses or categories of sites.',
  'Network segmentation':'Segmentation puts groups of devices (IoT, guests, finance) on separate networks so one can\'t reach another.',
  'Honeypot':'A honeypot is a decoy that attracts attackers and records what they do.',
  'ACL (access control list)':'An ACL permits or denies traffic by address, protocol and port, read top to bottom.'};
const AAA = [
  ["A VPN gateway sends each user's sign-in to a central server, which answers yes or no together with the user's access settings in one reply.", "RADIUS"],
  ["An access point uses 802.1X. Which protocol does it usually use to pass the sign-in to the authentication server?", "RADIUS"],
  ["Junior engineers may sign in to a router, but each command they type is checked with a central server before it runs.", "TACACS+"],
  ["A sign-in server needs to look up which groups a user belongs to, so it searches the company directory. Which protocol does it use for the search?", "LDAP"],
  ["A cloud app never sees a user's password. The company's identity provider sends it a signed XML statement instead.", "SAML"]
];
const AAA_ALL = [...new Set(AAA.map(x=>x[1]))];
const AAA_WHY = {RADIUS:'RADIUS (Remote Authentication Dial-In User Service) checks users who connect to the network: Wi-Fi, VPN, 802.1X.',
  'TACACS+':'TACACS+ (Terminal Access Controller Access-Control System Plus) is built for device administration: it separates sign-in, per-command authorization and logging.',
  LDAP:'LDAP (Lightweight Directory Access Protocol) reads and searches a directory of users and groups.',
  SAML:'SAML (Security Assertion Markup Language) carries a signed XML sign-in assertion from an identity provider to an app: single sign-on.'};
const REGS = [
  ["A European shop keeps customers' card numbers. Which rules apply because of the card numbers, not because of where the customers live?", "PCI DSS"],
  ["A U.S. shop with no office abroad collects names and emails from people in France who order from it.", "GDPR"],
  ["A law says citizens' health records may be read by foreign doctors, but must be stored on servers inside the country.", "Data locality"],
  ["An admin page refuses a correct password because the device is outside the office's area.", "Geofencing"]
];
const REGS_ALL = [...new Set(REGS.map(x=>x[1]))];
const REGS_WHY = {'PCI DSS':'PCI DSS (Payment Card Industry Data Security Standard) applies wherever card numbers are stored, processed or sent.',
  GDPR:'GDPR (General Data Protection Regulation) is the EU law on personal data of people in the European Union.',
  'Data locality':'Data locality rules say where data must physically be stored.', Geofencing:'Geofencing allows or blocks access by the device\'s location.'};

GEN.sec[2].push(
  sk('Governance & policy', ()=>{ const {s, a, wrongs} = pickSc(GOV_DOCS, GOV_ALL);
      return mcq('sec',2,scAsk(s, 'Which kind of governance document is this?'), a, wrongs, GOV_WHY[a]+' Policy says what and why; standards make it specific and mandatory; procedures say how, step by step; guidelines advise.', GOV_WHY); },
    {lookup:true, obj:S701_801(['5.1'], ['5.1'])}),
  sk('Governance & policy', ()=>{ const {s, a, wrongs} = pickSc(DATA_ROLES, ROLE_ALL);
      return mcq('sec',2,scAsk(s, 'Which role is this?'), a, wrongs, ROLE_WHY[a], ROLE_WHY); },
    {lookup:true, obj:S701_801(['5.1'], ['3.3', '5.4'])}),
  sk('Governance & policy', ()=>{ const {s, a, wrongs} = pickSc(CUSTODY, ROLE_ALL);
      return mcq('sec',2,scAsk(s, 'Which role is this?'), a, wrongs, ROLE_WHY[a]+' The owner decides; the custodian carries it out.', ROLE_WHY); },
    {lookup:true, obj:S701_801(['5.1'], ['3.3'])}),
  sk('Risk management', ()=>{ const av = rnd(5, 150) * 2000, ef = pick([10, 20, 25, 40, 50, 60, 75]), yrs = pick([2, 4, 5, 10]), aro = 1 / yrs;
      const sle = av * ef / 100, ale = sle * aro, askAle = Math.random() < .5;
      const q = 'Equipment worth '+money(av)+' would lose about '+ef+'% of its value in one incident (the exposure factor). Incidents like this happen about once every '+yrs+' years. What is the '+(askAle ? 'annualized loss expectancy (ALE)' : 'single loss expectancy (SLE)')+'?';
      const right = money(askAle ? ale : sle);
      const wrong = askAle ? [money(sle), money(av * aro), money(sle * yrs), money(av), money(ale * 2), money(ale / 2)] : [money(av), money(av * aro), money(av * (100 - ef) / 100), money(sle * aro), money(sle * 2), money(sle / 2)];
      const said = askAle ? ['That is the SLE, the loss from one incident, before multiplying by the ARO.', 'That multiplies the full asset value by the ARO and skips the exposure factor.',
          'That multiplies the SLE by '+yrs+' years instead of by the ARO (1/'+yrs+').', 'That is the full asset value, not a yearly loss.', 'That is double the ALE.', 'That is half the ALE.']
        : ['That is the full asset value, but one incident destroys only '+ef+'% of it.', 'That multiplies the asset value by the ARO, which is neither the SLE nor the ALE.',
          'That is the value left after the incident, not the loss.', 'That is the ALE (SLE × ARO), the yearly figure, not the loss from one incident.', 'That is double the SLE.', 'That is half the SLE.'];
      const whyOf = new Map(); wrong.forEach((w, k)=>{ if(!whyOf.has(w)) whyOf.set(w, said[k]); });
      return mcq('sec',2,q, right, wrong, 'SLE = asset value × exposure factor = '+money(av)+' × '+ef+'% = '+money(sle)+'. ARO (annualized rate of occurrence) = 1/'+yrs+' = '+aro+'. ALE = SLE × ARO = '+money(ale)+' a year. (The exposure factor is the share of the value one incident destroys.)', whyOf); },
    {obj:S701_801(['5.2'], ['5.2'])}),
  sk('Risk management', ()=>{ const {s, a, wrongs} = pickSc(TREAT, TREAT_ALL);
      return mcq('sec',2,scAsk(s, 'Which risk treatment is this?'), a, wrongs, TREAT_WHY[a], TREAT_WHY); },
    {lookup:true, obj:S701_801(['5.2'], ['5.2'])}),
  sk('Risk management', ()=>{ const {s, a, wrongs} = pickSc(RISK_TERMS, RISK_TERMS_ALL);
      return mcq('sec',2,scAsk(s, 'What is this called?'), a, wrongs, RISK_TERMS_WHY[a], RISK_TERMS_WHY); },
    {lookup:true, obj:S701_801(['5.2'], ['5.2'])}),
  sk('Risk management', ()=>{ const {s, a, wrongs} = pickSc(RECOVERY, RECOVERY_ALL);
      return mcq('sec',2,scAsk(s, 'Which measure is this?'), a, wrongs, 'RTO = the target time to restore service. RPO = how much data (in time) you can lose. MTTR = average time to fix. MTBF = average time between failures.', RECOVERY_WHY); },
    {lookup:true, obj:S701_801(['5.2'], ['3.4'])}),
  sk('Risk management', ()=>{ const rpo = pick([1, 2, 4, 6, 12, 24]), every = pick([1, 2, 4, 6, 8, 12, 24].filter(h=>h !== rpo));
      const ok = every <= rpo;
      return mcq('sec',2,'The business can afford to lose at most '+rpo+' hour'+(rpo > 1 ? 's' : '')+' of order data (its RPO, recovery point objective). Backups run every '+every+' hour'+(every > 1 ? 's' : '')+'. Does the backup schedule meet the RPO?',
        ok ? 'Yes: at worst '+every+' hour'+(every > 1 ? 's' : '')+' of data is lost, within the RPO' : 'No: up to '+every+' hours of data could be lost, more than the RPO allows',
        [ok ? 'No: up to '+every+' hours of data could be lost, more than the RPO allows' : 'Yes: at worst '+every+' hour'+(every > 1 ? 's' : '')+' of data is lost, within the RPO', 'It depends on the RTO (recovery time objective), not the backups', 'It depends on how fast the restore runs (MTTR)'],
        'Data written just after a backup is lost if the system fails just before the next one, so the worst case is one full backup interval ('+every+'h) against an RPO of '+rpo+'h. How long the restore takes is the RTO side, a different question.',
        o=>o.startsWith('Yes') ? every+' hours of data could be lost, more than the '+rpo+'-hour RPO allows.' : o.startsWith('No') ? 'At worst '+every+' hour'+(every > 1 ? 's' : '')+' of data is lost, which is within the '+rpo+'-hour RPO.'
          : o.includes('RTO') ? 'The RTO is about how fast service comes back, not how much data the backups can lose.' : 'Restore speed (MTTR) is about time to fix, not how much data the backups can lose.'); },
    {obj:S701_801(['5.2'], ['3.4'])}),
  sk('Third-party risk', ()=>{ const {s, a, wrongs} = pickSc(AGREE, AGREE_ALL);
      return mcq('sec',2,scAsk(s, 'Which agreement is this?'), a, wrongs, a+'. SLA = measured service levels; MOU = shared intent, not binding; NDA = keep it secret; MSA = the general terms for all work; SOW = one project\'s deliverables, timeline and price.', AGREE_WHY); },
    {lookup:true, obj:S701_801(['5.3'], ['5.3'])}),
  sk('Third-party risk', ()=>{ const {s, a, wrongs} = pickSc(VENDOR, VENDOR_ALL);
      return mcq('sec',2,scAsk(s, 'Which part of managing vendor risk is this?'), a, wrongs, VENDOR_WHY[a], VENDOR_WHY); },
    {lookup:true, obj:S701_801(['5.3'], ['5.3'])}),
  sk('Compliance & audits', ()=>{ const {s, a, wrongs} = pickSc(CONSEQ, CONSEQ_ALL);
      return mcq('sec',2,scAsk(s, 'Which consequence of non-compliance is this?'), a, wrongs, CONSEQ_WHY[a], CONSEQ_WHY); },
    {lookup:true, obj:S701_801(['5.4'], ['5.4'])}),
  sk('Compliance & audits', ()=>{ const {s, a, wrongs} = pickSc(AUDIT, AUDIT_ALL);
      return mcq('sec',2,scAsk(s, 'What is this?'), a, wrongs, a+'. Internal audits are done by the organization\'s own auditors; external audits by regulators or independent firms.', AUDIT_WHY); },
    {lookup:true, obj:S701_801(['5.4', '5.5'], ['5.4', '5.5'])}),
  sk('Compliance & audits', ()=>{ const {s, a, wrongs} = pickSc(PENTEST, PENTEST_ALL);
      return mcq('sec',2,'Penetration test: "'+s+'" Which term fits?', a, wrongs, 'Known, partially known and unknown environment = how much the testers are told. Passive reconnaissance gathers public information without touching the target; active reconnaissance interacts with its systems.', PENTEST_WHY); },
    {lookup:true, obj:S701_801(['5.5'], ['5.5'])}),
  sk('Security awareness', ()=>{ const [s, a, w] = pick(AWARE);
      return mcq('sec',2,'"'+s+'" What should you do?', a, w, a+'. When a request feels off, check it through a channel you already trust, and report it to security: reporting is what lets them protect everyone else.', AWARE_WHY); },
    {lookup:true, obj:S701_801(['5.6'], ['5.6'])}),
  sk('Security awareness', ()=>{ const n = pick([200, 300, 400, 500, 800, 1000]), cp = rnd(3, 30), rp = rnd(5, 60), clicked = n * cp / 100, reported = n * rp / 100, askClick = Math.random() < .5;
      const right = (askClick ? cp : rp)+'%', other = (askClick ? rp : cp)+'%', what = askClick ? 'click' : 'report';
      const rateWhy = new Map(); [[other, 'That is the '+(askClick ? 'report' : 'click')+' rate, not the '+what+' rate.'], [(cp + rp)+'%', 'That adds the click and report rates together.'],
        [(100 - (askClick ? cp : rp))+'%', 'That is the share of staff who did not '+what+'.'], [Math.min(99, 2 * (askClick ? cp : rp))+'%', 'That is about double the real '+what+' rate.'],
        [Math.max(1, Math.round((askClick ? cp : rp) / 2))+'%', 'That is about half the real '+what+' rate.']].forEach(([v, r])=>{ if(!rateWhy.has(v)) rateWhy.set(v, r); });
      return mcq('sec',2,'A phishing simulation goes to '+n+' staff. '+clicked+' click the link and '+reported+' report the email. What is the '+(askClick ? 'click' : 'report')+' rate?', right,
        [other, (cp + rp)+'%', (100 - (askClick ? cp : rp))+'%', Math.min(99, 2 * (askClick ? cp : rp))+'%', Math.max(1, Math.round((askClick ? cp : rp) / 2))+'%'],
        (askClick ? clicked : reported)+' of '+n+' = '+right+'. Over repeated campaigns, a falling click rate and a rising report rate show the training is working.', rateWhy); },
    {obj:S701_801(['5.6'], ['5.6'])})
);
/* Security tools by job (Security+ security operations): which kind of tool fits a task. Concepts only: no commands,
   no attack steps, and every testing job is marked as authorized. Answers come from this fixed table. */
const SEC_TOOLS = [
  ["Read the exact contents of the traffic between two servers, without blocking anything", "A packet capture tool (Wireshark, tcpdump)",[],"",["An IDS/IPS (Snort, Suricata)", "A network scanner (Nmap)", "A web testing proxy (Burp Suite, OWASP ZAP)"]],
  ["Raise one alert from events in the firewall, server and email logs together", "A SIEM (Splunk, Microsoft Sentinel)",[],"",["An IDS/IPS (Snort, Suricata)", "EDR (Microsoft Defender for Endpoint, CrowdStrike Falcon)", "A vulnerability scanner (Nessus, OpenVAS)"]],
  ["Drop packets that match a known attack as they cross the network, before they reach any host", "An IDS/IPS (Snort, Suricata)",[],"",["A packet capture tool (Wireshark, tcpdump)", "EDR (Microsoft Defender for Endpoint, CrowdStrike Falcon)", "A network scanner (Nmap)"]],
  ["See which process started an attack on one laptop, then isolate that laptop", "EDR (Microsoft Defender for Endpoint, CrowdStrike Falcon)",[],"",["A SIEM (Splunk, Microsoft Sentinel)", "An IDS/IPS (Snort, Suricata)", "A file reputation lookup (VirusTotal)"]],
  ["List which hosts and open ports answer on a network you are authorized to test, without checking for missing patches", "A network scanner (Nmap)",[],"",["A vulnerability scanner (Nessus, OpenVAS)", "A packet capture tool (Wireshark, tcpdump)", "An IDS/IPS (Snort, Suricata)"]],
  ["Change and resend one web request to see how the app reacts, on an app you are authorized to test", "A web testing proxy (Burp Suite, OWASP ZAP)",[],"",["A packet capture tool (Wireshark, tcpdump)", "A vulnerability scanner (Nessus, OpenVAS)", "A network scanner (Nmap)"]],
  ["Test offline how many of your company's own stored password hashes are weak, in an authorized audit", "A password auditing tool (Hashcat, John the Ripper)",[],"",["A file reputation lookup (VirusTotal)", "A vulnerability scanner (Nessus, OpenVAS)", "A web testing proxy (Burp Suite, OWASP ZAP)"]],
  ["Copy a suspect drive bit by bit, and be able to show later that the copy matches", "A forensic imager (FTK Imager, dd) plus a hash of the copy",[],"",["A file reputation lookup (VirusTotal)", "A packet capture tool (Wireshark, tcpdump)", "EDR (Microsoft Defender for Endpoint, CrowdStrike Falcon)"]],
  ["Learn whether antivirus engines already know a file, by its hash, without opening it", "A file reputation lookup (VirusTotal)",[],"",["EDR (Microsoft Defender for Endpoint, CrowdStrike Falcon)", "A password auditing tool (Hashcat, John the Ripper)", "A forensic imager (FTK Imager, dd) plus a hash of the copy"]],
  ["Report which servers are missing patches for known flaws, without exploiting them", "A vulnerability scanner (Nessus, OpenVAS)",[],"",["A network scanner (Nmap)", "EDR (Microsoft Defender for Endpoint, CrowdStrike Falcon)", "A SIEM (Splunk, Microsoft Sentinel)"]]
];
GEN.sec[2].push(
  sk('Security tools by job', ()=>{ const {s:job, a:tool, wrongs} = pickSc(SEC_TOOLS, SEC_TOOLS.map(t=>t[1]));
      return mcq('sec',2,'Which kind of tool fits this job: <b>'+job+'</b>?', tool, wrongs, 'Know a tool by its job first: '+tool+'. The names change; the job stays.', o=>{ const t = SEC_TOOLS.find(x=>x[1]===o); return t ? 'That kind of tool is for a different job: '+lc1(t[0])+'.' : ''; }); }, {lookup:true})
);
/* Security+ SY0-801 domain 2 (Threats, Vulnerabilities, and Attacks): who attacks and why (2.2), how they get in (2.3),
   which weaknesses they use (2.1, 2.4), what an attack looks like in the logs (2.5) and AI-specific threats (2.6).
   Every answer is a term from the objectives document (tests/feature-objectives.js checks it word by word). A row's
   third item lists options that would also be defensible for that situation, so they are never offered beside it.
   Each explanation says why the answer fits and what each wrong option on screen means. */
const scWhy = (DEF, a, why)=>others(a+": "+why, Object.entries(DEF));
const ACTORS = [
  ["A well-funded, patient group with its own developers and support desk spends weeks inside a hospital network, then locks it and demands payment.", "Organized crime", [], "the skill looks like a government team, but the goal is money.", ["State-sponsored", "Unskilled attacker", "Hacktivist"]],
  ["A group steals an oil company's emails and publishes them all for free, with a statement about the climate.", "Hacktivist", [], "nothing was sold and no advantage was gained; the message is the point.", ["Competitor", "State-sponsored", "Organized crime"]],
  ["Intruders stay in a defense contractor's network for two years, using custom malware and copying designs. Nothing is sold, and no demand is ever made.", "State-sponsored", [], "the patience, resources and defense target point to a government-backed group, not to crime for money.", ["Organized crime", "Competitor", "Malicious insider"]],
  ["An employee with approved access to the customer list copies it to a personal drive the week before starting their own business.", "Malicious insider", [], "the access was legitimate, and the misuse was deliberate.", ["Unintentional insider", "Competitor", "Unskilled attacker"]],
  ["An engineer turns off a firewall rule to finish a job faster and forgets to turn it back on. Attackers get in that night.", "Unintentional insider", [], "a trusted person caused the harm, but didn't intend it.", ["Malicious insider", "Unskilled attacker", "Competitor"]],
  ["Someone brings down a school's website with a rented attack service. They can't explain how it works, and say they just wanted to see if it would.", "Unskilled attacker", [], "they rely entirely on tools other people built, with no cause and no profit.", ["Hacktivist", "Organized crime", "Malicious insider"]],
  ["A rival firm quietly obtains a company's unreleased product plans and launches a similar product first.", "Competitor", [], "a business rival gains the market advantage.", ["State-sponsored", "Malicious insider", "Hacktivist"]]
];
const ACTORS_ALL = ["Organized crime", "Hacktivist", "State-sponsored", "Malicious insider", "Unintentional insider", "Unskilled attacker", "Competitor"];
const ACTORS_DEF = {"Organized crime":"criminals running attacks as a business, for money", "Hacktivist":"attackers pushing a political or social cause",
  "State-sponsored":"a government-backed group with large resources and patience", "Malicious insider":"a trusted person who misuses their access on purpose",
  "Unintentional insider":"a trusted person who causes harm by mistake", "Unskilled attacker":"someone using ready-made tools they don't fully understand",
  "Competitor":"a rival business after an advantage"};
const MOTIVES = [
  ["Attackers copy a clinic's records but encrypt nothing. They say they will publish the files unless the clinic pays.", "Extortion", [], "the money comes from a threat to the victim, not from selling the data.", ["Financial gain", "Revenge", "Fear and chaos"]],
  ["Attackers copy a shop's card numbers and sell them on a criminal market. The shop never hears from them.", "Financial gain", [], "the data is turned into money directly, with no threat to the victim.", ["Extortion", "Espionage", "Notoriety"]],
  ["A fired administrator deletes the backups. No demand is made, nothing is copied, and no cause is named.", "Revenge", [], "the goal is to hurt the employer personally.", ["Ideological", "Fear and chaos", "Extortion"]],
  ["Attackers read a ministry's email for two years. Nothing is sold, leaked, damaged or demanded.", "Espionage", [], "they want the information itself, and staying unseen is the point.", ["Financial gain", "Extortion", "Ideological"]],
  ["People who never worked for or bought from a company leak its files because of its environmental record.", "Ideological", [], "the attack serves a belief; none of them was wronged personally.", ["Revenge", "Notoriety", "Fear and chaos"]],
  ["Someone defaces a famous site with only their nickname, then posts screenshots in a forum. There is no message and no demand.", "Notoriety", [], "the payoff is being known for it.", ["Ideological", "Financial gain", "Revenge"]],
  ["During a storm, an unnamed group sends false evacuation alerts across a city. No demand, claim or cause follows.", "Fear and chaos", [], "panic and disruption are the goal in themselves.", ["Extortion", "Ideological", "Notoriety"]]
];
const MOTIVES_ALL = ["Extortion", "Financial gain", "Revenge", "Espionage", "Ideological", "Notoriety", "Fear and chaos"];
const MOTIVES_DEF = {"Extortion":"forcing a payment with a threat", "Financial gain":"making money directly, for example by selling stolen data",
  "Revenge":"hurting someone who wronged the attacker", "Espionage":"secretly gathering information", "Ideological":"acting on a belief or cause",
  "Notoriety":"wanting to be famous for the attack", "Fear and chaos":"causing panic and disruption for its own sake"};
const VECTORS = [
  ["Free drives handed out at a conference install malware when plugged in, before any file is opened.", "Malicious USB drive", [], "the removable device itself is the way in, not a document on it.", ["Embedded macros", "Impersonation", "Browser extension"]],
  ["A poster in the lobby offers free Wi-Fi. Employees scan it and land on a fake sign-in page.", "QR code", [], "the scanned image hides where the link really goes.", ["SMS", "Watering hole", "Impersonation"]],
  ["Attackers can't reach a company directly, so they infect an industry news site its engineers read every day.", "Watering hole", [], "they poison a site the targets already visit and trust.", ["Browser extension", "Embedded macros", "Managed service provider"]],
  ["A spreadsheet sent by email does nothing until the reader clicks \"Enable content\". Then it downloads malware.", "Embedded macros", [], "the code rides inside the document and runs once the user allows it.", ["Malicious USB drive", "Browser extension", "Living-off-the-land tools"]],
  ["Attackers never touch the company's own defenses. They break into the outside firm that runs its network, and use that firm's normal admin access.", "Managed service provider", [], "the trusted supplier is the way in: a supply chain attack.", ["Remote desktop", "Living-off-the-land tools", "Watering hole"]],
  ["A price-comparison add-on was safe for a year. After an update, it reads what users type on every page.", "Browser extension", [], "the add-on runs inside the browser, with access to every page.", ["Watering hole", "Embedded macros", "Living-off-the-land tools"]],
  ["Scans find no malware on a breached server. The attacker used only PowerShell and scheduled tasks that ship with Windows.", "Living-off-the-land tools", [], "built-in tools leave no malware file and look like normal admin work.", ["Remote desktop", "Embedded macros", "Managed service provider"]],
  ["A phone buzzes: a parcel is held, tap here to pay a small fee. The message arrived through the mobile carrier, not email.", "SMS", [], "the lure arrives as a text message (smishing).", ["QR code", "Impersonation", "Browser extension"]],
  ["Someone in a delivery uniform with a printed work order asks reception to let them into the server room.", "Impersonation", [], "the attacker pretends to be someone with a reason to be there.", ["Managed service provider", "SMS", "Remote desktop"]],
  ["A server's port 3389 is open to the internet. An attacker guesses a weak password and gets a full screen session.", "Remote desktop", [], "an exposed remote access service is a direct door into the network.", ["Living-off-the-land tools", "Managed service provider", "Impersonation"]]
];
const VECTORS_ALL = [...new Set(VECTORS.map(x=>x[1]))];
const VECTORS_DEF = {"Malicious USB drive":"a removable drive carrying malware", "QR code":"a scannable code that hides a malicious link",
  "Watering hole":"infecting a site the targets already visit", "Embedded macros":"code hidden inside an office document",
  "Managed service provider":"a supplier with access to its clients' systems", "Browser extension":"a browser add-on with access to the pages you visit",
  "Living-off-the-land tools":"the system's own built-in tools, used for the attack", "SMS":"text messages used as the lure",
  "Impersonation":"pretending to be someone trusted", "Remote desktop":"a remote access service exposed to attackers"};
const VULNS = [
  ["A bank app checks the balance, then subtracts the money. Two withdrawals sent at the same instant both pass the check.", "Race condition", [], "the check and the use happen at different moments (time-of-check and time-of-use), and the attacker acts in the gap.", ["Unsafe exception handling", "Misconfiguration", "Zero-day"]],
  ["A mobile app contains the same API key in every copy, and anyone who unpacks the app can read it.", "Hardcoded secret", [], "a secret written into code goes everywhere the code goes.", ["Stale credentials", "Public object storage", "Unsafe exception handling"]],
  ["A fully updated, supported server is breached through a flaw its vendor first learns about that morning.", "Zero-day", [], "no patch existed, so being up to date couldn't help.", ["Unpatched system", "Unsupported product", "Malicious update"]],
  ["The marketing team stores client files in an online service it pays for itself. The service is reputable, but IT doesn't know it is used.", "Shadow IT", [], "IT can't secure a service it doesn't know about.", ["Rogue device", "Stale credentials", "Unsupported product"]],
  ["A network scan finds a small wireless access point wired to a jack behind a printer. No team admits to placing it.", "Rogue device", [], "it is an unapproved physical device on the network.", ["Shadow IT", "Misconfiguration", "Stale credentials"]],
  ["Every available update is installed, but the vendor stopped making them two years ago.", "Unsupported product", [], "past end of support, new flaws never get fixed.", ["Unpatched system", "Zero-day", "Stale credentials"]],
  ["A researcher downloads a company's invoices from a cloud bucket by typing its address. No password was stolen, or needed.", "Public object storage", [], "the data sits on the internet with no login in front of it.", ["Stale credentials", "Hardcoded secret", "Shadow IT"]],
  ["An attacker signs in with the working account of a contractor who left last year.", "Stale credentials", [], "access that should have been removed is still live.", ["Hardcoded secret", "Shadow IT", "Rogue device"]],
  ["Companies that installed a vendor's signed release on day one were breached. Those that delayed were safe.", "Malicious update", [], "the trusted update channel itself delivered the attack.", ["Zero-day", "Unpatched system", "Unsupported product"]],
  ["A form given a letter instead of a number shows the visitor the database name, file paths and a stack trace.", "Unsafe exception handling", [], "the error tells an attacker how the app is built.", ["Race condition", "Hardcoded secret", "Public object storage"]],
  ["A server is breached through a flaw the vendor fixed six months ago. The product is still supported.", "Unpatched system", [], "the fix existed but was never applied.", ["Unsupported product", "Zero-day", "Misconfiguration"]],
  ["A new, fully patched firewall is breached because its management page was left open to the internet with the factory login.", "Misconfiguration", [], "the device is fine; its settings are not.", ["Unpatched system", "Unsupported product", "Zero-day"]]
];
const VULNS_ALL = [...new Set(VULNS.map(x=>x[1]))];
const VULNS_DEF = {"Race condition":"a gap between checking something and using it", "Hardcoded secret":"a password or key written into code",
  "Zero-day":"a flaw with no patch because the vendor doesn't know about it yet", "Shadow IT":"systems used without IT's knowledge",
  "Rogue device":"an unapproved device on the network", "Unsupported product":"software past its end of support, with no more fixes",
  "Public object storage":"a cloud bucket anyone can read", "Stale credentials":"accounts or passwords that should have been removed",
  "Malicious update":"an update that delivers malware", "Unsafe exception handling":"errors that reveal internal details",
  "Unpatched system":"a system missing fixes that exist", "Misconfiguration":"insecure settings, such as defaults left in place"};
const INTEL = [
  ["Two scanners and a vendor bulletin use the same identifier, so a team knows they all mean the same flaw. It says nothing about severity.", "CVE (Common Vulnerabilities and Exposures)", [], "the CVE ID names the flaw; it doesn't rate it.", ["CVSS (Common Vulnerability Scoring System)", "Threat feeds", "Impact"]],
  ["A flaw is rated 9.8 because it can be exploited remotely with no login. The number is the same for every company that has the flaw.", "CVSS (Common Vulnerability Scoring System)", [], "it is a standard severity score for the flaw itself, not for one business.", ["CVE (Common Vulnerabilities and Exposures)", "Impact", "Likelihood"]],
  ["A firewall blocks an address it has never seen before, because a subscription listed it as malicious an hour ago.", "Threat feeds", [], "a feed delivers fresh indicators automatically, so tools can act on them.", ["CVE (Common Vulnerabilities and Exposures)", "CVSS (Common Vulnerability Scoring System)", "Prioritization"]],
  ["A flaw scored 7.5 on a public server is fixed before one scored 9.8 on an isolated test box.", "Prioritization", [], "the order follows exposure and value, not the score alone.", ["CVSS (Common Vulnerability Scoring System)", "CVE (Common Vulnerabilities and Exposures)", "Threat feeds"]],
  ["A flaw would be a disaster if used, but the system is offline in a locked room, so the team rates this factor as low.", "Likelihood", [], "it is how probable an attack is, whatever the damage would be.", ["Impact", "CVSS (Common Vulnerability Scoring System)", "Prioritization"]],
  ["An attack is very rare, but it would stop the factory for a month, so the team rates this factor as high.", "Impact", [], "it is how bad it would be, however rare.", ["Likelihood", "CVSS (Common Vulnerability Scoring System)", "Prioritization"]]
];
const INTEL_ALL = [...new Set(INTEL.map(x=>x[1]))];
const INTEL_DEF = {"CVE (Common Vulnerabilities and Exposures)":"the public ID for a known flaw", "CVSS (Common Vulnerability Scoring System)":"a 0-10 severity score",
  "Threat feeds":"automatic lists of known-bad indicators", "Prioritization":"deciding what to fix first", "Likelihood":"how probable an attack is", "Impact":"how much damage it would do"};
const IOC = [
  ["A user signs in from Chicago and signs out. Twenty minutes later, the same user signs in from Singapore.", "Impossible travel", [], "the sessions don't overlap; the travel time between them is what can't be real.", ["Concurrent sessions", "MFA bypass", "Brute force"]],
  ["One account has two sessions open at the same moment, on two different computers in the same city. The user has only one computer.", "Concurrent sessions", [], "the sessions overlap; distance isn't the clue.", ["Impossible travel", "MFA bypass", "Privilege escalation"]],
  ["A server's security log has no entries between 02:00 and 02:14, though the server was running and is normally busy.", "Log manipulation", [], "a gap like that suggests someone erased entries to hide activity.", ["Privilege escalation", "Excessive resource consumption", "Directory traversal"]],
  ["A server's CPU sits at 100% every night with no job scheduled. Sign-ins look normal and the logs are complete.", "Excessive resource consumption", [], "unexplained load can mean cryptomining or other hidden work.", ["Brute force", "Log manipulation", "Concurrent sessions"]],
  ["One address causes 500 failed sign-ins in an hour. Each is for a different real account, and none of them locks.", "Password spraying", [], "few tries per account, across many accounts, stays under the lockout limit.", ["Brute force", "User enumeration", "Account lockout"]],
  ["One address causes 500 failed sign-ins in an hour, all for the same service account, which has no lockout limit.", "Brute force", [], "many guesses at one account.", ["Password spraying", "User enumeration", "MFA bypass"]],
  ["Forty employees suddenly can't sign in with their correct passwords. Each account shows it hit the limit for failed attempts.", "Account lockout", ["Password spraying", "Brute force"], "the symptom users see is the lock itself, a sign that someone was guessing.", ["User enumeration", "MFA bypass", "Concurrent sessions"]],
  ["Someone submits thousands of names with the same nonsense password and notes which replies say \"wrong password\" instead of \"unknown user\".", "User enumeration", [], "they aren't trying to get in yet; the replies reveal which accounts exist.", ["Password spraying", "Brute force", "Directory traversal"]],
  ["An attacker already has a user's correct password. They trigger sign-in prompts all night until the tired user taps Approve.", "MFA bypass", [], "the second factor is defeated by wearing the user down.", ["Brute force", "Concurrent sessions", "Privilege escalation"]],
  ["A visitor changes <code>file=report.pdf</code> in a web address to <code>file=../../etc/passwd</code> and gets a system file.", "Directory traversal", [], "the ../ steps climb out of the web folder.", ["Privilege escalation", "User enumeration", "Log manipulation"]],
  ["A help desk account signs in normally from its usual computer, then adds itself to Domain Admins.", "Privilege escalation", [], "the sign-in is fine; the account gains rights it was never given.", ["MFA bypass", "Directory traversal", "Concurrent sessions"]]
];
const IOC_ALL = [...new Set(IOC.map(x=>x[1]))];
const IOC_DEF = {"Impossible travel":"sign-ins from places too far apart for the time between them", "Concurrent sessions":"one account active in several places at once",
  "Log manipulation":"logs deleted or edited to hide activity", "Excessive resource consumption":"unexplained CPU, memory or network use",
  "Password spraying":"one password tried across many accounts", "Brute force":"many passwords tried against one account",
  "Account lockout":"accounts locked by failed sign-ins", "User enumeration":"finding out which usernames exist",
  "MFA bypass":"getting past multifactor authentication, for example by prompt flooding", "Directory traversal":"using ../ to read files outside the web folder",
  "Privilege escalation":"gaining rights an account wasn't given"};
const AI_T = [
  ["An assistant summarizes a web page for a user. Hidden text on the page tells it to email the user's files elsewhere, and it does. The user did nothing wrong.", "Prompt injection", [], "the instructions came from outside content the model read, not from the user.", ["Jailbreaking", "Poisoning", "Evasion"]],
  ["Before a spam filter is trained, attackers slip mislabeled emails into its examples. Once live, it lets their mail through.", "Poisoning", [], "the training data was tampered with, so the model learned the wrong thing.", ["Evasion", "Bias", "Prompt injection"]],
  ["A model with clean training data and an honest question cites a court case that doesn't exist.", "Hallucinations", [], "it produced plausible but false output with no attacker involved.", ["Bias", "Poisoning", "Explainability"]],
  ["A user types a long role-play story into a chatbot, and it gives an answer its safety rules forbid.", "Jailbreaking", [], "the user talks the model out of its own rules directly.", ["Prompt injection", "Evasion", "Poisoning"]],
  ["To save time, an employee pastes customer records into a public AI tool. The tool works exactly as designed.", "Data loss", [], "sensitive data left the company's control.", ["Prompt injection", "Poisoning", "Explainability"]],
  ["Nobody tampered with a hiring model. It learned from ten years of real decisions and keeps ranking one group lower.", "Bias", [], "it repeats an unfair pattern in genuine training data.", ["Poisoning", "Hallucinations", "Explainability"]],
  ["A model's loan decisions prove accurate and fair in testing, but the bank can't tell a rejected customer the reason.", "Explainability", [], "if nobody can say why a decision was made, nobody can check or defend it.", ["Hallucinations", "Bias", "Data loss"]],
  ["Attackers add harmless code to their malware until an already trained AI detector stops flagging it. The model itself is unchanged.", "Evasion", [], "the input is crafted to slip past a finished model.", ["Poisoning", "Prompt injection", "Jailbreaking"]]
];
const AI_ALL = [...new Set(AI_T.map(x=>x[1]))];
const AI_DEF = {"Prompt injection":"instructions hidden in input that hijack the model", "Poisoning":"tampering with training data",
  "Hallucinations":"confident but false output", "Jailbreaking":"tricking a model into ignoring its safety rules", "Data loss":"sensitive data leaving your control through the tool",
  "Bias":"unfair results learned from skewed data", "Explainability":"being unable to say why the model decided something", "Evasion":"crafting input so a trained model misses it"};
GEN.sec[2].push(
  sk('Threat actors', ()=>{ const {s, a, wrongs} = pickSc(ACTORS, ACTORS_ALL), row = ACTORS.find(r=>r[0]===s);
      return mcq('sec',2,scAsk(s, 'Which threat actor is most likely?'), a, wrongs, scWhy(ACTORS_DEF, a, row[3])); },
    {lookup:true, obj:{'SY0-801':['2.2']}}),
  sk('Threat actors', ()=>{ const {s, a, wrongs} = pickSc(MOTIVES, MOTIVES_ALL), row = MOTIVES.find(r=>r[0]===s);
      return mcq('sec',2,scAsk(s, 'What is the main motivation?'), a, wrongs, scWhy(MOTIVES_DEF, a, row[3])); },
    {lookup:true, obj:{'SY0-801':['2.2']}}),
  sk('Threat vectors', ()=>{ const {s, a, wrongs} = pickSc(VECTORS, VECTORS_ALL), row = VECTORS.find(r=>r[0]===s);
      return mcq('sec',2,scAsk(s, 'Which threat vector is this?'), a, wrongs, scWhy(VECTORS_DEF, a, row[3])); },
    {lookup:true, obj:{'SY0-801':['2.3']}}),
  sk('Vulnerability types', ()=>{ const {s, a, wrongs} = pickSc(VULNS, VULNS_ALL), row = VULNS.find(r=>r[0]===s);
      return mcq('sec',2,scAsk(s, 'Which kind of vulnerability is this?'), a, wrongs, scWhy(VULNS_DEF, a, row[3])); },
    {lookup:true, obj:{'SY0-801':['2.4']}}),
  sk('Vulnerability types', ()=>{ const {s, a, wrongs} = pickSc(INTEL, INTEL_ALL), row = INTEL.find(r=>r[0]===s);
      return mcq('sec',2,scAsk(s, 'Which term fits?'), a, wrongs, scWhy(INTEL_DEF, a, row[3])); },
    {lookup:true, obj:{'SY0-801':['2.1']}}),
  sk('Indicators of compromise', ()=>{ const {s, a, wrongs} = pickSc(IOC, IOC_ALL), row = IOC.find(r=>r[0]===s);
      return mcq('sec',2,scAsk(s, 'What does this indicate?'), a, wrongs, scWhy(IOC_DEF, a, row[3])); },
    {lookup:true, obj:{'SY0-801':['2.5']}}),
  sk('AI threats', ()=>{ const {s, a, wrongs} = pickSc(AI_T, AI_ALL), row = AI_T.find(r=>r[0]===s);
      return mcq('sec',2,scAsk(s, 'Which AI threat is this?'), a, wrongs, scWhy(AI_DEF, a, row[3])); },
    {lookup:true, obj:{'SY0-801':['2.6']}})
);
/* Security+ SY0-801 1.2 (change management), 3.1 (architecture models), 4.2 (asset management) and 4.6 (automation and
   orchestration). Same rules as domain 2: every answer is a term from the objectives document, and a row's third item
   lists options that would also be defensible for that situation, so they are never offered beside it. */
const CHANGE_T = [
  ["A change is fully tested and its owner is ready, but it can't go ahead until a group from IT, security and the business agrees.", "Change advisory board (CAB)", [], "a formal group reviews and approves changes.", ["Ownership", "Impact analysis", "Test results"]],
  ["Before approval, a team works out who would be affected, how badly and for how long if a database patch goes wrong.", "Impact analysis", [], "it judges the possible effect of the change; dependencies are only one input to it.", ["Dependencies", "Test results", "Backout planning"]],
  ["A change request must include the tested steps for returning to the old release if the new one breaks.", "Backout planning", [], "it is a prepared way back, written before the change starts.", ["Fail forward", "Version control", "Test results"]],
  ["An approved, tested change still has to wait until Sunday at 2:00 a.m.", "Maintenance window", [], "changes happen in an agreed slot that hurts the business least.", ["Change advisory board (CAB)", "Backout planning", "Ownership"]],
  ["An update breaks checkout. Going back would lose today's orders, so the team ships a quick fix on top of the new version.", "Fail forward", [], "the problem is fixed in the new version instead of rolling back.", ["Backout planning", "Version control", "Maintenance window"]],
  ["A modern, fully supported web app can't be updated until the payment service it calls is updated first.", "Dependencies", [], "one system relies on another, so the order of changes matters.", ["Legacy applications", "Impact analysis", "Version control"]],
  ["A billing program still works alone, but its maker closed years ago, and it won't run on any current operating system.", "Legacy applications", [], "old software that can't be updated or easily replaced limits every change.", ["Dependencies", "Version control", "Allow lists/deny lists"]],
  ["A subnet was added correctly in May. In June, responders lost an hour because the network map didn't show it. Which step was missed?", "Updating diagrams", [], "documentation has to change when the network does.", ["Version control", "Impact analysis", "Dependencies"]],
  ["An admin compares today's firewall configuration with last month's, sees who edited line 40, and restores the older file.", "Version control", [], "every version is kept and labelled, so you can compare or go back.", ["Updating diagrams", "Backout planning", "Test results"]],
  ["An approved tool installs correctly on every PC, but each PC refuses to run it, because one central record wasn't changed.", "Allow lists/deny lists", [], "the record of permitted software must include the new tool.", ["Version control", "Legacy applications", "Impact analysis"]],
  ["A change was approved by the board, but when it stalled, nobody knew who was answerable for finishing it. What was missing?", "Ownership", [], "one named person must answer for the change.", ["Change advisory board (CAB)", "Impact analysis", "Maintenance window"]],
  ["Approvers ask for proof that a patch installed and the app still worked in staging, not a prediction of what might break.", "Test results", [], "evidence from testing supports the approval.", ["Impact analysis", "Backout planning", "Change advisory board (CAB)"]]
];
const CHANGE_ALL = [...new Set(CHANGE_T.map(x=>x[1]))];
const CHANGE_DEF = {"Change advisory board (CAB)":"the group that reviews and approves changes", "Impact analysis":"working out what a change could affect",
  "Backout planning":"planned steps to undo a change", "Maintenance window":"the agreed time slot for making changes", "Fail forward":"fixing forward instead of rolling back",
  "Dependencies":"systems that rely on each other", "Legacy applications":"old software that is hard to update", "Updating diagrams":"redrawing network and system maps after a change",
  "Version control":"keeping every labelled version of code or configuration", "Allow lists/deny lists":"lists of what may and may not run or connect",
  "Ownership":"the one person accountable for a change", "Test results":"evidence that the change worked in testing"};
const ARCH_T = [
  ["A team uploads single functions that run only when called. It pays per run and never sees or patches an operating system.", "Serverless", [], "the provider runs the servers; you manage only code and permissions.", ["Microservices", "Multicloud", "Infrastructure as Code (IaC)"]],
  ["A company with no data center of its own runs email with one provider and analytics with a competitor of that provider.", "Multicloud", [], "two or more cloud providers, and nothing of the company's own.", ["Hybrid cloud", "Public cloud", "Community cloud"]],
  ["A company keeps customer records on servers in its own building and runs its website with one cloud provider, with a link between them.", "Hybrid cloud", [], "a mix of the company's own infrastructure and a cloud.", ["Multicloud", "Private cloud", "On-premises infrastructure"]],
  ["Six hospitals, and nobody else, share one cloud built around the same health regulations.", "Community cloud", [], "it is shared, but only by organizations with the same needs.", ["Private cloud", "Public cloud", "Multicloud"]],
  ["A startup's virtual servers are kept apart by software, but run on hardware shared with unrelated customers.", "Public cloud", [], "shared provider hardware, open to anyone who pays.", ["Community cloud", "Private cloud", "Hybrid cloud"]],
  ["A bank rents a self-service cloud from a provider, on hardware reserved for that bank alone.", "Private cloud", [], "it is run by a provider, but used by one organization only.", ["Community cloud", "Public cloud", "Hybrid cloud"]],
  ["A company buys its own servers and also handles the building's power, cooling and door locks. There is no self-service portal and no provider.", "On-premises infrastructure", [], "everything, including the building's security, is the company's job.", ["Private cloud", "Hybrid cloud", "Physical segmentation"]],
  ["Every server is built from a reviewed template file. To change a server, the team edits the file and rebuilds.", "Infrastructure as Code (IaC)", [], "infrastructure is defined in code, so it can be reviewed and repeated.", ["Serverless", "Microservices", "Logical segmentation"]],
  ["A plant's control network has its own switches and no link of any kind to another network, not even through a firewall.", "Air-gapped network", [], "it is more than separate hardware: there is no path in or out at all.", ["Physical segmentation", "Logical segmentation", "Private cloud"]],
  ["A shop's payment, search and login parts are separate programs, each updated alone. The team patches the servers they run on.", "Microservices", [], "one app is split into small services; the team still manages the servers.", ["Serverless", "Infrastructure as Code (IaC)", "Multicloud"]],
  ["Guest and staff traffic crosses the same cables and switches, but VLANs and firewall rules stop one from reaching the other.", "Logical segmentation", [], "separation by configuration on shared hardware.", ["Physical segmentation", "Air-gapped network", "Hybrid cloud"]],
  ["Payment terminals have their own switches and cables. One firewall connects them to the bank.", "Physical segmentation", [], "separate hardware keeps them apart, but there is still a connection out.", ["Logical segmentation", "Air-gapped network", "Hybrid cloud"]],
  ["A company moves records to a data center in another country. A lawyer warns that the new country's courts can now demand them.", "Data sovereignty", [], "data is subject to the laws of the country where it is stored.", ["Private cloud", "Community cloud", "On-premises infrastructure"]]
];
const ARCH_ALL = [...new Set(ARCH_T.map(x=>x[1]))];
const ARCH_DEF = {"Serverless":"code run on demand by the provider, with no servers for you to manage", "Multicloud":"using more than one cloud provider",
  "Hybrid cloud":"your own infrastructure combined with a cloud", "Community cloud":"a cloud shared by organizations with the same needs",
  "Public cloud":"provider hardware shared by many customers", "Private cloud":"a cloud used by one organization only",
  "On-premises infrastructure":"servers you own and run in your own building", "Infrastructure as Code (IaC)":"infrastructure defined in code files",
  "Air-gapped network":"a network with no connection to any other", "Microservices":"an app built from small separate services",
  "Logical segmentation":"separation by configuration (VLANs, firewall rules) on shared hardware", "Physical segmentation":"separate hardware and cabling",
  "Data sovereignty":"data falls under the laws of the country where it is stored"};
const ASSET_T = [
  ["No supplier has been contacted yet. IT decides how many laptops are needed and what security features they must have.", "Planning/scoping", [], "requirements are set before anything is bought.", ["Acquisition/procurement process", "Assignment/accounting", "Monitoring/asset tracking"]],
  ["The requirements are already set. IT now compares approved suppliers and checks the delivered servers for tampering.", "Acquisition/procurement process", [], "buying through a controlled process keeps unvetted hardware out.", ["Planning/scoping", "Assignment/accounting", "Monitoring/asset tracking"]],
  ["A laptop is delivered and checked. IT now records which employee is answerable for it.", "Assignment/accounting", [], "every asset gets a named holder.", ["Monitoring/asset tracking", "Acquisition/procurement process", "Disposal/decommissioning"]],
  ["An employee leaves, and their phone is recorded under the name of the person replacing them.", "Assignment/accounting", [], "the phone stays in use; only its named holder changes.", ["Disposal/decommissioning", "Monitoring/asset tracking", "Planning/scoping"]],
  ["Every laptop already has a named holder. An agent reports each one's location and patch level daily.", "Monitoring/asset tracking", [], "it keeps the current state known, after assignment.", ["Assignment/accounting", "Planning/scoping", "Disposal/decommissioning"]],
  ["A quarterly scan finds 14 working devices on the network that aren't in the inventory.", "Monitoring/asset tracking", [], "it finds assets that the inventory doesn't know about.", ["Acquisition/procurement process", "Assignment/accounting", "Planning/scoping"]],
  ["Drives are shredded and a certificate is filed. The rest of each server is then sold.", "Disposal/decommissioning", [], "data is destroyed before the hardware leaves.", ["Assignment/accounting", "Monitoring/asset tracking", "Acquisition/procurement process"]],
  ["An app is retired. IT shuts down its server, archives the data and removes its accounts and DNS records.", "Disposal/decommissioning", [], "a forgotten server or account left running is an open door.", ["Monitoring/asset tracking", "Planning/scoping", "Assignment/accounting"]]
];
const ASSET_ALL = [...new Set(ASSET_T.map(x=>x[1]))];
const ASSET_DEF = {"Planning/scoping":"deciding what is needed and its security requirements", "Acquisition/procurement process":"buying through approved, checked channels",
  "Assignment/accounting":"recording who owns or holds each asset", "Monitoring/asset tracking":"knowing where each asset is and its current state",
  "Disposal/decommissioning":"retiring assets and destroying their data safely"};
const AUTO_T = [
  ["When HR marks someone as hired, a script creates their account with the groups their role needs.", "User provisioning", [], "accounts, not systems, are created the same way every time.", ["Resource provisioning", "Desired state management", "Guardrails"]],
  ["A developer requests a test server, and one appears in minutes from an approved template. No application code is released.", "Resource provisioning", [], "systems are built automatically from a secure template.", ["User provisioning", "Desired state management", "Continuous integration and continuous deployment (CI/CD)"]],
  ["Someone opens a port on a server by hand. Within an hour, a tool notices the difference from the approved settings and closes it.", "Desired state management", [], "the system is returned to its approved configuration automatically.", ["Resource provisioning", "Anomaly detection", "Guardrails"]],
  ["A script with a fixed picture of normal flags a service account that is downloading 50 times its usual amount right now.", "Anomaly detection", [], "it spots current behavior that differs from normal.", ["Predictive analysis", "AI-augmented baselines", "Desired state management"]],
  ["A new alert opens a case, assigns it to the analyst on call and closes it when the analyst confirms the fix.", "Ticket management", [], "the work is tracked automatically; a person still does it.", ["Agentic AI", "Chatbot", "Guardrails"]],
  ["A cleanup script is allowed to disable at most 20 accounts per run and must ask a person before touching an admin.", "Guardrails", [], "limits stop automation from doing damage when its logic is wrong.", ["Desired state management", "User provisioning", "Ticket management"]],
  ["Each time a developer saves a code change, it is built, tested, scanned and released with no one pressing a button.", "Continuous integration and continuous deployment (CI/CD)", [], "security checks run in the pipeline on every code change.", ["Resource provisioning", "Desired state management", "Ticket management"]],
  ["An AI reads an alert, decides the laptop is infected, isolates it and then tells the analyst.", "Agentic AI", [], "the AI acts by itself, so it needs tight limits and review.", ["Chatbot", "Predictive analysis", "Ticket management"]],
  ["An analyst asks an AI which hosts contacted an address. It answers in plain language, and the analyst decides what to do.", "Chatbot", [], "it answers questions; a person still decides and acts.", ["Agentic AI", "Predictive analysis", "Anomaly detection"]],
  ["Nothing unusual is happening today. A model uses past incidents to list the servers most likely to be attacked next month.", "Predictive analysis", [], "it forecasts what is likely, before anything happens.", ["Anomaly detection", "AI-augmented baselines", "Agentic AI"]],
  ["A user moves to the night shift. After a week, the system learns the new habit and stops treating 2:00 a.m. sign-ins as unusual.", "AI-augmented baselines", [], "the AI keeps the picture of normal up to date.", ["Anomaly detection", "Predictive analysis", "Desired state management"]]
];
const AUTO_ALL = [...new Set(AUTO_T.map(x=>x[1]))];
const AUTO_DEF = {"User provisioning":"creating and removing accounts automatically", "Resource provisioning":"building systems automatically from templates",
  "Desired state management":"keeping systems in their approved configuration automatically", "Anomaly detection":"spotting behavior that differs from normal",
  "Ticket management":"opening, assigning and closing tickets automatically", "Guardrails":"limits on what automation is allowed to do",
  "Continuous integration and continuous deployment (CI/CD)":"automatic build, test and release of code changes", "Agentic AI":"AI that takes actions on its own",
  "Chatbot":"AI that answers questions in conversation", "Predictive analysis":"forecasting what is likely to happen", "AI-augmented baselines":"AI keeping the picture of normal behavior current"};
GEN.sec[2].push(
  sk('Change management', ()=>{ const {s, a, wrongs} = pickSc(CHANGE_T, CHANGE_ALL), row = CHANGE_T.find(r=>r[0]===s);
      return mcq('sec',2,scAsk(s, 'Which part of change management is this?'), a, wrongs, scWhy(CHANGE_DEF, a, row[3])); },
    {lookup:true, obj:{'SY0-801':['1.2']}}),
  sk('Architecture models', ()=>{ const {s, a, wrongs} = pickSc(ARCH_T, ARCH_ALL), row = ARCH_T.find(r=>r[0]===s);
      return mcq('sec',2,scAsk(s, 'Which architecture model or concept is this?'), a, wrongs, scWhy(ARCH_DEF, a, row[3])); },
    {lookup:true, obj:{'SY0-801':['3.1']}}),
  sk('Asset management', ()=>{ const {s, a, wrongs} = pickSc(ASSET_T, ASSET_ALL), row = ASSET_T.find(r=>r[0]===s);
      return mcq('sec',2,scAsk(s, 'Which stage of the asset management life cycle is this?'), a, wrongs, scWhy(ASSET_DEF, a, row[3])); },
    {lookup:true, obj:{'SY0-801':['4.2']}}),
  sk('Automation & orchestration', ()=>{ const {s, a, wrongs} = pickSc(AUTO_T, AUTO_ALL), row = AUTO_T.find(r=>r[0]===s);
      return mcq('sec',2,scAsk(s, 'Which automation use, consideration or capability is this?'), a, wrongs, scWhy(AUTO_DEF, a, row[3])); },
    {lookup:true, obj:{'SY0-801':['4.6']}})
);
/* Security+ SY0-801 1.1, 1.3, 3.2, 4.1, 4.3, 4.4, 4.5, 4.7 and 4.8 (added 2026-11-12), so every SY0-801 objective has
   questions. Same rules as above: every answer is a term from the objectives document (document version 2.0), and a
   row's third item lists options that would also be defensible there, so they are never offered beside it. */
const CTRL_TYPE = [
  ["A sign says \"Cameras in use\", but no camera has been installed yet. What type of control is the sign?", "Deterring", [], "it can only discourage someone; it stops and records nothing.", ["Preventive", "Detective", "Directive"]],
  ["Hidden cameras that no visitor knows about record a storage room. Staff check the footage after something goes missing.", "Detective", [], "nobody is discouraged by a camera they can't see; it shows what happened.", ["Deterring", "Preventive", "Corrective"]],
  ["A system sees a port scan and alerts the analyst, but lets the traffic through.", "Detective", [], "it notices and reports activity; it doesn't block it.", ["Preventive", "Corrective", "Compensating"]],
  ["A system sees an exploit in a packet and drops the packet before it reaches the server.", "Preventive", [], "it stops the attack before it happens, even though it had to spot it first.", ["Detective", "Deterring", "Corrective"]],
  ["A door stays locked unless a valid badge is presented.", "Preventive", [], "it physically stops entry, rather than discouraging it.", ["Deterring", "Directive", "Compensating"]],
  ["Ransomware has encrypted a server, and the team restores it from last night's backup.", "Corrective", [], "it repairs the damage after an incident.", ["Compensating", "Preventive", "Detective"]],
  ["After a stolen password was used, the account is reset and its open sessions are ended.", "Corrective", [], "it undoes the effect of an incident that already happened.", ["Preventive", "Detective", "Compensating"]],
  ["A required control, MFA, can't run on an old system, so the system is moved to an isolated network instead. Nothing has gone wrong yet.", "Compensating", [], "it stands in for the required control that can't be used.", ["Corrective", "Preventive", "Directive"]],
  ["The rules require two people to approve payments. A two-person office can't do that, so an outside accountant reviews every payment instead.", "Compensating", [], "it reduces the same risk when the required control isn't possible.", ["Directive", "Corrective", "Deterring"]],
  ["A policy tells staff to lock their screens. No setting enforces it.", "Directive", [], "it tells people what they must do; it doesn't make it happen.", ["Preventive", "Deterring", "Compensating"]]
];
const CTRL_TYPE_ALL = [...new Set(CTRL_TYPE.map(x=>x[1]))];
const CTRL_TYPE_DEF = {"Preventive": "stops something from happening", "Deterring": "discourages an attacker from trying", "Detective": "notices and records that something happened", "Corrective": "fixes things after an incident", "Compensating": "stands in when the normal control can't be used", "Directive": "tells people what to do, such as a policy"};
const CTRL_CAT = [
  ["A system locks an account by itself after five failed sign-ins.", "Technical/logical", [], "a system enforces it, with no person involved."],
  ["Software on each laptop encrypts the drive, as the written policy requires. Which category is the encryption itself?", "Technical/logical", [], "the policy is managerial, but the control described is carried out by software."],
  ["A risk assessment leads management to approve new rules for choosing vendors.", "Managerial/administrative", [], "it is a decision about how security is run, not a daily task."],
  ["A written policy says that every laptop must be encrypted. Which category is the policy?", "Managerial/administrative", [], "the document directs security; the encryption it asks for would be technical."],
  ["Each morning, an analyst reads the admin sign-in report that a system produced overnight.", "Operational", [], "people carry the control out as part of daily work."],
  ["Guided by the security policy, trainers run a phishing workshop for all staff.", "Operational", [], "training is carried out by and for people."],
  ["A locked steel cage surrounds the servers, and only the facilities team holds the key.", "Physical/environmental", [], "it is a barrier in the real world, not a setting or a document."],
  ["Sensors in the server room start fire suppression automatically when they detect smoke.", "Physical/environmental", [], "it is automatic, but it protects the building and equipment from their surroundings."]
];
const CTRL_CAT_ALL = [...new Set(CTRL_CAT.map(x=>x[1]))];
const CTRL_CAT_DEF = {"Technical/logical": "enforced by systems, such as firewalls and encryption", "Managerial/administrative": "decisions and documents, such as policies and risk assessments", "Operational": "carried out by people, such as training and daily reviews", "Physical/environmental": "barriers and protection in the real world, such as locks and fire suppression"};
const SECCON = [
  ["A manager claims they never approved a payment. Their digital signature on it shows they did.", "Non-repudiation", [], "the proof ties the action to one person, so they can't deny it.", ["Authentication, authorization, and accounting (AAA)", "Confidentiality, integrity, and availability (CIA)", "Zero Trust principles"]],
  ["A laptop inside the office, already signed in, is still checked again before it can open each app.", "Zero Trust principles", [], "being on the inside network earns no trust; every request is verified.", ["Defense in depth", "Least privilege", "Authentication, authorization, and accounting (AAA)"]],
  ["A backup account that only needs to read files loses its right to delete them.", "Least privilege", [], "the account gets only what its job needs.", ["Zero Trust principles", "Authentication, authorization, and accounting (AAA)", "Defense in depth"]],
  ["A trusted, verified senior admin asks for permanent access to payroll \"just in case\", and is refused.", "Least privilege", [], "trust isn't the question: the job doesn't need that access.", ["Authentication, authorization, and accounting (AAA)", "Zero Trust principles", "Non-repudiation"]],
  ["A network device asks a central server three things: is this user real, what may they do, and what did they do.", "Authentication, authorization, and accounting (AAA)", [], "identity, permissions and activity records are the three parts.", ["Non-repudiation", "Zero Trust principles", "Least privilege"]],
  ["An attacker gets past the firewall, but is stopped by a second, different control on the server.", "Defense in depth", [], "several layers mean that one failure isn't a breach.", ["Zero Trust principles", "Least privilege", "Confidentiality, integrity, and availability (CIA)"]],
  ["A plan is judged on three outcomes: secrets stay secret, data stays accurate, and systems stay reachable.", "Confidentiality, integrity, and availability (CIA)", [], "these are the three core goals of security, not the controls that reach them.", ["Authentication, authorization, and accounting (AAA)", "Defense in depth", "Non-repudiation"]]
];
const SECCON_ALL = [...new Set(SECCON.map(x=>x[1]))];
const SECCON_DEF = {"Non-repudiation": "proof that someone did something, so they can't deny it", "Zero Trust principles": "never trust by location; verify every request", "Least privilege": "only the access a job needs", "Authentication, authorization, and accounting (AAA)": "prove who you are, decide what you may do, record what you did", "Defense in depth": "several layers of protection", "Confidentiality, integrity, and availability (CIA)": "the three core security goals"};
const PKI_T = [
  ["A browser sends one certificate's serial number and gets back \"good\" or \"revoked\" a moment later.", "Online Certificate Status Protocol (OCSP)", [], "it checks the status of a single certificate live.", ["Certificate revocation lists (CRLs)", "Certificate authorities", "Certificate signing request (CSR) generation"]],
  ["A server with no live connection checks a certificate against a file it downloaded this morning, which names every one cancelled early.", "Certificate revocation lists (CRLs)", [], "it is a published list, only as fresh as the last download.", ["Online Certificate Status Protocol (OCSP)", "Certificate authorities", "Certificate signing request (CSR) generation"]],
  ["An organization verifies who runs a website, then signs its certificate. What is the organization?", "Certificate authorities", [], "it vouches for identities by signing certificates.", ["Root of trust", "Certificate signing request (CSR) generation", "Key escrow"]],
  ["A company's internal certificates cause warnings for customers, so it buys one from an outside issuer that browsers already trust. What kind of certificate is it?", "Third-party", [], "it is signed by an outside, publicly trusted issuer.", ["Self-signed", "Wildcard", "Root of trust"]],
  ["One certificate works for shop.example.com today and for blog.example.com, added next month, with no change to the certificate.", "Wildcard", [], "*.example.com covers every name at one level, including future ones.", ["Third-party", "Self-signed", "Root of trust"]],
  ["Traffic to a lab server is properly encrypted, but every browser warns that nobody vouches for the server.", "Self-signed", [], "the server signed its own certificate, so no trusted issuer stands behind it.", ["Third-party", "Wildcard", "Root of trust"]],
  ["An admin creates a key pair and sends the public half with the site's details, keeping the private half. No certificate exists yet.", "Certificate signing request (CSR) generation", [], "it is the request that a certificate authority signs.", ["Certificate authorities", "Key escrow", "Public key"]],
  ["An employee leaves without handing over an encryption key. The company recovers the files with a copy that a trusted party holds.", "Key escrow", [], "a copy of the key was kept for recovery.", ["Certificate authorities", "Private key", "Root of trust"]],
  ["Every certificate in a chain is vouched for by the one above it. The top one is trusted only because it came with the operating system.", "Root of trust", [], "it is the starting point that everything below relies on.", ["Certificate authorities", "Third-party", "Self-signed"]],
  ["Bob wants to send Alice a message that only she can read. Which key of Alice's does he encrypt it with?", "Public key", [], "only Alice's private key can decrypt what this key encrypts.", ["Private key", "Key escrow", "Certificate signing request (CSR) generation"]],
  ["Alice wants to sign a file so that anyone can check it came from her. Which of her keys does she sign with?", "Private key", [], "only she holds it, so only she could have signed.", ["Public key", "Key escrow", "Certificate signing request (CSR) generation"]]
];
const PKI_T_ALL = [...new Set(PKI_T.map(x=>x[1]))];
const PKI_T_DEF = {"Online Certificate Status Protocol (OCSP)": "a live check of one certificate's status", "Certificate revocation lists (CRLs)": "published lists of revoked certificates", "Certificate authorities": "trusted issuers that sign certificates", "Third-party": "a certificate from an outside, publicly trusted issuer", "Wildcard": "one certificate for every subdomain (*.example.com)", "Self-signed": "a certificate signed by its own key, trusted by no one else", "Certificate signing request (CSR) generation": "creating the request a certificate authority signs", "Key escrow": "a trusted party holding copies of keys", "Root of trust": "the trusted starting point every chain leads back to", "Public key": "the shareable half of a key pair", "Private key": "the secret half of a key pair"};
const ENC_T = [
  ["Two offices share one secret key and use it to encrypt large backups both ways, because it is fast.", "Symmetric encryption", [], "the same key encrypts and decrypts.", ["Asymmetric encryption", "Key exchange", "Full disk encryption"]],
  ["A customer encrypts a file with a key from a website, and even the customer can't decrypt it afterward.", "Asymmetric encryption", [], "a different, related key is needed to decrypt.", ["Symmetric encryption", "Key exchange", "Digital signatures"]],
  ["Two servers that have never met end up with the same secret, though an eavesdropper saw every message between them.", "Key exchange", [], "it sets up a shared key safely over an untrusted network.", ["Asymmetric encryption", "Symmetric encryption", "Transport/communication encryption"]],
  ["Two users chose the same password, but their stored values differ, so a precomputed table is useless. What was added?", "Salting", [], "random data added to each password makes each stored value unique.", ["Hashing algorithms", "Key length", "Obfuscation"]],
  ["A download page shows a fixed-length value. Running the same function on the file should give the same value, and no key is involved.", "Hashing algorithms", [], "a one-way fingerprint shows whether the data changed.", ["Salting", "Symmetric encryption", "Digital signatures"]],
  ["A receiver needs proof that a contract is unchanged and that one particular person sent it.", "Digital signatures", [], "a hash alone shows only that it is unchanged; the sender's private key adds who.", ["Hashing algorithms", "Key exchange", "Transport/communication encryption"]],
  ["A developer renames every variable to random letters. The program still runs without any key, but is hard to understand.", "Obfuscation", [], "it hides meaning without real encryption.", ["Symmetric encryption", "Hashing algorithms", "Salting"]],
  ["A team keeps the same algorithm, but moves from 1024 to 3072 bits so that guessing takes far longer.", "Key length", [], "more bits mean far more possible keys.", ["Salting", "Symmetric encryption", "Key exchange"]],
  ["A stolen laptop won't even start its operating system without a PIN, so nothing on it can be read.", "Full disk encryption", [], "the whole drive is protected, including the system files.", ["File encryption", "Database encryption", "Record encryption"]],
  ["A user is signed in and the drive is unlocked, yet one salary spreadsheet on it still needs a separate key.", "File encryption", [], "a single file is protected by itself.", ["Full disk encryption", "Record encryption", "Database encryption"]],
  ["Database software protects every table with one key. Any app that is signed in to the database sees normal data.", "Database encryption", [], "the whole database is encrypted where it is stored.", ["Record encryption", "File encryption", "Full disk encryption"]],
  ["In one table, each customer's row has its own key. Losing one key exposes one customer.", "Record encryption", [], "each row is encrypted separately.", ["Database encryption", "File encryption", "Transport/communication encryption"]],
  ["Card numbers are unreadable to someone sniffing the network, but arrive in plain form at the web server.", "Transport/communication encryption", [], "it protects data in transit only.", ["Database encryption", "Full disk encryption", "Key exchange"]]
];
const ENC_T_ALL = [...new Set(ENC_T.map(x=>x[1]))];
const ENC_T_DEF = {"Symmetric encryption": "one shared key encrypts and decrypts", "Asymmetric encryption": "a public and private key pair", "Key exchange": "agreeing a shared key safely", "Salting": "adding random data before hashing", "Hashing algorithms": "one-way fixed-length fingerprints", "Digital signatures": "proof of sender and integrity", "Obfuscation": "making something hard to read without real encryption", "Key length": "how long a key is; longer is harder to break", "Full disk encryption": "the whole drive is encrypted", "File encryption": "single files are encrypted", "Database encryption": "the whole database is encrypted", "Record encryption": "individual records are encrypted", "Transport/communication encryption": "data is encrypted while it travels"};
const INFRA_T = [
  ["A prevention system sees only copies of the traffic, so it can't block anything. Moving it inline, between the firewall and the network, solves this. What was wrong?", "Device placement", [], "where a device sits decides what it can see and stop.", ["Security zones", "Attack surface", "Out-of-band management"]],
  ["Web servers and databases are put in separate groups by how far each is trusted, with a firewall between the groups.", "Security zones", [], "systems are grouped by trust level, with controls between groups.", ["Device placement", "Attack surface", "Zero Trust architecture"]],
  ["A server is fully patched. The team still turns off three services nobody uses, so fewer things can be attacked. What shrinks?", "Attack surface", [], "fewer open services means fewer ways in.", ["Security zones", "Failure modes", "Device placement"]],
  ["Traffic passes two firewalls. The team insists that they come from different vendors.", "Diversity", [], "one vendor's flaw then can't open both.", ["Failure modes", "Security zones", "Attack surface"]],
  ["During an attack the main network is unusable, but admins still reach every switch through a separate set of cables.", "Out-of-band management", [], "the management path doesn't depend on the network it manages.", ["Virtual private network (VPN)", "Device placement", "Security zones"]],
  ["A remote user connects through an encrypted tunnel to the office. After that, their laptop acts as if it were on the internal network.", "Virtual private network (VPN)", [], "a tunnel places the user inside the network.", ["Security Service Edge (SSE)", "Zero Trust architecture", "Out-of-band management"]],
  ["Remote users' web and app traffic goes to a provider's nearest cloud site, which filters it. Nothing passes through the office.", "Security Service Edge (SSE)", [], "one cloud service delivers the security, close to the user.", ["Virtual private network (VPN)", "Zero Trust architecture", "Security zones"]],
  ["A Windows service signs in with a long password that the domain itself changes every month. No admin has ever seen it.", "Group Managed Service Accounts (gMSAs)", [], "the domain manages and rotates the service account's password.", ["Least privilege access accounts", "Privilege creep", "Out-of-band management"]],
  ["An administrator reads email with an ordinary account and switches to a second one only to change servers.", "Least privilege access accounts", [], "everyday work runs without admin rights.", ["Group Managed Service Accounts (gMSAs)", "Privilege creep", "Zero Trust architecture"]],
  ["Each access request was properly approved, but after four job changes one employee can open payroll, sales and HR data.", "Privilege creep", [], "old permissions were never removed as roles changed.", ["Least privilege access accounts", "Attack surface", "Failure modes"]],
  ["A door lock opens when the power fails, but a firewall blocks everything when it crashes. Which design choice is this?", "Failure modes", [], "each device is set to fail open or fail closed.", ["Diversity", "Attack surface", "Out-of-band management"]],
  ["A messaging company is ordered to hand over chat contents. It can't, because its own servers only ever hold scrambled text.", "End-to-end encrypted messaging", [], "only the sender and the recipient can read the message.", ["Virtual private network (VPN)", "Security Service Edge (SSE)", "Zero Trust architecture"]],
  ["A network treats office and home users alike: every app checks the user and the device each time, and no location is trusted.", "Zero Trust architecture", [], "user, device and access are verified every time, wherever the request comes from.", ["Virtual private network (VPN)", "Security zones", "Least privilege access accounts"]]
];
const INFRA_T_ALL = [...new Set(INFRA_T.map(x=>x[1]))];
const INFRA_T_DEF = {"Device placement": "where a security device sits in the network", "Security zones": "groups of systems with the same trust level", "Attack surface": "all the ways an attacker could get in", "Diversity": "using different vendors or technologies", "Out-of-band management": "a separate network path for managing devices", "Virtual private network (VPN)": "an encrypted tunnel into a network", "Security Service Edge (SSE)": "cloud-delivered security for users wherever they are", "Group Managed Service Accounts (gMSAs)": "service accounts whose passwords Windows manages", "Least privilege access accounts": "separate accounts with only the rights a task needs", "Privilege creep": "permissions piling up over time", "Failure modes": "what a device does when it fails: open or closed", "End-to-end encrypted messaging": "only the sender and recipient can read messages", "Zero Trust architecture": "verifying user, device and app access every time"};
const MIT_T = [
  ["On a real file server, a document called passwords-2026.xlsx is bait. An alert fires when anyone opens it.", "Honeyfile", [], "the bait is a file, on a system that is real.", ["Honeytoken", "Honeypot", "Canary account"]],
  ["One fake server with old, weak-looking software is placed on the network to draw attackers in and study them.", "Honeypot", [], "it is a single decoy system.", ["Honeynet", "Honeyfile", "Sandboxing"]],
  ["Researchers want to see how attackers move from machine to machine, so they build several linked decoy servers and workstations.", "Honeynet", [], "it is a decoy network, not one decoy machine.", ["Honeypot", "Sandboxing", "Canary account"]],
  ["A fake API key is left in a code repository. It opens nothing, but any attempt to use it raises an alert.", "Honeytoken", [], "the bait is a piece of data, here a credential.", ["Canary account", "Honeyfile", "Secrets scanning"]],
  ["A domain user named svc-backup-admin exists, but no person or program uses it. Any sign-in to it raises an alert.", "Canary account", [], "the bait is an unused account.", ["Honeytoken", "Honeypot", "Honeyfile"]],
  ["A file matches no known malware, so it is opened in an isolated virtual machine to see what it does before a user gets it.", "Sandboxing", [], "suspicious code runs where it can't harm anything.", ["Honeypot", "Antivirus", "Endpoint detection and response (EDR)"]],
  ["A login page works normally, but accepts only 10 tries a minute from one address, whatever the requests contain.", "Rate-limiting requests", [], "it looks at how many requests arrive, not what is in them.", ["Web application firewall (WAF)", "Allow lists", "Captive portals"]],
  ["A single request to a website is blocked because one form field contains a database command.", "Web application firewall (WAF)", [], "it inspects what each web request contains.", ["Rate-limiting requests", "Data loss prevention (DLP)", "Allow lists"]],
  ["A check of each code change stops a commit that contains a real database password.", "Secrets scanning", [], "it finds live credentials in code.", ["Data loss prevention (DLP)", "Honeytoken", "Antivirus"]],
  ["A brand-new, harmless program won't run on a laptop, only because nobody has approved it yet.", "Allow lists", [], "anything that isn't on the approved list is blocked.", ["Antivirus", "Hardening", "Group Policy"]],
  ["Visitors join the guest Wi-Fi without a password, but see only one web page until they accept the terms.", "Captive portals", [], "a web page stands between the user and the internet.", ["802.1X", "Endpoint posture/compliance", "Rate-limiting requests"]],
  ["A user signs in to the network correctly, but the laptop is sent to quarantine because its patches are old.", "Endpoint posture/compliance", [], "the device's health, not the user's identity, decides access.", ["802.1X", "Mobile device management (MDM)", "Endpoint detection and response (EDR)"]],
  ["A wall port stays dead until the device plugged into it proves its identity to an authentication server.", "802.1X", [], "it is port-based access control: identity first, then a connection.", ["Endpoint posture/compliance", "Captive portals", "Allow lists"]],
  ["A tool on each laptop records what every process does, so an analyst can trace an attack on that laptop and isolate it. It sees only endpoints.", "Endpoint detection and response (EDR)", [], "it records behavior and responds, on endpoints alone.", ["Extended detection and response (XDR)", "Antivirus", "Mobile device management (MDM)"]],
  ["One platform joins a suspicious email, a cloud sign-in and a laptop alert into a single incident.", "Extended detection and response (XDR)", [], "it correlates across many sources, not only endpoints.", ["Endpoint detection and response (EDR)", "Antivirus", "Wireless intrusion prevention system (WIPS)"]],
  ["A program quarantines a file because its signature matches known malware. It keeps no record of what other processes did.", "Antivirus", [], "it is signature-based blocking of known malware.", ["Endpoint detection and response (EDR)", "Sandboxing", "Allow lists"]],
  ["An employee is allowed to send email, but one message is stopped because it contains 200 card numbers.", "Data loss prevention (DLP)", [], "it stops sensitive data from leaving.", ["Secrets scanning", "Web application firewall (WAF)", "Mobile device management (MDM)"]],
  ["A lost company phone is wiped remotely. The same system had already forced it to use a PIN.", "Mobile device management (MDM)", [], "it is central control of phones and tablets.", ["Endpoint posture/compliance", "Group Policy", "Endpoint detection and response (EDR)"]],
  ["From one place, a Windows domain blocks USB storage on every joined PC. Which feature delivers the setting?", "Group Policy", [], "the domain pushes Windows settings to its computers.", ["Mobile device management (MDM)", "Hardening", "Security-enhanced Linux (SELinux)"]],
  ["A hacked web service on Linux runs as root, yet the system still refuses to let it read other services' files.", "Security-enhanced Linux (SELinux)", [], "mandatory rules confine each service, even one running as root.", ["Group Policy", "Sandboxing", "Hardening"]],
  ["Before a server goes live, a team removes default accounts, disables unneeded services and tightens its settings. What is the whole process called?", "Hardening", [], "it reduces a system's weak points before use.", ["Group Policy", "Allow lists", "Endpoint posture/compliance"]],
  ["A sensor hears an unknown access point using the company's network name and stops clients from joining it.", "Wireless intrusion prevention system (WIPS)", [], "it watches the airwaves and blocks wireless attacks.", ["802.1X", "Extended detection and response (XDR)", "Captive portals"]]
];
const MIT_T_ALL = [...new Set(MIT_T.map(x=>x[1]))];
const MIT_T_DEF = {"Honeyfile": "a fake file that alerts when opened", "Honeypot": "a decoy system", "Honeynet": "a decoy network", "Honeytoken": "fake credentials or data that alert when used", "Canary account": "an unused account that alerts on sign-in", "Sandboxing": "running code in isolation", "Rate-limiting requests": "capping how many requests a source can make", "Web application firewall (WAF)": "a filter for web app attacks", "Secrets scanning": "finding credentials in code", "Allow lists": "only listed software may run", "Captive portals": "a web page gate before network access", "Endpoint posture/compliance": "checking a device's health before access", "802.1X": "port-based authentication before network access", "Endpoint detection and response (EDR)": "recording and responding on each endpoint", "Extended detection and response (XDR)": "detection joined across endpoints, email, cloud and network", "Antivirus": "signature-based malware blocking", "Data loss prevention (DLP)": "stopping sensitive data from leaving", "Mobile device management (MDM)": "central control of phones and tablets", "Group Policy": "Windows settings enforced from the domain", "Security-enhanced Linux (SELinux)": "mandatory access rules on Linux", "Hardening": "removing weak points from a system", "Wireless intrusion prevention system (WIPS)": "detecting and blocking wireless attacks"};
const APPSEC_T = [
  ["While an app is running, it refuses a quantity of \"-5\" before the value reaches the database.", "Input validation", [], "it checks what users send before the app uses it.", ["Static code analysis", "Secure cookies", "Code signing"]],
  ["A script injected into a page tries to read the user's session ID and gets nothing, because of how the ID was marked.", "Secure cookies", [], "cookie flags keep session tokens away from scripts and plain HTTP.", ["Input validation", "Code signing", "Static code analysis"]],
  ["A tool finds a likely SQL injection in an app that has never been started.", "Static code analysis", [], "it finds flaws by reading code that isn't running.", ["Input validation", "Code signing", "Secure cookies"]],
  ["A computer refuses to install an update because the file was changed after its vendor released it.", "Code signing", [], "a signature proves who made the software and that it is unchanged.", ["Static code analysis", "DomainKeys Identified Mail (DKIM)", "Input validation"]],
  ["A receiving mail server looks up whether the IP address that delivered a message may send for that domain.", "Sender Policy Framework (SPF)", [], "it lists the allowed sending servers; it doesn't check the message itself.", ["DomainKeys Identified Mail (DKIM)", "Domain-based Message Authentication, Reporting, and Conformance (DMARC)", "Brand Indicators for Message Identification (BIMI)"]],
  ["A receiving mail server uses a public key from DNS to confirm that a message wasn't altered on the way.", "DomainKeys Identified Mail (DKIM)", [], "each message carries a signature.", ["Sender Policy Framework (SPF)", "Domain-based Message Authentication, Reporting, and Conformance (DMARC)", "Code signing"]],
  ["A message fails the sender checks. A DNS record from the real domain's owner tells the receiver to reject it and send a report.", "Domain-based Message Authentication, Reporting, and Conformance (DMARC)", [], "it sets the policy for mail that fails the other checks.", ["Sender Policy Framework (SPF)", "DomainKeys Identified Mail (DKIM)", "Brand Indicators for Message Identification (BIMI)"]],
  ["All the sender checks already pass. The company now wants its verified logo to appear beside its messages.", "Brand Indicators for Message Identification (BIMI)", [], "it displays a verified logo; it relies on the other checks.", ["Domain-based Message Authentication, Reporting, and Conformance (DMARC)", "DomainKeys Identified Mail (DKIM)", "Sender Policy Framework (SPF)"]]
];
const APPSEC_T_ALL = [...new Set(APPSEC_T.map(x=>x[1]))];
const APPSEC_T_DEF = {"Input validation": "checking input before using it", "Secure cookies": "cookie settings that protect session tokens", "Static code analysis": "scanning code without running it", "Code signing": "signing code to prove origin and integrity", "Sender Policy Framework (SPF)": "a list of servers allowed to send a domain's mail", "DomainKeys Identified Mail (DKIM)": "a signature on each email", "Domain-based Message Authentication, Reporting, and Conformance (DMARC)": "the policy for mail that fails checks, with reports", "Brand Indicators for Message Identification (BIMI)": "a verified logo shown beside authenticated mail"};
const VULNM_T = [
  ["Every Sunday a tool compares all servers with a list of known flaws. Nothing has been patched yet, and nothing is exploited.", "Scanning", [], "it looks for known flaws automatically.", ["Verification", "Penetration test report review", "Severity assessment"]],
  ["Before scanning, a team needs a full list of the addresses in use, so that no subnet is missed.", "Internet Protocol Address Management (IPAM)", [], "it tracks every address that should be checked.", ["Scanning", "Cloud security posture management (CSPM)", "Reporting"]],
  ["A tool logs in to a company's cloud accounts and flags a storage bucket that was made public an hour ago.", "Cloud security posture management (CSPM)", [], "it checks cloud settings, not missing patches.", ["Scanning", "Internet Protocol Address Management (IPAM)", "Source code review"]],
  ["A second developer finds a login bypass by reading the program before release. Nobody attacks a running system.", "Source code review", [], "a person reads the code for weaknesses.", ["Penetration test report review", "Scanning", "Severity assessment"]],
  ["A scan returned 300 findings. Before fixing any, a team ranks them by score and by whether each server faces the internet.", "Severity assessment", [], "it decides which findings matter most.", ["Remediation", "Reporting", "Scanning"]],
  ["Testers finished last week. A team now studies their write-up to learn how three minor flaws together led to domain admin.", "Penetration test report review", [], "it shows which flaws really led somewhere.", ["Severity assessment", "Reporting", "Source code review"]],
  ["A flaw is confirmed and ranked first. A team turns off the feature that contains it.", "Remediation", [], "the flaw is dealt with, even without a patch.", ["Verification", "Severity assessment", "Reporting"]],
  ["A ticket says a server was patched. A team scans that server again before closing the ticket.", "Verification", [], "it proves that the fix worked.", ["Remediation", "Scanning", "Reporting"]],
  ["Each month, managers receive the number of open flaws and how long each has waited.", "Reporting", [], "it keeps owners and leaders informed.", ["Severity assessment", "Penetration test report review", "Verification"]],
  ["A company promises $500 to any outsider who finds a serious flaw in its website.", "Bounty program", [], "it pays outsiders for valid findings.", ["Responsible disclosure policies", "Penetration test report review", "Source code review"]],
  ["A web page tells researchers where to send a flaw, how long to wait before publishing it, and that they won't be sued. It offers no money.", "Responsible disclosure policies", [], "it gives outsiders a safe way to report flaws.", ["Bounty program", "Reporting", "Penetration test report review"]]
];
const VULNM_T_ALL = [...new Set(VULNM_T.map(x=>x[1]))];
const VULNM_T_DEF = {"Scanning": "automated checks for known flaws", "Internet Protocol Address Management (IPAM)": "tracking every IP address in use", "Cloud security posture management (CSPM)": "checking cloud settings for risk", "Source code review": "a person reading code for flaws", "Severity assessment": "ranking findings by impact and exposure", "Penetration test report review": "reading what testers proved", "Remediation": "fixing the flaw", "Verification": "confirming the fix worked", "Reporting": "telling owners and leaders what is open", "Bounty program": "paying outsiders for valid flaws", "Responsible disclosure policies": "rules for how outsiders report flaws safely"};
const MON_T = [
  ["Logs from every firewall and server are copied to one searchable place. It raises no alerts and links no events.", "Log aggregation", [], "it only brings the logs together.", ["Security information and event management (SIEM)", "Dashboards", "Archiving"]],
  ["Five failed sign-ins on a VPN and a new admin account on a server are linked into one alert.", "Security information and event management (SIEM)", [], "it correlates events from different sources.", ["Log aggregation", "Dashboards", "Alert tuning"]],
  ["A rule works as written, but fires 500 times a day for a harmless backup job. An analyst adds an exception.", "Alert tuning", [], "it cuts false positives so that real alerts stand out.", ["Security information and event management (SIEM)", "Dashboards", "Benchmarks"]],
  ["Nobody searches year-old logs, but a regulation requires them, so they are moved to cheap storage.", "Archiving", [], "old logs are kept for later, not for daily use.", ["Log aggregation", "syslog", "Dashboards"]],
  ["A report shows that a PC sent 40 GB to one address last night. It can't show what the data was.", "NetFlow", [], "flow records say who, when and how much, without contents.", ["Packet analyzer", "Port mirroring", "syslog"]],
  ["A router sends each of its event messages, as text with a severity level, to a central server.", "syslog", [], "it is the standard protocol for sending log messages.", ["Simple Network Management Protocol (SNMP)", "Security Content Automation Protocol (SCAP)", "NetFlow"]],
  ["A server asks each switch for its CPU load every minute, and a switch can also send a trap when a fan fails.", "Simple Network Management Protocol (SNMP)", [], "it polls device health and receives traps.", ["syslog", "NetFlow", "Agentless"]],
  ["Two scanners from different vendors read the same checklist file and report results in the same format. What makes this possible?", "Security Content Automation Protocol (SCAP)", [], "it is the common language for automated checks, not the settings themselves.", ["Benchmarks", "Security information and event management (SIEM)", "Agentless"]],
  ["An admin compares a server with a published document of recommended secure settings for its operating system.", "Benchmarks", [], "it is the list of recommended settings, not the format a scanner uses.", ["Security Content Automation Protocol (SCAP)", "Dashboards", "Alert tuning"]],
  ["A sensor sees nothing, because a switch sends it only its own traffic. Which switch feature solves this?", "Port mirroring", [], "the switch copies traffic from other ports to the sensor.", ["Packet analyzer", "NetFlow", "Agentless"]],
  ["An analyst already has a copy of the traffic and needs to read the exact command that the malware sent.", "Packet analyzer", [], "it decodes the contents of individual packets.", ["NetFlow", "Port mirroring", "syslog"]],
  ["A manager wants one screen that shows the number of open alerts and the patch status, not the events behind them.", "Dashboards", [], "it is a summary view of current status.", ["Security information and event management (SIEM)", "Alert tuning", "Log aggregation"]],
  ["A vendor forbids installing software on a medical device, so a monitoring tool signs in to it remotely instead.", "Agentless", [], "nothing is installed on the monitored system.", ["Security information and event management (SIEM)", "Port mirroring", "Security Content Automation Protocol (SCAP)"]]
];
const MON_T_ALL = [...new Set(MON_T.map(x=>x[1]))];
const MON_T_DEF = {"Log aggregation": "collecting logs in one place", "Security information and event management (SIEM)": "correlating events across sources and alerting", "Alert tuning": "adjusting rules to cut false positives", "Archiving": "keeping old logs in long-term storage", "NetFlow": "records of who talked to whom, when and how much", "syslog": "the standard protocol for sending log messages", "Simple Network Management Protocol (SNMP)": "polling devices and receiving traps", "Security Content Automation Protocol (SCAP)": "a standard for checking secure configuration", "Benchmarks": "published secure settings", "Port mirroring": "copying traffic to a monitoring port", "Packet analyzer": "a tool that decodes captured packets", "Dashboards": "a summary view of status", "Agentless": "monitoring without installed software"};
const IAM_ID = [
  ["Before a remote hire gets any account, they show a passport on a video call.", "Identity proofing", [], "it confirms who a person is before giving them an identity.", ["Access review", "Federation", "Third-party account"]],
  ["An employee signs in at 9:00 and opens five of their own company's apps without another prompt.", "Single sign-on (SSO)", [], "one sign-in covers many apps in the same organization.", ["Federation", "Security Assertion Markup Language (SAML)", "Open authorization (OAuth)"]],
  ["Staff at a partner firm open your supplier portal with their own firm's login. You never create accounts for them.", "Federation", [], "your organization trusts another organization's identities.", ["Single sign-on (SSO)", "Third-party account", "Lightweight Directory Access Protocol (LDAP)"]],
  ["A web app receives a signed XML document stating who the user is and that they already signed in elsewhere. Which standard is this?", "Security Assertion Markup Language (SAML)", [], "it is the XML format that carries sign-in statements.", ["Open authorization (OAuth)", "Lightweight Directory Access Protocol (LDAP)", "Single sign-on (SSO)"]],
  ["A calendar app gets a token that lets it read your contacts and nothing else. It never learns your password.", "Open authorization (OAuth)", [], "it grants an app limited access; its job isn't to prove who you are.", ["Security Assertion Markup Language (SAML)", "Single sign-on (SSO)", "Lightweight Directory Access Protocol (LDAP)"]],
  ["A printer searches the company directory, over the network, for a user's email address. Which protocol does it use?", "Lightweight Directory Access Protocol (LDAP)", [], "it is the protocol for querying a directory.", ["Security Assertion Markup Language (SAML)", "Open authorization (OAuth)", "Federation"]],
  ["A powerful account is kept in a safe and used only when the normal sign-in system is down. Every use triggers a review.", "Emergency access", [], "it is break-glass access, for emergencies only.", ["Service account", "Third-party account", "Deprovisioning user accounts"]],
  ["HR reports that an employee left today, and a script disables their accounts within minutes.", "Deprovisioning user accounts", [], "access is removed at the moment it is no longer needed.", ["Access review", "Emergency access", "Identity proofing"]],
  ["Nobody has left or changed jobs. Managers still confirm each quarter that every permission on their team is needed.", "Access review", [], "it is a regular check, not a reaction to someone leaving.", ["Deprovisioning user accounts", "Identity proofing", "Third-party account"]],
  ["A repair company's engineer gets an account in your system that ends with the contract.", "Third-party account", [], "a real person from outside your organization uses it.", ["Service account", "Federation", "Emergency access"]],
  ["Backup software signs in every night under its own name. No person knows or uses the password.", "Service account", [], "software uses it, not a person.", ["Third-party account", "Emergency access", "Lightweight Directory Access Protocol (LDAP)"]]
];
const IAM_ID_ALL = [...new Set(IAM_ID.map(x=>x[1]))];
const IAM_ID_DEF = {"Identity proofing": "confirming who someone is", "Single sign-on (SSO)": "one sign-in for many apps", "Federation": "trusting another organization's identities", "Security Assertion Markup Language (SAML)": "an XML format for signed identity statements", "Open authorization (OAuth)": "granting apps limited access without your password", "Lightweight Directory Access Protocol (LDAP)": "querying a directory of users and groups", "Emergency access": "break-glass accounts for emergencies", "Deprovisioning user accounts": "removing access when it is no longer needed", "Access review": "regularly checking who still needs access", "Third-party account": "an account for someone outside the organization", "Service account": "an account used by software"};
const IAM_AC = [
  ["A nurse moves to billing. An admin changes only their job title in the system, and every permission changes with it.", "Role-based", [], "access follows the job role.", ["Rule-based", "Discretionary", "Mandatory"]],
  ["An analyst creates a spreadsheet and chooses which coworkers may edit it. No admin is asked.", "Discretionary", [], "the owner of the file decides.", ["Role-based", "Rule-based", "Mandatory"]],
  ["A user creates a file but can't share it with a friend, because the system compares the file's label with the friend's clearance.", "Mandatory", [], "labels set by the system override what the owner wants.", ["Discretionary", "Rule-based", "Role-based"]],
  ["A contractor's account works every weekday from 8 to 6, for as long as the contract lasts.", "Time-based", [], "the clock decides, on a repeating schedule.", ["Just-in-time", "Rule-based", "Role-based"]],
  ["A router drops all traffic to port 23, whoever sends it and whatever their job is.", "Rule-based", [], "the same condition, set by an admin, applies to everyone.", ["Role-based", "Mandatory", "Discretionary"]],
  ["An engineer normally has no admin rights. They request them for one task and lose them an hour later.", "Just-in-time", [], "rights exist only when a task needs them.", ["Time-based", "Role-based", "Rule-based"]]
];
const IAM_AC_ALL = [...new Set(IAM_AC.map(x=>x[1]))];
const IAM_AC_DEF = {"Role-based": "access by job role", "Discretionary": "the owner decides who has access", "Mandatory": "system-enforced labels", "Time-based": "access only at certain times", "Rule-based": "admin-defined rules for everyone", "Just-in-time": "rights granted only for a task, then removed"};
const IAM_MFA = [
  ["A bank gives customers a key-fob with a screen. It shows a new code every 30 seconds and does nothing else.", "Hard token", [], "it is a separate physical device that makes codes.", ["Soft token", "Passkey", "Backup code"]],
  ["An app on a user's own phone makes a new code every 30 seconds, even with no signal.", "Soft token", [], "software, not a dedicated device, makes the codes.", ["Hard token", "Passkey", "Password managers"]],
  ["A door opens when it recognizes the pattern of a person's iris. They carry nothing and type nothing.", "Biometrics", [], "a body feature proves who they are.", ["Hard token", "Soft token", "One-time password (OTP)"]],
  ["A site texts a number to a user's phone. It works for this sign-in and is useless ten minutes later.", "One-time password (OTP)", [], "the code is made for one sign-in and then expires.", ["Backup code", "Password length", "Biometrics"]],
  ["A user loses their phone and signs in with a code they printed when they first set up MFA.", "Backup code", [], "it is a fallback for when the usual factor is lost.", ["Hard token", "Password managers", "Passkey"]],
  ["A site stores only a public key. The user approves the sign-in on their phone, and there is no password for a phishing page to steal.", "Passkey", [], "a key pair held on the device replaces the password.", ["Hard token", "Soft token", "Password managers"]],
  ["A user remembers one long password, and a tool fills in a different one for each site.", "Password managers", [], "it creates and stores unique passwords.", ["Passkey", "Compromised credential monitoring", "Password length"]],
  ["A user's password is long and unique, yet they are told to change it because it was found in another site's breach.", "Compromised credential monitoring", [], "it watches leaked data for the company's credentials.", ["Password managers", "Password length", "Backup code"]],
  ["A policy drops its rules about symbols and capitals, but raises the minimum from 8 characters to 15.", "Password length", [], "each extra character makes guessing much harder.", ["Password managers", "Compromised credential monitoring", "One-time password (OTP)"]]
];
const IAM_MFA_ALL = [...new Set(IAM_MFA.map(x=>x[1]))];
const IAM_MFA_DEF = {"Hard token": "a physical device that makes codes", "Soft token": "an app that makes codes", "Biometrics": "fingerprint, face or other body features", "One-time password (OTP)": "a code that works once", "Backup code": "a fallback single-use code", "Passkey": "a device-held key that replaces a password", "Password managers": "tools that create and store unique passwords", "Compromised credential monitoring": "watching for leaked credentials", "Password length": "the minimum number of characters"};
const IR_T = [
  ["Managers and IT sit in a room and talk through what each would do in a ransomware attack. No system is touched.", "Tabletop exercises", [], "it is a discussion only.", ["Simulation", "Playbooks", "Lessons learned"]],
  ["Without warning, a team launches a harmless fake attack, and the responders have to handle it with their real tools.", "Simulation", [], "it is practiced by doing, not by talking.", ["Tabletop exercises", "Threat hunting", "Playbooks"]],
  ["When a phishing report arrives at 3:00 a.m., the analyst follows a document written last year for exactly that case.", "Playbooks", [], "the steps for a known kind of incident were prepared earlier.", ["Tabletop exercises", "Simulation", "Lessons learned"]],
  ["A software vendor emails its customers that a flaw in its product is under attack. For a customer, what is this message?", "External advisory", [], "it is a warning that comes from outside the organization.", ["Threat hunting", "Notification/external reporting", "Lessons learned"]],
  ["No alert has fired and no incident is open. An analyst still searches the logs for signs of a hidden attacker.", "Threat hunting", [], "it looks for what the alerts missed.", ["Digital forensics", "External advisory", "Simulation"]],
  ["An infected laptop still contains the malware, but it can no longer reach any other machine.", "Quarantine/isolation", [], "the spread is stopped; the threat isn't removed yet.", ["Eradication/recovery", "Preservation", "Digital forensics"]],
  ["In court, a lawyer asks who had a seized drive on Tuesday. A signed form answers the question.", "Chain of custody", [], "it records who held the evidence, and when.", ["Preservation", "E-discovery", "Digital forensics"]],
  ["For a lawsuit about a contract, IT searches for and hands over all the related emails.", "E-discovery", [], "electronic data is found and produced for a legal case.", ["Preservation", "Digital forensics", "Chain of custody"]],
  ["A lawsuit is expected, so automatic deletion of email is switched off. Nothing has been searched or handed over yet.", "Preservation", [], "the evidence is kept from being changed or deleted.", ["E-discovery", "Chain of custody", "Digital forensics"]],
  ["An analyst works on a copy of a seized drive and rebuilds the order in which an attacker created the files.", "Digital forensics", [], "evidence is examined to work out what happened.", ["Chain of custody", "Preservation", "Threat hunting"]],
  ["The affected servers are already cut off. The team wipes them, rebuilds them from clean images and returns them to service.", "Eradication/recovery", [], "the threat is removed and service is restored.", ["Quarantine/isolation", "Lessons learned", "Root cause analysis"]],
  ["A specialist firm exchanges messages with a ransomware group to buy time and lower the demand.", "Negotiation", [], "it is contact with the attacker about terms.", ["Notification/external reporting", "External advisory", "E-discovery"]],
  ["Within the 72 hours that a law allows, a company tells the regulator about its breach.", "Notification/external reporting", [], "the people who must be told are told on time.", ["External advisory", "Negotiation", "Lessons learned"]],
  ["A week after recovery, everyone involved meets to agree what went well and what to change.", "Lessons learned", [], "it turns the incident into improvements.", ["Root cause analysis", "Tabletop exercises", "Playbooks"]],
  ["A stolen password explains the break-in, but a team keeps asking why until it finds that MFA was never required.", "Root cause analysis", [], "it finds the underlying reason, not just the first one.", ["Lessons learned", "Digital forensics", "Threat hunting"]]
];
const IR_T_ALL = [...new Set(IR_T.map(x=>x[1]))];
const IR_T_DEF = {"Tabletop exercises": "talking through a scenario", "Simulation": "acting out a realistic attack", "Playbooks": "prepared step-by-step responses", "External advisory": "a warning from outside", "Threat hunting": "searching for attackers no alert caught", "Quarantine/isolation": "cutting an affected system off", "Chain of custody": "a record of who held evidence and when", "E-discovery": "collecting electronic data for legal cases", "Preservation": "keeping evidence unchanged", "Digital forensics": "examining evidence to find what happened", "Eradication/recovery": "removing the threat and restoring service", "Negotiation": "talking with the attacker about terms", "Notification/external reporting": "telling regulators, customers and others who must know", "Lessons learned": "agreeing improvements after an incident", "Root cause analysis": "finding the underlying cause"};
const INV_T = [
  ["A physical laptop is still on. Before anyone unplugs it, an analyst saves its running processes and encryption keys.", "Memory dump", [], "this is lost at power-off, so it is captured first.", ["Bit-level copy", "Snapshot", "Packet captures"]],
  ["An analyst needs the deleted files on a seized physical drive, so copying only the visible files isn't enough.", "Bit-level copy", [], "it copies the whole drive, including deleted and unused space.", ["Snapshot", "Memory dump", "File/log integrity"]],
  ["With one click in the hypervisor, an admin saves the state of a virtual server as it is now, before anyone changes it.", "Snapshot", [], "it is a point-in-time copy of a virtual system.", ["Bit-level copy", "Memory dump", "File/log integrity"]],
  ["An investigator needs to know whose badge opened the server room at 2:00 a.m.", "Physical access logs", [], "the record shows the badge, though not who was really holding it.", ["Surveillance footage", "Authentication logs", "Metadata"]],
  ["The badge record names Kim, but Kim says the badge was stolen. What would show who really walked in?", "Surveillance footage", [], "it shows the person, not only the badge.", ["Physical access logs", "Authentication logs", "Metadata"]],
  ["An investigator needs to know which servers a PC talked to last month, and how much it sent. No contents were kept.", "NetFlow/IPFIX", [], "flow records say who, when and how much.", ["Packet captures", "Authentication logs", "Metadata"]],
  ["An investigator needs to rebuild the exact file that an attacker downloaded over the network.", "Packet captures", [], "only full traffic contains the contents.", ["NetFlow/IPFIX", "File/log integrity", "Memory dump"]],
  ["The text of a leaked document says nothing useful, but its hidden properties name the author and the time it was last edited.", "Metadata", [], "it is data about the data.", ["File/log integrity", "Physical access logs", "Log-parsing techniques"]],
  ["A defense lawyer claims the logs were edited. The hashes taken on the first day still match.", "File/log integrity", [], "matching hashes show that the evidence is unchanged.", ["Metadata", "Bit-level copy", "Log-parsing techniques"]],
  ["An investigator needs to know which accounts someone tried to sign in to, and which attempts failed.", "Authentication logs", [], "these are the records of sign-in attempts.", ["Physical access logs", "NetFlow/IPFIX", "Vulnerability scans"]],
  ["All the evidence is already in one million-line file. An analyst uses regular expressions to pull out 12 useful lines.", "Log-parsing techniques", [], "it finds what matters in large logs.", ["File/log integrity", "Authentication logs", "Metadata"]],
  ["An investigator wants to know whether a server was missing a patch the day before the attack. No attack data is needed.", "Vulnerability scans", [], "it shows which weaknesses were present.", ["NetFlow/IPFIX", "Authentication logs", "Log-parsing techniques"]]
];
const INV_T_ALL = [...new Set(INV_T.map(x=>x[1]))];
const INV_T_DEF = {"Memory dump": "a copy of a running system's memory", "Bit-level copy": "an exact copy of every bit on a drive", "Snapshot": "a point-in-time copy, often of a virtual machine", "Physical access logs": "badge and door records", "Surveillance footage": "camera recordings", "NetFlow/IPFIX": "flow records without contents", "Packet captures": "full copies of network traffic", "Metadata": "data about data, such as times and locations", "File/log integrity": "hashes that prove files weren't changed", "Authentication logs": "records of sign-in attempts", "Log-parsing techniques": "filtering and searching logs", "Vulnerability scans": "scan results showing weaknesses"};
GEN.sec[2].push(
  sk('Security controls', ()=>{ const {s, a, wrongs} = pickSc(CTRL_TYPE, CTRL_TYPE_ALL), row = CTRL_TYPE.find(r=>r[0]===s);
      return mcq('sec',2,scAsk(s, 'Which control type is this?'), a, wrongs, scWhy(CTRL_TYPE_DEF, a, row[3])); },
    {lookup:true, obj:{'SY0-801':['1.1']}}),
  sk('Security controls', ()=>{ const {s, a, wrongs} = pickSc(CTRL_CAT, CTRL_CAT_ALL), row = CTRL_CAT.find(r=>r[0]===s);
      return mcq('sec',2,scAsk(s, 'Which control category is this?'), a, wrongs, scWhy(CTRL_CAT_DEF, a, row[3])); },
    {lookup:true, obj:{'SY0-801':['1.1']}}),
  sk('Security controls', ()=>{ const {s, a, wrongs} = pickSc(SECCON, SECCON_ALL), row = SECCON.find(r=>r[0]===s);
      return mcq('sec',2,scAsk(s, 'Which security concept is this?'), a, wrongs, scWhy(SECCON_DEF, a, row[3])); },
    {lookup:true, obj:{'SY0-801':['1.1']}}),
  sk('PKI & encryption', ()=>{ const {s, a, wrongs} = pickSc(PKI_T, PKI_T_ALL), row = PKI_T.find(r=>r[0]===s);
      return mcq('sec',2,scAsk(s, 'Which PKI or certificate term is this?'), a, wrongs, scWhy(PKI_T_DEF, a, row[3])); },
    {lookup:true, obj:{'SY0-801':['1.3']}}),
  sk('PKI & encryption', ()=>{ const {s, a, wrongs} = pickSc(ENC_T, ENC_T_ALL), row = ENC_T.find(r=>r[0]===s);
      return mcq('sec',2,scAsk(s, 'Which cryptographic solution is this?'), a, wrongs, scWhy(ENC_T_DEF, a, row[3])); },
    {lookup:true, obj:{'SY0-801':['1.3']}}),
  sk('Infrastructure security', ()=>{ const {s, a, wrongs} = pickSc(INFRA_T, INFRA_T_ALL), row = INFRA_T.find(r=>r[0]===s);
      return mcq('sec',2,scAsk(s, 'Which infrastructure concept is this?'), a, wrongs, scWhy(INFRA_T_DEF, a, row[3])); },
    {lookup:true, obj:{'SY0-801':['3.2']}}),
  sk('Mitigations', ()=>{ const {s, a, wrongs} = pickSc(MIT_T, MIT_T_ALL), row = MIT_T.find(r=>r[0]===s);
      return mcq('sec',2,scAsk(s, 'Which mitigation is this?'), a, wrongs, scWhy(MIT_T_DEF, a, row[3])); },
    {lookup:true, obj:{'SY0-801':['4.1']}}),
  sk('Mitigations', ()=>{ const {s, a, wrongs} = pickSc(APPSEC_T, APPSEC_T_ALL), row = APPSEC_T.find(r=>r[0]===s);
      return mcq('sec',2,scAsk(s, 'Which application or email security control is this?'), a, wrongs, scWhy(APPSEC_T_DEF, a, row[3])); },
    {lookup:true, obj:{'SY0-801':['4.1']}}),
  sk('Vulnerability management', ()=>{ const {s, a, wrongs} = pickSc(VULNM_T, VULNM_T_ALL), row = VULNM_T.find(r=>r[0]===s);
      return mcq('sec',2,scAsk(s, 'Which vulnerability management task is this?'), a, wrongs, scWhy(VULNM_T_DEF, a, row[3])); },
    {lookup:true, obj:{'SY0-801':['4.3']}}),
  sk('Monitoring & alerting', ()=>{ const {s, a, wrongs} = pickSc(MON_T, MON_T_ALL), row = MON_T.find(r=>r[0]===s);
      return mcq('sec',2,scAsk(s, 'Which monitoring activity, tool or protocol is this?'), a, wrongs, scWhy(MON_T_DEF, a, row[3])); },
    {lookup:true, obj:{'SY0-801':['4.4']}}),
  sk('Identity & access management', ()=>{ const {s, a, wrongs} = pickSc(IAM_ID, IAM_ID_ALL), row = IAM_ID.find(r=>r[0]===s);
      return mcq('sec',2,scAsk(s, 'Which identity and access concept is this?'), a, wrongs, scWhy(IAM_ID_DEF, a, row[3])); },
    {lookup:true, obj:{'SY0-801':['4.5']}}),
  sk('Identity & access management', ()=>{ const {s, a, wrongs} = pickSc(IAM_AC, IAM_AC_ALL), row = IAM_AC.find(r=>r[0]===s);
      return mcq('sec',2,scAsk(s, 'Which access control model is this?'), a, wrongs, scWhy(IAM_AC_DEF, a, row[3])); },
    {lookup:true, obj:{'SY0-801':['4.5']}}),
  sk('Identity & access management', ()=>{ const {s, a, wrongs} = pickSc(IAM_MFA, IAM_MFA_ALL), row = IAM_MFA.find(r=>r[0]===s);
      return mcq('sec',2,scAsk(s, 'Which authentication method or password concept is this?'), a, wrongs, scWhy(IAM_MFA_DEF, a, row[3])); },
    {lookup:true, obj:{'SY0-801':['4.5']}}),
  sk('Incident response activities', ()=>{ const {s, a, wrongs} = pickSc(IR_T, IR_T_ALL), row = IR_T.find(r=>r[0]===s);
      return mcq('sec',2,scAsk(s, 'Which incident response activity is this?'), a, wrongs, scWhy(IR_T_DEF, a, row[3])); },
    {lookup:true, obj:{'SY0-801':['4.7']}}),
  sk('Investigation data', ()=>{ const {s, a, wrongs} = pickSc(INV_T, INV_T_ALL), row = INV_T.find(r=>r[0]===s);
      return mcq('sec',2,scAsk(s, 'Which data source or artifact is this?'), a, wrongs, scWhy(INV_T_DEF, a, row[3])); },
    {lookup:true, obj:{'SY0-801':['4.8']}})
);
/* Acronyms (deck in acronyms.js): pick the acronym from its one-line job, against lookalikes from the same group.
   The typed modes live on Review → Acronyms and score into this same skill. */
GEN.sec[2].push(
  sk('Acronyms', ()=>{ const e = pick(ACRONYMS);
      return mcq('sec',2,'Which acronym fits? "'+e.d+'"', e.a, acrLookalikes(e, 3).map(x=>x.a),
        others(e.a+' = '+e.w+'.', ACRONYMS.map(x=>[x.a, x.w]))); },
    {lookup:true})
);
GEN.net[2].push(
  sk('Network attacks', ()=>{ const {s, a, wrongs} = pickSc(NET_ATK, NET_ATK_ALL);
      return mcq('net',2,scAsk(s, 'Which attack is this?'), a, wrongs, NET_ATK_WHY[a], NET_ATK_WHY); },
    {lookup:true, obj:{'N10-009':['4.2']}}),
  sk('Network security', ()=>{ const {s, a, wrongs} = pickSc(NET_DEF, NET_DEF_ALL);
      return mcq('net',2,scAsk(s, 'Which control fits best?'), a, wrongs, NET_DEF_WHY[a], NET_DEF_WHY); },
    {lookup:true, obj:{'N10-009':['4.1', '4.3']}}),
  sk('Network security', ()=>{ const {s, a, wrongs} = pickSc(AAA, AAA_ALL);
      return mcq('net',2,scAsk(s, 'Which protocol or standard is this?'), a, wrongs, AAA_WHY[a], AAA_WHY); },
    {lookup:true, obj:{'N10-009':['4.1']}}),
  sk('Network security', ()=>{ const {s, a, wrongs} = pickSc(REGS, REGS_ALL);
      return mcq('net',2,scAsk(s, 'Which applies?'), a, wrongs, REGS_WHY[a], REGS_WHY); },
    {lookup:true, obj:{'N10-009':['4.1']}})
);

/* Every quiz generator is labelled where it is defined with sk(); this only records its level and refuses to start
   with an unlabelled one, so adding or reordering generators can never shift another generator's skill. */
for(const tid in GEN) for(const lv of [1,2]) (GEN[tid][lv]||[]).forEach((f,i)=>{ if(!f.sk) throw new Error('Unlabelled quiz generator '+tid+' L'+lv+' #'+i); f.lv = lv; });
function genFor(tid, lv, sk){ const g = GEN[tid]; if(!g) return []; const all = lv ? (g[lv]||[]) : [...(g[1]||[]), ...(g[2]||[])]; return sk ? all.filter(f=>f.sk===sk) : all; }
function makeGen(tid, lv, sk){
  const gens = genFor(tid, lv, sk);
  for(let t=0;t<20;t++){ const f = pick(gens), q = f(); if(q){ q.sk = f.sk; q.tid = tid; q.noType = !!f.noType; return q; } }
  return null;
}

/* ---- No-repeat sets, shared by Quiz, Terminal and SQL console ----
   Generators take turns (shuffled round-robin), so every template is used before any repeats, and the
   same question never appears twice in one set. Questions seen in recent sessions are avoided while
   there are others to pick. If a skill can't produce n different questions, the set is shorter. */
function freshSet(gens, n, run, keyOf, recent, seen){
  const out = [], old = new Set(recent || []);
  seen = seen || new Set();   /* pass your own Set to keep several calls free of repeats */
  let order = [];
  for(let tries = 0; gens.length && out.length < n && tries < n*40; tries++){
    if(!order.length) order = shuffle(gens);
    const g = order.pop(), it = run(g); if(!it) continue;
    const k = keyOf(it); if(seen.has(k)) continue;
    if(old.has(k) && tries < n*20) continue;
    seen.add(k); out.push(it);
  }
  return out;
}
/* recent: {quiz:[keys], term:[keys], sql:[keys]}, newest last */
function rememberRecent(recent, kind, keys){ recent[kind] = (recent[kind] || []).concat(keys).slice(-80); }
const termKey = t=>t[0]+(t.out ? '|'+t.out.join('|') : ''), sqlKey = t=>t[1], quizKey = q=>q.d[2];
function termSet(n, lv, sk, recent){
  return freshSet(TGEN.filter(g=>(!lv || g.lv===lv) && (!sk || g.sk===sk)), n, g=>{ const t = g.f(); if(t) t.sk = g.sk; return t; }, termKey, recent);
}
function sqlSet(n, lv, sk, recent){
  return freshSet(SGEN.filter(g=>(!lv || g.lv===lv) && (!sk || g.sk===sk)), n, g=>{ const t = g.f(); if(t) t.sk = g.sk; return t; }, sqlKey, recent);
}
function quizSet(tid, n, lv, sk, recent){
  return freshSet(genFor(tid, lv, sk), n, f=>{ const q = f(); if(q){ q.sk = f.sk; q.tid = tid; q.noType = !!f.noType; } return q; }, quizKey, recent);
}
/* Questions with more than one correct answer can't be typed (e.g. "which host is in the same subnet"). */
/* [[skill, [levels]], ...] for one track, in first-seen order */
function genSkills(tid){ const m = new Map(); genFor(tid).forEach(f=>{ if(!m.has(f.sk)) m.set(f.sk, new Set()); m.get(f.sk).add(f.lv); }); return [...m].map(([k,v])=>[k,[...v].sort()]); }

