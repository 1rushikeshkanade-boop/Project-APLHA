/* Paperlight short notes: a few words worth keeping, saved while reading, read again on Today, and sent back as a notification at a random time.
   Notes are in the "notes" store and never leave the phone. Nothing here uses AI. */
{
const {$,esc,toast,ask,DB,LS,R,openSheet,closeSheets,closeChrome,books}=window.PL;
const MAX=300,AHEAD=60; /* letters in a note; days that notifications are planned ahead */
const D=()=>window.PLDaily;

let notes=[],ready=false; /* {id, text, bookId, book, page, made}. The book's title is kept, so a note outlives its book. */
const find=id=>notes.find(n=>n.id===id);
const newest=()=>[...notes].sort((a,b)=>b.made-a.made);
const from=n=>[n.book,n.book&&n.page?'page '+n.page:''].filter(Boolean).join(', ');
const opens=n=>!!(n.bookId&&n.page&&books().some(b=>b.id===n.bookId));

/* ---------- which note comes when ----------
   The plan is made here, so notifications keep coming while the app stays closed. A day's hours are split into as many parts as there are
   reminders a day, and each part gets one random minute. Every note has its turn before one comes back. */
const p2=n=>String(n).padStart(2,'0');
const keyOf=d=>`${d.getFullYear()}-${p2(d.getMonth()+1)}-${p2(d.getDate())}`;
const mins=t=>{const [h,m]=t.split(':').map(Number);return h*60+m};
const hm=m=>`${p2(Math.floor(m/60))}:${p2(m%60)}`;
const shuffle=L=>{const a=[...L];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
let P=Object.assign({key:'',list:[]},LS.get('notePlan',{})); /* list: [{id, day, time}] in order, with what was shown already */
const stamp=x=>x.day+'T'+x.time;
function plan(q){
  const now=new Date(),today=keyOf(now),nowAt=today+'T'+hm(now.getHours()*60+now.getMinutes()),ids=notes.map(n=>n.id),hours=[q.from,q.to,q.per].join(),key=hours+'|'+[...ids].sort().join();
  const past=P.list.filter(x=>stamp(x)<=nowAt),next=P.list.filter(x=>stamp(x)>nowAt),day=i=>keyOf(new Date(now.getFullYear(),now.getMonth(),now.getDate()+i));
  if(P.key===key&&next.length&&next[next.length-1].day>=day(AHEAD/2))return next;
  /* Of what was shown, the last time of each note is enough, and all of today's. */
  const kept=past.filter((x,i)=>x.day===today||!past.slice(i+1).some(y=>y.id===x.id)),out=[];
  const same=P.key.split('|')[0]===hours,last=new Map(kept.map(x=>[x.id,stamp(x)]));
  let prev=kept.length?kept[kept.length-1].id:'',queue=shuffle(ids).sort((a,b)=>{const x=last.get(a)||'',y=last.get(b)||'';return x<y?-1:x>y?1:0});
  const take=()=>{if(!queue.length){queue=shuffle(ids);if(queue.length>1&&queue[0]===prev)queue.push(queue.shift())}return prev=queue.shift()};
  if(ids.length)for(let i=0;i<=AHEAD;i++)for(let s=0;s<q.per;s++){
    const a=mins(q.from),w=(mins(q.to)-a)/q.per,lo=Math.round(a+s*w),hi=Math.round(a+(s+1)*w),k=day(i),here=x=>x.day===k&&mins(x.time)>=lo&&mins(x.time)<hi;
    if(!i){if(kept.some(here))continue;
      /* A new note does not move what is coming today. */
      const x=same&&next.find(x=>here(x)&&find(x.id));if(x){out.push(x);queue=queue.filter(n=>n!==x.id);prev=x.id;continue}}
    const first=i?lo:Math.max(lo,mins(nowAt.slice(11))+5);if(first>=hi)continue;
    out.push({id:take(),day:k,time:hm(first+Math.floor(Math.random()*(hi-first)))})}
  P={key,list:[...kept,...out]};LS.set('notePlan',P);return out}
/* daily.js sends all reminders to the app together and asks for these. The note's id comes back when its notification is tapped. */
function reminders(q){if(!q.on){if(P.key){P={key:'',list:P.list.filter(x=>new Date(stamp(x))<=new Date())};LS.set('notePlan',P)}return []}
  return plan(q).map(x=>{const n=find(x.id);return{id:`note/${n.id}/${stamp(x)}`,tag:'note',date:x.day,time:x.time,title:n.book?'From '+n.book:'Your short note',text:n.text}})}
const changed=()=>{if(D())D().sync();paintToday()};

/* ---------- on Today ---------- */
const slot=$('#notesSlot');
let shown={day:'',id:''},drawn='';
/* The note of the day: the one a notification brought today, or else one that changes daily. */
function current(){const today=keyOf(new Date());if(shown.day===today&&find(shown.id))return find(shown.id);
  const now=new Date(),x=P.list.filter(x=>x.day===today&&new Date(stamp(x))<=now&&find(x.id)).pop(),L=newest(),n=x?find(x.id):L[Math.floor(Date.UTC(now.getFullYear(),now.getMonth(),now.getDate())/864e5)%L.length];
  shown={day:today,id:n?n.id:''};return n}
const btn=(act,label,cls='btn',id='')=>`<button type="button" class="${cls}" data-nt="${act}"${id?` data-id="${esc(id)}"`:''}>${label}</button>`;
function paintToday(){if(!ready||!D())return;slot.hidden=D().cur()!==D().today();const n=notes.length?current():null;
  const h=`<section class="dy-card" aria-label="Short notes"><div class="hd"><h2>Short notes</h2>${n?btn('all',`All notes (${notes.length})`,'cv-link'):''}</div>${n?
    `<blockquote class="nt-q">${esc(n.text)}</blockquote>${from(n)?`<p class="note">${esc(from(n))}</p>`:''}<div class="acts">${notes.length>1?btn('next','Another note','btn ghost'):''}${opens(n)?btn('open','Open the page','cv-link',n.id):''}</div>`:
    `<p class="note">Save a few words worth remembering while you read. One of them waits for you here every day.</p><div class="acts">${btn('write','Write a note')}</div>`}</section>`;
  if(h===drawn)return;const a=document.activeElement,f=a&&slot.contains(a)&&a.dataset.nt;slot.innerHTML=drawn=h;
  if(f){const b=slot.querySelector(`[data-nt=${f}]`);if(b)b.focus({preventScroll:true})}}

/* ---------- the sheet ---------- */
const sheet=document.createElement('section');sheet.className='sheetp';sheet.id='noteSheet';sheet.setAttribute('aria-label','Short notes');sheet.innerHTML='<div class="grab"></div><div class="sbody"></div>';document.body.append(sheet);
const body=sheet.querySelector('.sbody');
/* F: what is being written. It stays when the sheet is closed by accident. at: the book and page it belongs to. */
const F={text:'',id:'',at:null,pick:null};let view='form',up='';
const open=v=>{view=v;paint();body.scrollTop=0;if(!sheet.classList.contains('on'))openSheet('noteSheet')};
const row=n=>`<li>${btn('edit',`<span class="nt-t">${esc(n.text)}</span>${from(n)?`<small>${esc(R.book&&n.bookId===R.book.id?'Page '+n.page:from(n))}</small>`:''}`,'',n.id)}</li>`;
const remRow=()=>{const q=D().noteRem();return `<button type="button" class="mi nt-rem" data-nt="rem"><span>Reminders at a random time<small>${q.on?`${q.per===1?'Once':q.per+' times'} a day, between ${q.from} and ${q.to}`:'Off'}</small></span><b>${q.on?'Change':'Turn on'}</b></button>`};
/* Whole sentences from the page, so nothing long has to be typed. */
const sentences=t=>t.split(/(?<=[.!?…]["”’')\]]?)\s+(?=["“‘'([]?[\p{Lu}\p{N}])/u).map(s=>s.trim()).filter(s=>s.length>=20&&s.length<=MAX).slice(0,60);
function paint(){
  if(view==='list'){body.innerHTML=`<div class="cv-h">Your short notes</div><div class="acts nt-new">${btn('write','Write a note')}</div>${remRow()}<ul class="nt-l">${newest().map(row).join('')}</ul>`;return}
  if(view==='saved'){body.innerHTML=`<div class="cv-h">Note saved</div><p class="cv-s">Paperlight can send you one of your notes as a notification, at a time you don't expect, so that you remember it. You can change the hours or switch it off at any time.</p>${btn('remon','Remind me of my notes','btn cv-go')}${btn('close','Not now','btn ghost')}`;return}
  const n=F.id?find(F.id):null,at=n||F.at,mine=!n&&R.book?newest().filter(x=>x.bookId===R.book.id):[],src=at?from(at):'';
  body.innerHTML=`<form id="ntForm"><div class="cv-h">${n?'Your note':'Short note'}</div>${src?`<p class="cv-s">${esc(src)}</p>`:''}
    <textarea class="ak-q" id="ntText" maxlength="${MAX}" aria-label="Your note" placeholder="What do you want to remember?">${esc(F.text)}</textarea><p class="hint" id="ntLeft"></p>
    ${!n&&R.book?F.pick?`<div class="lab">Tap a sentence to add it</div><div class="nt-s">${F.pick.length?F.pick.map((s,i)=>`<button type="button" data-nt="add" data-i="${i}">${esc(s)}</button>`).join(''):'<p class="note">No sentence on this page can be read as text.</p>'}</div>`:btn('pick','Use a sentence from this page','cv-link'):''}
    <button class="btn cv-go">Save note</button>
    ${n?`${opens(n)&&!(R.book&&R.page===n.page)?`<button type="button" class="mi" data-nt="open" data-id="${esc(n.id)}">Open page ${n.page}</button>`:''}<button type="button" class="mi red" data-nt="del">Delete note</button>`:''}</form>
    ${n||!notes.length?'':remRow()}${mine.length?`<div class="lab">Notes from this book</div><ul class="nt-l">${mine.map(row).join('')}</ul>`:''}`;
  count()}
function count(){$('#ntLeft').textContent=`${F.text.length} of ${MAX} letters`;body.querySelector('.cv-go').disabled=!F.text.trim()}
function write(){const at=R.book?{bookId:R.book.id,book:R.book.title,page:R.page}:null,now=JSON.stringify(at);
  /* A half-written note keeps the page it was started on, but not in another book. */
  if(F.id||!F.text.trim()||(F.at&&F.at.bookId)!==(at&&at.bookId)){if(F.id||(F.at&&F.at.bookId)!==(at&&at.bookId))F.text='';F.at=at}
  F.id='';F.pick=null;open('form')}
async function save(){const text=F.text.replace(/[^\S\n]+/g,' ').replace(/\n\s*\n+/g,'\n').trim().slice(0,MAX);if(!text)return;const old=F.id&&find(F.id);
  const n=old?{...old,text}:{id:'n'+Date.now().toString(36)+Math.random().toString(36).slice(2,6),text,bookId:'',book:'',page:0,...F.at,made:Date.now()};
  notes=[...notes.filter(x=>x.id!==n.id),n];if(!old)shown={day:keyOf(new Date()),id:n.id};F.text='';F.id='';F.pick=null;
  const kept=await DB.put('notes',n);changed();document.activeElement.blur();
  if(!old&&!D().noteRem().on&&!LS.get('noteAsked',false)){LS.set('noteAsked',true);open('saved')}
  else if(old&&up==='form'&&R.book)write();else if(R.book)closeSheets();else open('list');
  /* The sheet that asks about reminders says "Note saved" itself. */
  if(!kept||view!=='saved')toast(kept?'Note saved':'This browser is not keeping files, so your note lasts only until you close it.',kept?2000:4000)}
async function openPage(n){closeSheets();if(R.book&&R.book.id===n.bookId)closeChrome();else await window.PL.openBook(n.bookId);if(R.book&&R.book.id===n.bookId)window.PL.go(n.page)}
/* From an open note back to where it was opened. */
function leave(){F.id='';F.text='';if(up==='form'&&R.book)write();else if(notes.length)open('list');else closeSheets()}
const DO={
  write,all(){open('list')},close(){closeSheets()},
  next(){const L=newest();shown.id=L[(L.findIndex(n=>n.id===shown.id)+1)%L.length].id;paintToday()},
  edit(id){up=view;F.id=id;F.text=find(id).text;F.pick=null;open('form')},
  open(id){openPage(find(id))},
  rem(){D().open('notes')},remon(){D().noteRem(true)},
  async pick(){const page=F.at?F.at.page:R.page;let t='';try{t=(await window.PL.pageText(page)).plain}catch(e){}if(!R.book||F.id)return;F.pick=sentences(t);paint()},
  add(_,t){const s=F.pick[t.dataset.i],v=F.text.trim()?F.text.trim()+' '+s:s;if(v.length>MAX){toast('That sentence does not fit any more');return}F.text=v;F.pick=null;paint()},
  async del(){const n=find(F.id);if(!await ask('Delete this note?','Delete'))return;notes=notes.filter(x=>x!==n);await DB.del('notes',n.id);changed();leave()}
};
for(const el of [slot,sheet])el.addEventListener('click',e=>{const t=e.target.closest('[data-nt]');if(t&&ready)DO[t.dataset.nt](t.dataset.id,t)});
sheet.addEventListener('input',e=>{if(e.target.id==='ntText'){F.text=e.target.value;count()}});
sheet.addEventListener('submit',e=>{e.preventDefault();save()});
$('#noteBtn').onclick=()=>{if(ready&&R.pdf&&R.book)write()};
addEventListener('keydown',e=>{if(e.key==='Escape'&&!R.open&&sheet.classList.contains('on')&&$('#dlg').hidden)window.plBack()});
const back=window.plBack;
window.plBack=()=>{if($('#dlg').hidden&&sheet.classList.contains('on')&&view==='form'&&F.id){leave();return true}return back()};

const loaded=window.PL.ready.then(async()=>{notes=await DB.all('notes');ready=true;changed()});
window.PLNotes={loaded,ready:()=>ready,count:()=>notes.length,reminders,paintToday,
  /* A tapped notification: Today is open already. */
  show(id){if(!find(id))return;shown={day:keyOf(new Date()),id};paintToday();slot.scrollIntoView({block:'center'})}};
}
