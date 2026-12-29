/* Turns an EPUB from Project Gutenberg into a PDF on the phone, so a free book gets everything Paperlight does with PDFs.
   The browser lays each chapter out in columns of one page, and every word is then written to the PDF where it stands. */
{
const W=300,H=560,MX=20,MT=26,MB=24,PW=W+2*MX,PH=H+MT+MB,GAP=40,STEP=W+GAP;
const td=new TextDecoder(),te=new TextEncoder();
const pipe=async(bytes,s)=>new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(s)).arrayBuffer());

/* ---------- reading the EPUB (a zip file) ---------- */
function unzip(buf){const v=new DataView(buf),files=new Map();let e=buf.byteLength-22;while(e>=0&&v.getUint32(e,true)!==0x06054b50)e--;if(e<0)throw new Error('not a book file');
  let p=v.getUint32(e+16,true);for(let n=v.getUint16(e+10,true);n--;){if(v.getUint32(p,true)!==0x02014b50)throw new Error('damaged book file');
    const nl=v.getUint16(p+28,true),off=v.getUint32(p+42,true);files.set(td.decode(new Uint8Array(buf,p+46,nl)),{m:v.getUint16(p+10,true),size:v.getUint32(p+20,true),off});p+=46+nl+v.getUint16(p+30,true)+v.getUint16(p+32,true)}
  return async name=>{const f=files.get(name);if(!f)return null;const s=f.off+30+v.getUint16(f.off+26,true)+v.getUint16(f.off+28,true),b=new Uint8Array(buf,s,f.size);return f.m?pipe(b,new DecompressionStream('deflate-raw')):b.slice()}}
const xml=b=>new DOMParser().parseFromString(td.decode(b),'application/xml');
const tags=(d,n)=>[...d.getElementsByTagNameNS('*',n)];
const at=(base,href)=>{const u=new URL(href,'http://x/'+base);return u.host==='x'?[decodeURIComponent(u.pathname.slice(1)),decodeURIComponent(u.hash.slice(1))]:['','']};

/* ---------- only plain reading marks survive: no scripts, styles, links or outside addresses ---------- */
const KEEP=new Set('p div section article blockquote h1 h2 h3 h4 h5 h6 ul ol li dl dt dd table caption thead tbody tfoot tr td th br hr pre em i cite b strong sup sub small span a figure figcaption img center'.split(' '));
const DROP=new Set('script style head link meta iframe object embed svg math form input button select textarea audio video template noscript title'.split(' '));
function clean(from,to,doc,file,want){for(const n of from.childNodes){
    if(n.nodeType===3){to.append(n.data.replace(/\u00ad/g,''));continue}if(n.nodeType!==1)continue;
    const t=n.localName.toLowerCase(),cls=n.getAttribute('class')||'',id=n.getAttribute('id');
    if(DROP.has(t)||id==='pg-header'||id==='pg-footer'||id==='pg-machine-header'||/\b(page-?(num|no|number)s?|pgnum|pb|linenum|x-ebookmaker-drop)\b/i.test(cls))continue;
    let el=to;if(KEEP.has(t)){el=doc.createElement(t==='a'?'span':t);
      if(t==='img'){const [f]=at(file,n.getAttribute('src')||'');if(!f)continue;el.dataset.src=f;el.alt=n.getAttribute('alt')||'';const st=n.getAttribute('style')||'';for(const k of ['width','height','vertical-align']){const m=st.match(new RegExp('(?:^|[;\\s])'+k+'\\s*:\\s*(-?[\\d.]+(?:ex|em|px|%)|middle|baseline)'));if(m)el.style.setProperty(k,m[1])}for(const k of ['width','height'])if(!el.style[k]&&/^\d+$/.test(n.getAttribute(k)||''))el.setAttribute(k,n.getAttribute(k))}
      for(const k of ['colspan','rowspan'])if(/^\d{1,2}$/.test(n.getAttribute(k)||''))el.setAttribute(k,n.getAttribute(k));
      if(/\b(poem|poetry|stanza|verse)\b/i.test(cls))el.className='poem';else if(/\b(center|centre|centered|tdc|c)\b/i.test(cls)||t==='center')el.className='mid';
      to.append(el)}
    if(id&&want.has(file+'#'+id)){const m=doc.createElement('i');m.dataset.at=file+'#'+id;el===to?to.append(m):el.prepend(m)}
    clean(n,el,doc,file,want)}}
const CSS=`*{box-sizing:border-box;min-width:0}html,body{margin:0;height:${H}px;overflow:hidden}
#c{display:block;width:${W}px;height:${H}px;column-width:${W}px;column-gap:${GAP}px;column-fill:auto;font:12px/1.5 PL,serif;font-kerning:none;font-synthesis:none;font-variant-ligatures:none;text-align:justify;overflow-wrap:anywhere;hyphens:none;orphans:2;widows:2;color:#000}
i,em,cite,dfn{font-style:italic}b,strong,h1,h2,h3,h4,h5,h6,th,dt{font-weight:600}cite i,em i,i i,i em,em em{font-style:normal}
p{margin:0;text-indent:1.4em}h1,h2,h3,h4,h5,h6{margin:14px 0 8px;line-height:1.25;text-align:left;break-after:avoid;break-inside:avoid;font-size:12px}h1{font-size:21px}h2{font-size:18px}h3{font-size:15.5px}
:is(h1,h2,h3,h4,h5,h6,hr,blockquote,figure,table)+p,blockquote>p:first-child,td p,li p{text-indent:0}
blockquote{margin:9px 14px;font-size:11.5px}ul,ol{margin:6px 0;padding-left:20px;list-style:none}dd{margin:0 0 4px 16px}hr{border:0;height:14px;margin:0}
table{border-collapse:collapse;margin:8px 0;max-width:100%;font-size:10px;text-align:left}td,th{padding:1px 5px 1px 0;vertical-align:top}pre{white-space:pre-wrap;font:10px/1.45 PL;text-align:left}
p:has(.mj),.poem{text-align:left}.poem p,.mid{text-indent:0}.mid{text-align:center}sup,sub{font-size:.7em;line-height:0}figure{margin:10px 0;break-inside:avoid}figcaption,caption{font-size:10.5px;text-align:center}
img{max-width:100%;max-height:${H-40}px;object-fit:contain}.mj{display:inline-block;max-width:100%}i[data-at]{font-size:0}#c[hidden]{display:none}.new{break-before:column}`;

/* ---------- writing the PDF ---------- */
const hex=n=>n.toString(16).padStart(4,'0').toUpperCase(),num=n=>String(Math.round(n*100)/100);
const str=s=>'<FEFF'+[...Array(s.length)].map((_,i)=>hex(s.charCodeAt(i))).join('')+'>';
class Pdf{constructor(){this.parts=[];this.len=0;this.off=[];this.n=0;this.raw('%PDF-1.7\n%\u00e2\u00e3\n')}
  raw(x){const b=typeof x==='string'?te.encode(x):x;this.parts.push(b);this.len+=b.length}
  id(){return ++this.n}
  obj(id,body){this.off[id]=this.len;this.raw(`${id} 0 obj\n${body}\nendobj\n`);return id}
  stream(id,dict,b){this.off[id]=this.len;this.raw(`${id} 0 obj\n<<${dict}/Length ${b.length}>>\nstream\n`);this.raw(b);this.raw('\nendstream\nendobj\n');return id}
  async flate(id,dict,b){return this.stream(id,dict+'/Filter/FlateDecode',await pipe(typeof b==='string'?te.encode(b):b,new CompressionStream('deflate')))}
  end(root,info){const x=this.len;this.raw(`xref\n0 ${this.n+1}\n0000000000 65535 f \n`+Array.from({length:this.n},(_,i)=>String(this.off[i+1]).padStart(10,'0')+' 00000 n \n').join('')+`trailer\n<</Size ${this.n+1}/Root ${root} 0 R/Info ${info} 0 R>>\nstartxref\n${x}\n%%EOF`);return new Blob(this.parts).arrayBuffer()}}
let FONT;
async function fonts(base){return FONT=FONT||(async()=>{const get=async f=>{const r=await fetch(base+f);if(!r.ok)throw new Error('font');return r.arrayBuffer()};
  const info=JSON.parse(td.decode(await get('literata.json')));for(const k of 'rib')info[k].ttf=await get(`literata-${k}.ttf`);return info})().catch(e=>{FONT=null;throw e})}
async function addFont(pdf,k,f){const name='AAAAAA+Literata-'+{r:'Regular',i:'Italic',b:'SemiBold'}[k],file=pdf.id(),desc=pdf.id(),cid=pdf.id(),uni=pdf.id(),top=pdf.id();
  await pdf.flate(file,`/Length1 ${f.ttf.byteLength}`,new Uint8Array(f.ttf));
  pdf.obj(desc,`<</Type/FontDescriptor/FontName/${name}/Flags ${k==='i'?68:4}/FontBBox[${f.box.join(' ')}]/ItalicAngle ${k==='i'?-10:0}/Ascent ${f.asc}/Descent ${f.desc}/CapHeight 700/StemV ${k==='b'?120:80}/FontFile2 ${file} 0 R>>`);
  const G=new Map();for(const [c,[g,w]] of Object.entries(f.g))if(!G.has(g))G.set(g,[+c,w]);const gs=[...G].sort((a,b)=>a[0]-b[0]);
  pdf.obj(cid,`<</Type/Font/Subtype/CIDFontType2/BaseFont/${name}/CIDSystemInfo<</Registry(Adobe)/Ordering(Identity)/Supplement 0>>/FontDescriptor ${desc} 0 R/CIDToGIDMap/Identity/DW ${f.n}/W[${gs.map(([g,[,w]])=>`${g}[${w}]`).join('')}]>>`);
  let cm='/CIDInit /ProcSet findresource begin 12 dict begin begincmap /CMapName /X def /CMapType 2 def 1 begincodespacerange <0000> <FFFF> endcodespacerange\n';
  for(let i=0;i<gs.length;i+=100){const L=gs.slice(i,i+100);cm+=`${L.length} beginbfchar\n${L.map(([g,[c]])=>`<${hex(g)}> <${hex(c)}>`).join('\n')}\nendbfchar\n`}
  await pdf.flate(uni,'',cm+'endcmap end end');
  return pdf.obj(top,`<</Type/Font/Subtype/Type0/BaseFont/${name}/Encoding/Identity-H/DescendantFonts[${cid} 0 R]/ToUnicode ${uni} 0 R>>`)}
const FIX={'\u2011':'-','\u02bc':'’','\u2212':'–','\u2015':'—','\u2009':' ','\u200a':' ','\u202f':' '};
function glyphs(f,s){let out='',w=0;for(const ch of s){let g=f.g[ch.codePointAt(0)]||f.g[(FIX[ch]||ch.normalize('NFKD')).codePointAt(0)];if(!g)g=[0,f.n];out+=hex(g[0]);w+=g[1]}return[out,w]}

/* ---------- pictures ---------- */
function picture(im,vector,w,h){const k=vector?3:Math.min(1,900/im.naturalWidth,1200/im.naturalHeight,Math.max(1,w*3/im.naturalWidth)),c=document.createElement('canvas');
  c.width=Math.max(1,Math.round((vector?w:im.naturalWidth)*k));c.height=Math.max(1,Math.round((vector?h:im.naturalHeight)*k));const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(im,0,0,c.width,c.height);
  /* toDataURL, because toBlob waits for idle time and a maths book has thousands of formulas */
  const o={b:Uint8Array.from(atob(c.toDataURL('image/jpeg',.84).split(',')[1]),q=>q.charCodeAt(0)),w:c.width,h:c.height};c.width=c.height=0;return o}

/* Formulas are small MathJax drawings, thousands in one maths book. Writing their outlines straight into the PDF is quick and stays sharp. */
function outline(d){const T=d.match(/[a-zA-Z]|-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?/g)||[];let o='',i=0,c='',x=0,y=0,sx=0,sy=0,qx=0,qy=0,last='';const n=()=>+T[i++]||0;
  const cub=(a,b,e,f,g,h)=>{o+=`${num(a)} ${num(b)} ${num(e)} ${num(f)} ${num(g)} ${num(h)} c\n`;x=g;y=h},quad=(a,b,e,f)=>{qx=a;qy=b;cub(x+(a-x)*2/3,y+(b-y)*2/3,e+(a-e)*2/3,f+(b-f)*2/3,e,f)};
  while(i<T.length){if(/^[a-z]$/i.test(T[i]))c=T[i++];else if(!c)return o;const r=c!==c.toUpperCase(),X=r?x:0,Y=r?y:0,C=c.toUpperCase();
    if(C==='M'){x=X+n();y=Y+n();sx=x;sy=y;o+=`${num(x)} ${num(y)} m\n`;c=r?'l':'L'}else if(C==='Z'){o+='h\n';x=sx;y=sy;if(!/^[a-z]$/i.test(T[i]||'z'))return o}
    else if(C==='L'||C==='H'||C==='V'){if(C!=='V')x=X+n();if(C!=='H')y=Y+n();o+=`${num(x)} ${num(y)} l\n`}
    else if(C==='Q'){const a=X+n(),b=Y+n();quad(a,b,X+n(),Y+n())}else if(C==='T'){const a='QT'.includes(last)?2*x-qx:x,b='QT'.includes(last)?2*y-qy:y;quad(a,b,X+n(),Y+n())}
    else if(C==='C'||C==='S'){const a=C==='S'?('CS'.includes(last)?2*x-qx:x):X+n(),b=C==='S'?('CS'.includes(last)?2*y-qy:y):Y+n(),e=X+n(),f=Y+n();cub(a,b,e,f,X+n(),Y+n());qx=e;qy=f}else return o;last=C}
  return o}
function formula(bytes){const root=xml(bytes).documentElement,box=(root.getAttribute('viewBox')||'').split(/[\s,]+/).map(Number);if(box.length!==4||box.some(isNaN)||!box[2]||!box[3])return null;
  const defs=new Map(tags(root,'path').filter(p=>p.id).map(p=>[p.id,p.getAttribute('d')||'']));let out='',odd=false;
  const cm=t=>{let o='';for(const [,f,a] of (t||'').matchAll(/(\w+)\(([^)]*)\)/g)){const v=a.split(/[\s,]+/).filter(Boolean).map(Number);if(f==='translate')o+=`1 0 0 1 ${num(v[0])} ${num(v[1]||0)} cm\n`;else if(f==='scale')o+=`${v[0]} 0 0 ${v[1]===undefined?v[0]:v[1]} 0 0 cm\n`;else if(f==='matrix')o+=v.join(' ')+' cm\n';else odd=true}return o};
  const at=(e,k)=>parseFloat(e.getAttribute(k))||0;
  const walk=e=>{const t=e.localName;if(t==='defs')return;let o='';if(t==='path')o=outline(e.getAttribute('d')||'')+'f\n';else if(t==='use'){const d=defs.get((e.getAttribute('href')||e.getAttributeNS('http://www.w3.org/1999/xlink','href')||'').slice(1));if(d===undefined){odd=true;return}o=`1 0 0 1 ${at(e,'x')} ${at(e,'y')} cm\n${outline(d)}f\n`}
    else if(t==='rect')o=`${at(e,'x')} ${at(e,'y')} ${at(e,'width')} ${at(e,'height')} re f\n`;else if(!['g','svg','title'].includes(t)){odd=true;return}
    out+='q\n'+cm(e.getAttribute('transform'))+o;if(t==='g'||t==='svg')for(const c of e.children)walk(c);out+='Q\n'};
  walk(root);return odd?null:{box,out}}

/* ---------- the book ---------- */
const SKIP=/^\W*(table of )?(contents|illustrations|list of illustrations|the full project gutenberg license|transcriber.?s notes?)\W*$/i;
async function convert(buf,meta,{base='free/',progress=()=>{}}={}){
  const read=unzip(buf),box=xml(await read('META-INF/container.xml')||new Uint8Array()),opfPath=tags(box,'rootfile')[0]&&tags(box,'rootfile')[0].getAttribute('full-path'),opfB=opfPath&&await read(opfPath);if(!opfB)throw new Error('not a book file');
  const opf=xml(opfB),items=new Map();for(const i of tags(opf,'item'))items.set(i.getAttribute('id'),{f:at(opfPath,i.getAttribute('href'))[0],type:i.getAttribute('media-type')||'',nav:/\bnav\b/.test(i.getAttribute('properties')||'')});
  const types=new Map([...items.values()].map(i=>[i.f,i.type])),spine=tags(opf,'itemref').map(r=>items.get(r.getAttribute('idref'))).filter(i=>i&&/xhtml/.test(i.type)&&!i.nav&&!/wrap\d*\.xhtml$/.test(i.f));
  const toc=[],navI=[...items.values()].find(i=>i.nav),navB=navI&&await read(navI.f);
  if(navB){const walk=(ol,d,inList)=>{for(const li of [...ol.children].filter(x=>x.localName==='li')){const a=[...li.children].find(x=>x.localName==='a'),t=a?a.textContent.replace(/\s+/g,' ').trim():'';const skip=SKIP.test(t);
      if(t&&!skip){const [f,id]=at(navI.f,a.getAttribute('href')||'');toc.push({t:t.slice(0,140),d,inList,key:id?f+'#'+id:f})}for(const o of [...li.children].filter(x=>x.localName==='ol'))walk(o,skip?d:d+1,inList||skip)}};
    const nav=tags(xml(navB),'nav')[0],ol=nav&&tags(nav,'ol')[0];if(ol)walk(ol,0)}
  const want=new Set(toc.map(o=>o.key)),F=await fonts(base),pdf=new Pdf(),cat=pdf.id(),tree=pdf.id(),info=pdf.id(),pages=[],where=new Map(),pics=new Map(),fid={};
  for(const k of 'rib')fid[k]=await addFont(pdf,k,F[k]);
  const addPage=async(ops,imgs)=>{const c=await pdf.flate(pdf.id(),'',ops),p=pdf.id();pdf.obj(p,`<</Type/Page/Parent ${tree} 0 R/MediaBox[0 0 ${PW} ${PH}]/Resources<</Font<<${['r','i','b'].map(k=>`/${k} ${fid[k]} 0 R`).join('')}>>${imgs&&imgs.size?`/XObject<<${[...imgs].map(i=>`/I${i} ${i} 0 R`).join('')}>>`:''}>>/Contents ${c} 0 R>>`);pages.push(p)};
  /* the cover */
  {const words=(s,size,max,k='b')=>{const out=[];let l='';for(const w of s.split(' ')){const n=l?l+' '+w:w;if(l&&glyphs(F[k],n)[1]*size/1000>max){out.push(l);l=w}else l=n}if(l)out.push(l);return out};
    const col=meta.color||[.04,.33,.36],T=(s,k,size,y)=>`BT /${k} ${size} Tf 1 0 0 1 34 ${y} Tm <${glyphs(F[k],s)[0]}> Tj ET\n`;let size=meta.title.length>60?22:30,L=words(meta.title,size,PW-68).slice(0,8),y=PH-120;
    let o=`${col.join(' ')} rg 0 0 ${PW} ${PH} re f\n${col.map(c=>num(c*.72)).join(' ')} rg 0 0 14 ${PH} re f\n0.97 0.93 0.82 rg 34 ${PH-78} 46 4 re f\n`;
    for(const l of L){o+=T(l,'b',size,y);y-=size*1.2}y-=12;for(const l of words(meta.author||'',15,PW-68,'i').slice(0,3)){o+=T(l,'i',15,y);y-=20}if(meta.by)for(const l of words(meta.by,11,PW-68,'r').slice(0,2)){o+=T(l,'r',11,y-4);y-=15}
    let sy=34+13*((meta.source||[]).length-1);for(const l of meta.source||[]){o+=T(l,'r',9,sy);sy-=13}await addPage(o)}
  const fr=document.createElement('iframe');fr.setAttribute('sandbox','allow-same-origin');fr.setAttribute('aria-hidden','true');fr.tabIndex=-1;fr.style.cssText=`position:fixed;left:0;top:0;width:${W}px;height:${H}px;border:0;opacity:0;pointer-events:none;z-index:-1`;
  const loaded=new Promise(r=>fr.onload=r);fr.srcdoc='<!DOCTYPE html><html><body></body></html>';document.body.append(fr);
  try{await loaded;const doc=fr.contentDocument,win=fr.contentWindow;for(const [k,o] of [['r',{}],['i',{style:'italic'}],['b',{weight:'600'}]]){const ff=new win.FontFace('PL',F[k].ttf,o);await ff.load();doc.fonts.add(ff)}
    const st=doc.createElement('style');st.textContent=CSS;doc.head.append(st);
    /* Gutenberg cuts long chapters into several files; join those, so a page never ends in the middle of a sentence. */
    const groups=[];for(const s of spine){const b=await read(s.f);if(!b)continue;let d=new DOMParser().parseFromString(td.decode(b),'application/xhtml+xml');if(d.getElementsByTagName('parsererror').length)d=new DOMParser().parseFromString(td.decode(b),'text/html');
      const body=tags(d,'body')[0];if(!body)continue;const div=doc.createElement('div');if(want.has(s.f)){const m=doc.createElement('i');m.dataset.at=s.f;div.append(m)}clean(body,div,doc,s.f,want);
      if(!div.textContent.trim()&&!div.querySelector('img'))continue;const first=[...div.querySelectorAll('*')].find(e=>e.textContent.trim()||e.localName==='img');const head=div.querySelector('h1,h2,h3')&&first&&(first.matches('h1,h2,h3')||first.querySelector('h1,h2,h3'));
      if(head||!groups.length)groups.push([div]);else groups[groups.length-1].push(div)}
    if(!groups.length)throw new Error('empty book');
    for(const [gi,g] of groups.entries()){progress(gi/groups.length);const c=doc.createElement('div');c.id='c';c.append(...g);doc.body.replaceChildren(c);
      for(const m of c.querySelectorAll('i[data-at]')){const h=m.closest('h1,h2');if(h&&h!==c.querySelector('h1,h2,h3,p'))h.classList.add('new')}
      c.hidden=true;const urls=new Map(),loads=[];for(const im of c.querySelectorAll('img')){const f=im.dataset.src;if(!urls.has(f)){const b=await read(f),m=b&&/svg/.test(types.get(f))&&td.decode(b).includes('MJX-')&&formula(b);urls.set(f,m?{m}:b&&{u:URL.createObjectURL(new Blob([b],{type:types.get(f)||'image/jpeg'}))})}const s=urls.get(f);if(!s){im.remove();continue}if(s.m){const e=doc.createElement('span');e.className='mj';e.dataset.src=f;e.style.cssText=im.style.cssText;im.replaceWith(e);continue}
        loads.push(new Promise(r=>{im.onload=r;im.onerror=()=>{im.remove();r()};im.src=s.u}))}await Promise.all(loads);c.hidden=false;
      const P=[],pg=x=>{const i=Math.max(0,Math.floor((x+GAP/2)/STEP));while(P.length<=i)P.push({t:[],o:'',i:new Set()});return i};
      const rg=doc.createRange(),tw=doc.createTreeWalker(c,4),styles=new Map();let n,cnt=0;
      while(n=tw.nextNode()){if(!/\S/.test(n.data))continue;const el=n.parentElement;let s=styles.get(el);if(!s){const cs=win.getComputedStyle(el),size=parseFloat(cs.fontSize);s={k:cs.fontStyle==='italic'?'i':+cs.fontWeight>=600?'b':'r',size};styles.set(el,s)}if(!s.size)continue;const f=F[s.k];
        for(const m of n.data.matchAll(/\S+/g)){rg.setStart(n,m.index);rg.setEnd(n,m.index+m[0].length);const R=rg.getClientRects();if(!R.length)continue;let bits=[[m[0],R[0]]];
          if(R.length>1){bits=[];let a=m.index,last=null;for(let i=m.index;i<m.index+m[0].length;i++){rg.setStart(n,i);rg.setEnd(n,i+1);const q=rg.getBoundingClientRect();if(last&&(Math.abs(q.top-last.top)>2||q.left<last.left)){bits.push([n.data.slice(a,i),bits.r]);a=i;bits.r=q}else if(!last)bits.r=q;last=q}bits.push([n.data.slice(a,m.index+m[0].length),bits.r])}
          for(const [w,r] of bits){const i=pg(r.left),y=r.top+(r.height-(f.asc-f.desc)*s.size/1000)/2+f.asc*s.size/1000;P[i].t.push([s.k,s.size,r.left-i*STEP+MX,PH-MT-y,glyphs(f,w)[0]])}}
        if(++cnt%400===0)await new Promise(r=>setTimeout(r))}
      for(const im of c.querySelectorAll('img,.mj')){const r=im.getBoundingClientRect();if(r.width<1||r.height<1)continue;const f=im.dataset.src;let id=pics.get(f);const s=urls.get(f);
        if(s&&s.m){const [x,y,w,h]=s.m.box;if(!id){id=await pdf.flate(pdf.id(),`/Type/XObject/Subtype/Form/BBox[${x} ${y} ${x+w} ${y+h}]/Resources<<>>`,s.m.out);pics.set(f,id)}const i=pg(r.left),kx=Math.min(r.width/w,r.height/h),ky=kx;P[i].i.add(id);P[i].o+=`q ${kx.toFixed(6)} 0 0 ${(-ky).toFixed(6)} ${num(r.left-i*STEP+MX-x*kx)} ${num(PH-MT-r.top+y*ky)} cm /I${id} Do Q\n`;continue}
        if(!id){let p;try{p=picture(im,/svg/.test(types.get(f)),r.width,r.height)}catch(e){continue}id=pdf.stream(pdf.id(),`/Type/XObject/Subtype/Image/Width ${p.w}/Height ${p.h}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode`,p.b);pics.set(f,id)}
        const i=pg(r.left);P[i].i.add(id);P[i].o+=`q ${num(r.width)} 0 0 ${num(r.height)} ${num(r.left-i*STEP+MX)} ${num(PH-MT-r.bottom)} cm /I${id} Do Q\n`}
      for(const s of urls.values())if(s&&s.u)URL.revokeObjectURL(s.u);
      /* a page can be left empty in front of a heading */
      const start=pages.length,kept=[];let k=0;for(const p of P){kept.push(k);if(p.t.length||p.i.size)k++}for(const m of c.querySelectorAll('i[data-at]')){const h=m.parentElement===c||!m.parentElement.getClientRects().length?m:m.parentElement.matches('h1,h2,h3,h4,h5,h6,p')?m.parentElement:m,r=h.getClientRects()[0]||h.getBoundingClientRect(),i=Math.max(0,Math.floor((r.left+GAP/2)/STEP));where.set(m.dataset.at,start+(i<kept.length?kept[i]:k))}
      for(const p of P)if(p.t.length||p.i.size){let o=p.o+'BT\n',k='';for(const t of p.t){const key=`/${t[0]} ${num(t[1])} Tf`;if(key!==k){o+=key+'\n';k=key}o+=`1 0 0 1 ${num(t[2])} ${num(t[3])} Tm<${t[4]}>Tj\n`}await addPage(o+'ET',p.i)}
      await new Promise(r=>setTimeout(r))}
  }finally{fr.remove()}
  /* contents: nested as in the book, without entries that lead nowhere */
  /* entries below "Contents" are either the printed list itself, crowded on a page or two, or, when a book's headings are nested oddly, the real chapters */
  const L=toc.filter(o=>o.inList&&where.has(o.key)).map(o=>where.get(o.key)),printed=L.length<3||L.length>(Math.max(...L)-Math.min(...L)+1)*1.5;
  const O=toc.filter(o=>where.has(o.key)&&!(o.inList&&printed)&&where.get(o.key)<pages.length).map(o=>({...o,p:where.get(o.key),id:0,kids:[]}));let ol='';
  if(O.length){const root={d:-1,id:pdf.id(),kids:[]},stack=[root];for(const o of O){o.id=pdf.id();while(stack[stack.length-1].d>=o.d)stack.pop();o.up=stack[stack.length-1];o.up.kids.push(o);stack.push(o)}
    const count=x=>x.kids.reduce((n,k)=>n+1+count(k),0),ends=x=>x.kids.length?`/First ${x.kids[0].id} 0 R/Last ${x.kids[x.kids.length-1].id} 0 R/Count ${count(x)}`:'';
    pdf.obj(root.id,`<</Type/Outlines${ends(root)}>>`);for(const o of O){const s=o.up.kids,i=s.indexOf(o);pdf.obj(o.id,`<</Title ${str(o.t)}/Parent ${o.up.id} 0 R${i?`/Prev ${s[i-1].id} 0 R`:''}${s[i+1]?`/Next ${s[i+1].id} 0 R`:''}/Dest[${pages[o.p]} 0 R/XYZ null null null]${ends(o)}>>`)}ol=`/Outlines ${root.id} 0 R`}
  pdf.obj(tree,`<</Type/Pages/Count ${pages.length}/Kids[${pages.map(p=>p+' 0 R').join(' ')}]>>`);pdf.obj(cat,`<</Type/Catalog/Pages ${tree} 0 R${ol}>>`);
  pdf.obj(info,`<</Title ${str(meta.title)}/Author ${str(meta.author||'')}/Producer(Paperlight)>>`);progress(1);
  return{data:await pdf.end(cat,info),pages:pages.length,chapters:O.length}}
window.PLEpub={convert};
}
