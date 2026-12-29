/* The garden's flowers, drawn as layered cut paper. Each picture is 60 x 80 with its stem standing at the bottom middle. */
{
const petal=(w,h)=>`M0 0C${-w} ${-h*.3} ${-w} ${-h} 0 ${-h}C${w} ${-h} ${w} ${-h*.3} 0 0z`;
const pointed=(w,h)=>`M0 0C${-w} ${-h*.35} ${-w*.9} ${-h*.7} 0 ${-h}C${w*.9} ${-h*.7} ${w} ${-h*.35} 0 0z`;
const ring=(n,d,fill,turn=0,x=30,y=24)=>Array.from({length:n},(_,i)=>`<path d="${d}" fill="${fill}" transform="translate(${x} ${y}) rotate(${(i*360/n+turn).toFixed(1)})"/>`).join('');
const dot=(r,fill,x=30,y=24)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
const G='#3f8f4f',D='#2c6e3c';
const stem=(y=24,c=G)=>`<path d="M30 78C29 60 31 ${y+24} 30 ${y}" fill="none" stroke="${c}" stroke-width="3" stroke-linecap="round"/>`;
const leaf=(x,y,turn,h=20,w=7,c=D)=>`<path d="${pointed(w,h)}" fill="${c}" transform="translate(${x} ${y}) rotate(${turn})"/>`;
const leaves=leaf(30,68,-58)+leaf(30,62,55,18,6,G);
const DRAW={
  /* earned */
  cornflower:()=>stem()+leaf(30,70,-40,24,3.5)+leaf(30,64,38,22,3.5,G)+ring(9,'M0 0L-6 -15L-3 -14L0 -19L3 -14L6 -15z','#2f5fd0')+ring(9,'M0 0L-4 -11L0 -13L4 -11z','#5b8cf0',20)+dot(4.500,'#3a2a86'),
  marigold:()=>stem()+leaves+ring(12,petal(7,18),'#e07a10')+ring(10,petal(6,14),'#f59a1c',15)+ring(8,petal(5,9.500),'#ffb93a')+dot(3.500,'#e07a10'),
  daisy:()=>stem()+leaves+ring(13,petal(4,19),'#dfe3ee')+ring(13,petal(3.500,17),'#ffffff',14)+dot(6.500,'#f2b51d')+dot(4,'#ffd04f',29,23),
  moonflower:()=>stem()+leaf(30,66,-70,20,10)+leaf(30,58,66,17,9,G)+ring(5,petal(15,21),'#b9a5ea')+ring(5,petal(11,17),'#dccffa')+ring(5,pointed(3,15),'#fff')+dot(3,'#f6dc7a'),
  zinnia:()=>stem()+leaves+ring(11,petal(6,19),'#c42a6d')+ring(10,petal(5.500,14),'#e6508f',16)+ring(7,petal(4,9),'#f98ab6')+dot(4,'#f7c948'),
  poppy:()=>stem()+leaf(30,70,-48,22,5)+leaf(30,66,46,18,5,G)+ring(4,petal(16,20),'#c8261f',45)+ring(4,petal(12,17),'#ea4a3a')+dot(5.500,'#2b2030')+dot(2.300,'#8fae5a'),
  /* bought */
  tulip:()=>stem(30)+leaf(29,76,-20,40,6)+leaf(31,76,22,34,6,G)+`<path d="M16 14C13 30 20 38 30 38S47 30 44 14L37 21 30 9 23 21z" fill="#d93a68"/><path d="M23 21L30 9 37 21C38 31 34 38 30 38S22 31 23 21z" fill="#f56f92"/>`,
  lavender:()=>[[18,-13],[42,13],[30,0]].map(([x,t],j)=>`<g transform="rotate(${t} 30 78)"><path d="M30 78V20" stroke="${G}" stroke-width="2.500"/>${[0,1,2,3,4,5].map(i=>`<ellipse cx="26" cy="${36-i*5}" rx="${4.500-i*.35}" ry="3.600" fill="#7a55c7"/><ellipse cx="34" cy="${35-i*5}" rx="${4.500-i*.35}" ry="3.600" fill="#9a78e2"/>`).join('')}<ellipse cx="30" cy="5" rx="3" ry="4.500" fill="#b79bf0"/></g>`).join('')+leaf(30,78,-34,24,3)+leaf(30,78,34,24,3),
  hibiscus:()=>stem()+leaf(30,66,-62,22,10)+leaf(30,60,60,19,9,G)+ring(5,petal(15,23),'#d8304a')+ring(5,petal(10,18),'#f2596b')+dot(5,'#8e1530')+`<path d="M30 24Q37 17 42 8" fill="none" stroke="#ffd9a8" stroke-width="2.500" stroke-linecap="round"/>`+dot(2.400,'#ffc933',42,7)+dot(1.800,'#ffc933',38.500,8)+dot(1.800,'#ffc933',43,11),
  sunflower:()=>stem()+leaf(30,66,-60,24,10)+leaf(30,58,58,22,9,G)+ring(15,pointed(5,24),'#e9a10c')+ring(15,pointed(4.500,21),'#ffc928',12)+dot(10,'#5a3214')+dot(6.500,'#7c4a20'),
  rose:()=>stem()+leaf(30,64,-60,18,8)+leaf(30,56,60,17,7,G)+ring(5,petal(15,19),'#a8142f')+ring(5,petal(12,15),'#cc2340',36)+dot(9.500,'#e23c55')+`<path d="M30 24m-6 1a6 6 0 1 1 6 6a4 4 0 1 1 3-6.500" fill="none" stroke="#a8142f" stroke-width="2.200" stroke-linecap="round"/>`,
  lily:()=>stem()+leaf(30,74,-32,30,5)+leaf(30,68,34,28,5,G)+ring(3,pointed(10,25),'#f3a9c4',60)+ring(3,pointed(10,25),'#fff0f5')+ring(6,'M-.7 0L-.7 -13L.7 -13L.7 0z','#c8553d',30)+dot(3,'#cfe08a'),
  strelitzia:()=>`<path d="M30 78C30 60 27 48 24 36" fill="none" stroke="${G}" stroke-width="3.500"/>`+leaf(30,78,-30,40,7)+leaf(31,78,34,44,7,G)+ring(1,pointed(5,28),'#f07d12',-8,28,36)+ring(1,pointed(5,28),'#ff9e2c',18,28,36)+ring(1,pointed(5,25),'#f07d12',42,28,36)+ring(1,pointed(3,24),'#2b49c4',62,28,36)+`<path d="M8 30C18 28 34 32 40 38C30 42 18 38 8 30z" fill="#2f7d5b"/><path d="M8 30C18 29 32 32 40 38" fill="none" stroke="#d8465a" stroke-width="1.600"/>`,
  lotus:()=>`<ellipse cx="30" cy="68" rx="27" ry="9" fill="#5fb7c9"/><ellipse cx="30" cy="66" rx="20" ry="6" fill="${D}"/><path d="M30 66L48 61L50 66z" fill="#5fb7c9"/>`+[[-68,24],[68,24],[-42,30],[42,30]].map(([t,h])=>leaf(30,64,t,h,9,'#e27aa6')).join('')+[[-22,34],[22,34]].map(([t,h])=>leaf(30,64,t,h,9,'#f3a3c3')).join('')+leaf(30,64,0,37,9,'#ffd3e2')+dot(3,'#f5c542',30,61)
};
/* One hidden copy of every flower; each place that shows one points to it. */
const box=document.createElement('div');box.hidden=true;box.innerHTML=`<svg>${Object.entries(DRAW).map(([k,f])=>`<symbol id="fl-${k}" viewBox="0 0 60 80">${f()}</symbol>`).join('')}<symbol id="fl-seed" viewBox="0 0 60 80">${`<path d="M30 78V58" stroke="${G}" stroke-width="3.500" stroke-linecap="round"/>`+leaf(30,62,-48,20,7)+leaf(30,62,48,20,7,G)}</symbol></svg>`;document.body.append(box);
window.Flowers={names:Object.keys(DRAW),svg:k=>`<svg class="fl" viewBox="0 0 60 80" aria-hidden="true"><use href="#fl-${k}"/></svg>`};
}
