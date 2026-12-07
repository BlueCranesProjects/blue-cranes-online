// Runs the Google email script (admin/email-script.gs) against a fake Google + Firebase and checks who may send what.  Run: node tests/email-script-check.js
const fs=require('fs'); const crypto=require('crypto');
let src=fs.readFileSync(require('path').join(__dirname,'..','admin','email-script.gs'),'utf8').replace('@@PROJECT@@','proj').replace('@@APIKEY@@','AK').replace('@@FROM@@','Blue Cranes').replace('@@REPLY@@','office@bc.co.za');
// fake Google world
const users={ 'tok-admin':{email:'Boss@bc.co.za',emailVerified:true}, 'tok-tech':{email:'tech@bc.co.za',emailVerified:true}, 'tok-jobtech':{email:'jt@bc.co.za',emailVerified:true},
  'tok-stranger':{email:'evil@x.com',emailVerified:true}, 'tok-unver':{email:'tech@bc.co.za',emailVerified:false}, 'tok-off':{email:'tech@bc.co.za',emailVerified:true,disabled:true} };
const jwt=(iat)=>'h.'+Buffer.from(JSON.stringify({iat})).toString('base64url')+'.s'; const OLD=jwt(100), NEW=jwt(300);
users[OLD]={email:'tech@bc.co.za',emailVerified:true,validSince:'200'}; users[NEW]={email:'tech@bc.co.za',emailVerified:true,validSince:'200'};
const admins=['boss@bc.co.za'], techList=['tech@bc.co.za'], jobs={J1:'jt@bc.co.za'};
const sent=[], logRows=[]; const props={}, cache={};
const resp=(code,obj)=>({getResponseCode:()=>code,getContentText:()=>JSON.stringify(obj)});
const UrlFetchApp={fetch(url,o={}){
  if(url.startsWith('https://identitytoolkit')){ const t=JSON.parse(o.payload).idToken; return users[t]?resp(200,{users:[users[t]]}):resp(400,{error:{message:'INVALID_ID_TOKEN'}}); }
  const tok=((o.headers||{}).Authorization||'').slice(7); const u=users[tok]; if(!u) return resp(401,{});
  const me=u.email.toLowerCase(); const path=url.split('/documents')[1];
  if(path.startsWith('/admins/')){ const e=decodeURIComponent(path.slice(8)); if(e!==me) return resp(403,{}); return admins.includes(e)?resp(200,{}):resp(404,{}); }
  if(path==='/settings/technicians') return resp(200,{fields:{list:{arrayValue:{values:techList.map(e=>({mapValue:{fields:{email:{stringValue:e}}}}))}}}});
  if(path.startsWith('/jobs/')){ const id=decodeURIComponent(path.slice(6)); return jobs[id]===me?resp(200,{}):resp(403,{}); }
  if(path===':runQuery'){ const q=JSON.parse(o.payload); const e=q.structuredQuery.where.fieldFilter.value.stringValue; if(e!==me) return resp(403,{}); return resp(200, Object.values(jobs).includes(e)?[{document:{}}]:[{readTime:'x'}]); }
  return resp(404,{});
}};
const Utilities={base64DecodeWebSafe:s=>[...Buffer.from(s,'base64url')], base64Decode:s=>{ if(!/^[A-Za-z0-9+/=]*$/.test(s)) throw new Error('Could not decode string.'); return [...Buffer.from(s,'base64')]; }, newBlob:(b,t,n)=>({b,t,n,getDataAsString:()=>Buffer.from(b).toString()}),
  base64EncodeWebSafe:b=>Buffer.from(b).toString('base64url'), computeDigest:(a,s)=>[...crypto.createHash('sha256').update(s).digest()], DigestAlgorithm:{SHA_256:1},
  formatDate:(d)=>d.toISOString().slice(0,10), getUuid:()=>crypto.randomUUID()};
const PropertiesService={getScriptProperties:()=>({getProperty:k=>props[k]??null,setProperty:(k,v)=>{props[k]=v},getProperties:()=>({...props}),deleteProperty:k=>{delete props[k]}})};
const CacheService={getScriptCache:()=>({get:k=>cache[k]??null,put:(k,v)=>{cache[k]=v}})};
// Gmail: can fail once with a given error, and can run another request WHILE it is sending (a second phone / the office at the same moment)
let gmailFail=null, gmailHook=null; const GmailApp={sendEmail:(to,sub,text,o)=>{ if(gmailHook){ const h=gmailHook; gmailHook=null; h(); } if(gmailFail){ const m=gmailFail; gmailFail=null; throw new Error(m); } sent.push({to,sub,o}); }};
// a real one-at-a-time lock: a request that arrives while another holds it waits; lockHook runs a request at that moment, and it times out (tryLock false)
let held=false, lockHook=null, locks=0, lockWaitTimeouts=0;
const LockService={getScriptLock:()=>{ let mine=false; return { tryLock:()=>{ locks++; if(held){ lockWaitTimeouts++; return false; } held=mine=true; if(lockHook){ const h=lockHook; lockHook=null; h(); } return true; },
  waitLock:()=>{ locks++; if(held){ lockWaitTimeouts++; throw new Error('Lock timeout'); } held=mine=true; }, releaseLock:()=>{ if(mine){ held=false; mine=false; } } }; }};
const errors=[]; const console_={error:(...a)=>errors.push(a.map(String).join(' ')),log:()=>{}}; const MailApp={getRemainingDailyQuota:()=>99};
const SpreadsheetApp={create:()=>({getId:()=>'S1',getSheets:()=>[{appendRow:r=>logRows.push(r)}]}),openById:()=>({getSheets:()=>[{appendRow:r=>logRows.push(r)}]})};
const ContentService={createTextOutput:t=>({setMimeType:()=>JSON.parse(t)}),MimeType:{JSON:1}};
const run=new Function('UrlFetchApp','Utilities','PropertiesService','CacheService','GmailApp','MailApp','SpreadsheetApp','ContentService','LockService','console', src+'\nreturn {doPost,doGet};')(UrlFetchApp,Utilities,PropertiesService,CacheService,GmailApp,MailApp,SpreadsheetApp,ContentService,LockService,console_);
const pdf={name:'Inventory.pdf',type:'application/pdf',data:Buffer.from('%PDF-1.4 test').toString('base64')};
const post=d=>run.doPost({postData:{contents:JSON.stringify(d)}});
const base={to:'client@farm.co.za',subject:'Reports',text:'hi',files:[pdf]};
const T=(name,d,expect)=>{ const n=sent.length; const r=post(d); const didSend=sent.length>n; const pass=expect(r,didSend); console.log((pass?'PASS':'FAIL')+' – '+name+' → '+JSON.stringify(r)+(didSend?' [sent]':'')); if(!pass) process.exitCode=1; };
T('admin sends',{...base,idToken:'tok-admin',ref:'so:1'},(r,s)=>r.ok&&s);
T('technician on list sends',{...base,idToken:'tok-tech',ref:'so:2'},(r,s)=>r.ok&&s);
T('technician with office job (by jobId)',{...base,idToken:'tok-jobtech',jobId:'J1',ref:'so:3'},(r,s)=>r.ok&&s);
delete cache['staff:jt@bc.co.za'];
T('technician with office job (no jobId, via query)',{...base,idToken:'tok-jobtech',ref:'so:3b'},(r,s)=>r.ok&&s);
T('no sign-in (old app, key only)',{...base,key:'bc-old'},(r,s)=>!r.ok&&!s);
T('made-up sign-in',{...base,idToken:'forged'},(r,s)=>!r.ok&&!s);
T('switched-off account',{...base,idToken:'tok-off'},(r,s)=>!r.ok&&/switched off/.test(r.error)&&!s);
T('sign-in issued before "sign out everywhere"',{...base,idToken:OLD},(r,s)=>!r.ok&&/signed out/.test(r.error)&&!s);
T('sign-in issued after it',{...base,idToken:NEW,ref:'so:new'},(r,s)=>r.ok&&s);
T('unconfirmed email',{...base,idToken:'tok-unver'},(r,s)=>!r.ok&&!s);
T('stranger with an account',{...base,idToken:'tok-stranger'},(r,s)=>!r.ok&&!s);
T('bad recipient',{...base,to:'not-an-email',idToken:'tok-tech'},(r,s)=>!r.ok&&!s);
T('two recipients in one',{...base,to:'a@x.com,b@y.com',idToken:'tok-tech'},(r,s)=>!r.ok&&!s);
T('exe attachment',{...base,files:[{name:'x.exe',type:'application/octet-stream',data:'AAAA'}],idToken:'tok-tech'},(r,s)=>!r.ok&&!s);
T('pdf type but .exe name',{...base,files:[{name:'x.exe',type:'application/pdf',data:'AAAA'}],idToken:'tok-tech'},(r,s)=>!r.ok&&!s);
T('renamed .exe sent as a PDF (wrong first bytes)',{...base,files:[{name:'invoice.pdf',type:'application/pdf',data:Buffer.from('MZ\x90\x00 program').toString('base64')}],idToken:'tok-tech'},(r,s)=>!r.ok&&/not a real PDF/.test(r.error)&&!s);
T('real JPEG photo',{...base,ref:'so:jpg',files:[{name:'hook.jpg',type:'image/jpeg',data:Buffer.from([0xFF,0xD8,0xFF,0xE0,1,2,3]).toString('base64')}],idToken:'tok-tech'},(r,s)=>r.ok&&s);
T('request over the size limit (refused before reading)',{...base,idToken:'tok-tech',pad:'x'.repeat(30*1048576)},(r,s)=>!r.ok&&/too large/.test(r.error)&&!s);
T('broken base64',{...base,files:[{name:'a.pdf',type:'application/pdf',data:'!!!'}],idToken:'tok-tech'},(r,s)=>!r.ok&&!s);
T('13 attachments',{...base,files:Array(13).fill(pdf),idToken:'tok-tech'},(r,s)=>!r.ok&&!s);
T('21 MB',{...base,files:[{name:'big.pdf',type:'application/pdf',data:Buffer.alloc(21*1048576).toString('base64')}],idToken:'tok-tech'},(r,s)=>!r.ok&&!s);
const count=()=>Number(props['n:'+new Date().toISOString().slice(0,10)+':tech@bc.co.za']||0);
const notSent=r=>!r.ok&&r.dup!==true;   // the phone / office is never told "sent"
console.log('--- concurrency and failures');
{ let B; const n=sent.length; lockHook=()=>{ B=post({...base,idToken:'tok-tech',ref:'so:c1'}); };
  T('two requests, same sign-off, same moment – first sends',{...base,idToken:'tok-tech',ref:'so:c1'},(r,s)=>r.ok&&s);
  console.log((notSent(B)&&B.busy&&sent.length===n+1?'PASS':'FAIL')+' – …the second waits for the lock, is told "busy – not sent" → '+JSON.stringify(B)+' | emails sent: '+(sent.length-n)); if(!(notSent(B)&&B.busy&&sent.length===n+1)) process.exitCode=1;
  T('…its retry: already sent, not sent twice',{...base,idToken:'tok-tech',ref:'so:c1'},(r,s)=>r.ok&&r.dup&&!s); }
{ let B; const n=sent.length; gmailHook=()=>{ B=post({...base,idToken:'tok-tech',ref:'so:c2'}); };
  T('second request arrives while the first is still sending – first sends',{...base,idToken:'tok-tech',ref:'so:c2'},(r,s)=>r.ok&&s);
  console.log((notSent(B)&&B.pending&&sent.length===n+1?'PASS':'FAIL')+' – …the second is told "still being sent – not sent again" (not "sent") → '+JSON.stringify(B)); if(!(notSent(B)&&B.pending&&sent.length===n+1)) process.exitCode=1; }
{ let B; const c0=count(); gmailHook=()=>{ B=post({...base,idToken:'tok-tech',ref:'so:c3'}); }; gmailFail='Service invoked too many times for one day: email.';
  T('first Gmail send FAILS while a second request waits – first told not sent',{...base,idToken:'tok-tech',ref:'so:c3'},(r,s)=>notSent(r)&&!r.unsure&&!s);
  console.log((notSent(B)&&B.pending?'PASS':'FAIL')+' – …the waiting second request was told "still being sent", not "sent" → '+JSON.stringify(B)); if(!(notSent(B)&&B.pending)) process.exitCode=1;
  console.log((count()===c0?'PASS':'FAIL')+' – …the failed send did not use up the daily allowance ('+c0+' → '+count()+')'); if(count()!==c0) process.exitCode=1;
  T('…the retry (state: failed) sends',{...base,idToken:'tok-tech',ref:'so:c3'},(r,s)=>r.ok&&!r.dup&&s); }
{ const c0=count(); gmailFail='Timed out waiting for the server';
  T('Gmail times out (may or may not have gone) – told "not sure", not "sent"',{...base,idToken:'tok-tech',ref:'so:c4'},(r,s)=>notSent(r)&&r.unsure&&!s);
  console.log((count()===c0+1?'PASS':'FAIL')+' – …the unclear send stays counted (conservative)'); if(count()!==c0+1) process.exitCode=1;
  T('…the phone retries – NOT sent again automatically',{...base,idToken:'tok-tech',ref:'so:c4'},(r,s)=>notSent(r)&&r.unsure&&!s);
  T('…the office checked the log and sends it',{...base,idToken:'tok-admin',ref:'so:c4',resend:'unsure'},(r,s)=>r.ok&&s);
  T('…then the phone retries – already sent',{...base,idToken:'tok-tech',ref:'so:c4'},(r,s)=>r.ok&&r.dup&&!s);
  T('…office "check the log" option never repeats one that was sent',{...base,idToken:'tok-admin',ref:'so:c4',resend:'unsure'},(r,s)=>r.ok&&r.dup&&!s); }
{ // a send that crashed half-way (script stopped) stays "pending": after 10 minutes it counts as unknown – never re-sent on its own
  post({...base,idToken:'tok-tech',ref:'so:c6'}); const ks=Object.keys(props).filter(k=>k.startsWith('sent:')); const key=ks[ks.length-1];
  props[key]=JSON.stringify({s:'pending',t:Date.now()-60000,id:'x'});
  T('send still pending (1 min) – a retry is told "still being sent"',{...base,idToken:'tok-tech',ref:'so:c6'},(r,s)=>notSent(r)&&r.pending&&!s);
  T('…even the office "Send again" waits for it',{...base,idToken:'tok-admin',ref:'so:c6',resend:true},(r,s)=>notSent(r)&&r.pending&&!s);
  props[key]=JSON.stringify({s:'pending',t:Date.now()-11*60000,id:'x'});
  T('send that never reported back (11 min) – treated as unknown, not re-sent',{...base,idToken:'tok-tech',ref:'so:c6'},(r,s)=>notSent(r)&&r.unsure&&!s);
  T('…office "Send again" still works',{...base,idToken:'tok-admin',ref:'so:c6',resend:true},(r,s)=>r.ok&&s); }
console.log('--- the rest');
T('same sign-off again (phone retry) – not sent twice',{...base,idToken:'tok-tech',ref:'so:2'},(r,s)=>r.ok&&r.dup&&!s);
T('office "Send again" – sent',{...base,idToken:'tok-admin',ref:'so:2',resend:true},(r,s)=>r.ok&&s);
T('same sign-off, second address – sent',{...base,to:'boss@farm.co.za',idToken:'tok-tech',ref:'so:2'},(r,s)=>r.ok&&s);
T('app cannot choose sender name / reply-to',{...base,idToken:'tok-tech',ref:'so:9',fromName:'Bank',replyTo:'evil@x.com'},(r,s)=>r.ok&&s&&sent[sent.length-1].o.name==='Blue Cranes'&&sent[sent.length-1].o.replyTo==='office@bc.co.za');
T('office gets a hidden copy (Bcc) of the client email',{...base,idToken:'tok-tech',ref:'so:bcc'},(r,s)=>r.ok&&s&&sent[sent.length-1].o.bcc==='reports.bluecranes@gmail.com');
T('…but not when the email goes to the office address itself',{...base,to:'Reports.BlueCranes@gmail.com',idToken:'tok-tech',ref:'so:bcc2'},(r,s)=>r.ok&&s&&!sent[sent.length-1].o.bcc);
console.log(/version: 3 \}/.test(src)?'ok   script says version 3':'FAIL script version'); if(!/version: 3 \}/.test(src)) process.exitCode=1;
console.log('staff cache time (s):', /cache.put\(ck, '1', (\d+)\)/.exec(src)[1]);
for(let i=0;i<60;i++) post({...base,idToken:'tok-tech',ref:'loop'+i});
T('daily limit per person',{...base,idToken:'tok-tech',ref:'over'},(r,s)=>!r.ok&&/limit/.test(r.error)&&!s);
console.log('lock used', locks, 'times');
{ const orig=SpreadsheetApp.openById, origC=SpreadsheetApp.create; SpreadsheetApp.openById=()=>{ throw new Error('Drive quota: secret-ish detail'); }; SpreadsheetApp.create=()=>{ throw new Error('Drive quota: secret-ish detail'); };
  const e0=errors.length; T('email log fails – the email still goes',{...base,idToken:'tok-admin',ref:'so:log'},(r,s)=>r.ok&&s);
  const g=JSON.stringify(run.doGet()); const okp=!/quota|detail|log/i.test(g)&&errors.length>e0&&/Drive quota/.test(errors.slice(e0).join());
  console.log((okp?'PASS':'FAIL')+' – public web address shows only '+g+'; the detail is in Executions: "'+errors.slice(e0).join(' | ').slice(0,80)+'"'); if(!okp) process.exitCode=1;
  SpreadsheetApp.openById=orig; SpreadsheetApp.create=origC; }
console.log('lock wait time-outs simulated', lockWaitTimeouts);
console.log('log rows', logRows.length, '| stranger/forged/no-sign-in rows logged:', logRows.filter(r=>r[1]==='?').length, '| sample', JSON.stringify(logRows[0]));
const P=(process.exitCode?'SOME FAILED':'ALL PASSED'); console.log('secret in script?', /KEY\s*=/.test(src.replace('API_KEY','')) ? 'yes' : 'no');

console.log(process.exitCode ? 'RESULT: SOME CHECKS FAILED' : 'RESULT: all checks passed');
