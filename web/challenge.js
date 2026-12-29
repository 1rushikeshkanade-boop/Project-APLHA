/* Paperlight friend challenges. Each person has their own tasks. There is no server: friends see progress only when it is sent to them,
   as a message with a line that another Paperlight can read. Everything is kept in localStorage. */
{
const {$,esc,clamp,toast,ask,LS,openSheet,closeSheets}=window.PL;

/* ---------- days ---------- */
const p2=n=>String(n).padStart(2,'0');
const today=()=>{const d=new Date();return `${d.getFullYear()}-${p2(d.getMonth()+1)}-${p2(d.getDate())}`};
const ISO=/^20\d\d-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
const num=k=>Math.round(Date.parse(k+'T00:00:00Z')/864e5),key=n=>new Date(n*864e5).toISOString().slice(0,10);
const plus=(k,n)=>key(num(k)+n),later=(a,b)=>a>b?a:b;
const nice=k=>new Date(k+'T12:00:00').toLocaleDateString(undefined,{day:'numeric',month:'short',year:k.slice(0,4)===today().slice(0,4)?undefined:'numeric'});
const nextYear=()=>{const y=Number(today().slice(0,4));return `${y+1}-01-01`};

/* ---------- what is kept ----------
   S.list: {code,title,start,end,rev,me:{id,name,from,tasks:[{i,t,p,a?}],done:{day:'ab'}},others:[{id,name,from,at,rev,tasks,done}]}
   i is the task's letter, p its days a week, and a the Today log that ticks it by itself. at is the day a friend's message was made. */
const S=Object.assign({name:'',list:[]},LS.get('challenges',{}));
const save=()=>LS.set('challenges',S);
const MAX=8,find=code=>S.list.find(c=>c.code===code);
const AUTO={water:'Drink my water goal',workout:'Do my workout',am:'Morning skincare',pm:'Evening skincare'};
const facts=k=>{try{return window.PLDaily&&window.PLDaily.facts?window.PLDaily.facts(k):null}catch(e){return null}};
const text=(v,n)=>typeof v==='string'?v.replace(/\s+/g,' ').trim().slice(0,n):'';

/* ---------- the line that carries a challenge and one person's progress: PL1: and base64 of a JSON list ---------- */
const pack=bytes=>btoa(String.fromCharCode(...bytes)).replace(/=+$/,''),unpack=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
/* One bit per day, counted from the person's first day. */
const toBits=(who,i,at)=>{const n=Math.max(0,num(at)-num(who.from)+1),b=new Uint8Array(Math.ceil(n/8));for(let d=0;d<n;d++)if((who.done[key(num(who.from)+d)]||'').includes(i))b[d>>3]|=1<<(d&7);return pack(b)};
function lineOf(c){const at=today(),m=c.me;return 'PL1:'+pack(new TextEncoder().encode(JSON.stringify([c.code,c.title,c.start,c.end,m.id,m.name,m.from,at,c.rev,m.tasks.map(t=>[t.i,t.t,t.p,toBits(m,t.i,at)])])))}
/* A pasted message is not trusted: keep only the shapes this page knows. Null when it cannot be read. */
const ID=/^[a-z0-9]{6,20}$/;
function readLine(s){try{const [code,title,start,end,id,name,from,at,rev,L]=JSON.parse(new TextDecoder().decode(unpack(s)));
    if(!ID.test(code)||!ID.test(id)||![start,end,from,at].every(d=>typeof d==='string'&&ISO.test(d))||end<start||num(end)-num(start)>400||from<start||from>end||!text(title,60)||!Number.isInteger(rev))return null;
    const tasks=[],done={};
    for(const [i,t,p,b] of L.slice(0,MAX)){if(!/^[a-h]$/.test(i)||!text(t,40)||tasks.some(x=>x.i===i))continue;tasks.push({i,t:text(t,40),p:clamp(Math.round(Number(p))||7,1,7)});
      const B=unpack(b);for(let d=0;d<Math.min(B.length*8,num(end)-num(from)+1);d++)if(B[d>>3]>>(d&7)&1){const k=key(num(from)+d);done[k]=(done[k]||'')+i}}
    return tasks.length?{code,title:text(title,60),start,end,who:{id,name:text(name,30)||'Friend',from,at,rev,tasks,done}}:null}catch(e){return null}}
/* Several messages can be pasted together. */
const readAll=t=>[...t.matchAll(/PL1:([A-Za-z0-9+/]{20,20000})/g)].map(m=>readLine(m[1])).filter(Boolean);
/* Keeps the newest message of each friend. */
function keep(c,who){if(who.id===c.me.id)return 'own';const o=c.others.find(x=>x.id===who.id);if(o){if(o.rev>who.rev||(o.rev===who.rev&&o.at>=who.at))return 'old';Object.assign(o,who)}else if(c.others.length>=20)return 'full';else c.others.push(who);return 'new'}

/* ---------- the score: how much of what was planned so far was kept ----------
   Counted in blocks of 7 days. A task for 3 days a week is only behind once 3 can no longer be reached, so rest days cost nothing. Today counts only when done. */
function score(c,who,now=today()){const from=later(who.from||c.start,c.start);let kept=0,due=0;
  if(now<from)return null;
  for(const t of who.tasks)for(let b=num(from);b<=Math.min(num(now),num(c.end));b+=7){
    const L=Math.min(7,num(c.end)-b+1),plan=Math.max(1,Math.round(t.p*L/7)),past=clamp(num(now)-b,0,L);let n=0;
    for(let i=0;i<L;i++)if((who.done[key(b+i)]||'').includes(t.i))n++;
    const k=Math.min(n,plan);kept+=k;due+=Math.max(k,plan-(L-past))}
  return due?Math.round(kept/due*100):null}
const doneOn=(who,k)=>who.tasks.filter(t=>(who.done[k]||'').includes(t.i)).length;
const running=c=>today()>=c.start&&today()<=c.end;

/* ---------- ticking ---------- */
function mark(c,t,k,on){const was=(c.me.done[k]||'').includes(t.i);if(was===on)return false;
  const s=(c.me.done[k]||'').replace(t.i,'')+(on?t.i:'');if(s)c.me.done[k]=s;else delete c.me.done[k];c.rev++;return true}
/* Tasks linked to Today follow what is logged there, also when an earlier day is corrected. */
function follow(days){let any=false;for(const c of S.list)for(const k of days){if(k<c.me.from||k>c.end||k>today())continue;const f=facts(k);if(!f)return;
    for(const t of c.me.tasks)if(t.a&&mark(c,t,k,!!f[t.a]))any=true}
  if(any){save();paint()}}
const lastWeek=()=>Array.from({length:7},(_,i)=>plus(today(),-i));
addEventListener('pl-day',e=>follow([e.detail]));

/* ---------- pieces ---------- */
const btn=(act,label,o={})=>`<button type="button" class="${o.cls??'btn'}" data-ch="${act}"${o.v!=null?` data-v="${esc(o.v)}"`:''}${o.aria?` aria-label="${esc(o.aria)}"`:''}${o.on!=null?` aria-pressed="${o.on}"`:''}>${label}</button>`;
const link='cv-link',days=n=>n===1?'1 day':n+' days',often=p=>p===7?'Every day':days(p)+' a week';
/* A friend is shown as of the day of their last message. */
function board(c){const now=today(),all=[{...c.me,me:true,at:now},...c.others].map(p=>({...p,s:score(c,p,p.at)})).sort((a,b)=>(b.s??-1)-(a.s??-1));
  if(now<c.start)return `<ul class="ch-who">${all.map(p=>`<li>${p.me?'You':esc(p.name)}<small>${days(p.tasks.length).replace('day','task')}</small></li>`).join('')}</ul>`;
  const sub=p=>p.at<c.start?'No progress sent yet':p.at>c.end?'':`${doneOn(p,p.at)} of ${p.tasks.length} done ${p.at===now?'today':'on '+nice(p.at)+', their last message'}`;
  return `<ul class="dy-bars">${all.map(p=>`<li><span>${p.me?'You':esc(p.name)}<small>${sub(p)}</small></span><b>${p.s==null?p.at<c.start?'':'Just started':p.s+'%'}</b><i style="width:${Math.max(1,p.s||0)}%"></i></li>`).join('')}</ul>`}
function ticks(c){return `<div class="lab">Your tasks in this challenge</div><div class="chips">${c.me.tasks.map(t=>{const on=(c.me.done[today()]||'').includes(t.i);return `<button class="chip dy-tick" role="checkbox" aria-checked="${on}" data-ch="tick" data-c="${c.code}" data-v="${t.i}">${esc(t.t)}</button>`}).join('')}</div>`}
const state=c=>{const t=today();if(t<c.start){const n=num(c.start)-num(t);return n===1?'Starts tomorrow.':`Starts on ${nice(c.start)}, in ${days(n)}.`}if(t>c.end)return `Finished on ${nice(c.end)}.`;return `Day ${num(t)-num(c.start)+1} of ${num(c.end)-num(c.start)+1}.`};
/* What friends receive. The first part is for reading, also without Paperlight. */
function message(c){const now=today(),s=score(c,c.me),k=now>c.end?c.end:now,L=c.me.tasks;
  return `${c.title}: ${state(c)}\n`+(now<c.start?`${c.me.name} is taking this on:\n${L.map(t=>`- ${t.t}, ${often(t.p).toLowerCase()}`).join('\n')}`:`${c.me.name}${s==null?' just started':` has kept ${s}% so far`}.\n${L.map(t=>`${(c.me.done[k]||'').includes(t.i)?'✅':'⬜'} ${t.t}`).join('\n')}`)+
    `\n\nTo join or see our scores, copy this whole message. In Paperlight, open Today and tap "Paste a message".\n${lineOf(c)}`}
const wa=(c,label)=>`<a class="btn" href="https://wa.me/?text=${encodeURIComponent(message(c))}" target="_blank" rel="noopener">${label}</a>`;

/* ---------- the card on Today ---------- */
const slot=$('#challengeSlot');
function paint(){if(sheet.classList.contains('on')&&view==='one'&&find(arg))fill();
  const hide=$('#dayTitle').textContent!=='Today';if(slot.hidden!==hide)slot.hidden=hide;if($('#v-day').hidden||hide)return;
  const a=document.activeElement,f=a&&slot.contains(a)&&a.dataset.ch?`[data-ch="${a.dataset.ch}"]${a.dataset.c?`[data-c="${a.dataset.c}"]`:''}${a.dataset.v?`[data-v="${a.dataset.v}"]`:''}`:'';
  slot.innerHTML=S.list.map(c=>`<section class="dy-card" aria-label="Challenge: ${esc(c.title)}"><div class="hd"><h2>${esc(c.title)}</h2>${btn('one','Details',{v:c.code,cls:link,aria:'Details of '+c.title})}</div><p class="note">${state(c)}</p>${running(c)?ticks(c):''}${board(c)}<div class="acts">${wa(c,c.others.length?'Send my progress':'Invite on WhatsApp')}${btn('paste','Paste a message',{cls:'btn ghost'})}</div></section>`).join('')+
    (S.list.length?`<div class="ch-more">${btn('new','New challenge',{cls:link})}</div>`:`<section class="dy-card" aria-label="Challenges"><div class="hd"><h2>Challenge a friend</h2></div><p class="note">Pick your resolutions, let your friends pick theirs, and see who keeps going.</p><div class="acts">${btn('new','Start a challenge')}${btn('paste','Paste a message',{cls:'btn ghost'})}</div></section>`);
  if(f){const b=slot.querySelector(f);if(b)b.focus({preventScroll:true})}}

/* ---------- the sheet ---------- */
const sheet=document.createElement('section');sheet.className='sheetp';sheet.id='chSheet';sheet.setAttribute('aria-label','Challenge');sheet.innerHTML='<div class="grab"></div><div class="sbody"></div>';document.body.append(sheet);
const body=sheet.querySelector('.sbody');
let view='',arg='',D=null; /* D: the challenge being set up. join is the message it came from, edit when changing tasks. */
function open(v,a=''){view=v;arg=a;fill();body.scrollTop=0;if(!sheet.classList.contains('on'))openSheet('chSheet')}
const head=(t,s)=>`<div class="cv-h">${esc(t)}</div>${s?`<p class="cv-s">${s}</p>`:''}`;
const LEN=[[7,'1 week'],[30,'30 days'],[90,'90 days'],[365,'1 year']];
function taskForm(){const full=D.tasks.length>=MAX;return `<div class="lab">Your tasks</div>
    ${D.tasks.map((t,i)=>`<div class="ch-task"><span>${esc(t.t)}${t.a&&facts(today())?'<small>Ticks itself from what you log on Today</small>':''}</span><select class="sel" data-per="${i}" aria-label="How often: ${esc(t.t)}">${[7,6,5,4,3,2,1].map(p=>`<option value="${p}"${p===t.p?' selected':''}>${often(p)}</option>`).join('')}</select>${btn('deltask','<svg class="i" viewBox="0 0 24 24"><path d="M7 7l10 10M17 7 7 17"/></svg>',{cls:'ch-x',v:i,aria:'Remove '+t.t})}</div>`).join('')}
    ${full?`<p class="hint">${MAX} tasks is the most for one challenge.</p>`:`<div class="chips">${Object.entries(AUTO).filter(([a])=>!D.tasks.some(t=>t.a===a)).map(([a,t])=>btn('auto','+ '+t,{cls:'chip',v:a})).join('')}</div>
    <div class="cv-key"><input id="chTask" maxlength="40" autocomplete="off" placeholder="Your own, such as Read 10 pages" aria-label="Your own task">${btn('own','Add',{cls:'btn ghost'})}</div>`}`}
const nameBox=()=>`<label class="ch-f">Your name, as friends see it<input id="chName" maxlength="30" autocomplete="nickname" value="${esc(D.name)}"></label>`;
const share='<p class="hint">Your messages contain your name, these tasks and the days you finished them. Amounts, weights, photos and everything else stay out. Nothing is sent until you send it.</p>';
const SHEETS={
  new(){return head('Start a challenge')+`<form id="chForm"><label class="ch-f">Name of the challenge<input id="chTitle" maxlength="60" autocomplete="off" value="${esc(D.title)}"></label>
    <div class="lab">Starts</div><div class="seg">${btn('start','Today',{cls:'',v:'now',on:D.start==='now'})}${btn('start','1 January',{cls:'',v:'jan',on:D.start==='jan'})}</div>
    <div class="lab">Lasts</div><div class="seg">${LEN.map(([n,t])=>btn('len',t,{cls:'',v:n,on:D.len===n})).join('')}</div>
    ${taskForm()}${nameBox()}${share}<div class="acts"><button class="btn cv-go" id="chGo">Start</button></div></form>`},
  paste(){return head('Paste a message','Copy the whole message your friend sent you, then paste it here.')+`<form id="chPaste"><label class="ch-f">Message<textarea id="chM" rows="5" autocomplete="off" spellcheck="false"></textarea></label><div class="acts"><button class="btn cv-go" id="chGo">Continue</button></div></form>`},
  join(){const j=D.join;return head(j.title,`${esc(j.who.name)} challenges you. It lasts ${days(num(j.end)-num(j.start)+1)}, from ${nice(j.start)} to ${nice(j.end)}. Now add what you want to keep up.`)+`<form id="chForm">${taskForm()}${nameBox()}${share}<div class="acts"><button class="btn cv-go" id="chGo">Join</button></div></form>`},
  edit(){return head('Change your tasks','You can do this until your first day is over.')+`<form id="chForm">${taskForm()}${nameBox()}<div class="acts"><button class="btn cv-go" id="chGo">Save</button></div></form>`},
  one(){const c=find(arg),L=c.others;
    return head(c.title,state(c))+(running(c)?ticks(c):'')+board(c)+(today()>=c.start?'<p class="hint">The score is the share of planned days each person kept, so it is fair when your tasks differ.</p>':'')+
    `<div class="lab">${L.length?'Send your progress':'Invite a friend'}</div><p class="hint">${L.length?'Friends see your new ticks only after you send them.':'Your friend can read the message as it is. To join and see scores side by side, they need Paperlight.'}</p><div class="acts">${wa(c,'Send on WhatsApp')}${btn('copy','Copy message',{cls:'btn ghost'})}${btn('paste','Paste a message',{cls:'btn ghost'})}</div>`+
    [{...c.me,me:true},...L].map(p=>`<div class="lab">${p.me?'Your tasks':esc(p.name)}</div>${p.tasks.map(t=>`<div class="ch-task"><span>${esc(t.t)}<small>${often(t.p)}</small></span><b>${days(Object.entries(p.done).filter(([k,v])=>k>=c.start&&k<=c.end&&v.includes(t.i)).length)}</b></div>`).join('')}${p.me?'':btn('drop',`Remove ${esc(p.name)}`,{cls:link,v:p.id})}`).join('')+
    `${today()<=c.me.from?btn('edit','Change my tasks',{cls:'mi'}):''}${btn('leave','Leave this challenge',{cls:'mi red'})}`}
};
const fill=()=>{body.innerHTML=SHEETS[view]()};
/* Keeps what is typed while the sheet is drawn again. */
function typed(){for(const [id,k] of [['chTitle','title'],['chName','name']]){const e=$('#'+id);if(e)D[k]=e.value}return $('#chTask')?$('#chTask').value:''}
function again2(){const t=typed();fill();if($('#chTask'))$('#chTask').value=t}
function addTask(t){const i=[...'abcdefgh'].find(x=>!D.tasks.some(y=>y.i===x));D.tasks.push({i,p:7,...t})}
function own(){const i=$('#chTask'),t=text(i?i.value:'',40);if(!t)return true;if(D.tasks.some(x=>x.t.toLowerCase()===t.toLowerCase())){toast('You already have that task');return false}addTask({t});i.value='';return true}
const say=m=>{toast(m,4000)};
const newId=()=>Array.from(crypto.getRandomValues(new Uint8Array(10)),b=>(b%36).toString(36)).join('');
const DO={
  new(){D={title:today().slice(5)>='12-01'?`New Year ${Number(today().slice(0,4))+1}`:'My challenge',start:today().slice(5)>='12-01'?'jan':'now',len:30,tasks:[],name:S.name};open('new')},
  paste(){open('paste')},one(v){open('one',v)},
  start(v){D.start=v;again2()},len(v){D.len=Number(v);again2()},
  auto(v){addTask({t:AUTO[v],a:v});again2()},own(){if(own()){again2();if($('#chTask'))$('#chTask').focus()}},
  deltask(v){D.tasks.splice(Number(v),1);again2()},
  tick(v,t){const c=find(t.dataset.c),k=today(),x=c&&c.me.tasks.find(y=>y.i===v);if(!x||!running(c))return;if(x.a&&facts(k)){toast('This ticks itself when you log it below on Today');return}
    const on=!(c.me.done[k]||'').includes(v);mark(c,x,k,on);save();paint();dispatchEvent(new CustomEvent('pl-task',{detail:{id:c.code+x.i,day:k,done:on,title:x.t}}))},
  edit(){const c=find(arg);D={edit:c.code,tasks:c.me.tasks.map(t=>({...t})),name:c.me.name};open('edit')},
  async copy(){const c=find(arg);try{await navigator.clipboard.writeText(message(c));toast('Message copied')}catch(e){toast('Could not copy. Use Send on WhatsApp instead.',4000)}},
  async drop(v){const c=find(arg),p=c.others.find(x=>x.id===v);if(!await ask(`Remove ${p.name} from this challenge on your phone?`))return;c.others=c.others.filter(x=>x!==p);save();fill();paint()},
  async leave(){const c=find(arg);if(!await ask(`Leave ${c.title}? Your tasks and ticks in it are deleted from this phone.`,'Leave'))return;S.list=S.list.filter(x=>x!==c);save();closeSheets();paint();toast('You left the challenge')}
};
for(const el of [slot,sheet])el.addEventListener('click',e=>{const t=e.target.closest('[data-ch]');if(t&&!t.disabled)DO[t.dataset.ch](t.dataset.v,t)});
sheet.addEventListener('change',e=>{if(e.target.dataset.per)D.tasks[e.target.dataset.per].p=Number(e.target.value)});
sheet.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.id==='chTask'){e.preventDefault();DO.own()}});
sheet.addEventListener('submit',e=>{e.preventDefault();if(e.target.id==='chPaste')take($('#chM').value);else done()});
function take(t){const M=readAll(t);if(!M.length)return say(t.includes('PL1:')?'Part of the message is missing. Copy all of it, to the very end.':'That is not a Paperlight message. Copy all of it, to the very end.');
  const mine=M.filter(m=>find(m.code));if(mine.length){const R=mine.map(m=>keep(find(m.code),m.who)),got=mine.filter((m,i)=>R[i]==='new').map(m=>m.who.name);save();open('one',mine[0].code);paint();
    return say(got.length?`Updated ${[...new Set(got)].join(', ')}`:R.includes('old')?'You already have this message or a newer one':R.includes('full')?'A challenge can have 20 friends':'That is your own message. Send it to a friend.')}
  const j=M[M.length-1];if(today()>j.end)return say('That challenge is already over');D={join:j,all:M.filter(m=>m.code===j.code),tasks:[],name:S.name};open('join')}
function done(){typed();if(!own())return;D.name=text(D.name,30);
  if(!D.edit&&!D.join&&!(D.title=text(D.title,60)))return say('Give the challenge a name');if(!D.tasks.length){again2();return say('Add at least one task')}if(!D.name){again2();$('#chName').focus();return say('Enter your name')}
  const now=today();S.name=D.name;
  if(D.edit){const c=find(D.edit),ids=D.tasks.filter(t=>c.me.tasks.some(o=>o.i===t.i&&o.t===t.t)).map(t=>t.i);/* A new task can reuse a removed task's letter, but not its ticks. */
    c.me.tasks=D.tasks;c.me.name=D.name;for(const k in c.me.done){c.me.done[k]=[...c.me.done[k]].filter(i=>ids.includes(i)).join('');if(!c.me.done[k])delete c.me.done[k]}c.rev++;save();open('one',c.code);follow([now]);paint();return say('Saved')}
  const j=D.join,start=j?j.start:D.start==='jan'?nextYear():now,c={code:j?j.code:newId(),title:j?j.title:D.title,start,end:j?j.end:plus(start,D.len-1),rev:1,me:{id:newId(),name:D.name,from:later(now,start),tasks:D.tasks,done:{}},others:[]};
  if(j)for(const m of D.all)keep(c,m.who);S.list.push(c);save();open('one',c.code);follow([now]);paint();say(j?`You are in. Send it back so ${j.who.name} sees you.`:'Challenge ready. Now invite a friend.')}
addEventListener('keydown',e=>{if(e.key==='Escape'&&sheet.classList.contains('on')&&$('#dlg').hidden)window.plBack()});

/* ---------- keeping up ---------- */
/* Today draws itself in daily.js. This card follows its title and whether it is on screen. */
new MutationObserver(()=>paint()).observe($('#v-day'),{attributes:true,attributeFilter:['hidden']});
new MutationObserver(()=>paint()).observe($('#dayTitle'),{childList:true,characterData:true,subtree:true});
let shownDay=today();function clock(){if(shownDay!==today()){shownDay=today();follow(lastWeek());paint()}}
setInterval(clock,15000);document.addEventListener('visibilitychange',clock);
window.PLChallenge={score,ready:window.PLDaily.loaded.then(()=>{follow(lastWeek());paint()})};
}
