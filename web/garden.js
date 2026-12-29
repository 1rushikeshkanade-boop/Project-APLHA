/* Paperlight garden: every finished task plants a flower and earns coins, and coins buy other flowers. Nothing here leaves the device or uses AI.
   Store: garden, one record per flower. Coins are never stored: they are what the flowers earned minus what the bought ones cost, so they cannot drift.
   A task pays once a day. Undoing it takes its flower and coins back; doing it again returns the same flower to its place. */
{
const {$,esc,clamp,toast,ask,DB,LS,R,openSheet,closeSheets,setView}=window.PL,D=window.PLDaily,F=window.Flowers,G=window.Glim;
const TASKS={water:{name:'Water goal',short:'Water',coins:10,flower:'cornflower',at:'Water',did:'Water goal reached'},workout:{name:'Workout',short:'Workout',coins:20,flower:'marigold',at:'Gym',did:'Workout done'},
  am:{name:'Morning skincare',short:'Morning skin',coins:5,flower:'daisy',at:'Skincare',did:'Morning skincare done'},pm:{name:'Evening skincare',short:'Evening skin',coins:5,flower:'moonflower',at:'Skincare',did:'Evening skincare done'}};
const OWN={coins:5,flower:'zinnia'},CHALLENGE={coins:5,flower:'poppy'};
const PAID=5; /* own and challenge tasks that earn coins in one day; the rest still plant a flower */
const MAXTASKS=12;
const NAMES={cornflower:'Cornflower',marigold:'Marigold',daisy:'Daisy',moonflower:'Moonflower',zinnia:'Zinnia',poppy:'Poppy',tulip:'Tulip',lavender:'Lavender',hibiscus:'Hibiscus',sunflower:'Sunflower',rose:'Rose',lily:'Lily',strelitzia:'Bird of paradise',lotus:'Lotus'};
const PRICES={tulip:30,lavender:40,hibiscus:60,sunflower:80,rose:100,lily:120,strelitzia:160,lotus:200};
const COLS=6,ROWS=7;

/* ---------- what is stored ---------- */
const all=new Map(),C=Object.assign({tasks:[]},LS.get('garden',{}));
const saveC=()=>LS.set('garden',C);
const keep=f=>{all.set(f.id,f);DB.put('garden',f)};
const live=()=>[...all.values()].filter(f=>f.on);
const coins=()=>live().reduce((a,f)=>a+f.coins-(f.price||0),0);
const inMonth=m=>live().filter(f=>f.month===m);
const newId=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const one=n=>`${n} coin${n===1?'':'s'}`;

/* ---------- places: a garden is one month, six flowers wide, and gets longer as it fills ---------- */
const rowsOf=m=>{const L=inMonth(m);return Math.max(ROWS,Math.ceil((L.length+1)*1.25/COLS),...L.map(f=>Math.floor(f.cell/COLS)+1))};
const at=(m,cell)=>inMonth(m).find(f=>f.cell===cell);
function freeCell(m){const used=new Set(inMonth(m).map(f=>f.cell)),free=[];for(let i=0;i<rowsOf(m)*COLS;i++)if(!used.has(i))free.push(i);return free[Math.floor(Math.random()*free.length)]}

/* ---------- earning ---------- */
const fresh=new Set();
const mine=o=>o.task==='own'||o.task==='challenge';
/* Glim celebrates the first time a task is finished. Done again after an undo, or with Glim switched off, a line of text is enough. */
function announce(f,o,again){const text=()=>toast(`${o.did}. ${NAMES[f.type]} planted${f.coins?`, ${one(f.coins)} earned`:''}.`,3400);
  if(again||(mine(o)?!G.cheer(f.type,f.coins):!G.celebrate({task:o.task,flower:f.type,coins:f.coins,before:coins()-f.coins,run:streak()})))queueMicrotask(text);
  else if(!mine(o)&&f.day===D.today()&&C.full!==f.day&&doneCount()===4){C.full=f.day;saveC();G.celebrate({task:'full',coins:0,before:coins(),run:streak()})}}
const doneCount=()=>Object.keys(TASKS).filter(k=>{const f=all.get(`t:${D.today()}:${k}`);return f&&f.on}).length;
/* Days in a row with at least one finished task. Today counts once something is done, and until then the run is still alive. */
const before=k=>{const [y,m,d]=k.split('-').map(Number),x=new Date(y,m-1,d-1);return `${x.getFullYear()}-${String(x.getMonth()+1).padStart(2,'0')}-${String(x.getDate()).padStart(2,'0')}`};
const activeDays=()=>new Set(live().filter(f=>!f.price).map(f=>f.day));
function streak(){const S=activeDays();let k=D.today(),n=0;if(!S.has(k))k=before(k);while(S.has(k)){n++;k=before(k)}return n}
function earn(id,day,o,quiet){const old=all.get(id);if(old&&old.on)return false;const month=day.slice(0,7);
  const f=old?{...old,on:true}:{id,type:o.flower,day,month,task:o.task,title:o.title,t:Date.now(),on:true,cell:-1};
  f.coins=mine(o)?live().filter(x=>x.day===day&&x.coins>0&&mine(x)).length<PAID?o.coins:0:o.coins;
  if(f.cell<0||at(f.month,f.cell))f.cell=freeCell(f.month);
  keep(f);if(!quiet){fresh.add(id);announce(f,o,!!old)}return true}
function unearn(id){const f=all.get(id);if(!f||!f.on)return false;keep({...f,on:false});fresh.delete(id);return true}
/* On start only adds, so a goal or routine changed later never takes flowers from earlier days. */
function check(day,quiet){const f=D.facts(day);let ch=false;for(const [k,t] of Object.entries(TASKS)){const id=`t:${day}:${k}`;if(f[k])ch=earn(id,day,{...t,task:k,title:t.name},quiet)||ch;else if(!quiet)ch=unearn(id)||ch}return ch}
addEventListener('pl-day',e=>{if(ready&&check(e.detail))paint()});
/* A challenge task the user typed. Challenge tasks tied to water, gym or skincare are already counted above. */
const isDay=d=>/^\d{4}-\d\d-\d\d$/.test(d);
addEventListener('pl-task',e=>{const d=e.detail||{};if(!d.id||!isDay(d.day))return;loaded.then(()=>{const id=`t:${d.day}:c:${d.id}`;if(d.done?earn(id,d.day,{...CHALLENGE,task:'challenge',title:String(d.title||'Challenge task').slice(0,60),did:'Challenge task done'}):unearn(id))paint()})});

/* ---------- the user's own tasks ---------- */
const recOf=(t,day)=>`t:${day}:o:${t.id}`;
const doneOn=(t,day)=>{const f=all.get(recOf(t,day));return !!(f&&f.on)};
const doneDay=t=>{const f=live().find(f=>f.id.endsWith(`:o:${t.id}`));return f&&f.day};
/* A one-time task stays until it is done, so a missed one is not lost. */
const tasksOn=day=>C.tasks.filter(t=>t.day<=day&&(t.every||!doneDay(t)||doneDay(t)===day));

/* ---------- pieces ---------- */
const COIN='<svg class="coin" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="9.500" fill="#c98a12"/><circle cx="10" cy="10" r="7.500" fill="#f5c542"/><path d="M10 10c-2.500-6 2.500-6 0 0 5.700-3.200 5.700 3.200 0 0 2.500 6-2.500 6 0 0-5.700 3.200-5.700-3.200 0 0z" fill="#a86c08"/></svg>';
const purse=()=>`<span class="purse">${COIN}<b>${Math.max(0,coins())}</b><span class="vh">coins</span></span>`;
const btn=(act,label,o={})=>`<button${o.type?'':' type="button"'} class="${o.cls??'btn'}" data-gd="${act}"${o.v!=null?` data-v="${esc(o.v)}"`:''}${o.aria?` aria-label="${esc(o.aria)}"`:''}${o.on!=null?` aria-pressed="${o.on}"`:''}${o.off?' disabled':''}>${label}</button>`;
const X='<svg class="i" viewBox="0 0 24 24"><path d="M7 7l10 10M17 7 7 17"/></svg>';
const monthName=m=>{const [y,n]=m.split('-').map(Number);return new Date(y,n-1,1).toLocaleDateString(undefined,{month:'long',year:'numeric'})};
const thisMonth=()=>D.today().slice(0,7);

/* ---------- on Today ---------- */
const slot=$('#gardenSlot');
function paintToday(){if(!ready||$('#v-day').hidden)return;G.paint({done:doneCount(),water:D.water(D.today()),run:streak(),on:activeDays().has(D.today())});const day=D.cur(),f=D.facts(day),L=tasksOn(day),a=document.activeElement,back=a&&slot.contains(a)&&a.dataset.gd?`[data-gd="${a.dataset.gd}"]${a.dataset.v?`[data-v="${CSS.escape(a.dataset.v)}"]`:''}`:'';
  slot.innerHTML=`<section class="dy-card gd-card" aria-label="Flowers for the day"><div class="hd"><h2>${day===D.today()?"Today's flowers":'Flowers for this day'}</h2>${btn('visit',purse(),{cls:'gd-purse',aria:`Open your garden. You have ${one(Math.max(0,coins()))}`})}</div>
    <div class="gd-pots">${Object.entries(TASKS).map(([k,t])=>`<button type="button" data-gd="jump" data-v="${t.at}" data-k="${k}" class="${f[k]?'on':''}${fresh.has(`t:${day}:${k}`)?' grow':''}" aria-label="${esc(`${t.name}, ${f[k]?`done, ${NAMES[t.flower].toLowerCase()} planted`:`not done yet, earns ${one(t.coins)}`}`)}">${F.svg(f[k]?t.flower:'seed')}<span>${t.short}</span><small>${f[k]?'Planted':'+'+t.coins}</small></button>`).join('')}</div>
    ${L.length?`<ul class="gd-tasks">${L.map(t=>{const on=doneOn(t,day);return `<li><button type="button" role="checkbox" aria-checked="${on}" data-gd="tick" data-v="${t.id}"><i>${on?F.svg(OWN.flower):''}</i><span>${esc(t.title)}</span></button></li>`}).join('')}</ul>`:''}
    <div class="acts">${btn('tasks',C.tasks.length?'Add or change tasks':'Add your own task',{cls:'btn ghost'})}</div></section>`;
  if(back){const b=slot.querySelector(back);if(b)b.focus({preventScroll:true})}}

/* ---------- the garden ---------- */
const page=$('#gardenBody');
let month='',plan=null; /* plan: {buy:type} or {move:id} while a place is being chosen */
/* Small steady shifts, so rows look planted by hand. */
const shift=(cell,k,n)=>{const x=Math.sin(cell*12.9898+k*78.233)*43758.5453;return ((x-Math.floor(x))*2-1)*n};
const months=()=>[...new Set([...live().map(f=>f.month),thisMonth()])].sort();
function cellHTML(i,f){const r=Math.floor(i/COLS),c=i%COLS,x=(c+.5+(r%2?.22:-.22))/COLS*100*.94+3,st=`left:${(x+shift(i,1,.9)).toFixed(2)}%;top:${r*64+Math.round(shift(i,2,5))}px;z-index:${r+1}`,where=`row ${r+1}, place ${c+1}`;
  return `<button type="button" class="gd-cell${f?'':' none'}${f&&fresh.has(f.id)?' grow':''}${plan&&f&&plan.move===f.id?' lift':''}" style="${st}" data-gd="cell" data-v="${i}" tabindex="-1" aria-label="${esc(f?`${NAMES[f.type]}, ${where}`:`Empty place, ${where}`)}">${f?F.svg(f.type):'<i></i>'}</button>`}
let focusCell=0;
function paintGarden(){if(!ready||$('#v-garden').hidden)return;const M=months();if(!M.includes(month))month=thisMonth();const i=M.indexOf(month),L=inMonth(month),rows=rowsOf(month)+(plan?1:0),H=132+rows*64,by=new Map(L.map(f=>[f.cell,f])),had=page.contains(document.activeElement)?document.activeElement.dataset:null;
  focusCell=clamp(focusCell,0,rows*COLS-1);
  page.innerHTML=`<div class="gd-top">${purse()}${btn('shop','Flower shop')}</div>
  <section class="gd-scene${plan?' choosing':''}" style="height:${H}px" aria-label="${esc('Garden of '+monthName(month))}">
    <svg class="sky" viewBox="0 0 360 132" preserveAspectRatio="none" aria-hidden="true"><path class="h1" d="M0 96C50 62 96 66 142 88S250 60 360 84V132H0z"/><path class="h2" d="M0 116C70 92 130 104 190 112S310 96 360 108V132H0z"/></svg><i class="sun" aria-hidden="true"></i>
    <div class="gd-month">${btn('month','<svg class="i" viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>',{cls:'ico',v:i-1,aria:'Earlier month',off:i<1})}<h2>${esc(monthName(month))}<small>${L.length?`${L.length} flower${L.length===1?'':'s'}`:'Nothing planted yet'}</small></h2>${btn('month','<svg class="i" viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg>',{cls:'ico',v:i+1,aria:'Later month',off:i>=M.length-1})}</div>
    <div class="gd-bed">${Array.from({length:rows*COLS},(_,n)=>cellHTML(n,by.get(n))).join('')}</div>
  </section>
  ${L.length?'':'<p class="note">Finish a task on Today and its flower appears here.</p>'}
  <h2 class="sec">What each task earns</h2><ul class="gd-earn">${[...Object.values(TASKS),{name:'A task of your own',...OWN},{name:'A challenge task',...CHALLENGE}].map(t=>`<li>${F.svg(t.flower)}<span>${t.name}<small>${NAMES[t.flower]}</small></span><b>${COIN}${t.coins}</b></li>`).join('')}</ul>
  <p class="note">The first ${PAID} of your own and challenge tasks each day earn coins. Coins only buy flowers here. They are not real money.</p>
  <h2 class="sec">Glim</h2><div class="box">${G.settings()}</div>`;
  const F0=page.querySelector(`.gd-cell[data-v="${focusCell}"]`);F0.tabIndex=0;if(had&&had.gd){const b=had.gd==='cell'?F0:page.querySelector(`[data-gd="${had.gd}"]:not(:disabled)`);if(b)b.focus({preventScroll:true})}
  bar.hidden=!plan;if(plan)bar.querySelector('span').textContent=plan.buy?`Tap a place for your ${NAMES[plan.buy].toLowerCase()}`:`Tap a new place for your ${NAMES[all.get(plan.move).type].toLowerCase()}`;
  fresh.clear()}
const bar=document.createElement('div');bar.className='gd-bar';bar.hidden=true;bar.setAttribute('role','status');bar.innerHTML=`<span></span>${btn('stopplan','Cancel',{cls:'btn ghost'})}`;document.body.append(bar);
function choose(p){plan=p;closeSheets();paintGarden();const b=page.querySelector('.gd-bed');if(b.getBoundingClientRect().top>innerHeight*.6)b.scrollIntoView({block:'start'})}
const stopPlan=()=>{plan=null;paintGarden()};
function buy(type,cell){const price=PRICES[type];if(coins()<price){toast(`You need ${one(price-Math.max(0,coins()))} more for this flower`);return}
  const f={id:'b:'+newId(),type,day:D.today(),month,task:'bought',title:'',t:Date.now(),on:true,cell,coins:0,price};keep(f);fresh.add(f.id);plan=null;paintGarden();toast(`${NAMES[type]} planted for ${one(price)}`)}
function tapCell(i){const f=at(month,i);focusCell=i;
  if(plan&&plan.move){const m=all.get(plan.move);if(f&&f!==m)keep({...f,cell:m.cell});keep({...m,cell:i});plan=null;paintGarden();return}
  if(plan){if(f){toast('A flower already grows here. Pick an empty place.');return}buy(plan.buy,i);return}
  if(f)open('flower',f.id);else open('shop',i)}

/* ---------- the sheet ---------- */
const sheet=document.createElement('section');sheet.className='sheetp';sheet.id='gardenSheet';sheet.setAttribute('aria-label','Garden');sheet.innerHTML='<div class="grab"></div><div class="sbody"></div>';document.body.append(sheet);
const body=sheet.querySelector('.sbody');
let view='',arg='',every=true;
const fill=()=>{body.innerHTML=SHEETS[view]()};
function open(v,a=''){view=v;arg=a;fill();body.scrollTop=0;if(!sheet.classList.contains('on'))openSheet('gardenSheet')}
const SHEETS={
  shop(){const have=coins();return `<div class="gd-top"><div class="cv-h">Flower shop</div>${purse()}</div><p class="cv-s">${arg===''?'Pick a flower, then choose where it grows.':'Pick a flower for this place.'}</p>
    <div class="gd-shop">${Object.entries(PRICES).map(([k,p])=>`<button type="button" data-gd="pick" data-v="${k}" aria-disabled="${have<p}" aria-label="${esc(`${NAMES[k]}, ${one(p)}${have<p?`, ${p-Math.max(0,have)} more needed`:''}`)}">${F.svg(k)}<span>${NAMES[k]}</span><b>${COIN}${p}</b>${have<p?`<small>${p-Math.max(0,have)} more to go</small>`:''}</button>`).join('')}</div>`},
  flower(){const f=all.get(arg);return `<div class="gd-one">${F.svg(f.type)}<div><div class="cv-h">${NAMES[f.type]}</div><p class="cv-s">${f.price?`You bought this for ${one(f.price)}. ${esc(D.nice(f.day))}.`:`${esc(f.title)}. ${esc(D.nice(f.day))}${f.coins?`, ${one(f.coins)} earned`:''}.`}</p></div></div><div class="acts">${btn('move','Move this flower',{cls:'btn cv-go',v:f.id})}</div>`},
  tasks(){const L=C.tasks.filter(t=>t.every||!doneDay(t));return `<div class="cv-h">Your tasks</div><p class="cv-s">Each one you tick on Today plants a zinnia and earns ${one(OWN.coins)}.</p>
    <form id="gdTask"><div class="cv-key"><input maxlength="60" autocomplete="off" placeholder="Such as Walk for 20 minutes" aria-label="Name of the task"><button class="btn">Add</button></div><div class="seg">${btn('every','Every day',{cls:'',v:1,on:every})}${btn('every','Just once',{cls:'',v:0,on:!every})}</div></form>
    ${L.length?`<div class="lab">On your list</div>${L.map(t=>`<div class="ak-l"><span>${esc(t.title)}<small>${t.every?'Every day':'Once, stays until done'}</small></span>${btn('deltask',X,{cls:'',v:t.id,aria:'Remove '+t.title})}</div>`).join('')}`:''}`}
};
const DO={
  visit(){month=thisMonth();setView('garden')},shop(){open('shop')},tasks(){open('tasks')},
  jump(v){const s=$(`#dayBody section[aria-label="${v}"]`);if(s)s.scrollIntoView({block:'center',behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'})},
  tick(v){const t=C.tasks.find(t=>t.id===v),day=D.cur(),id=recOf(t,day);if(doneOn(t,day))unearn(id);else earn(id,day,{...OWN,task:'own',title:t.title,did:'Task done'});paint()},
  month(v){month=months()[Number(v)]||month;focusCell=0;paintGarden()},
  cell(v){tapCell(Number(v))},stopplan:stopPlan,
  pick(v){if(coins()<PRICES[v]){toast(`You need ${one(PRICES[v]-Math.max(0,coins()))} more for this flower`);return}if(arg===''){choose({buy:v})}else{closeSheets();buy(v,arg)}},
  move(v){choose({move:v})},
  every(v){every=v==='1';for(const b of body.querySelectorAll('[data-gd=every]'))b.setAttribute('aria-pressed',(b.dataset.v==='1')===every)},
  async deltask(v){const t=C.tasks.find(t=>t.id===v);if(!await ask(`Remove "${t.title}"? The flowers it earned stay in your garden.`))return;C.tasks=C.tasks.filter(x=>x!==t);saveC();fill();paint()}
};
for(const el of [slot,page,sheet,bar])el.addEventListener('click',e=>{const t=e.target.closest('[data-gd]');if(t&&!t.disabled&&ready)DO[t.dataset.gd](t.dataset.v,t)});
sheet.addEventListener('submit',e=>{e.preventDefault();const i=e.target.querySelector('input'),n=i.value.replace(/\s+/g,' ').trim();if(!n){i.focus();return}
  const L=C.tasks.filter(t=>t.every||!doneDay(t));if(L.some(t=>t.title.toLowerCase()===n.toLowerCase())){toast('You already have that task');return}if(L.length>=MAXTASKS){toast(`${MAXTASKS} tasks is the most you can keep. Remove one first.`);return}
  C.tasks.push({id:newId(),title:n,every,day:D.cur()});saveC();fill();paint();body.querySelector('#gdTask input').focus()});
/* Arrow keys walk through the garden. */
page.addEventListener('keydown',e=>{const c=e.target.closest('.gd-cell'),d={ArrowLeft:-1,ArrowRight:1,ArrowUp:-COLS,ArrowDown:COLS}[e.key];if(!c||!d)return;const n=page.querySelector(`.gd-cell[data-v="${Number(c.dataset.v)+d}"]`);e.preventDefault();if(!n)return;c.tabIndex=-1;n.tabIndex=0;focusCell=Number(n.dataset.v);n.focus()});
addEventListener('keydown',e=>{if(e.key==='Escape'&&!R.open&&$('#dlg').hidden&&(plan||sheet.classList.contains('on')))window.plBack()});
const back=window.plBack;
window.plBack=()=>{if(plan&&$('#dlg').hidden){stopPlan();return true}return back()};

let ready=false;
function paint(){paintToday();paintGarden()}
/* Called for every change of page. Leaving the garden drops a half-chosen place. */
function shown(v){if(v!=='garden'){plan=null;bar.hidden=true}else paintGarden()}
const loaded=Promise.all([window.PL.ready,D.loaded]).then(async()=>{for(const f of await DB.all('garden'))all.set(f.id,f);
  for(const k of D.logged().sort())check(k,true);
  const old=C.tasks.length;C.tasks=C.tasks.filter(t=>t.every||!doneDay(t)||doneDay(t)>=thisMonth());if(C.tasks.length!==old)saveC();
  ready=true;paint()});
window.PLGarden={paint,paintToday,shown,loaded,coins};
}
