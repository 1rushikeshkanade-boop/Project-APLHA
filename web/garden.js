/* Paperlight garden: every finished task plants a flower and earns coins, and coins buy other flowers. Nothing here leaves the device or uses AI.
   Store: garden, one record per flower. Coins are never stored: they are what the flowers earned minus what the bought ones cost, so they cannot drift.
   A task pays once a day. Undoing it takes its flower and coins back; doing it again returns the same flower to its place. */
{
const {$,esc,clamp,toast,ask,DB,LS,R,openSheet,closeSheets,setView}=window.PL,D=window.PLDaily,F=window.Flowers,G=window.Glim;
const TASKS={water:{name:'Water goal',short:'Water',coins:10,flower:'cornflower',at:'Water',did:'Water goal reached'},workout:{name:'Workout',short:'Workout',coins:20,flower:'marigold',at:'Gym',did:'Workout done'},
  am:{name:'Morning skincare',short:'Morning skin',coins:5,flower:'daisy',at:'Skincare',did:'Morning skincare done'},pm:{name:'Evening skincare',short:'Evening skin',coins:5,flower:'moonflower',at:'Skincare',did:'Evening skincare done'}};
const OWN={coins:5,flower:'zinnia'},CHALLENGE={coins:5,flower:'poppy'};
const PAID=5; /* own and challenge tasks that earn coins in one day; the rest still plant a flower */
const FULL={name:'All four in one day',coins:15,flower:'golden',did:'Everything done today'};
/* Reading: a few minutes a day, and every book read to the end. */
const READ={coins:10,flower:'paperflower',did:'Reading goal reached'},BOOK={coins:30,flower:'paperflower',did:'Book finished'},MINUTES=[5,10,15,20,30,45,60];
const ICON={water:'glass',workout:'dumbbell',am:'sun',pm:'moon'};
const MAXTASKS=12;
const NAMES={cornflower:'Cornflower',marigold:'Marigold',daisy:'Daisy',moonflower:'Moonflower',zinnia:'Zinnia',poppy:'Poppy',tulip:'Tulip',lavender:'Lavender',hibiscus:'Hibiscus',sunflower:'Sunflower',rose:'Rose',lily:'Lily',strelitzia:'Bird of paradise',lotus:'Lotus',golden:'Golden flower',paperflower:'Paper flower'};
const PRICES={tulip:30,lavender:40,hibiscus:60,sunflower:80,rose:100,lily:120,strelitzia:160,lotus:200};
const COLS=6,LAND=36; /* one island holds 6 rows of 6 */
const HUE={tulip:'#ffd3df',lavender:'#e3d8ff',hibiscus:'#ffd4cf',sunflower:'#fff0b0',rose:'#ffccd4',lily:'#ffe0ee',strelitzia:'#ffe0b8',lotus:'#c9eef7'};

/* ---------- what is stored ---------- */
const all=new Map(),C=Object.assign({tasks:[],read:15},LS.get('garden',{}));
const saveC=()=>LS.set('garden',C);
const keep=f=>{all.set(f.id,f);DB.put('garden',f)};
const live=()=>[...all.values()].filter(f=>f.on);
const coins=()=>live().reduce((a,f)=>a+f.coins-(f.price||0),0);
const inMonth=m=>live().filter(f=>f.month===m);
const newId=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const one=n=>`${n} coin${n===1?'':'s'}`;

/* ---------- places: a garden is one month of floating islands, and a new island opens before the last one is full ---------- */
const landsOf=m=>{const L=inMonth(m);return Math.max(1,Math.ceil((L.length+1)*1.25/LAND),...L.map(f=>Math.floor(f.cell/LAND)+1))};
const rowsOf=m=>landsOf(m)*6;
/* How many flowers a month needs before island n + 1 opens. */
const opensAt=n=>Math.floor(n*LAND/1.25);
const at=(m,cell)=>inMonth(m).find(f=>f.cell===cell);
function freeCell(m){const used=new Set(inMonth(m).map(f=>f.cell)),free=[];for(let i=0;i<rowsOf(m)*COLS;i++)if(!used.has(i))free.push(i);return free[Math.floor(Math.random()*free.length)]}

/* ---------- earning ---------- */
const fresh=new Set();
const mine=o=>o.task==='own'||o.task==='challenge';
/* Glim celebrates the first time a task is finished. Done again after an undo, or with Glim switched off, a line of text is enough. */
function announce(f,o,again){const text=()=>toast(`${o.did}. ${NAMES[f.type]} planted${f.coins?`, ${one(f.coins)} earned`:''}.`,3400);
  if((o.task==='read'||o.task==='book')&&R.open){waiting.push(()=>announce(f,o,again));return}
  if(again||(mine(o)?!G.cheer(f.type,f.coins):!G.celebrate({task:o.task,flower:f.type,coins:f.coins,before:coins()-f.coins,run:streak()})))queueMicrotask(text);
}
/* Nothing interrupts reading: the reward for it waits until the book is closed. */
const waiting=[];addEventListener('pl-closed',()=>{for(const w of waiting.splice(0))w()});
addEventListener('pl-book',e=>{const d=e.detail;loaded.then(()=>{if(earn('k:'+d.id,D.today(),{...BOOK,task:'book',title:'Finished '+String(d.title).slice(0,80)}))paint()})});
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
function check(day,quiet){const f=D.facts(day);let ch=false;for(const [k,t] of Object.entries(TASKS)){const id=`t:${day}:${k}`;if(f[k])ch=earn(id,day,{...t,task:k,title:t.name},quiet)||ch;else if(!quiet)ch=unearn(id)||ch}
  if(day===D.today()){const id=`t:${day}:read`;if(D.read(day)>=C.read)ch=earn(id,day,{...READ,task:'read',title:`Read for ${C.read} minutes`},quiet)||ch;else if(!quiet)ch=unearn(id)||ch}
  /* All four in one day grow the golden flower, which cannot be bought. */
  const id=`t:${day}:full`;if(Object.keys(TASKS).every(k=>f[k]))ch=earn(id,day,{...FULL,task:'full',title:FULL.name},quiet)||ch;else if(!quiet)ch=unearn(id)||ch;return ch}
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
const COIN='<img class="coin" src="art/i-coin.webp" alt="">';
const phase=()=>G.sky();
const PLUS='<svg class="i" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>';
const purse=()=>`<span class="purse">${COIN}<b>${Math.max(0,coins())}</b><span class="vh">coins</span></span>`;
const btn=(act,label,o={})=>`<button${o.type?'':' type="button"'} class="${o.cls??'btn'}" data-gd="${act}"${o.v!=null?` data-v="${esc(o.v)}"`:''}${o.aria?` aria-label="${esc(o.aria)}"`:''}${o.on!=null?` aria-pressed="${o.on}"`:''}${o.off?' disabled':''}>${label}</button>`;
const X='<svg class="i" viewBox="0 0 24 24"><path d="M7 7l10 10M17 7 7 17"/></svg>';
const monthName=m=>{const [y,n]=m.split('-').map(Number);return new Date(y,n-1,1).toLocaleDateString(undefined,{month:'long',year:'numeric'})};
const thisMonth=()=>D.today().slice(0,7);

/* ---------- on Today ---------- */
const readTile=()=>{const m=Math.floor(D.read(D.today())),on=!!(all.get(`t:${D.today()}:read`)||{}).on;return `<ul class="gd-pots"><li class="${on?'on':''}"><button type="button" class="q" data-gd="read">${F.icon('book')}<span class="t">Read ${C.read} minutes<span class="pg"><i style="width:${on?100:clamp(m/C.read*100,0,100).toFixed(0)}%"></i></span><small>${on?`${m} min today. Paper flower planted`:`${m} min today`}</small></span>${on?F.icon('check'):`<b class="rw">${COIN}${READ.coins}</b>`}</button></li></ul>`};
/* The reading goal on Home, and the coins in the top bar. */
function paintRead(){if(!ready)return;const g=$('#readGoal');if(g)g.innerHTML=`<h2 class="sec">Today's reading</h2>${readTile()}`;const p=$('#topPurse');p.hidden=false;p.innerHTML=purse();p.setAttribute('aria-label',`Open your garden. You have ${one(Math.max(0,coins()))}`)}
const slot=$('#gardenSlot'),grown={}; /* grown: the stage each plant last showed, so it moves only when it grows */
function paintToday(){if(!ready||$('#v-day').hidden)return;G.paint({done:doneCount(),water:D.water(D.today()),run:streak(),on:activeDays().has(D.today())});const day=D.cur(),f=D.facts(day),L=tasksOn(day),a=document.activeElement,back=a&&slot.contains(a)&&a.dataset.gd?`[data-gd="${a.dataset.gd}"]${a.dataset.v?`[data-v="${CSS.escape(a.dataset.v)}"]`:''}`:'';
  const P=D.progress(day),n=Object.keys(TASKS).filter(k=>f[k]).length,isNew=k=>fresh.has(`t:${day}:${k}`),now=day===D.today(),glass=D.litres(D.glass());$('#v-day').dataset.sky=phase();
  const spot=(k,flower,part)=>{const s=F.stage(flower,part),up=grown[day+k]!=null&&grown[day+k]!==s;grown[day+k]=s;return `<span class="${isNew(k)||up?'grow':''}${k==='full'?' mid':''}">${F.svg(s)}</span>`};
  const row=([k,t])=>`<li class="${f[k]?'on':''}"><button type="button" class="q" data-gd="jump" data-v="${t.at}" data-k="${k}" aria-label="${esc(`${t.name}, ${f[k]?`done, ${NAMES[t.flower].toLowerCase()} planted`:`${P[k].text}, earns ${one(t.coins)}`}`)}">${F.icon(ICON[k])}<span class="t">${t.name}<span class="pg"><i style="width:${(clamp(P[k].part,0,1)*100).toFixed(0)}%"></i></span><small>${P[k].text}</small></span>${f[k]?F.icon('check'):`<b class="rw">${COIN}${t.coins}</b>`}</button>${k==='water'&&!f[k]?btn('sip',`+ ${glass}`,{cls:'btn sip',aria:`Drink ${glass}`}):''}</li>`;
  slot.innerHTML=`<section class="gd-card" aria-label="Flowers for the day">${btn('visit',purse(),{cls:'gd-purse',aria:`Open your garden. You have ${one(Math.max(0,coins()))}`})}
    <div class="gd-stage" aria-hidden="true"><svg viewBox="0 0 400 90" preserveAspectRatio="none"><path d="M0 30C90 2 310 2 400 30V90H0z"/></svg>${spot('water','cornflower',P.water.part)}${spot('workout','marigold',P.workout.part)}${spot('full','golden',n/4)}${spot('am','daisy',P.am.part)}${spot('pm','moonflower',P.pm.part)}</div>
    <div class="gd-sheet"><div class="hd"><h2>${now?"Today's flowers":'Flowers for this day'}</h2><span>${n} of 4</span></div>
    <ul class="gd-pots">${Object.entries(TASKS).map(row).join('')}<li class="gold${n===4?' won':''}"><div class="q">${F.svg('golden')}<span class="t">${n===4?'Golden flower won':'Golden flower'}<span class="pg"><i style="width:${n*25}%"></i></span><small>${n===4?'All four done. Superb!':`Finish ${n?`${4-n} more`:'all four'} to win it`}</small></span>${n===4?F.icon('check'):`<b class="rw">${COIN}${FULL.coins}</b>`}</div></li></ul>
    ${now?`<h3>Reading</h3>${readTile()}`:''}
    ${L.length?`<h3>Your own tasks</h3><ul class="gd-tasks">${L.map(t=>{const on=doneOn(t,day);return `<li><button type="button" role="checkbox" aria-checked="${on}" data-gd="tick" data-v="${t.id}"><i>${on?F.icon('check'):''}</i><span>${esc(t.title)}</span>${on?F.svg(OWN.flower):`<b class="rw">${COIN}${OWN.coins}</b>`}</button></li>`}).join('')}</ul>`:''}
    <div class="acts">${btn('tasks',C.tasks.length?'Add or change tasks':'Add your own task',{cls:'btn ghost'})}</div></div></section>`;
  if(back){const b=slot.querySelector(back);if(b)b.focus({preventScroll:true})}}

/* ---------- the garden ---------- */
const page=$('#gardenBody');
let month='',plan=null; /* plan: {buy:type} or {move:id} while a place is being chosen */
const months=()=>[...new Set([...live().map(f=>f.month),thisMonth()])].sort();
/* Island pictures are 1140 x 1130 with 100 pixels to one step of the garden. Rows run down to the left, columns down to the right. */
const spotOf=i=>{const n=i%LAND,r=Math.floor(n/COLS),c=n%COLS;return{r,c,x:50+(c-r)*6.203,y:40.62+(c+r-5)*3.613}};
function cellHTML(i,f){const {r,c,x,y}=spotOf(i),land=Math.floor(i/LAND)+1,where=`${land>1?`island ${land}, `:''}row ${r+1}, place ${c+1}`;
  return `<button type="button" class="gd-cell${f?'':' none'}${f&&fresh.has(f.id)?' grow':''}${(i*7)%5===0?' sway':''}${plan&&f&&plan.move===f.id?' lift':''}" style="left:${x.toFixed(2)}%;top:${y.toFixed(2)}%;z-index:${r+c+1}" data-gd="cell" data-v="${i}" tabindex="-1" aria-label="${esc(f?`${NAMES[f.type]}, ${where}`:`Empty place, ${where}`)}">${plan||!f?'<i></i>':''}${f?F.svg(f.type):''}</button>`}
/* A finger lands on a tile or on the bloom above it, so the place is worked out from where it touched. */
function placeAt(land,X,Y){const b=land.getBoundingClientRect(),u=b.width/11.4,base=Number(land.dataset.land)*LAND,by=new Map(inMonth(month).map(f=>[f.cell,f]));
  if(!plan){let hit=null;for(let n=0;n<LAND;n++){if(!by.has(base+n))continue;const s=spotOf(n),dx=X-b.left-b.width*s.x/100,dy=Y-b.top-b.height*s.y/100;if(Math.abs(dx)<u*.5&&dy<u*.2&&dy>-u*1.15&&(!hit||s.r+s.c>hit.z))hit={n,z:s.r+s.c}}if(hit)return base+hit.n}
  const dx=(X-b.left-b.width/2)/u*Math.SQRT2,dy=((Y-b.top)/b.height-.4062)*11.3*Math.SQRT2/.5774,c=Math.round((dy+dx+5)/2),r=Math.round((dy-dx+5)/2);
  /* While planting, a tap just past the edge still counts for the tile beside it. */
  const m=plan?1:0;return c<-m||r<-m||c>=COLS+m||r>=6+m?-1:base+clamp(r,0,5)*COLS+clamp(c,0,COLS-1)}
let focusCell=0;
function paintGarden(){if(!ready||$('#v-garden').hidden)return;const M=months();if(!M.includes(month))month=thisMonth();const i=M.indexOf(month),L=inMonth(month),lands=landsOf(month),rows=lands*6,by=new Map(L.map(f=>[f.cell,f])),had=page.contains(document.activeElement)?document.activeElement.dataset:null;
  focusCell=clamp(focusCell,0,rows*COLS-1);
  const sky=phase(),now=month===thisMonth(),need=opensAt(lands)-L.length,from=lands>1?opensAt(lands-1):0,pic=n=>`art/island${n%3}${sky==='night'?'n':'d'}.webp`;
  page.innerHTML=`<section class="gd-scene${plan?' choosing':''}" data-sky="${sky}" aria-label="${esc('Garden of '+monthName(month))}">
    <div class="gd-air" aria-hidden="true">${sky==='night'?Array.from({length:34},(_,n)=>`<b style="left:${n*37%100}%;top:${n*53%97}%;--s:${1+n%3}px"></b>`).join(''):'<i></i><i></i><i></i><i></i>'}</div>
    <div class="gd-month">${btn('month','<svg class="i" viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>',{cls:'ico',v:i-1,aria:'Earlier month',off:i<1})}<h2>${esc(monthName(month))}<small>${L.length?`${L.length} flower${L.length===1?'':'s'}`:'Nothing planted yet'}</small></h2>${btn('month','<svg class="i" viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg>',{cls:'ico',v:i+1,aria:'Later month',off:i>=M.length-1})}${purse()}</div>
    ${Array.from({length:lands},(_,n)=>`<div class="gd-land" data-land="${n}"><img src="${pic(n)}" alt="" draggable="false"><div class="gd-bed">${Array.from({length:LAND},(_,q)=>cellHTML(n*LAND+q,by.get(n*LAND+q))).join('')}</div>${n===0?`<div class="gd-glim" aria-hidden="true">${G.svg(L.length?'happy':'calm')}</div>`:''}</div>`).join('')}
    ${now?`<div class="gd-next"><img src="${pic(lands)}" alt="">${F.icon('lock')}<p><b>Island ${lands+1}</b>${need===1?'One more flower opens it':`${need} more flowers open it`}<span class="pg"><i style="width:${clamp((L.length-from)/(opensAt(lands)-from)*100,0,100).toFixed(0)}%"></i></span></p></div>`:''}
    <div class="gd-shopbar">${btn('shop','Flower shop',{cls:'btn gold'})}</div>
  </section>
  <div class="gd-sheet">${L.length?'':'<p class="note">Finish a task on Today and its flower appears here.</p>'}
  <h2>What each task earns</h2><ul class="gd-earn">${[...Object.values(TASKS),FULL,{name:`Reading ${C.read} minutes`,...READ},{name:'Finishing a book',...BOOK},{name:'A task of your own',...OWN},{name:'A challenge task',...CHALLENGE}].map(t=>`<li>${F.svg(t.flower)}<span>${t.name}<small>${NAMES[t.flower]}</small></span><b class="rw">${COIN}${t.coins}</b></li>`).join('')}</ul>
  <p class="note">The first ${PAID} of your own and challenge tasks each day earn coins. Coins only buy flowers here. They are not real money.</p>
  <h2 class="sec">Glim</h2><div class="box">${G.settings()}</div></div>`;
  const F0=page.querySelector(`.gd-cell[data-v="${focusCell}"]`);F0.tabIndex=0;if(had&&had.gd){const b=had.gd==='cell'?F0:page.querySelector(`[data-gd="${had.gd}"]:not(:disabled)`);if(b)b.focus({preventScroll:true})}
  bar.hidden=!plan;if(plan)bar.querySelector('span').textContent=plan.buy?`Tap a place for your ${NAMES[plan.buy].toLowerCase()}`:`Tap a new place for your ${NAMES[all.get(plan.move).type].toLowerCase()}`;
  fresh.clear()}
const bar=document.createElement('div');bar.className='gd-bar';bar.hidden=true;bar.setAttribute('role','status');bar.innerHTML=`<span></span>${btn('stopplan','Cancel',{cls:'btn ghost'})}`;document.body.append(bar);
function choose(p){plan=p;closeSheets();paintGarden();const n=page.querySelector('.gd-cell.none'),b=n&&n.closest('.gd-land').getBoundingClientRect();if(b&&(b.top<-b.height*.2||b.top>innerHeight*.4))scrollBy({top:b.top-90,behavior:calm()?'auto':'smooth'})}
const calm=()=>matchMedia('(prefers-reduced-motion:reduce)').matches;
const stopPlan=()=>{plan=null;paintGarden()};
function buy(type,cell){const price=PRICES[type];if(coins()<price){toast(`You need ${one(price-Math.max(0,coins()))} more for this flower`);return}
  const f={id:'b:'+newId(),type,day:D.today(),month,task:'bought',title:'',t:Date.now(),on:true,cell,coins:0,price};keep(f);fresh.add(f.id);plan=null;paintGarden();sparkle(cell);G.play('plant');toast(`${NAMES[type]} planted for ${one(price)}`)}
/* A ring of petals bursts where a flower lands. */
function sparkle(cell){if(calm())return;if(navigator.vibrate)navigator.vibrate(18);const c=page.querySelector(`.gd-cell[data-v="${cell}"]`);if(!c)return;const s=document.createElement('span');s.className='gd-spark';s.innerHTML=Array.from({length:10},(_,i)=>`<i style="--a:${i*36}deg;--c:${['#ffc21a','#ff5f8a','#fff'][i%3]}"></i>`).join('');c.append(s);setTimeout(()=>s.remove(),1100)}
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
  shop(){const have=coins();return `<div class="gd-awn" aria-hidden="true"></div><div class="gd-top"><div class="cv-h">Flower shop</div>${purse()}</div><p class="cv-s">${arg===''?'Pick a flower, then choose where it grows.':'Pick a flower for this place.'}</p>
    <div class="gd-shop">${Object.entries(PRICES).map(([k,p])=>{const own=live().filter(f=>f.type===k).length,no=have<p;return `<button type="button" data-gd="pick" data-v="${k}" style="--hue:${HUE[k]}" aria-disabled="${no}" aria-label="${esc(`${NAMES[k]}, ${one(p)}${no?`, ${p-Math.max(0,have)} more needed`:''}${own?`, you have ${own}`:''}`)}">${own?`<em>${own}</em>`:''}${F.svg(k)}<span>${NAMES[k]}</span>${no?`<span class="pg"><i style="width:${(Math.max(0,have)/p*100).toFixed(0)}%"></i></span><small>${p-Math.max(0,have)} coins to go</small>`:`<b class="tag">${COIN}${p}</b>`}</button>`}).join('')}</div>`},
  flower(){const f=all.get(arg);return `<div class="gd-one">${F.svg(f.type)}<div><div class="cv-h">${NAMES[f.type]}</div><p class="cv-s">${f.price?`You bought this for ${one(f.price)}. ${esc(D.nice(f.day))}.`:`${esc(f.title)}. ${esc(D.nice(f.day))}${f.coins?`, ${one(f.coins)} earned`:''}.`}</p></div></div><div class="acts">${btn('move','Move this flower',{cls:'btn cv-go',v:f.id})}</div>`},
  read(){return `<div class="gd-one">${F.svg('paperflower')}<div><div class="cv-h">Daily reading</div><p class="cv-s">Time counts while a book is open. Reach your goal and a paper flower grows, with ${one(READ.coins)}.</p></div></div><div class="lab">Minutes a day</div><div class="chips">${MINUTES.map(n=>btn('readgoal',n,{cls:'chip',v:n,on:C.read===n,aria:`${n} minutes a day`})).join('')}</div>`},
  tasks(){const L=C.tasks.filter(t=>t.every||!doneDay(t));return `<div class="cv-h">Your tasks</div><p class="cv-s">Each one you tick on Today plants a zinnia and earns ${one(OWN.coins)}.</p>
    <form id="gdTask"><div class="cv-key"><input maxlength="60" autocomplete="off" placeholder="Such as Walk for 20 minutes" aria-label="Name of the task"><button class="btn">Add</button></div><div class="seg">${btn('every','Every day',{cls:'',v:1,on:every})}${btn('every','Just once',{cls:'',v:0,on:!every})}</div></form>
    ${L.length?`<div class="lab">On your list</div>${L.map(t=>`<div class="ak-l"><span>${esc(t.title)}<small>${t.every?'Every day':'Once, stays until done'}</small></span>${btn('deltask',X,{cls:'',v:t.id,aria:'Remove '+t.title})}</div>`).join('')}`:''}`}
};
const DO={
  read(){open('read')},readgoal(v){C.read=Number(v);saveC();check(D.today());fill();paint()},
  visit(){month=thisMonth();setView('garden')},shop(){open('shop')},tasks(){open('tasks')},
  sip(){const b=$('#dayBody [data-dy=drink]');if(b)b.click()},
  jump(v){const s=$(`#dayBody section[aria-label="${v}"]`);if(s)s.scrollIntoView({block:'center',behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'})},
  tick(v){const t=C.tasks.find(t=>t.id===v),day=D.cur(),id=recOf(t,day);if(doneOn(t,day))unearn(id);else earn(id,day,{...OWN,task:'own',title:t.title,did:'Task done'});paint()},
  month(v){month=months()[Number(v)]||month;focusCell=0;paintGarden()},
  cell(v){tapCell(Number(v))},stopplan:stopPlan,
  pick(v){if(coins()<PRICES[v]){toast(`You need ${one(PRICES[v]-Math.max(0,coins()))} more for this flower`);return}if(arg===''){choose({buy:v})}else{closeSheets();buy(v,arg)}},
  move(v){choose({move:v})},
  every(v){every=v==='1';for(const b of body.querySelectorAll('[data-gd=every]'))b.setAttribute('aria-pressed',(b.dataset.v==='1')===every)},
  async deltask(v){const t=C.tasks.find(t=>t.id===v);if(!await ask(`Remove "${t.title}"? The flowers it earned stay in your garden.`))return;C.tasks=C.tasks.filter(x=>x!==t);saveC();fill();paint()}
};
for(const el of [slot,page,sheet,bar,$('#homeBody')])el.addEventListener('click',e=>{const t=e.target.closest('[data-gd]');if(!ready)return;
  const land=e.detail&&e.target.closest('.gd-land');if(land){const i=placeAt(land,e.clientX,e.clientY);if(i>=0)tapCell(i);return}
  if(t&&!t.disabled)DO[t.dataset.gd](t.dataset.v,t)});
sheet.addEventListener('submit',e=>{e.preventDefault();const i=e.target.querySelector('input'),n=i.value.replace(/\s+/g,' ').trim();if(!n){i.focus();return}
  const L=C.tasks.filter(t=>t.every||!doneDay(t));if(L.some(t=>t.title.toLowerCase()===n.toLowerCase())){toast('You already have that task');return}if(L.length>=MAXTASKS){toast(`${MAXTASKS} tasks is the most you can keep. Remove one first.`);return}
  C.tasks.push({id:newId(),title:n,every,day:D.cur()});saveC();fill();paint();body.querySelector('#gdTask input').focus()});
/* Arrow keys walk through the garden. */
page.addEventListener('keydown',e=>{const c=e.target.closest('.gd-cell'),d={ArrowLeft:-1,ArrowRight:1,ArrowUp:-COLS,ArrowDown:COLS}[e.key];if(!c||!d)return;const n=page.querySelector(`.gd-cell[data-v="${Number(c.dataset.v)+d}"]`);e.preventDefault();if(!n)return;c.tabIndex=-1;n.tabIndex=0;focusCell=Number(n.dataset.v);n.focus()});
addEventListener('keydown',e=>{if(e.key==='Escape'&&!R.open&&$('#dlg').hidden&&(plan||sheet.classList.contains('on')))window.plBack()});
const back=window.plBack;
window.plBack=()=>{if(plan&&$('#dlg').hidden){stopPlan();return true}return back()};

let ready=false;
function paint(){paintToday();paintGarden();paintRead()}
/* Called for every change of page. Leaving the garden drops a half-chosen place. */
function shown(v){if(v!=='garden'){plan=null;bar.hidden=true}else paintGarden()}
const loaded=Promise.all([window.PL.ready,D.loaded]).then(async()=>{for(const f of await DB.all('garden'))all.set(f.id,f);
  for(const k of D.logged().sort())check(k,true);
  const old=C.tasks.length;C.tasks=C.tasks.filter(t=>t.every||!doneDay(t)||doneDay(t)>=thisMonth());if(C.tasks.length!==old)saveC();
  ready=true;paint()});
window.PLGarden={paint,paintRead,paintToday,shown,loaded,coins};
}
