/* The Free library: finds books in Project Gutenberg and OAPEN and downloads the chosen one.
   The search runs on the phone, in the two libraries' own book lists (free/*.txt, made by tools/library/build.py).
   The internet is used only for a book the reader downloads. */
{
const {$,esc,clamp,toast,ask,openSheet,closeSheets,NAT}=window.PL;
const SUBJ=['Psychology','Philosophy','Power and people','Business','Economics','Physics','Chemistry','Biology','Maths','Technology','Self-improvement','Health','Biography','History'];
const LICENCE={by:'CC BY','by-sa':'CC BY-SA','by-nc':'CC BY-NC','by-nd':'CC BY-ND','by-nc-sa':'CC BY-NC-SA','by-nc-nd':'CC BY-NC-ND',cc0:'CC0, no rights reserved'};
/* Good places to start: Gutenberg number, subject, why read it. */
const PICKS=[[44024,2,'Short, sharp rules on strategy: when to act, when to wait, and how to win without a fight. This edition also holds the sayings of Wutzu.'],[1232,2,'How power is won, kept and lost, told without politeness.'],[3361,2,'A father teaches his son charm, tact and how to read people.'],[24518,2,'Bubbles, manias and hoaxes: why crowds believe foolish things.'],
  [2274,10,'How to find an hour a day for your mind when you feel you have none.'],[935,10,'Stories of people who got ahead through steady work.'],[4507,10,'A very short book on how your thoughts shape your life.'],[1570,10,'Twenty lessons to hold your attention where you want it.'],
  [2680,1,'A Roman emperor’s private notes on staying calm and doing his duty.'],[45109,1,'What is in your control and what is not, in a few pages.'],[64576,1,'Includes “On the Shortness of Life”: you have enough time if you use it.'],[2388,1,'The Bhagavad Gita in English verse.'],[216,1,'81 short, puzzling chapters on acting without forcing.'],[2017,1,'Sayings of the Buddha on the mind and habits.'],
  [55262,0,'Habit, attention, will and emotion by the founder of American psychology.'],[16287,0,'How people learn and form habits. Lively lectures.'],
  [14474,5,'One candle explains burning, air, water and breath. Science at its clearest.'],[33504,5,'Newton’s own experiments with light and colour.'],[14000,5,'Light explained step by step in six talks.'],
  [33283,8,'Calculus in plain words, for people who were told it is hard.'],[16713,8,'Hundreds of puzzles, from easy to fiendish.'],
  [1228,7,'The argument for evolution, in Darwin’s own words.'],[944,7,'A young scientist sails round the world and learns to look.'],
  [60979,3,'A trader’s wins, losses and mistakes. Still read on Wall Street.'],[8581,3,'Twenty blunt rules on earning and keeping money.'],[17976,3,'From poor immigrant to the richest man of his time.'],[17090,3,'Rockefeller on business, partners and giving.'],
  [3300,4,'Where wealth comes from: the book that began economics.'],[4359,4,'How banks and panics work.']];
const fold=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[’‘]/g,"'").toLowerCase();

let LISTS=null,state={q:'',s:-1,g:20,o:20};
async function lists(){return LISTS=LISTS||(async()=>{const get=async f=>{const r=await fetch('free/'+f);if(!r.ok)throw new Error(f);return (await r.text()).split('\n').map(l=>l.split('\t'))},why=new Map(PICKS.map(p=>[String(p[0]),p]));
  const subj=s=>[...s].map(c=>SUBJ[c.charCodeAt(0)-97]);
  const g=(await get('gutenberg.txt')).map(([id,title,sub,author,by,s])=>{const p=why.get(id),L=subj(s);return{key:'g'+id,src:'g',id,title,sub,author,by,subjects:p?[SUBJ[p[1]],...L.filter(x=>x!==SUBJ[p[1]])]:L,about:p?p[2]:'',find:fold(title+' '+sub+' '+author+' '+by),t:fold(title)}});
  const o=(await get('oapen.txt')).map(([id,title,sub,author,year,s,lic])=>({key:'o'+id,src:'o',id,title,sub,author,by:'',year,lic,subjects:subj(s),about:'',find:fold(title+' '+sub+' '+author),t:fold(title)}));
  return{g,o,all:new Map([...g,...o].map(f=>[f.key,f]))}})().catch(e=>{LISTS=null;throw e})}
function match(L,q,s){const w=fold(q).split(/[^\p{L}\p{N}']+/u).filter(Boolean),ph=w.join(' '),name=SUBJ[s];
  let R=L.filter(f=>(s<0||f.subjects.includes(name))&&w.every(x=>f.find.includes(x)));
  if(!w.length)return s<0?[]:[...R.filter(f=>f.about),...R.filter(f=>!f.about)];
  const score=f=>(f.t===ph?8:0)+(f.t.startsWith(ph)?4:0)+(f.t.includes(ph)?3:0)+(w.every(x=>new RegExp('(^|[^\\p{L}\\p{N}])'+x,'u').test(f.t))?2:0)+(w.every(x=>new RegExp('(^|[^\\p{L}\\p{N}])'+x,'u').test(f.find))?2:0)+(new RegExp('(^|[^\\p{L}\\p{N}])'+ph+'($|[^\\p{L}\\p{N}])','u').test(f.t)?4:0)+(f.about?2:0)-Math.min(f.t.length,200)/200;
  return R.map((f,i)=>[score(f),i,f]).sort((a,b)=>b[0]-a[0]||a[1]-b[1]).map(x=>x[2])}
const mine=f=>window.PL.books().find(b=>b.free===f.key);
const tint=s=>{let h=0;for(const c of s)h=(h*31+c.charCodeAt(0))%360;return h};
const cover=f=>`<div class="cv gen" style="--h:${tint(f.title)}"><span>${esc(f.title)}</span></div>`;
const card=f=>`<div class="card"><button class="open" data-lb="show" data-key="${esc(f.key)}" aria-label="${esc(f.title)} by ${esc(f.author)}">${cover(f)}</button><div class="t">${esc(f.title)}</div><div class="s">${mine(f)?'In your library':esc(f.author||f.by)}</div></div>`;
const row=f=>`<button class="mi lb-row" data-lb="show" data-key="${esc(f.key)}"><span><b>${esc(f.title)}</b><small>${esc([f.author||(f.by&&'Translated by '+f.by),f.year].filter(Boolean).join(' · ')||f.sub)}</small></span>${mine(f)?'<span class="lb-tag">In library</span>':''}</button>`;

/* ---------- the tab ---------- */
let painted=0;
async function paint(el){if(!el.querySelector('#lbQ')){el.innerHTML=`<input id="lbQ" class="fld lb-find" type="search" autocomplete="off" placeholder="Title, author or topic" aria-label="Search the free libraries"><div class="lb-subj" id="lbSubj"></div><div id="lbOut"><p class="note">Loading the book lists…</p></div>`;$('#lbQ').value=state.q}
  $('#lbSubj').innerHTML=SUBJ.map((s,i)=>`<button class="chip" data-lb="subj" data-n="${i}" aria-pressed="${state.s===i}">${s}</button>`).join('');
  const n=++painted;let L;try{L=await lists()}catch(e){console.error(e);if(n===painted&&$('#lbOut'))$('#lbOut').innerHTML='<p class="none">The book lists could not be read. Please open this tab again.</p>';return}
  const out=$('#lbOut');if(n!==painted||!out)return;
  if(!state.q.trim()&&state.s<0){const total=Math.floor((L.g.length+L.o.length)/1000);
    out.innerHTML=`<p class="note">Search ${total},000 free books, or start with one of these. A download needs internet once; after that the book stays on your phone.</p>`+[...new Set(PICKS.map(p=>p[1]))].map(s=>`<h2 class="sec">${SUBJ[s]}</h2><div class="shelf">${PICKS.filter(p=>p[1]===s).map(p=>L.all.get('g'+p[0])).filter(Boolean).map(card).join('')}</div>`).join('');return}
  const g=match(L.g,state.q,state.s),o=match(L.o,state.q,state.s),part=(name,note,R,k)=>R.length?`<h2 class="sec">${name}</h2><p class="note">${note}</p>${R.slice(0,state[k]).map(row).join('')}${R.length>state[k]?`<button class="btn ghost lb-more" data-lb="more" data-k="${k}">Show more of ${R.length.toLocaleString('en')}</button>`:''}`:'';
  const G=part('Classics','From Project Gutenberg. Out of copyright.',g,'g'),O=part('Modern books','From the OAPEN Library. Academic books their publishers give away.',o,'o');
  /* the shelf with the better first hit comes first */
  const w=fold(state.q).trim(),modern=o[0]&&w&&o[0].t.includes(w)&&!(g[0]&&g[0].t.includes(w));
  out.innerHTML=(modern?O+G:G+O)||`<p class="none">Neither library has this book.</p>`;
  if(state.q.trim().length>2&&g.length+o.length<8)out.insertAdjacentHTML('beforeend','<p class="note">Can’t find a newer bestseller? Those are still in copyright, so free libraries may not give them away. If you own the PDF, add it with the + button.</p>')}

/* ---------- one book ---------- */
let job=null,shown='';
const page=f=>f.src==='g'?`https://www.gutenberg.org/ebooks/${f.id}`:`https://library.oapen.org/bitstream/${f.id.startsWith('id/')?'':'20.500.12657/'}${f.id}`;
function body(f){const has=mine(f),busy=job&&job.f===f;
  if(busy)return `<div class="lb-wait" role="status"><span id="lbSay">${esc(job.say)}</span><div class="bar"><i id="lbBar" style="width:${job.pct}%"></i></div><button class="btn ghost" data-lb="stop">Cancel</button></div>`;
  if(has)return `<button class="btn cv-go" data-lb="read" data-key="${esc(f.key)}">Read</button>`;
  if(!NAT||!NAT.libraries)return `<p class="note">Downloads work in the newest Paperlight app for Android.</p>`;
  return `<button class="btn cv-go" data-lb="get" data-key="${esc(f.key)}"${job?' disabled':''}>${job?'Another book is downloading':'Download'}</button>`}
function show(f,error){shown=f.key;$('#menuBody').innerHTML=`<div class="mh">${cover(f)}<div><b>${esc(f.title)}</b><span>${esc(f.author)}${f.by?`<br>Translated by ${esc(f.by)}`:''}${f.year?`<br>${esc(f.year)}`:''}</span></div></div>
    ${f.about||f.sub?`<p class="lb-about">${esc(f.about||f.sub)}</p>`:''}${error?`<p class="note" role="alert">${esc(error)}</p>`:''}${body(f)}
    <p class="note">${f.src==='g'?`Project Gutenberg, book ${esc(f.id)}. Its authors${f.by?' and translators':''} died before 1946, so it is out of copyright in India and most other countries.`:`OAPEN Library. Shared by its publisher under ${LICENCE[f.lic]||'a Creative Commons licence'}, free to read.`}</p>
    <a class="lb-link" href="${esc(page(f))}" target="_blank" rel="noopener">${error&&f.src==='o'?'Download it in the browser, then open it with Paperlight':f.src==='g'?'See it on gutenberg.org':'Open the PDF in the browser'}</a>`;openSheet('menuSheet')}
const visible=f=>shown===f.key&&$('#menuSheet').classList.contains('on')&&$('#menuBody .mh');
function say(t,pct){if(!job)return;job.say=t;job.pct=pct;if(visible(job.f)&&$('#lbSay')){$('#lbSay').textContent=t;$('#lbBar').style.width=pct+'%'}}
class Say extends Error{}
async function get(f){if(job)return;const me=job={f,say:'Asking the library…',pct:2,stop:new AbortController()};show(f);let error='';
  try{const r=await fetch(f.src==='g'?`library/gutenberg/${f.id}`:`library/oapen/${f.id}`,{signal:me.stop.signal}).catch(e=>{throw me.stop.signal.aborted?e:new Say('No answer from the library. Check your internet and try again.')});
    if(!r.ok)throw new Say(r.status===404?'The library no longer has this book.':r.status===504?'No answer from the library. Check your internet and try again.':'The library is busy or refused the download. Try again in a few minutes.');
    const size=+r.headers.get('X-Size')||0,mb=n=>(n/1048576).toFixed(1);
    if(size>150*1048576&&!await ask(`This book is ${Math.round(size/1048576)} MB. Download it?`,'Download')){me.stop.abort()}
    const parts=[];let got=0;const rd=r.body.getReader();for(;;){if(me.stop.signal.aborted){rd.cancel().catch(()=>{});throw new DOMException('','AbortError')}const {done,value}=await rd.read();if(done)break;parts.push(value);got+=value.length;say(size?`Downloading: ${mb(got)} of ${mb(size)} MB`:`Downloading: ${mb(got)} MB`,size?clamp(got/size*(f.src==='g'?60:95),2,95):30)}
    if(size&&got<size)throw new Say('The download stopped halfway. Please try again.');
    let buf=await new Blob(parts).arrayBuffer();const head=String.fromCharCode(...new Uint8Array(buf,0,Math.min(5,buf.byteLength)));
    if(f.src==='g'){if(!head.startsWith('PK'))throw new Say('The library sent something that is not a book. Try again later.');say('Making the pages…',60);
      const h=tint(f.title)/30,rgb=[0,8,4].map(n=>{const k=(n+h)%12;return Math.round((.3-.114*clamp(Math.min(k-3,9-k),-1,1))*100)/100}); /* hsl(tint 38% 30%), as in cover() */
      buf=(await window.PLEpub.convert(buf,{title:f.title,author:f.author,by:f.by?'Translated by '+f.by:'',color:rgb,source:[`Project Gutenberg, book ${f.id}`,'www.gutenberg.org']},{progress:x=>{if(me.stop.signal.aborted)throw new DOMException('','AbortError');say('Making the pages…',60+x*35)}})).data}
    else if(head!=='%PDF-')throw new Say('The library did not hand over the book. Try again in a few minutes.');
    if(me.stop.signal.aborted)throw new DOMException('','AbortError');say('Putting it on your shelf…',97);
    if(!await window.PL.addFree({key:f.key,title:f.title,author:f.author,subject:f.subjects[0]||''},buf))throw new Error('not added')}
  catch(e){if(e.name!=='AbortError'){console.error(e);error=e instanceof Say?e.message:'This book could not be turned into pages. Please try another edition.'}}
  finally{job=null}
  const open=visible(f);if(open)show(f,error);if(error){if(!open)toast(error,4000)}else if(!open&&mine(f))toast(`“${f.title}” is in your library`,2600)}

let typing;document.addEventListener('input',e=>{if(e.target.id!=='lbQ')return;clearTimeout(typing);typing=setTimeout(()=>{state={...state,q:e.target.value,g:20,o:20};paint($('#libBody'))},160)});
document.addEventListener('click',async e=>{const t=e.target.closest('[data-lb]');if(!t)return;const d=t.dataset;
  if(d.lb==='home')window.PL.showFree();
  else if(d.lb==='subj'){state={...state,s:state.s===+d.n?-1:+d.n,g:20,o:20};paint($('#libBody'))}
  else if(d.lb==='more'){state[d.k]+=40;paint($('#libBody'))}
  else if(d.lb==='stop'){if(job)job.stop.abort()}
  else{const f=(await lists()).all.get(d.key);if(!f)return;if(d.lb==='show')show(f);else if(d.lb==='get')get(f);else if(d.lb==='read'){const b=mine(f);if(b){closeSheets();window.PL.openBook(b.id)}}}});
window.PLFree={paint,count:1,homeHTML:()=>`<h2 class="sec">Free library <button data-lb="home">Find books</button></h2><p class="note">Classics and modern books from two free libraries, ready to download.</p>`};
window.PL.ready.then(()=>window.PL.renderLibrary());
}
