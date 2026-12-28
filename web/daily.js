/* Paperlight Today: water, gym, skincare, body and time. Everything is kept on the device and nothing here uses AI.
   Stores: days (one record per date), sets (one per gym set), photos (progress photos). Choices such as the water goal are in localStorage. */
{
const {$,esc,clamp,toast,ask,DB,LS,R,NAT,openSheet,closeSheets,setView,closeReader}=window.PL;

/* ---------- dates: a day is the phone's own calendar day, written 2026-12-29 ---------- */
const p2=n=>String(n).padStart(2,'0');
const keyOf=d=>`${d.getFullYear()}-${p2(d.getMonth()+1)}-${p2(d.getDate())}`;
const dateOf=k=>{const [y,m,d]=k.split('-').map(Number);return new Date(y,m-1,d)};
const today=()=>keyOf(new Date());
const plus=(k,n)=>{const d=dateOf(k);d.setDate(d.getDate()+n);return keyOf(d)};
const lastDays=(n,end=today())=>Array.from({length:n},(_,i)=>plus(end,i-n+1));
const nice=k=>k===today()?'Today':k===plus(today(),-1)?'Yesterday':dateOf(k).toLocaleDateString(undefined,{weekday:'short',day:'numeric',month:'short'});
const short=k=>dateOf(k).toLocaleDateString(undefined,{day:'numeric',month:'short'});

/* ---------- numbers ---------- */
/* Accepts 62.5 and 62,5. Anything else is null. */
const num=(v,min,max,dec=1)=>{const s=String(v??'').trim().replace(',','.');if(!/^\d+(\.\d*)?$|^\.\d+$/.test(s))return null;const n=Number(Number(s).toFixed(dec));return n>=min&&n<=max?n:null};
const trim=n=>String(Number(n.toFixed(2)));
const litres=ml=>ml<1000?ml+' ml':trim(ml/1000)+' L';
const span=min=>{const m=Math.round(min);if(m<60)return m+' min';return Math.floor(m/60)+' h'+(m%60?' '+m%60+' min':'')};

/* ---------- what is stored ---------- */
const C=Object.assign({goal:2000,glass:250,rem:{on:false,from:'09:00',to:'21:00',every:120},am:['Cleanser','Moisturiser','Sunscreen'],pm:['Cleanser','Moisturiser'],acts:['Building','Study','Work','Exercise','People','Rest'],exercises:[],timer:null},LS.get('daily',{}));
const saveC=()=>LS.set('daily',C);
const days=new Map();let sets=[],sel=null; /* sel: an earlier day being looked at, or null for today */
const cur=()=>sel||today();
const blank=k=>({id:k,water:[],skin:{am:[],pm:[]},body:{},time:[],read:0});
const day=k=>days.get(k)||blank(k);
let warned=false;
async function kept(p){if(!await p&&!warned){warned=true;toast('This browser is not keeping files, so what you log lasts only until you close it.',4000)}}
function change(k,fn){const d=day(k);fn(d);days.set(k,d);kept(DB.put('days',d));return d}

const drunk=k=>day(k).water.reduce((a,w)=>a+w.ml,0);
const goalOn=k=>k===today()?C.goal:day(k).goal||C.goal;
const setsOn=k=>sets.filter(s=>s.day===k).sort((a,b)=>a.t-b.t);
/* The top set is the heaviest, then the one with the most reps. */
const top=L=>L.reduce((a,s)=>!a||s.kg>a.kg||(s.kg===a.kg&&s.reps>a.reps)?s:a,null);
const setText=s=>s.kg?`${trim(s.kg)} kg × ${s.reps}`:`${s.reps} reps`;
function sessions(ex){const by=new Map();for(const s of sets)if(s.ex===ex)by.set(s.day,[...(by.get(s.day)||[]),s]);return [...by].sort((a,b)=>a[0]<b[0]?-1:1).map(([k,L])=>({day:k,sets:L.sort((a,b)=>a.t-b.t),top:top(L)}))}

/* ---------- water reminders: the app shows them, so they arrive when Paperlight is closed ---------- */
const can=f=>!!(NAT&&NAT[f]);
const mins=t=>{const [h,m]=t.split(':').map(Number);return h*60+m};
function remTimes(r=C.rem){const a=mins(r.from);let z=mins(r.to);if(z<a)z+=1440;const out=[];for(let t=a;t<=z&&out.length<48;t+=r.every)out.push(`${p2(Math.floor(t/60)%24)}:${p2(t%60)}`);return [...new Set(out)]}
function syncReminders(){if(!can('setReminders'))return;try{NAT.setReminders(JSON.stringify({
  items:C.rem.on?remTimes().map(t=>({id:'water-'+t.replace(':',''),time:t,title:'Time for water',text:`Drink a glass and tap to log it. Your goal is ${litres(C.goal)} a day.`})):[],
  doneDay:drunk(today())>=C.goal?today():''}))}catch(e){console.warn(e)}}
const remState=()=>{try{return can('reminderState')?NAT.reminderState():'on'}catch(e){return 'on'}};

/* ---------- where time goes ---------- */
/* A block that runs past midnight is shared between its days. */
function addBlock(a,start,min){let from=start,left=min;while(left>0){const d=new Date(from),end=new Date(d.getFullYear(),d.getMonth(),d.getDate()+1).getTime(),m=Math.min(left,(end-from)/60000);change(keyOf(d),x=>x.time.push({a,from,min:m}));left-=m;from=end}}
const running=()=>C.timer?Math.max(0,(Date.now()-C.timer.start)/60000):0;
const LONG=180;
function stopTimer(min=running()){const t=C.timer;C.timer=null;saveC();if(min>=1)addBlock(t.a,t.start,min);else toast('Under a minute, so it was not saved.')}
function totals(K){const m=new Map();for(const k of K){const d=day(k);for(const b of d.time)m.set(b.a,(m.get(b.a)||0)+b.min);if(d.read>=60)m.set('Reading in Paperlight',(m.get('Reading in Paperlight')||0)+d.read/60)}
  if(C.timer&&K.includes(today())){const midnight=dateOf(today()).getTime(),m0=(Date.now()-Math.max(C.timer.start,midnight))/60000;if(m0>0)m.set(C.timer.a,(m.get(C.timer.a)||0)+m0)}
  return [...m].map(([name,min])=>({name,min})).filter(x=>x.min>=1).sort((a,b)=>b.min-a.min)}
/* Reading is counted by itself: while a book is open, on screen, and was touched in the last 5 minutes. Not while a timer runs, so no minute counts twice. */
let touched=Date.now(),ticked=Date.now(),unsaved=0;
for(const e of ['pointerdown','keydown'])addEventListener(e,()=>{touched=Date.now()},true);
function tick(){const now=Date.now(),dt=Math.min(20,Math.max(0,(now-ticked)/1000));ticked=now;
  if(R.open&&document.visibilityState==='visible'&&!C.timer&&now-touched<3e5)unsaved+=dt;
  if(unsaved>=60)keepReading()}
function keepReading(){if(unsaved<1)return;const s=unsaved;unsaved=0;change(today(),d=>{d.read+=s})}

/* What the phone knows about other apps. Only the Android app can tell, after the user allows usage access. */
let phoneSeen=null;
function phone(fresh){if(!can('usageDays'))return null;if(!fresh&&phoneSeen&&Date.now()-phoneSeen.at<60000)return phoneSeen;
  try{const r=JSON.parse(NAT.usageDays(7));phoneSeen={at:Date.now(),access:!!r.access,social:!!r.social,days:new Map((r.days||[]).map(d=>[d.day,(d.apps||[]).filter(a=>a&&a.min>=1)]))}}catch(e){console.warn(e);phoneSeen=null}return phoneSeen}
function phoneTotals(ph,K){const m=new Map();for(const k of K)for(const a of ph.days.get(k)||[]){const x=m.get(a.id)||{name:a.name,min:0};x.min+=a.min;m.set(a.id,x)}return [...m.values()].sort((a,b)=>b.min-a.min)}

/* ---------- pieces ---------- */
const btn=(act,label,o={})=>`<button class="${o.cls??'btn'}" data-dy="${act}"${o.v!=null?` data-v="${esc(o.v)}"`:''}${o.aria?` aria-label="${esc(o.aria)}"`:''}${o.on!=null?` aria-pressed="${o.on}"`:''}>${label}</button>`;
const X='<svg class="i" viewBox="0 0 24 24"><path d="M7 7l10 10M17 7 7 17"/></svg>';
/* One measure, so one colour. The longest bar fills the row and every bar carries its value. */
function bars(L){const max=Math.max(...L.map(x=>x.min),1);return `<ul class="dy-bars">${L.map(x=>`<li><span>${esc(x.name)}</span><b>${span(x.min)}</b><i style="width:${Math.max(1,x.min/max*100).toFixed(1)}%"></i></li>`).join('')}</ul>`}
/* P: [{day, v}] in order. Touching the chart reads out the nearest point. */
function line(P,unit,what){if(P.length<2)return '';const W=320,H=130,l=6,r=14,t=26,b=22,xs=P.map(p=>dateOf(p.day).getTime()),lo=Math.min(...P.map(p=>p.v)),hi=Math.max(...P.map(p=>p.v)),pad=(hi-lo)*.15||1;
  const x=i=>l+(xs[i]-xs[0])/(xs[xs.length-1]-xs[0])*(W-l-r),y=v=>t+(1-(v-lo+pad)/(hi-lo+2*pad))*(H-t-b),n=P.length-1,say=p=>`${trim(p.v)} ${unit}`;
  const pts=P.map((p,i)=>[Number(x(i).toFixed(1)),Number(y(p.v).toFixed(1))]),d=pts.map((p,i)=>(i?'L':'M')+p.join(' ')).join('');
  return `<figure class="dy-line" data-pts="${esc(JSON.stringify(P.map((p,i)=>[...pts[i],`${short(p.day)}: ${say(p)}`])))}"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(`${what}: ${say(P[0])} on ${short(P[0].day)}, ${say(P[n])} on ${short(P[n].day)}`)}">
    <path class="base" d="M0 ${H-b}H${W}"/><path class="wash" d="${d}L${pts[n][0]} ${H-b}L${pts[0][0]} ${H-b}Z"/><path class="ln" d="${d}"/><path class="cross" d=""/>${pts.length<=12?pts.map(p=>`<circle cx="${p[0]}" cy="${p[1]}" r="3"/>`).join(''):''}<circle class="end" cx="${pts[n][0]}" cy="${pts[n][1]}" r="5"/>
    <text x="0" y="${H-6}">${esc(short(P[0].day))}</text><text x="${W}" y="${H-6}" text-anchor="end">${esc(short(P[n].day))}</text></svg><figcaption>${esc(short(P[n].day))}: ${esc(say(P[n]))}</figcaption></figure>`}
document.addEventListener('pointermove',readLine);document.addEventListener('pointerdown',readLine);
function readLine(e){const f=e.target.closest&&e.target.closest('.dy-line');if(!f)return;const s=f.querySelector('svg').getBoundingClientRect(),x=(e.clientX-s.left)/s.width*320,p=JSON.parse(f.dataset.pts).reduce((a,q)=>Math.abs(q[0]-x)<Math.abs(a[0]-x)?q:a);
  f.querySelector('.cross').setAttribute('d',`M${p[0]} 20V108`);const c=f.querySelector('.end');c.setAttribute('cx',p[0]);c.setAttribute('cy',p[1]);f.querySelector('figcaption').textContent=p[2]}

/* ---------- the Today page ---------- */
const page=$('#dayBody');
let shownFill=0;
function weekHTML(){return `<div class="dy-week" role="group" aria-label="Last 7 days">${lastDays(7).map(k=>{const f=clamp(drunk(k)/goalOn(k),0,1),L=['water '+litres(drunk(k)),setsOn(k).length?'gym done':'',day(k).skin.amDone&&day(k).skin.pmDone?'skincare done':''].filter(Boolean).join(', ');
  return `<button data-dy="day" data-v="${k}" aria-pressed="${k===cur()}" aria-label="${esc(nice(k))}, ${L}"><small>${esc(dateOf(k).toLocaleDateString(undefined,{weekday:'narrow'}))}</small><span class="gl"><i style="height:${(f*100).toFixed(0)}%"></i><b>${dateOf(k).getDate()}</b></span></button>`}).join('')}</div>`}
function waterHTML(k){const ml=drunk(k),g=goalOn(k),n=day(k).water.length;
  return `<section class="dy-card dy-water" aria-label="Water"><div class="fill" aria-hidden="true"><svg viewBox="0 0 400 16" preserveAspectRatio="none"><path d="M0 16V8C50 0 100 0 150 7s100 9 150 1 75-7 100 0v8z"/></svg></div>
    <div class="hd"><h2>Water</h2>${btn('water','Goal and reminders',{cls:'cv-link'})}</div>
    <p class="big" role="status">${litres(ml)}<small>of ${litres(g)}</small></p>
    <p class="note">${ml>=g?'Goal reached.':litres(g-ml)+' to go.'}</p>
    <div class="acts">${btn('drink',`+ ${litres(C.glass)}`,{v:C.glass})}${btn('drink',`+ ${litres(C.glass*2)}`,{v:C.glass*2,cls:'btn ghost'})}${n?btn('undo','Undo',{cls:'cv-link',aria:'Undo the last drink'}):''}</div></section>`}
function gymHTML(k){const L=setsOn(k),names=[...new Set(L.map(s=>s.ex))];
  return `<section class="dy-card" aria-label="Gym"><div class="hd"><h2>Gym</h2></div>${names.length?`<ul class="dy-rows">${names.map(n=>{const S=L.filter(s=>s.ex===n);return `<li><button data-dy="ex" data-v="${esc(n)}"><span>${esc(n)}<small>${S.length} set${S.length===1?'':'s'}</small></span><b>${setText(top(S))}</b></button></li>`}).join('')}</ul>`:`<p class="note">${k===today()?'No sets logged yet.':'No sets logged on this day.'}</p>`}
    <div class="acts">${btn('gym',names.length?'Log more sets':'Log a workout',{cls:names.length?'btn ghost':'btn'})}</div></section>`}
function skinHTML(k){const d=day(k),W=lastDays(7),n=p=>W.filter(x=>day(x).skin[p+'Done']).length;
  const row=(p,t)=>`<div class="lab">${t}</div><div class="chips">${[...new Set([...C[p],...d.skin[p]])].map(s=>`<button class="chip dy-tick" role="checkbox" aria-checked="${d.skin[p].includes(s)}" data-dy="skin" data-p="${p}" data-v="${esc(s)}">${esc(s)}</button>`).join('')||'<span class="note">No steps yet.</span>'}</div>`;
  return `<section class="dy-card" aria-label="Skincare"><div class="hd"><h2>Skincare</h2>${btn('skinedit','Edit steps',{cls:'cv-link'})}</div>${row('am','Morning')}${row('pm','Evening')}<p class="note">Finished ${n('am')} of the last 7 mornings and ${n('pm')} of the last 7 evenings.</p></section>`}
const FIELDS=[['weight','Weight','kg',20,400],['waist','Waist','cm',30,250],['chest','Chest','cm',30,250],['arm','Arm','cm',10,100]];
const history=f=>[...days.values()].filter(d=>d.body[f]!=null).sort((a,b)=>a.id<b.id?-1:1).map(d=>({day:d.id,v:d.body[f]}));
function bodyHTML(k){const L=FIELDS.map(([f,n,u])=>{const H=history(f).filter(p=>p.day<=k);return H.length?{n,u,p:H[H.length-1],o:H[0],c:H.length>1}:null}).filter(Boolean);
  return `<section class="dy-card" aria-label="Body"><div class="hd"><h2>Body</h2></div>${L.length?`<ul class="dy-rows">${L.map(x=>{const c=x.p.v-x.o.v;return `<li><div><span>${x.n}<small>${x.c?(c?`${c>0?'Up':'Down'} ${trim(Math.abs(c))} ${x.u} since ${short(x.o.day)}`:`Same as ${short(x.o.day)}`):nice(x.p.day)}</small></span><b>${trim(x.p.v)} ${x.u}</b></div></li>`}).join('')}</ul>`:'<p class="note">Log your weight, measurements and progress photos to see your physique change.</p>'}
    <div class="acts">${btn('body',L.length?'Update or see photos':'Log your body',{cls:'btn ghost'})}</div></section>`}
function phoneHTML(K,n){const ph=phone();if(!ph)return `<p class="note">${NAT?'Phone app times need a newer version of the Paperlight app.':'Phone app times show in the Paperlight app for Android.'}</p>`;
  if(!ph.access)return `<p class="note">Allow usage access to see how long you use each app. The times stay on this phone.</p>${can('askUsage')?`<div class="acts">${btn('usage','Allow usage access',{cls:'btn ghost'})}</div>`:''}`;
  const L=phoneTotals(ph,K);return L.length?`<p class="note">${span(L.reduce((a,x)=>a+x.min,0))} ${ph.social?'in social apps':'on your phone'} in total.</p>${bars(L.slice(0,n))}`:`<p class="note">${ph.social?'No social apps used.':'No app use recorded.'}</p>`}
function timeHTML(k){const L=totals([k]),t=k===today()&&C.timer;
  return `<section class="dy-card" aria-label="Time"><div class="hd"><h2>Where time goes</h2>${btn('time','Details',{cls:'cv-link'})}</div>
    ${t?`<div class="dy-run"><span>${esc(t.a)}<b id="dyRun">${span(running())}</b></span>${btn('stop','Stop')}</div>`:k===today()?`<p class="note">Tap what you are doing now to time it.</p><div class="chips">${C.acts.map(a=>btn('start',esc(a),{v:a,cls:'chip',aria:'Start timing '+a})).join('')}</div>`:''}
    <div id="dyTotals">${L.length?bars(L):'<p class="note">No time logged.</p>'}</div>
    <div class="acts">${btn('addtime','Add time by hand',{cls:'btn ghost'})}</div>
    <div class="lab">Phone apps</div>${phoneHTML([k],3)}</section>`}
let ready=false;
function paint(){if(!ready||$('#v-day').hidden)return;const k=cur(),a=document.activeElement,f=a&&page.contains(a)&&a.dataset.dy?`[data-dy="${a.dataset.dy}"]${a.dataset.p?`[data-p="${a.dataset.p}"]`:''}${a.dataset.v?`[data-v="${CSS.escape(a.dataset.v)}"]`:''}`:'';
  $('#dayTitle').textContent=nice(k);
  page.innerHTML=weekHTML()+waterHTML(k)+gymHTML(k)+skinHTML(k)+bodyHTML(k)+timeHTML(k);
  /* The water rises from where it was. */
  const w=page.querySelector('.fill'),to=clamp(drunk(k)/goalOn(k),0,1)*100;w.style.height=shownFill+'%';w.getBoundingClientRect();w.style.height=to+'%';shownFill=to;
  if(f){const b=page.querySelector(f);if(b)b.focus({preventScroll:true})}}

/* ---------- the sheet ---------- */
const sheet=document.createElement('section');sheet.className='sheetp';sheet.id='daySheet';sheet.setAttribute('aria-label','Log');sheet.innerHTML='<div class="grab"></div><div class="sbody"></div>';document.body.append(sheet);
const body=sheet.querySelector('.sbody');
let view='',arg='',range=1,photoList=[];
function open(v,a=''){view=v;arg=a;fill();body.scrollTop=0;if(!sheet.classList.contains('on'))openSheet('daySheet')}
const head=(t,s)=>`<div class="cv-h">${esc(t)}</div>${s?`<p class="cv-s">${s}</p>`:''}`;
const when=()=>cur()===today()?'':`This is saved for ${esc(nice(cur()))}.`;
const step=(id,label,val,by,mode)=>`<div class="dy-step"><label for="${id}">${label}</label><div><button type="button" data-dy="step" data-for="${id}" data-v="${-by}" aria-label="Less ${label.toLowerCase()}">−</button><input id="${id}" inputmode="${mode}" autocomplete="off" maxlength="6" value="${esc(val)}"><button type="button" data-dy="step" data-for="${id}" data-v="${by}" aria-label="More ${label.toLowerCase()}">+</button></div></div>`;
const GYM=[['Chest',['Bench press','Incline dumbbell press','Push-up']],['Back',['Deadlift','Lat pulldown','Barbell row','Pull-up']],['Legs',['Squat','Leg press','Romanian deadlift','Lunge']],['Shoulders',['Overhead press','Lateral raise']],['Arms',['Biceps curl','Triceps pushdown']],['Core',['Crunch','Hanging leg raise']]];
const SHEETS={
  water(){const r=C.rem,st=r.on?remState():'on',T=remTimes();
    const times=Array.from({length:48},(_,i)=>`${p2(i>>1)}:${i%2?'30':'00'}`),opt=(v,L)=>L.map(([a,b])=>`<option value="${a}"${String(a)===String(v)?' selected':''}>${b}</option>`).join('');
    return head('Water','How much you need depends on your body, the heat and how much you train, so set your own goal.')+
    `${step('dyGoal','Daily goal in ml',C.goal,250,'numeric')}${step('dyGlass','Your glass in ml',C.glass,50,'numeric')}
    <div class="sw"><span>Remind me to drink<small>${can('setReminders')?'Reminders stop for the day when you reach your goal':'Reminders need the Paperlight app for Android'}</small></span><button class="tg" role="switch" data-dy="rem" aria-checked="${r.on}" aria-label="Remind me to drink"${can('setReminders')?'':' disabled'}></button></div>
    ${r.on&&st!=='on'?`<div class="cv-err" role="alert">Paperlight is not allowed to send notifications, so reminders cannot appear.<div class="acts">${btn('remask','Allow notifications')}</div></div>`:''}
    ${r.on?`<div class="dy-pick"><label>From<select class="sel" data-rem="from">${opt(r.from,times.map(t=>[t,t]))}</select></label><label>Until<select class="sel" data-rem="to">${opt(r.to,times.map(t=>[t,t]))}</select></label><label>Every<select class="sel" data-rem="every">${opt(r.every,[[30,'30 min'],[60,'1 hour'],[90,'1½ hours'],[120,'2 hours'],[180,'3 hours'],[240,'4 hours']])}</select></label></div><p class="hint">${T.length} reminder${T.length===1?'':'s'} a day: ${T.join(', ')}. Android may show one a few minutes late to save battery.</p>`:''}
    <div class="acts">${btn('savewater','Save',{cls:'btn cv-go'})}</div>
    ${day(cur()).water.length?`<div class="lab">${esc(nice(cur()))}</div>${day(cur()).water.map((w,i)=>`<div class="ak-l"><span>${litres(w.ml)}<small>${w.t?new Date(w.t).toLocaleTimeString([],{hour:'numeric',minute:'2-digit'}):'Added later'}</small></span>${btn('deldrink',X,{cls:'',v:i,aria:'Delete '+litres(w.ml)})}</div>`).join('')}`:''}`},
  gym(){const have=C.exercises,q=new Set(have.map(x=>x.toLowerCase()));
    return head('Gym',`${when()} Tap an exercise to log a set.`)+(have.length?`<ul class="dy-rows">${have.map(n=>{const S=sessions(n),l=S[S.length-1];return `<li><button data-dy="ex" data-v="${esc(n)}"><span>${esc(n)}<small>${l?nice(l.day):'Not logged yet'}</small></span><b>${l?setText(l.top):''}</b></button></li>`}).join('')}</ul>`:'')+
    `<form id="dyExForm"><div class="lab">Add an exercise</div><div class="cv-key"><input id="dyEx" maxlength="40" autocomplete="off" placeholder="Name of the exercise" aria-label="Name of the exercise"><button class="btn">Add</button></div></form>
    ${GYM.map(([g,L])=>{const M=L.filter(n=>!q.has(n.toLowerCase()));return M.length?`<div class="lab">${g}</div><div class="chips">${M.map(n=>btn('addex',esc(n),{v:n,cls:'chip'})).join('')}</div>`:''}).join('')}`},
  ex(){const S=sessions(arg),now=S.find(s=>s.day===cur()),L=now?now.sets:[],before=S.filter(s=>s.day<cur()).pop(),last=L[L.length-1]||(before&&before.sets[0])||{kg:20,reps:10},best=top(S.map(s=>s.top)),lift=S.some(s=>s.top.kg>0);
    const latest=S[S.length-1];
    return `<button class="cv-link" data-dy="gym">All exercises</button>`+head(arg,when())+(latest?`<div class="dy-two"><div><small>Current</small><b>${setText(latest.top)}</b><small>${nice(latest.day)}</small></div><div><small>Best</small><b>${setText(best)}</b><small>${nice(best.day)}</small></div></div>`:'')+
    `<div class="dy-pair">${step('dyKg','Weight in kg',trim(last.kg),2.5,'decimal')}${step('dyReps','Reps',last.reps,1,'numeric')}</div><p class="hint">Use 0 kg for body weight.</p><div class="acts">${btn('saveset','Save set',{cls:'btn cv-go'})}</div>
    ${L.length?`<div class="lab">${esc(nice(cur()))}</div>${L.map((s,i)=>`<div class="ak-l"><span>Set ${i+1}: ${setText(s)}</span>${btn('delset',X,{cls:'',v:s.id,aria:`Delete set ${i+1}`})}</div>`).join('')}`:''}
    ${S.length>1?`<div class="lab">${lift?'Heaviest set':'Most reps'} each day</div>${line(S.slice(-30).map(s=>({day:s.day,v:lift?s.top.kg:s.top.reps})),lift?'kg':'reps',arg)}`:''}
    ${S.some(s=>s.day!==cur())?`<div class="lab">Earlier workouts</div>${S.filter(s=>s.day!==cur()).reverse().slice(0,10).map(s=>`<div class="ak-l"><span>${esc(nice(s.day))}<small>${s.sets.map(setText).join(', ')}</small></span></div>`).join('')}`:''}
    <button class="mi red" data-dy="delex">Remove from my list</button>`},
  skinedit(){const ed=(p,t)=>`<div class="lab">${t}</div>${C[p].map((s,i)=>`<div class="ak-l"><span>${esc(s)}</span>${btn('delstep',X,{cls:'',v:p+i,aria:`Remove ${s} from ${t.toLowerCase()}`})}</div>`).join('')}<form class="cv-key" data-step="${p}"><input maxlength="40" autocomplete="off" placeholder="Add a step" aria-label="Add a step to ${t.toLowerCase()}"><button class="btn">Add</button></form>`;
    return head('Skincare steps')+ed('am','Morning')+ed('pm','Evening')},
  body(){const b=day(cur()).body,W=history('weight');
    return head('Body',when()||'Measure at the same time of day to compare fairly.')+`<form id="dyBody"><div class="dy-grid">${FIELDS.map(([f,n,u])=>{const H=history(f),l=H[H.length-1];return `<label>${n} in ${u}<input data-f="${f}" inputmode="decimal" autocomplete="off" maxlength="6" value="${b[f]??''}" placeholder="${l?trim(l.v):''}"></label>`}).join('')}</div><div class="acts"><button class="btn cv-go">Save</button></div></form>
    ${W.length>1?`<div class="lab">Weight</div>${line(W.slice(-90),'kg','Weight')}`:''}
    <div class="lab">Progress photos</div><p class="note">Photos stay in Paperlight on this phone. Pick one from your gallery.</p><div class="acts">${btn('photo','Add a photo',{cls:'btn ghost'})}<input type="file" id="dyPhoto" accept="image/*" hidden></div>
    ${photoList.length?`<div class="dy-ph">${photoList.map((p,i)=>`<figure><img src="${esc(p.img)}" alt="Progress photo, ${esc(short(p.day))}"><figcaption>${i===0?'Latest, ':i===photoList.length-1?'First, ':''}${esc(short(p.day))}${btn('delphoto',X,{cls:'',v:p.id,aria:'Delete photo from '+short(p.day)})}</figcaption></figure>`).join('')}</div>`:''}
    ${W.length?`<div class="lab">Logged weights</div>${[...W].reverse().slice(0,14).map(p=>`<div class="ak-l"><span>${esc(nice(p.day))}</span><b>${trim(p.v)} kg</b></div>`).join('')}`:''}`},
  time(){const K=range===7?lastDays(7,cur()):[cur()],L=totals(K),B=day(cur()).time;
    return head('Where time goes')+`<div class="seg">${btn('range',esc(nice(cur())),{v:1,cls:'',on:range===1})}${btn('range','7 days',{v:7,cls:'',on:range===7})}</div>
    <div class="lab">What you did</div>${L.length?bars(L):'<p class="note">No time logged.</p>'}<div class="lab">Phone apps</div>${phoneHTML(K,10)}
    ${range===1&&B.length?`<div class="lab">Entries</div>${B.map((b,i)=>`<div class="ak-l"><span>${esc(b.a)}<small>${b.from?new Date(b.from).toLocaleTimeString([],{hour:'numeric',minute:'2-digit'})+', ':''}${span(b.min)}</small></span>${btn('delblock',X,{cls:'',v:i,aria:`Delete ${b.a}, ${span(b.min)}`})}</div>`).join('')}`:''}
    <div class="lab">Your activities</div>${C.acts.map((a,i)=>`<div class="ak-l"><span>${esc(a)}</span>${btn('delact',X,{cls:'',v:i,aria:'Remove '+a})}</div>`).join('')}<form class="cv-key" id="dyAct"><input maxlength="30" autocomplete="off" placeholder="Add an activity" aria-label="Add an activity"><button class="btn">Add</button></form>`},
  addtime(){const m=arg.min||0;return head(arg.timer?`How long was ${C.timer.a}?`:'Add time',arg.timer?`The timer ran for ${span(m)}. Correct it if you forgot to stop it.`:when())+
    `<form id="dyTime">${arg.timer?'':`<div class="chips" role="radiogroup" aria-label="Activity">${C.acts.map(a=>`<button type="button" class="chip" role="radio" aria-checked="${a===arg.a}" data-dy="pickact" data-v="${esc(a)}">${esc(a)}</button>`).join('')}</div>`}
    <div class="dy-pair">${step('dyH','Hours',Math.floor(m/60),1,'numeric')}${step('dyM','Minutes',Math.floor(m%60),5,'numeric')}</div><div class="acts"><button class="btn cv-go">Save</button></div>${arg.timer?'<button type="button" class="mi red" data-dy="droptimer">Throw this time away</button>':''}</form>`}
};
const fill=()=>{body.innerHTML=SHEETS[view]()};
const both=()=>{if(sheet.classList.contains('on')&&view)fill();paint()};

/* ---------- photos: made smaller before they are kept ---------- */
async function addPhoto(file){let bmp;try{bmp=await createImageBitmap(file)}catch(e){toast('That picture could not be opened.');return}
  const s=Math.min(1,1280/Math.max(bmp.width,bmp.height)),c=document.createElement('canvas');c.width=Math.round(bmp.width*s);c.height=Math.round(bmp.height*s);c.getContext('2d').drawImage(bmp,0,0,c.width,c.height);bmp.close();
  await kept(DB.put('photos',{id:'p'+Date.now().toString(36)+Math.random().toString(36).slice(2,6),day:cur(),t:Date.now(),img:c.toDataURL('image/jpeg',.82)}));await loadPhotos();toast('Photo saved')}
async function loadPhotos(){photoList=(await DB.all('photos')).sort((a,b)=>a.day<b.day?1:a.day>b.day?-1:b.t-a.t);if(view==='body'&&sheet.classList.contains('on')&&!body.querySelector('#dyBody input:focus'))fill()}

/* ---------- actions ---------- */
function addName(list,v,what){const n=v.replace(/\s+/g,' ').trim();if(!n)return null;if(list.some(x=>x.toLowerCase()===n.toLowerCase())){toast(`You already have that ${what}`);return null}list.push(n);saveC();return n}
/* Checks the two number boxes and says what is wrong. */
function read(id,min,max,dec,what){const v=num($('#'+id).value,min,max,dec);if(v==null){toast(`${what} must be between ${min} and ${max}`);$('#'+id).focus()}return v}
function skinDone(d){for(const p of ['am','pm'])d.skin[p+'Done']=C[p].length>0&&C[p].every(s=>d.skin[p].includes(s))}
const DO={
  day(v){sel=v===today()?null:v;paint()},
  drink(v){const k=cur(),was=drunk(k),g=goalOn(k);change(k,d=>{d.water.push({t:k===today()?Date.now():0,ml:Number(v)});d.goal=g});paint();syncReminders();if(was<g&&drunk(k)>=g)toast('Water goal reached')},
  undo(){change(cur(),d=>d.water.pop());paint();syncReminders()},
  deldrink(v){change(cur(),d=>d.water.splice(Number(v),1));both();syncReminders()},
  water(){open('water')},gym(){open('gym')},ex(v){open('ex',v)},body(){open('body');loadPhotos()},skinedit(){open('skinedit')},time(){range=1;phone(true);open('time')},
  savewater(){const g=read('dyGoal',250,10000,0,'The goal'),c=g&&read('dyGlass',50,2000,0,'The glass');if(!c)return;C.goal=g;C.glass=c;saveC();if(days.has(today()))change(today(),d=>{d.goal=g});closeSheets();paint();syncReminders();toast('Saved')},
  rem(){C.rem.on=!C.rem.on;saveC();syncReminders();if(C.rem.on&&remState()!=='on'&&can('askReminders'))NAT.askReminders();keepTyped()},
  remask(){if(can('askReminders'))NAT.askReminders()},
  step(v,t){const i=$('#'+t.dataset.for),n=Math.max(0,(num(i.value,0,1e5,2)||0)+Number(v));i.value=trim(n)},
  addex(v){if(addName(C.exercises,v,'exercise'))open('ex',v)},
  saveset(){const kg=read('dyKg',0,600,2,'Weight');if(kg==null)return;const reps=read('dyReps',1,500,0,'Reps');if(reps==null)return;const was=top(sets.filter(s=>s.ex===arg)),s={id:'s'+Date.now().toString(36)+Math.random().toString(36).slice(2,6),ex:arg,day:cur(),kg,reps,t:Date.now()};sets.push(s);kept(DB.put('sets',s));both();toast(was&&top([was,s])===s?'New best set':'Set saved')},
  delset(v){sets=sets.filter(s=>s.id!==v);DB.del('sets',v);both()},
  async delex(){if(!await ask(`Remove ${arg} from your list? Its sets are kept and come back if you add it again.`))return;C.exercises=C.exercises.filter(x=>x!==arg);saveC();open('gym');paint()},
  skin(v,t){const p=t.dataset.p;change(cur(),d=>{d.skin[p]=d.skin[p].includes(v)?d.skin[p].filter(x=>x!==v):[...d.skin[p],v];skinDone(d)});paint()},
  delstep(v){C[v.slice(0,2)].splice(Number(v.slice(2)),1);saveC();if(days.has(today()))change(today(),skinDone);both()},
  photo(){$('#dyPhoto').click()},
  async delphoto(v){if(await ask('Delete this photo?','Delete')){await DB.del('photos',v);loadPhotos()}},
  start(v){C.timer={a:v,start:Date.now()};saveC();keepReading();paint()},
  stop(){if(running()>LONG){open('addtime',{timer:true,min:running()});return}stopTimer();paint()},
  addtime(){open('addtime',{a:C.acts[0]})},
  pickact(v){arg.a=v;for(const b of body.querySelectorAll('[data-dy=pickact]'))b.setAttribute('aria-checked',b.dataset.v===v)},
  droptimer(){C.timer=null;saveC();closeSheets();paint()},
  range(v){range=Number(v);fill()},
  delblock(v){change(cur(),d=>d.time.splice(Number(v),1));both()},
  delact(v){C.acts.splice(Number(v),1);saveC();both()},
  usage(){NAT.askUsage()}
};
/* Repaints the water sheet without losing numbers that are not saved yet. */
function keepTyped(){const g=$('#dyGoal').value,c=$('#dyGlass').value;fill();$('#dyGoal').value=g;$('#dyGlass').value=c}
for(const el of [page,sheet])el.addEventListener('click',e=>{const t=e.target.closest('[data-dy]');if(t&&!t.disabled&&ready)DO[t.dataset.dy](t.dataset.v,t)});
sheet.addEventListener('change',e=>{const r=e.target.dataset.rem;if(r){C.rem[r]=r==='every'?Number(e.target.value):e.target.value;saveC();syncReminders();keepTyped()}
  else if(e.target.id==='dyPhoto'&&e.target.files[0])addPhoto(e.target.files[0])});
sheet.addEventListener('submit',e=>{e.preventDefault();const f=e.target,i=f.querySelector('input');
  if(f.id==='dyExForm'){const n=addName(C.exercises,i.value,'exercise');if(n)open('ex',n)}
  else if(f.dataset.step){if(addName(C[f.dataset.step],i.value,'step')){if(days.has(today()))change(today(),skinDone);both();body.querySelector(`[data-step=${f.dataset.step}] input`).focus()}}
  else if(f.id==='dyAct'){if(addName(C.acts,i.value,'activity'))both()}
  else if(f.id==='dyBody'){const out={};for(const [k,n,,min,max] of FIELDS){const el=f.querySelector(`[data-f=${k}]`);if(!el.value.trim())continue;const v=num(el.value,min,max);if(v==null){toast(`${n} must be between ${min} and ${max}`);el.focus();return}out[k]=v}change(cur(),d=>{d.body=out});document.activeElement.blur();both();toast('Saved')}
  else if(f.id==='dyTime'){const h=read('dyH',0,arg.timer?96:24,0,'Hours');if(h==null)return;const m=read('dyM',0,59,0,'Minutes');if(m==null)return;const min=h*60+m;
    if(!min){toast('Enter how long it took');return}
    if(arg.timer){if(min>arg.min+1){toast(`The timer ran for only ${span(arg.min)}`);return}stopTimer(min)}
    else{if(!arg.a){toast('Add an activity first, under Details');return}if(day(cur()).time.reduce((a,b)=>a+b.min,0)+min>1440){toast('That is more than 24 hours in one day');return}change(cur(),d=>d.time.push({a:arg.a,min}))}
    closeSheets();paint()}});
addEventListener('keydown',e=>{if(e.key==='Escape'&&!R.open&&sheet.classList.contains('on')&&$('#dlg').hidden)window.plBack()});
/* Back goes from an exercise to the list before it closes the sheet. */
const back=window.plBack;
window.plBack=()=>{if($('#dlg').hidden&&sheet.classList.contains('on')&&view==='ex'){open('gym');return true}return back()};

/* ---------- keeping up with the clock and the phone ---------- */
let shownDay=today();
function clock(){tick();const k=today();if(k!==shownDay){shownDay=k;sel=null;syncReminders();both()}
  const r=$('#dyRun');if(r&&C.timer&&!$('#v-day').hidden){r.textContent=span(running());const L=totals([k]);$('#dyTotals').innerHTML=L.length?bars(L):'<p class="note">No time logged.</p>'}}
setInterval(clock,15000);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden'){tick();keepReading()}else{ticked=Date.now();clock();resumed()}});
/* The app calls this when the user comes back from the phone's settings. */
function resumed(){phoneSeen=null;if(view==='water'&&sheet.classList.contains('on'))keepTyped();paint()}
window.plRemindersChanged=resumed;
/* Tapping a reminder opens Today. */
window.plOpenToday=async()=>{await loaded;if(R.open)closeReader();closeSheets();sel=null;setView('day')};
const loaded=window.PL.ready.then(async()=>{for(const d of await DB.all('days'))days.set(d.id,{...blank(d.id),...d});sets=await DB.all('sets');ready=true;syncReminders();paint()});
window.PLDaily={paint,loaded};
}
