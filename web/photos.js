/* Paperlight photos: photographed pages of a paper book become a book in the library.
   The phone reads the words itself (PLNative.readPhoto). Nothing here uses AI or the internet.
   Each book is saved as an ordinary PDF, the page pictures with their words as an invisible layer, so reading, search, stories and Ask need nothing special. */
{
const {$,esc,clamp,toast,ask,NAT,DB,R,LS}=window.PL,PL=window.PL;
const READS=!!(NAT&&NAT.readPhoto);
const LOOK=2800,KEEP=1700; /* longest side in pixels: for reading the words, and for the picture that is kept */

/* ---------- reading the words on the phone ---------- */
const waiting=new Map();let calls=0;
window.plPhotoText=(id,json)=>{const f=waiting.get(id);if(f){waiting.delete(id);f(json)}};
/* Lines as {t,x,y,w,h,a} in pixels of the picture; a is the slope in degrees. */
function wordsOf(c){return new Promise((res,rej)=>{const id='p'+(++calls),t=setTimeout(()=>{waiting.delete(id);rej(new Error('timeout'))},90000);
  waiting.set(id,j=>{clearTimeout(t);try{const r=typeof j==='string'?JSON.parse(j):j;if(r.error)throw new Error(r.error);res(r.lines.filter(l=>l.t&&l.t.trim()&&l.w>0&&l.h>0))}catch(e){rej(e)}});
  try{NAT.readPhoto(id,c.toDataURL('image/jpeg',.9).split(',')[1])}catch(e){clearTimeout(t);waiting.delete(id);rej(e)}})}

const canvas=(w,h)=>{const c=document.createElement('canvas');c.width=Math.max(1,Math.round(w));c.height=Math.max(1,Math.round(h));const x=c.getContext('2d',{alpha:false});x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.imageSmoothingQuality='high';return[c,x]};
async function load(file){let b;try{b=await createImageBitmap(file,{imageOrientation:'from-image'})}catch(e){throw new Error('format')}
  const k=Math.min(1,LOOK/Math.max(b.width,b.height)),[c,x]=canvas(b.width*k,b.height*k);x.drawImage(b,0,0,c.width,c.height);b.close();return c}
function turned(c,deg){const side=Math.abs(deg)===90,[o,x]=canvas(side?c.height:c.width,side?c.width:c.height);x.translate(o.width/2,o.height/2);x.rotate(deg*Math.PI/180);x.drawImage(c,-c.width/2,-c.height/2);return o}
function part(c,x0,w){const[o,x]=canvas(w,c.height);x.drawImage(c,x0,0,w,c.height,0,0,w,c.height);return o}
const jpeg=(c,side,q)=>new Promise((res,rej)=>{const k=Math.min(1,side/Math.max(c.width,c.height)),[o,x]=canvas(c.width*k,c.height*k);x.drawImage(c,0,0,o.width,o.height);o.toBlob(async b=>b?res({buf:await b.arrayBuffer(),w:o.width,h:o.height}):rej(new Error('memory')),'image/jpeg',q)});

/* ---------- from loose lines to the lines of a printed page ---------- */
const mid=(a,p=.5)=>{const s=[...a].sort((x,y)=>x-y);return s[Math.min(s.length-1,Math.floor(s.length*p))]};
/* An open book in one photo: the place between its two pages, or 0. */
function gutter(L,W,H){if(W<H*1.05||L.length<8)return 0;let best=0,wide=0,from=null;
  const free=x=>L.reduce((n,l)=>n+(l.x<x&&l.x+l.w>x),0)<=L.length*.04;
  for(let i=0;i<=80;i++){const x=W*(.3+i*.005),f=i<80&&free(x);if(f&&from===null)from=x;if(!f&&from!==null){if(x-from>wide){wide=x-from;best=(from+x)/2}from=null}}
  if(wide<mid(L.map(l=>l.h))*.8)return 0;
  const left=L.filter(l=>l.x+l.w/2<best).length;return Math.min(left,L.length-left)>=4?best:0}
/* Two pieces of one printed line. The phone sometimes reads the words where they meet twice. */
function joined(a,b){if(!a)return b;const A=a.split(' '),B=b.split(' '),same=(x,y)=>x.toLowerCase().replace(/[^\p{L}\p{N}]/gu,'')===y.toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
  for(let n=Math.min(4,A.length,B.length);n>0;n--)if(B.slice(0,n).every((w,i)=>same(w,A[A.length-n+i])))return[...A,...B.slice(n)].join(' ');return a+' '+b}
/* Puts lines in reading order, levels a crooked photo, straightens the margins, and drops what is not the page's text.
   Returns [x,y,w,h,text] as shares of the page; y is the bottom of the line. */
function tidyLines(L,W,H){if(!L.length)return[];
  const long=L.filter(l=>l.t.length>12),tan=Math.tan((long.length?mid(long.map(l=>l.a||0)):0)*Math.PI/180);
  let P=L.map(l=>{const h=Math.max(l.h*.45,l.h-l.w*Math.abs(Math.tan((l.a||0)*Math.PI/180)));return{t:l.t.replace(/\s+/g,' ').trim(),x:l.x,r:l.x+l.w,h,c:l.y+l.h/2-(l.x+l.w/2-W/2)*tan}});
  const m=mid(P.map(p=>p.h));
  /* A strip of the neighbouring page at the edge of the photo */
  const body=P.filter(p=>p.r-p.x>W*.3);if(body.length>5){const a=mid(body.map(p=>p.x),.1),z=mid(body.map(p=>p.r),.9);P=P.filter(p=>p.r>a-m&&p.x<z+m)}
  P.sort((a,b)=>a.c-b.c);const rows=[];
  for(const p of P){const q=rows.slice(-3).find(q=>Math.abs(q.c-p.c)<Math.min(q.h,p.h)*.5&&q.parts.every(o=>Math.min(o.r,p.r)-Math.max(o.x,p.x)<Math.min(o.r-o.x,p.r-p.x)*.35));
    if(q){q.parts.push(p);q.c=(q.c*(q.parts.length-1)+p.c)/q.parts.length;q.h=Math.max(q.h,p.h)}else rows.push({c:p.c,h:p.h,parts:[p]})}
  rows.sort((a,b)=>a.c-b.c);
  for(const q of rows){q.parts.sort((a,b)=>a.x-b.x);q.t=q.parts.reduce((t,p)=>joined(t,p.t),'');q.x=q.parts[0].x;q.r=Math.max(...q.parts.map(p=>p.r))}
  /* Page number and running title */
  const pitch=rows.length>4?mid(rows.slice(1).map((q,i)=>q.c-rows[i].c)):m*1.5;
  const furniture=(q,near)=>q&&near&&Math.abs(near.c-q.c)>pitch*1.35&&(/^[\s\-–—]*(\d{1,4}|[ivxlc]{1,7})[\s\-–—]*$/i.test(q.t)||(q.t.length<60&&q.h<m*1.15&&(/^\d{1,4}\s+\D|\D\s+\d{2,4}$/.test(q.t)||(/\s\d$/.test(q.t)&&q.t===q.t.toUpperCase()))&&!/^(chapter|law|part|section|rule|lesson|habit|book|step|day)\b/i.test(q.t)));
  if(furniture(rows[0],rows[1]))rows.shift();if(furniture(rows[rows.length-1],rows[rows.length-2]))rows.pop();
  if(!rows.length)return[];
  /* Pages bend, so each margin is judged by the lines around it. */
  const near=(i,k,p)=>mid(rows.slice(Math.max(0,i-5),i+6).map(q=>q[k]),p),X=mid(rows.map(q=>q.x)),Z=mid(rows.map(q=>q.r),.8),letter=mid(rows.map(q=>(q.r-q.x)/q.t.length));
  return rows.map((q,i)=>{const dx=q.x-near(i,'x',.4),dr=near(i,'r',.7)-q.r,x=dx<m*.9?X:X+dx,r=dr<m*2?Z:Z-dr;
    /* On a bent page a long line looks tall, so a heading must have wide letters too. */
    const big=Math.min(q.h/m,(q.r-q.x)/q.t.length/letter),h=big>1.25?m*big:m;
    return[clamp(x/W,0,1),clamp((q.c+m/2)/H,0,1),clamp((Math.max(r,x+m)-x)/W,.01,1),h/H,q.t.slice(0,400)]})}
const count=lines=>lines.reduce((n,l)=>n+l[4].split(' ').length,0);

/* One photo becomes one page, or two when it shows an open book. */
async function pagesOf(file){let c=await load(file),L=[];
  if(READS){L=await wordsOf(c);const long=L.filter(l=>l.t.length>5),a=long.length?mid(long.map(l=>l.a||0)):0;
    if(Math.abs(a)>45){c=turned(c,Math.abs(a)>135?180:a>0?-90:90);L=await wordsOf(c)}}
  const g=gutter(L,c.width,c.height),out=[];
  for(const[x0,w]of g?[[0,g],[g,c.width-g]]:[[0,c.width]]){const mine=L.filter(l=>l.x+l.w/2>=x0&&l.x+l.w/2<x0+w).map(l=>({...l,x:l.x-x0})),p=g?part(c,Math.round(x0),Math.round(w)):c,lines=tidyLines(mine,p.width,p.height);
    const[t]=canvas(150,150*p.height/p.width);t.getContext('2d').drawImage(p,0,0,t.width,t.height);
    out.push({...await jpeg(p,KEEP,.74),lines,words:count(lines),thumb:t.toDataURL('image/jpeg',.7)})}
  return out}

/* ---------- the PDF ---------- */
const hex=s=>{let h='';for(let i=0;i<s.length;i++)h+=s.charCodeAt(i).toString(16).padStart(4,'0');return h.toUpperCase()};
const str16=s=>`<FEFF${hex(s)}>`,n2=v=>String(Math.round(v*1000)/1000);
/* Letters stand for themselves, and every letter is half as wide as it is tall. */
const TOUNI=(()=>{const L=[];for(let i=0;i<256;i++){const b=i.toString(16).padStart(2,'0').toUpperCase();L.push(`<${b}00> <${b}FF> <${b}00>`)}let s='/CIDInit /ProcSet findresource begin\n12 dict begin\nbegincmap\n/CMapName /PL def\n/CMapType 2 def\n1 begincodespacerange\n<0000> <FFFF>\nendcodespacerange\n';for(let i=0;i<256;i+=100){const k=L.slice(i,i+100);s+=`${k.length} beginbfrange\n${k.join('\n')}\nendbfrange\n`}return s+'endcmap\nend\nend'})();
/* chapters: [{title, pages:[{buf,w,h,lines}]}]. Returns the file and, for adding to it later, where each picture is. */
function makePdf(title,author,chapters){const enc=new TextEncoder(),parts=[],at=[];let size=0;
  const put=x=>{const b=typeof x==='string'?enc.encode(x):x;parts.push(b);size+=b.length},obj=(n,body)=>{at[n]=size;put(`${n} 0 obj\n${body}\nendobj\n`)};
  const stream=(n,dict,data)=>{const b=typeof data==='string'?enc.encode(data):data;at[n]=size;put(`${n} 0 obj\n<<${dict}/Length ${b.length}>>\nstream\n`);const from=size;put(b);put('\nendstream\nendobj\n');return from};
  const W=420,pages=chapters.flatMap(c=>c.pages),page=i=>8+i*3,mark=i=>8+pages.length*3+i,book=[];
  put('%PDF-1.5\n%\u00e9\u00e9\n');
  obj(1,`<</Type/Catalog/Pages 2 0 R/Outlines 3 0 R>>`);
  obj(2,`<</Type/Pages/Count ${pages.length}/Kids[${pages.map((_,i)=>page(i)+' 0 R').join(' ')}]>>`);
  obj(3,`<</Type/Outlines/Count ${chapters.length}/First ${mark(0)} 0 R/Last ${mark(chapters.length-1)} 0 R>>`);
  obj(4,`<</Type/Font/Subtype/Type0/BaseFont/PLWords/Encoding/Identity-H/DescendantFonts[5 0 R]/ToUnicode 6 0 R>>`);
  obj(5,`<</Type/Font/Subtype/CIDFontType2/BaseFont/PLWords/CIDSystemInfo<</Registry(Adobe)/Ordering(Identity)/Supplement 0>>/DW 500/FontDescriptor<</Type/FontDescriptor/FontName/PLWords/Flags 4/FontBBox[0 -200 500 800]/ItalicAngle 0/Ascent 800/Descent -200/CapHeight 700/StemV 80>>>>`);
  stream(6,'',TOUNI);
  obj(7,`<</Title ${str16(title)}${author?`/Author ${str16(author)}`:''}/Producer(Paperlight photos)>>`);
  let i=0;chapters.forEach((c,k)=>{const first=i,kept=[];
    for(const p of c.pages){const n=page(i++),H=W*p.h/p.w;
      const words=p.lines.map(([x,y,w,h,t])=>{const s=h*H;return `BT 3 Tr /F ${n2(s)} Tf ${n2(w*W/(t.length*.5*s)*100)} Tz ${n2(x*W)} ${n2(H-y*H)} Td <${hex(t)}> Tj ET`}).join('\n');
      obj(n,`<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${W} ${n2(H)}]/Resources<</Font<</F 4 0 R>>/XObject<</I ${n+2} 0 R>>>>/Contents ${n+1} 0 R>>`);
      stream(n+1,'',`q ${W} 0 0 ${n2(H)} 0 0 cm /I Do Q\n${words}`);
      const from=stream(n+2,`/Type/XObject/Subtype/Image/Width ${p.w}/Height ${p.h}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode`,new Uint8Array(p.buf));
      kept.push({at:from,len:p.buf.byteLength,w:p.w,h:p.h,lines:p.lines})}
    book.push({title:c.title,start:first+1,pages:kept});
    obj(mark(k),`<</Title ${str16(c.title)}/Parent 3 0 R/Dest[${page(first)} 0 R/Fit]${k?`/Prev ${mark(k-1)} 0 R`:''}${k<chapters.length-1?`/Next ${mark(k+1)} 0 R`:''}>>`)});
  const xref=size;put(`xref\n0 ${at.length}\n0000000000 65535 f \n`+at.slice(1).map(o=>String(o).padStart(10,'0')+' 00000 n \n').join('')+`trailer\n<</Size ${at.length}/Root 1 0 R/Info 7 0 R>>\nstartxref\n${xref}\n%%EOF\n`);
  const out=new Uint8Array(size);let o=0;for(const p of parts){out.set(p,o);o+=p.length}return{data:out.buffer,chapters:book}}
const unpack=f=>f.photo.map(c=>({title:c.title,pages:c.pages.map(p=>({buf:f.data.slice(p.at,p.at+p.len),w:p.w,h:p.h,lines:p.lines}))}));

/* ---------- the photos being collected ----------
   Each page is stored at once, because Android may close Paperlight while the camera is open. */
const D=Object.assign({book:'',title:'',author:'',chapter:'',ids:[]},LS.get('photoDraft',{}));
const keepD=()=>LS.set('photoDraft',D);
const key=id=>'photo-draft-'+id;
let pages=null,queue=[],busy=false,done=null,saving=false; /* pages: [{id,thumb,words}] */
async function restore(){if(pages)return;pages=[];for(const id of D.ids){const p=await DB.get('files',key(id));if(p)pages.push({id,thumb:p.thumb,words:p.words})}D.ids=pages.map(p=>p.id);keepD()}
const setOrder=()=>{D.ids=pages.map(p=>p.id);keepD()};
const byName=new Intl.Collator('en',{numeric:true});
async function addPhotos(list){const files=[...list].filter(f=>/^image\//.test(f.type)||/\.(jpe?g|png|webp|heic|heif)$/i.test(f.name));if(!files.length){toast('Choose photos of the pages');return}
  await restore();if(files.length>1)files.sort((a,b)=>byName.compare(a.name,b.name));queue.push(...files);paint();if(busy)return;busy=true;let bad=0,why='';
  while(queue.length){const f=queue[0];try{for(const p of await pagesOf(f)){const id=Date.now().toString(36)+Math.random().toString(36).slice(2,7);await DB.put('files',{id:key(id),...p});pages.push({id,thumb:p.thumb,words:p.words});setOrder()}}
    catch(e){console.warn(e);bad++;why=e.message==='format'?'Paperlight cannot open this kind of picture. Set your camera to save photos as JPEG.':'The words could not be read. Try that photo again.'}
    queue.shift();paint()}
  busy=false;paint();if(bad)toast(`${bad===1?'One photo was':bad+' photos were'} not added. ${why}`,6000);else if(!sheet.classList.contains('on'))toast('Your photos are ready to save. Tap Add to continue.',4000)}
async function clearDraft(keepBook){for(const id of D.ids)await DB.del('files',key(id));pages=[];Object.assign(D,{ids:[],chapter:'',...(keepBook?{}:{book:'',title:'',author:''})});keepD()}

async function save(){if(busy||saving||!pages||!pages.length)return;const old=D.book&&PL.books().find(b=>b.id===D.book),title=D.title.trim();
  if(!old&&!title){toast('Give the book a title');const i=$('#phTitle');if(i)i.focus();return}
  saving=true;paint();
  try{let chapters=[];if(old){const f=await DB.get('files',old.id);if(!f||!f.photo)throw new Error('lost');chapters=unpack(f)}
    const mine=[];for(const p of pages){const r=await DB.get('files',key(p.id));if(!r)throw new Error('lost');mine.push(r)}
    const name=D.chapter.trim()||`Chapter ${chapters.length+1}`;chapters.push({title:name,pages:mine});
    const b=old||{id:'b'+Date.now().toString(36)+Math.random().toString(36).slice(2,7),title,author:D.author.trim(),added:Date.now(),opened:0,page:1,frac:0,finished:false,cover:'',bookmarks:[],subject:'',photos:true};
    const pdf=makePdf(b.title,b.author,chapters),last=pdf.chapters[pdf.chapters.length-1];
    const kept=await DB.put('files',{id:b.id,data:pdf.data,photo:pdf.chapters});
    if(!kept&&DB.ok){DB.mem.files.delete(b.id);throw new Error('full')}
    Object.assign(b,{name:b.id+'.photos.pdf',size:pdf.data.byteLength,pages:chapters.reduce((n,c)=>n+c.pages.length,0),finished:false,chapters:chapters.length,lastChapter:name});
    if(!old)PL.books().push(b);await DB.put('books',b);
    done={id:b.id,title:b.title,name,start:last.start,pages:mine.length,words:mine.reduce((n,p)=>n+p.words,0)};
    await clearDraft();try{navigator.storage&&navigator.storage.persist&&navigator.storage.persist()}catch(e){}
    PL.renderLibrary();if(!kept)toast('This browser is not keeping files, so the book lasts until you close it.',4000)
  }catch(e){console.error(e);toast(e.message==='full'?'There is not enough free space on this phone. Your photos are still here.':'The chapter could not be saved. Your photos are still here.',5000)}
  saving=false;paint()}

/* Taking back the last chapter, for example when its photos came out badly. */
async function dropLast(id){const b=PL.books().find(x=>x.id===id),f=b&&await DB.get('files',id);if(!f||!f.photo||f.photo.length<2)return;
  const c=f.photo[f.photo.length-1];if(!await ask(`Remove the chapter "${c.title}" from ${b.title}? Its photos, stories and questions will be deleted.`))return;
  const chapters=unpack(f).slice(0,-1),pdf=makePdf(b.title,b.author,chapters);if(!await DB.put('files',{id,data:pdf.data,photo:pdf.chapters})&&DB.ok){DB.mem.files.delete(id);toast('The chapter could not be removed.');return}
  Object.assign(b,{size:pdf.data.byteLength,pages:c.start-1,page:Math.min(b.page||1,c.start-1),bookmarks:(b.bookmarks||[]).filter(x=>x.page<c.start),chapters:chapters.length,lastChapter:chapters[chapters.length-1].title});await DB.put('books',b);
  if(window.PLStories)await window.PLStories.forget(id,c.start);if(window.PLAsk)await window.PLAsk.forget(id,c.start);PL.renderLibrary();toast('Chapter removed')}

/* ---------- the sheet ---------- */
const sheet=document.createElement('section');sheet.className='sheetp';sheet.id='photoSheet';sheet.setAttribute('aria-label','Photos of a paper book');sheet.innerHTML='<div class="grab"></div><div class="sbody"></div><input type="file" id="phPick" accept="image/*" multiple hidden><input type="file" id="phCam" accept="image/*" capture="environment" hidden>';document.body.append(sheet);
const body=sheet.querySelector('.sbody');
const plural=(n,w)=>`${n.toLocaleString()} ${w}${n===1?'':'s'}`;
async function open(bookId){done=null;await restore();if(bookId!==undefined)D.book=bookId;if(D.book&&!PL.books().some(b=>b.id===D.book))D.book='';keepD();PL.openSheet('photoSheet');paint(true);body.scrollTop=0}
function paint(all){if(!sheet.classList.contains('on')||!pages)return;
  if(done){const d=done;body.innerHTML=`<div class="cv-h">${esc(d.name)} is ready</div><p class="cv-s">${plural(d.pages,'page')}${READS?`, about ${plural(d.words,'word')}`:''}, saved in ${esc(d.title)}.</p>
    ${READS&&d.words>=120?`<button class="btn ph-w" data-ph="text">Read it as text</button><button class="btn ghost ph-w" data-ph="pages">See the photographed pages</button><button class="btn ghost ph-w" data-ph="story">Convert to story</button><p class="hint">You see the price before a story is made.</p>`:'<button class="btn ph-w" data-ph="pages">Read the pages</button>'}
    <button class="cv-link" data-ph="next">Add the next chapter</button>`;return}
  const mine=PL.books().filter(b=>b.photos),cur=mine.find(b=>b.id===D.book);
  if(all||!$('#phChapter'))body.innerHTML=`<div class="cv-h">Photos of a paper book</div><p class="cv-s">Photograph the pages of one chapter. ${READS?'Your phone reads the words itself, without AI.':'The words on the pages are read only in the Paperlight app for Android.'}</p>
    ${mine.length?`<div class="lab">Book</div><div class="chips">${mine.map(b=>`<button class="chip" data-ph="book" data-id="${esc(b.id)}" aria-pressed="${b===cur}">${esc(b.title)}</button>`).join('')}<button class="chip" data-ph="book" data-id="" aria-pressed="${!cur}">New book</button></div>`:''}
    ${cur?'':`<input class="fld" id="phTitle" data-d="title" maxlength="120" autocomplete="off" placeholder="Title of the book" aria-label="Title of the book" value="${esc(D.title)}"><input class="fld" data-d="author" maxlength="80" autocomplete="off" placeholder="Author, if you like" aria-label="Author" value="${esc(D.author)}">`}
    <input class="fld" id="phChapter" data-d="chapter" maxlength="120" autocomplete="off" placeholder="Name of the chapter" aria-label="Name of the chapter" value="${esc(D.chapter)}">
    <div class="ak-go"><button class="btn" data-ph="camera">Take a photo</button><button class="btn ghost" data-ph="pick">Choose photos</button></div>
    <div id="phPages"></div>`;
  const el=$('#phPages'),few=READS?pages.filter(p=>p.words<20).length:0,top=el.querySelector('.ph-grid');
  el.innerHTML=(pages.length||queue.length?`<ol class="ph-grid">${pages.map((p,i)=>`<li${READS&&p.words<20?' class="few"':''}><img src="${esc(p.thumb)}" alt="Page ${i+1}"><span class="ph-n">${i+1}</span><button class="ph-x" data-ph="del" data-i="${i}" aria-label="Remove page ${i+1}">✕</button><small>${READS?(p.words<20?'Few words found':plural(p.words,'word')):''}</small><span class="ph-mv"><button data-ph="move" data-i="${i}" data-by="-1" aria-label="Move page ${i+1} earlier"${i?'':' disabled'}>←</button><button data-ph="move" data-i="${i}" data-by="1" aria-label="Move page ${i+1} later"${i<pages.length-1?'':' disabled'}>→</button></span></li>`).join('')}${queue.map((_,i)=>`<li class="wait"><div>${i?'Waiting':READS?'Reading…':'Adding…'}</div></li>`).join('')}</ol>`
      :`<p class="hint">Hold the book flat in good light, with the whole page in the photo. A photo of an open book is split into its two pages.</p>`)+
    (few?`<p class="ak-n">${few===1?'One page has':few+' pages have'} few words. If it is a page of text, remove it and take a sharper photo.</p>`:'')+
    (pages.length?`<button class="btn ph-w" data-ph="save"${busy||saving?' disabled':''}>${saving?'Saving…':busy?`Reading, ${plural(queue.length,'photo')} left`:`Save ${plural(pages.length,'page')}`}</button><button class="cv-link" data-ph="clear">Discard these photos</button>`:'')}
/* Opens the new chapter; how: 'text', 'pages' or 'story' */
async function read(how){const d=done;done=null;PL.closeSheets();if(how!=='story')PL.setMode(how==='text'?'text':'page');await PL.openBook(d.id);if(!R.book||R.book.id!==d.id)return;await PL.go(d.start);
  if(how==='story'){for(let i=0;i<40&&!R.outline.length;i++)await new Promise(r=>setTimeout(r,75));if(R.book&&R.book.id===d.id&&R.page===d.start)$('#stBtn').click()}}

sheet.addEventListener('input',e=>{const k=e.target.dataset.d;if(k){D[k]=e.target.value;keepD()}});
for(const i of ['#phPick','#phCam'])$(i).onchange=e=>{const f=[...e.target.files];e.target.value='';if(f.length)addPhotos(f)};
document.addEventListener('click',async e=>{const t=e.target.closest('[data-ph]');if(!t)return;const d=t.dataset,i=Number(d.i);
  if(d.ph==='open')open('');else if(d.ph==='add')open(d.id);else if(d.ph==='cut'){PL.closeSheets();dropLast(d.id)}
  else if(d.ph==='book'){D.book=d.id;keepD();paint(true)}
  else if(d.ph==='camera')$('#phCam').click();else if(d.ph==='pick')$('#phPick').click();
  else if(d.ph==='move'){const j=i+Number(d.by);[pages[i],pages[j]]=[pages[j],pages[i]];setOrder();paint();const b=sheet.querySelector(`[data-ph=move][data-i="${j}"][data-by="${d.by}"]`);if(b)b.focus()}
  else if(d.ph==='del'){const[p]=pages.splice(i,1);setOrder();paint();await DB.del('files',key(p.id))}
  else if(d.ph==='clear'){if(!busy&&await ask(`Discard ${plural(pages.length,'photographed page')}?`,'Discard')){await clearDraft(true);paint(true)}else if(busy)toast('Wait until the photos are read')}
  else if(d.ph==='save')save();
  else if(d.ph==='next'){D.book=done.id;done=null;keepD();paint(true)}
  else if(done)read(d.ph)});

/* Rows for a photographed book's menu */
window.PLPhotos={menu:b=>b.photos?`<button class="mi" data-ph="add" data-id="${esc(b.id)}">Add photos of the next chapter</button>${b.chapters>1?`<button class="mi" data-ph="cut" data-id="${esc(b.id)}">Remove the last chapter: ${esc(b.lastChapter)}</button>`:''}`:'',
  _:{tidyLines,gutter,makePdf}};
}
