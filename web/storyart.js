/* Paperlight story art: draws a scene as layers of cut paper with a light behind them.
   The AI only names what is in a scene (place, light, people, things). Everything visible is drawn here,
   so a scene costs a few dozen words of AI output instead of an image. read() turns the AI's one-line picture into a scene. */
{
/* Each light is a ramp from the lit back of the box to the front sheet: glow, sky, three paper tones, front, and the lit accent. */
const LIGHTS={
  dawn:['#fff1d6','#ffd3b0','#f0a08c','#c26a7c','#7a4468','#3a2547','#ffe08a'],
  day:['#fdfbe8','#cfe9e4','#93c9c6','#5597a3','#2f6480','#17364f','#ffd45c'],
  dusk:['#ffe0a6','#f79d74','#d7646c','#93436e','#56305f','#2a1c41','#ffcf6b'],
  night:['#dfe9ff','#8fa6dc','#5a70b4','#3a4a8c','#252f66','#131a40','#ffe9a3'],
  ember:['#fff0c2','#ffb65c','#e9752f','#b0402a','#6f2428','#331522','#fff3b0'],
  sea:['#eafaf1','#a9e0d6','#5fb8bd','#2f8799','#1c5a75','#0d2f49','#ffc978'],
  forest:['#f7f7d0','#cfe0a0','#8fb878','#558a5f','#2c5c4c','#123532','#ffd86b'],
  storm:['#eef0f2','#b9c3cf','#8593a8','#58667f','#364059','#1a2035','#ffe36e']};
const W=400,H=560,GROUND=452;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function rng(seed){let h=2166136261;for(const c of String(seed))h=Math.imul(h^c.charCodeAt(0),16777619);return()=>{h=Math.imul(h^(h>>>15),2246822507);h=Math.imul(h^(h>>>13),3266489909);h^=h>>>16;return(h>>>0)/4294967296}}

/* ---------- small drawing helpers ---------- */
const p=(d,f)=>`<path d="${d}" fill="${f}"/>`;
const l=(d,c,w=6)=>`<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const c=(x,y,r,f)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${f}"/>`;
const e=(x,y,a,b,f)=>`<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="${f}"/>`;
const r=(x,y,w,h,q,f)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${q}" fill="${f}"/>`;
const at=(x,y,s,body,cls='',flip=1)=>`<g transform="translate(${x} ${y}) scale(${s*flip} ${s})"><g${cls?` class="${cls}"`:''}>${body}</g></g>`;
const star=(x,y,R,f,n=5,q=.45)=>{let d='';for(let i=0;i<n*2;i++){const a=Math.PI*i/n-Math.PI/2,k=i%2?R*q:R;d+=(i?'L':'M')+(x+Math.cos(a)*k).toFixed(1)+','+(y+Math.sin(a)*k).toFixed(1)}return p(d+'Z',f)};
const ring=(x,y,R,w,f)=>`<circle cx="${x}" cy="${y}" r="${R}" fill="none" stroke="${f}" stroke-width="${w}"/>`;

/* ---------- things. Each stands on y=0, about 100 tall. a: paper, b: detail, k: lit ---------- */
const flame=(x,y,s,k,b)=>`<g transform="translate(${x} ${y}) scale(${s})"><g class="flick">${p('M0,0 C-16,-4 -17,-22 -7,-32 C-6,-24 -1,-24 0,-46 C12,-34 20,-18 12,-6 C9,-1 5,0 0,0Z',k)}${p('M0,-2 C-7,-5 -7,-13 0,-22 C7,-13 7,-5 0,-2Z',b)}</g></g>`;
const THINGS={
  crown:(a,b)=>p('M-38,-22 L-46,-68 L-22,-45 L0,-78 L22,-45 L46,-68 L38,-22Z',a)+r(-38,-18,76,13,3,a)+c(-46,-70,6,a)+c(0,-81,7,a)+c(46,-70,6,a)+c(0,-34,5,b)+c(-20,-32,3.5,b)+c(20,-32,3.5,b),
  throne:(a,b)=>p('M-34,0 V-84 Q-34,-100 -20,-100 L0,-116 L20,-100 Q34,-100 34,-84 V0 H24 V-14 H-24 V0Z',a)+r(-22,-86,44,40,8,b)+r(-40,-42,80,11,4,a)+c(0,-104,4,b),
  sword:(a,b)=>p('M0,0 L-6,-10 V-70 H6 V-10Z',a)+r(-20,-76,40,7,3,a)+r(-3.5,-94,7,20,3,a)+c(0,-97,6,a)+l('M0,-10 V-66',b,1.6),
  shield:(a,b)=>p('M0,0 C-34,-18 -40,-44 -38,-88 Q-16,-84 0,-98 Q16,-84 38,-88 C40,-44 34,-18 0,0Z',a)+p('M0,-12 C-24,-28 -29,-48 -28,-76 Q-12,-74 0,-84Z',b),
  spear:(a)=>r(-2.5,-128,5,128,2,a)+p('M0,-158 L-9,-130 L0,-122 L9,-130Z',a),
  scroll:(a,b)=>r(-30,-84,60,72,2,a)+r(-38,-92,76,14,7,a)+r(-38,-16,76,14,7,a)+l('M-18,-64 H18 M-18,-52 H18 M-18,-40 H8',b,4),
  book:(a,b)=>p('M0,-14 C-14,-26 -34,-26 -50,-20 V-76 C-34,-82 -14,-82 0,-70 C14,-82 34,-82 50,-76 V-20 C34,-26 14,-26 0,-14Z',a)+l('M0,-66 V-20 M-38,-62 Q-24,-66 -12,-60 M-38,-48 Q-24,-52 -12,-46 M38,-62 Q24,-66 12,-60 M38,-48 Q24,-52 12,-46',b,3),
  letter:(a,b,k)=>r(-42,-66,84,56,3,a)+l('M-40,-64 L0,-34 L40,-64',b,3)+c(0,-34,8,k),
  key:(a,b)=>`<path fill-rule="evenodd" fill="${a}" d="M0,-100 a22,22 0 1 0 .1,0Z M0,-90 a12,12 0 1 1 -.1,0Z"/>`+r(-5,-58,10,58,2,a)+r(4,-22,18,8,2,a)+r(4,-8,14,8,2,a),
  lock:(a,b)=>l('M-20,-52 V-72 A20,20 0 0 1 20,-72 V-52',a,9)+r(-34,-54,68,54,8,a)+c(0,-32,7,b)+p('M-4,-30 H4 L6,-14 H-6Z',b),
  chain:(a)=>[0,1,2,3].map(i=>`<rect x="${i%2?-6:-12}" y="${-28-i*22}" width="${i%2?12:24}" height="30" rx="${i%2?6:12}" fill="none" stroke="${a}" stroke-width="6"/>`).join(''),
  mask:(a,b)=>p('M-42,-82 Q0,-98 42,-82 C44,-40 26,-10 0,-4 C-26,-10 -44,-40 -42,-82Z',a)+p('M-30,-62 Q-18,-74 -7,-60 Q-18,-52 -30,-62Z M30,-62 Q18,-74 7,-60 Q18,-52 30,-62Z M-16,-32 Q0,-20 16,-32 Q0,-26 -16,-32Z',b),
  mirror:(a,b)=>e(0,-68,28,36,a)+e(0,-68,20,28,b)+r(-5,-34,10,34,4,a)+l('M-8,-80 L4,-92',a,3),
  candle:(a,b,k)=>r(-11,-58,22,58,3,a)+r(-22,-6,44,6,3,a)+l('M0,-58 V-66',b,2)+flame(0,-62,.9,k,b),
  lamp:(a,b,k)=>l('M-14,-80 A14,14 0 0 1 14,-80',a,4)+p('M-20,-70 H20 L14,-82 H-14Z',a)+r(-24,-10,48,10,3,a)+r(-20,-68,40,58,4,k)+l('M-20,-68 V-10 M20,-68 V-10 M0,-68 V-10',a,4)+flame(0,-18,.7,'#fff8dc',k),
  coins:(a,b)=>[[-22,0,3],[20,0,5],[0,8,2]].map(([x,y,n])=>Array.from({length:n},(_,i)=>e(x,y-8-i*10,20,7,a)+e(x,y-10-i*10,15,4.4,b)).join('')).join(''),
  chest:(a,b,k)=>r(-46,-42,92,42,4,a)+p('M-46,-46 C-46,-82 46,-82 46,-46Z',a)+l('M-46,-44 H46',k,4)+r(-8,-50,16,18,3,b),
  scales:(a,b)=>r(-4,-96,8,92,2,a)+r(-22,-6,44,6,3,a)+`<g class="tilt">${l('M-42,-84 H42',a,5)}${l('M-42,-84 L-56,-44 M-42,-84 L-28,-44 M42,-84 L28,-44 M42,-84 L56,-44',a,2)}${p('M-60,-46 H-24 Q-42,-26 -60,-46Z M24,-46 H60 Q42,-26 24,-46Z',a)}</g>`+c(0,-98,6,a),
  clock:(a,b)=>c(0,-50,44,a)+c(0,-50,35,b)+l('M0,-50 V-74',a,5)+`<g class="turn" style="transform-origin:0 -50px">${l('M0,-50 L20,-42',a,4)}</g>`+c(0,-50,4,a),
  hourglass:(a,b,k)=>r(-30,-100,60,9,3,a)+r(-30,-9,60,9,3,a)+p('M-24,-91 H24 C24,-66 6,-60 5,-50 C6,-40 24,-34 24,-9 H-24 C-24,-34 -6,-40 -5,-50 C-6,-60 -24,-66 -24,-91Z',b)+p('M-15,-74 H15 L3,-54 H-3Z M-20,-9 Q0,-36 20,-9Z',k)+l('M0,-52 V-22',k,2),
  compass:(a,b,k)=>c(0,-50,44,a)+c(0,-50,34,b)+`<g class="sway" style="transform-origin:0 -50px">${p('M0,-80 L8,-50 L0,-20 L-8,-50Z',a)}${p('M0,-80 L8,-50 H-8Z',k)}</g>`,
  map:(a,b,k)=>p('M-48,-76 L-16,-86 L16,-74 L48,-84 V-12 L16,-2 L-16,-14 L-48,-4Z',a)+l('M-16,-84 V-16 M16,-72 V-4',b,2)+`<path d="M-34,-24 Q-20,-52 0,-40 T32,-56" fill="none" stroke="${b}" stroke-width="3" stroke-dasharray="5 6"/>`+c(32,-58,5,k),
  ladder:(a)=>l('M-16,0 L-10,-130 M16,0 L10,-130 M-15,-20 H15 M-14,-42 H14 M-13,-64 H13 M-12,-86 H12 M-11,-108 H11',a,5),
  door:(a,b,k)=>p('M-34,0 V-78 A34,34 0 0 1 34,-78 V0Z',a)+p('M-24,0 V-76 A24,24 0 0 1 24,-76 V0Z',b)+p('M-24,0 V-76 A24,24 0 0 1 -4,-99 L-4,8Z',a)+c(-10,-42,3,k),
  bridge:(a)=>`<path fill-rule="evenodd" fill="${a}" d="M-90,0 V-46 Q0,-74 90,-46 V0 H70 A22,24 0 0 0 26,0 H22 A22,28 0 0 0 -22,0 H-26 A22,24 0 0 0 -70,0Z"/>`,
  ship:(a,b,k)=>p('M-56,-24 H56 L42,0 H-40Z',a)+r(-3,-112,6,90,2,a)+p('M6,-106 Q46,-76 38,-34 H6Z',b)+p('M-6,-98 Q-36,-68 -34,-34 H-6Z',b)+p('M3,-112 L26,-120 L3,-128Z',k),
  bird:(a)=>`<g class="flap">${p('M-46,-54 Q-24,-84 0,-52 Q24,-84 46,-54 Q22,-62 6,-40 Q0,-30 -6,-40 Q-22,-62 -46,-54Z',a)}</g>`,
  snake:(a,b)=>l('M-46,-6 C-20,-6 -26,-30 0,-28 C26,-26 16,-52 -4,-52 C-24,-52 -22,-80 4,-82',a,11)+e(10,-83,13,8,a)+c(14,-86,2,b)+l('M22,-82 L32,-80',a,2),
  fish:(a,b)=>`<g class="sway">${p('M-36,-40 Q-6,-72 30,-40 Q-6,-8 -36,-40Z M24,-40 L48,-60 V-20Z',a)}${c(-20,-44,3.5,b)}</g>`,
  butterfly:(a,b)=>`<g class="flap">${p('M0,-50 C-14,-92 -52,-84 -42,-56 C-52,-34 -18,-16 0,-44 C18,-16 52,-34 42,-56 C52,-84 14,-92 0,-50Z',a)}${c(-26,-62,6,b)}${c(26,-62,6,b)}</g>`+l('M0,-30 V-60',b,4),
  web:(a)=>{let s='';for(let i=0;i<8;i++){const t=i*Math.PI/4;s+=`M0,-50 L${(Math.cos(t)*52).toFixed(1)},${(-50+Math.sin(t)*52).toFixed(1)} `}for(const q of [16,30,44]){for(let i=0;i<=8;i++){const t=i*Math.PI/4;s+=(i?`Q${(Math.cos(t-.39)*q*.8).toFixed(1)},${(-50+Math.sin(t-.39)*q*.8).toFixed(1)} `:'M')+`${(Math.cos(t)*q).toFixed(1)},${(-50+Math.sin(t)*q).toFixed(1)} `}}return l(s,a,2.4)},
  cage:(a)=>l('M-34,-4 V-60 A34,36 0 0 1 34,-60 V-4Z M-17,-4 V-88 M0,-4 V-96 M17,-4 V-88 M-34,-44 H34',a,4)+ring(0,-104,6,4,a),
  tree:(a,b)=>p('M-7,0 L-5,-50 L-22,-66 L-18,-70 L-3,-60 V-80 H4 V-56 L20,-70 L24,-66 L6,-46 L8,0Z',a)+`<g class="sway" style="transform-origin:0 -60px">${c(-24,-84,24,a)}${c(22,-88,26,a)}${c(0,-108,28,a)}${c(-10,-104,4,b)}${c(20,-92,4,b)}${c(-26,-80,4,b)}</g>`,
  flower:(a,b,k)=>l('M0,0 Q-6,-30 0,-56',a,4)+p('M0,-22 Q-26,-24 -28,-42 Q-6,-42 0,-22Z M0,-14 Q22,-16 26,-32 Q6,-34 0,-14Z',a)+`<g class="sway" style="transform-origin:0 -50px">${[0,60,120,180,240,300].map(t=>`<ellipse cx="0" cy="-84" rx="9" ry="16" fill="${k}" transform="rotate(${t} 0 -68)"/>`).join('')}${c(0,-68,9,a)}</g>`,
  seedling:(a,b,k)=>p('M-34,0 Q0,-20 34,0Z',a)+l('M0,-8 V-46',k,5)+p('M0,-40 C-28,-40 -32,-62 -30,-70 C-8,-70 0,-56 0,-40Z M0,-46 C24,-48 28,-68 26,-78 C6,-76 0,-62 0,-46Z',k),
  fire:(a,b,k)=>l('M-28,-4 L24,-16 M28,-4 L-24,-16',a,9)+flame(0,-12,1.9,k,'#fff8dc'),
  sun:(a,b,k)=>`<g class="turn" style="transform-origin:0 -50px">${star(0,-50,48,k,12,.74)}</g>`+c(0,-50,26,b),
  moon:(a,b,k)=>p('M12,-94 A44,44 0 1 0 38,-28 A36,36 0 1 1 12,-94Z',k),
  star:(a,b,k)=>star(0,-50,44,k),
  cloud:(a)=>`<g class="drift">${p('M-46,-24 A20,20 0 0 1 -34,-60 A28,28 0 0 1 16,-70 A22,22 0 0 1 44,-24Z',a)}</g>`,
  lightning:(a,b,k)=>`<g class="pulse">${p('M10,-110 L-26,-48 H-4 L-14,0 L28,-66 H6Z',k)}</g>`,
  castle:(a,b)=>p('M-50,0 V-74 H-42 V-66 H-34 V-74 H-26 V-52 H-16 V-108 H-8 V-100 H0 V-108 H8 V-100 H16 V-108 H16 V-52 H26 V-74 H34 V-66 H42 V-74 H50 V0Z',a)+p('M-10,0 V-22 A10,10 0 0 1 10,-22 V0Z M-4,-72 h8 v14 h-8Z M-42,-46 h7 v12 h-7Z M35,-46 h7 v12 h-7Z',b)+p('M0,-108 V-132 L18,-126 L2,-120 V-108Z',a),
  house:(a,b,k)=>p('M-42,0 V-46 L-52,-46 L0,-94 L52,-46 H42 V0Z',a)+r(-8,-30,17,30,2,b)+r(-32,-38,15,15,2,k)+r(18,-38,15,15,2,k),
  tent:(a,b)=>p('M0,-86 L-54,0 H54Z',a)+p('M0,-70 L-14,0 H14Z',b)+l('M0,-86 V-100',a,3),
  flag:(a,b,k)=>r(-34,-124,6,124,2,a)+`<g class="sway" style="transform-origin:-30px -100px">${p('M-28,-122 Q-6,-134 14,-120 T46,-120 V-78 Q26,-68 8,-80 T-28,-80Z',k)}</g>`,
  wheel:(a)=>`<g class="turn" style="transform-origin:0 -46px">${ring(0,-46,40,9,a)}${l('M0,-86 V-6 M-40,-46 H40 M-28,-74 L28,-18 M28,-74 L-28,-18',a,5)}</g>`+c(0,-46,9,a),
  gear:(a,b)=>`<g class="turn" style="transform-origin:0 -48px">${Array.from({length:8},(_,i)=>`<rect x="-9" y="-98" width="18" height="24" rx="3" fill="${a}" transform="rotate(${i*45} 0 -48)"/>`).join('')}${c(0,-48,36,a)}${c(0,-48,14,b)}</g>`,
  telescope:(a,b)=>`<g transform="rotate(-28 0 -62)">${r(-46,-74,46,18,3,a)}${r(-2,-79,48,28,4,a)}${r(42,-82,8,34,3,b)}</g>`+l('M0,-54 L-26,0 M0,-54 L26,0 M0,-54 V0',a,5),
  microscope:(a,b)=>r(-34,-8,68,8,3,a)+l('M10,-8 C44,-20 40,-66 8,-72',a,9)+`<g transform="rotate(-20 0 -60)">${r(-9,-104,18,58,4,a)}${r(-6,-46,12,12,2,b)}</g>`+r(-28,-26,42,6,2,a),
  flask:(a,b,k)=>p('M-10,-98 H10 V-62 L40,-10 Q42,0 32,0 H-32 Q-42,0 -40,-10 L-10,-62Z',a)+p('M-20,-36 H20 L33,-12 Q34,-7 29,-7 H-29 Q-34,-7 -33,-12Z',k)+r(-14,-102,28,7,3,a)+`<g class="rise">${c(-6,-20,4,b)}${c(8,-28,3,b)}${c(2,-46,3,k)}</g>`,
  atom:(a,b,k)=>`<g class="turn slow" style="transform-origin:0 -50px">${[0,60,120].map(t=>`<ellipse cx="0" cy="-50" rx="48" ry="17" fill="none" stroke="${a}" stroke-width="3.5" transform="rotate(${t} 0 -50)"/>`).join('')}${c(48,-50,5,a)}${c(-24,-91.5,5,a)}${c(-24,-8.5,5,a)}</g>`+c(0,-50,11,k),
  magnet:(a,b,k)=>`<path d="M-26,-6 V-54 A26,26 0 0 1 26,-54 V-6" fill="none" stroke="${a}" stroke-width="18"/>`+r(-35,-20,18,16,0,k)+r(17,-20,18,16,0,k),
  planet:(a,b,k)=>c(0,-50,30,a)+`<path d="M-29,-42 Q0,-30 29,-42 M-26,-62 Q0,-52 26,-62" stroke="${b}" stroke-width="3" fill="none"/>`+`<path d="M-28,-62 C-70,-44 -40,-28 6,-38 C52,-48 66,-72 28,-64" fill="none" stroke="${k}" stroke-width="5" stroke-linecap="round"/>`,
  wave:(a,b)=>p('M-56,0 C-54,-46 -20,-74 14,-64 C34,-58 38,-38 22,-32 C24,-44 8,-46 2,-32 C-6,-12 24,-2 56,0Z',a)+l('M-40,-6 C-36,-34 -16,-52 6,-52',b,3),
  brain:(a,b)=>p('M-4,-12 C-22,-6 -34,-18 -32,-30 C-48,-38 -46,-60 -32,-64 C-32,-82 -10,-90 0,-78 C10,-90 32,-82 32,-64 C46,-60 48,-38 32,-30 C34,-18 22,-6 4,-12Z',a)+l('M0,-76 V-16 M-30,-60 Q-16,-62 -16,-48 M-30,-32 Q-16,-36 -14,-24 M30,-60 Q16,-62 16,-48 M30,-32 Q16,-36 14,-24',b,3),
  eye:(a,b,k)=>p('M-54,-50 Q0,-100 54,-50 Q0,0 -54,-50Z',a)+c(0,-50,20,k)+c(0,-50,9,a),
  heart:(a,b,k)=>`<g class="pulse" style="transform-origin:0 -46px">${p('M0,-6 C-60,-46 -44,-92 -18,-88 C-6,-86 0,-74 0,-68 C0,-74 6,-86 18,-88 C44,-92 60,-46 0,-6Z',k)}</g>`,
  hand:(a)=>p('M-24,0 V-34 L-38,-54 Q-40,-62 -32,-60 L-20,-46 V-88 Q-15,-96 -10,-88 V-56 V-98 Q-4,-106 1,-98 V-56 V-94 Q7,-102 12,-94 V-54 V-80 Q18,-88 23,-80 V-30 Q22,-12 18,0Z',a),
  question:(a,b,k)=>l('M-20,-72 C-20,-104 26,-100 22,-70 C20,-54 0,-54 0,-34',k,13)+c(0,-10,8,k),
  arrow:(a,b,k)=>p('M-10,0 V-56 H-30 L0,-100 L30,-56 H10 V0Z',k),
  chess:(a,b)=>r(-28,-10,56,10,3,a)+p('M-22,-12 Q-10,-30 -12,-46 L-26,-42 Q-32,-52 -20,-62 Q-14,-88 8,-96 L8,-86 Q30,-70 20,-12Z',a)+c(-4,-72,3,b),
  table:(a)=>r(-60,-46,120,9,3,a)+l('M-48,-40 V0 M48,-40 V0',a,8),
  cup:(a,b)=>p('M-24,-84 H24 C24,-54 14,-44 4,-40 V-10 H20 V0 H-20 V-10 H-4 V-40 C-14,-44 -24,-54 -24,-84Z',a)+l('M-24,-76 C-42,-76 -36,-54 -20,-54 M24,-76 C42,-76 36,-54 20,-54',a,4)+e(0,-83,18,3,b),
  bell:(a,b)=>`<g class="tilt" style="transform-origin:0 -96px">${p('M-34,-18 C-24,-30 -26,-52 -22,-66 C-18,-86 18,-86 22,-66 C26,-52 24,-30 34,-18Z',a)}${c(0,-12,8,a)}${c(0,-88,6,a)}</g>`,
  bulb:(a,b,k)=>`<g class="pulse" style="transform-origin:0 -64px">${c(0,-66,30,k)}</g>`+l('M-8,-44 L-6,-64 L0,-58 L6,-64 L8,-44',a,3)+r(-12,-38,24,24,4,a)+l('M-10,-30 H10 M-10,-22 H10',b,2),
  prism:(a,b,k)=>p('M0,-92 L-44,-14 H44Z',a)+p('M0,-76 L-30,-22 H30Z',b)+l('M-86,-34 L-18,-52',k,4)+[['#e9604f',-66],['#f0a03c',-57],['#f3d34a',-48],['#5fb36b',-39],['#4a8fd0',-30],['#7a5bb5',-21]].map(([q,y])=>l(`M20,-52 L88,${y}`,q,5)).join(''),
  dna:(a,b,k)=>{let s='',t='',u='';for(let i=0;i<=10;i++){const y=-4-i*10,x=Math.sin(i*.7)*20;s+=(i?'L':'M')+x.toFixed(1)+','+y;t+=(i?'L':'M')+(-x).toFixed(1)+','+y;u+=`M${x.toFixed(1)},${y} H${(-x).toFixed(1)} `}return l(u,b,3)+l(s,a,6)+l(t,k,6)},
  cell:(a,b,k)=>`<g class="breathe" style="transform-origin:0 -48px">${p('M-46,-46 C-48,-80 -14,-96 12,-90 C42,-84 54,-54 42,-28 C30,-2 -40,2 -46,-46Z',a)}${c(4,-50,17,k)}${c(6,-48,7,a)}${e(-24,-54,8,4,b)}${e(-10,-20,9,4,b)}${e(28,-28,4,8,b)}</g>`,
  battery:(a,b,k)=>r(-24,-84,48,84,7,a)+r(-10,-94,20,12,3,a)+r(-15,-40,30,32,3,k)+p('M4,-76 L-10,-54 H0 L-4,-42 L11,-62 H1Z',b),
  rocket:(a,b,k)=>p('M0,-122 C22,-98 22,-60 16,-32 H-16 C-22,-60 -22,-98 0,-122Z',a)+p('M-17,-56 L-34,-24 L-15,-34Z M17,-56 L34,-24 L15,-34Z',a)+c(0,-80,9,b)+`<g transform="rotate(180 0 -30)">${flame(0,-32,.8,k,'#fff8dc')}</g>`,
  computer:(a,b,k)=>r(-46,-78,92,60,5,a)+r(-39,-71,78,46,2,b)+r(-10,-18,20,12,0,a)+r(-26,-7,52,7,3,a)+l('M-28,-58 H-4 M-28,-48 H12 M-28,-38 H2',a,4),
  dice:(a,b)=>`<g transform="rotate(-9 0 -30)">${r(-30,-62,60,60,10,a)}${[[-15,-47],[15,-47],[0,-32],[-15,-17],[15,-17]].map(([x,y])=>c(x,y,5,b)).join('')}</g>`,
  statue:(a,b)=>r(-30,-22,60,22,2,a)+r(-22,-32,44,10,2,a)+p('M-18,-32 C-20,-60 -16,-84 -8,-88 A12,13 0 1 1 8,-88 C16,-84 20,-60 18,-32Z',a)+l('M-10,-70 Q0,-60 10,-72',b,2.5),
  column:(a,b)=>r(-22,-9,44,9,2,a)+r(-15,-112,30,104,0,a)+r(-23,-122,46,12,3,a)+l('M-7,-106 V-14 M0,-106 V-14 M7,-106 V-14',b,2),
  well:(a,b)=>r(-34,-34,68,34,3,a)+l('M-28,-34 V-80 M28,-34 V-80',a,5)+p('M-42,-76 L0,-102 L42,-76Z',a)+l('M0,-84 V-50',b,2)+r(-7,-52,14,13,2,b),
  cannon:(a,b)=>`<g transform="rotate(-14 -10 -30)">${p('M-44,-44 L48,-40 V-22 L-44,-16Z',a)}</g>`+c(-14,-17,17,a)+c(-14,-17,6,b),
  rope:(a)=>`<path d="M-50,-70 C-20,-20 0,-90 6,-52 C10,-24 -18,-28 -8,-52 C2,-80 34,-20 52,-64" fill="none" stroke="${a}" stroke-width="8" stroke-linecap="round" stroke-dasharray="7 3"/>`,
  trap:(a)=>l('M-44,-6 A44,40 0 0 1 44,-6Z',a,6)+p('M-38,-14 l8,-16 l8,14 l7,-20 l8,18 l7,-20 l8,18 l7,-18 l8,20 l7,-14 l7,16Z',a)
};
/* Things that hang in the air instead of standing on the ground. */
const AIR=new Set(['sun','moon','star','cloud','lightning','bird','butterfly','question','eye','planet','atom','brain','heart','bulb','fish','web','crown','mask','cell']);
/* Things that are made of light already, so "lit" adds a glow but keeps their colours. */
const GLOWS=new Set(['sun','moon','star','lightning','question','arrow','heart','seedling','fire','bulb','flower','candle','lamp']);
const SKY=new Set(['sun','moon','star','cloud']);
const INDOORS=new Set(['court','room','library','lab','underground','idea']);

/* ---------- people: about 100 tall, feet at 0, facing right ---------- */
const OUTFIT={king:'robe',queen:'gown',noble:'coat',soldier:'mail',scholar:'robe',scientist:'coat',man:'suit',woman:'gown',child:'suit',elder:'robe',trader:'suit',stranger:'cloak'};
function person(who,pose,C,holds,gift=0,change=''){
  const a=C.a,b=C.b,k=C.k,fit=OUTFIT[who]||'suit';let low='',up='',back='',front='',lean=0,drop=0;
  const legs=pose==='walk'?l('M-4,-44 L-15,-3 M4,-44 L17,-22 L14,-2',a,9):l('M-5,-44 L-7,-3 M5,-44 L7,-3',a,9)+l('M-7,-2 H-1 M7,-2 H13',a,5);
  const skirt={robe:'M-12,-48 C-18,-26 -21,-8 -23,0 H23 C21,-8 18,-26 12,-48Z',gown:'M-7,-50 C-14,-34 -26,-14 -29,0 H29 C26,-14 14,-34 7,-50Z',cloak:'M-15,-50 C-22,-28 -25,-8 -27,0 L-14,-4 L0,0 L14,-4 L27,0 C25,-8 22,-28 15,-50Z',coat:'M-11,-48 C-15,-34 -17,-24 -17,-17 H17 C17,-24 15,-34 11,-48Z'}[fit];
  const chest={robe:'M-10,-79 C-18,-76 -17,-60 -13,-46 H13 C17,-60 18,-76 10,-79Z',gown:'M-9,-78 C-14,-74 -11,-62 -7,-48 H7 C11,-62 14,-74 9,-78Z',cloak:'M-12,-84 C-22,-74 -20,-60 -16,-46 H16 C20,-60 22,-74 12,-84Z',coat:'M-13,-78 C-16,-70 -13,-58 -11,-46 H11 C13,-58 16,-70 13,-78Z',mail:'M-16,-78 C-18,-68 -13,-58 -11,-42 H11 C13,-58 18,-68 16,-78Z',suit:'M-13,-78 C-15,-68 -11,-56 -9,-42 H9 C11,-56 15,-68 13,-78Z'}[fit];
  if(pose==='sit'){low=p('M-12,-30 H22 Q28,-30 27,-22 L25,0 H15 L16,-18 H-12Z',a)+r(-16,-20,24,20,2,b);drop=20}
  else if(pose==='kneel'){low=p('M-11,-26 H14 L22,-14 V0 H12 V-10 L0,-8 L-24,0 L-26,-7 L-11,-14Z',a);drop=24}
  else low=(skirt?(fit==='coat'?legs+p(skirt,a):p(skirt,a)):legs);
  if(pose==='bow')lean=38;
  up+=p(chest,a)+r(-4,-86,8,10,2,a)+c(0,-92,9.5,a);
  /* arms: shoulder, elbow, hand */
  const arm=(sx,ex,ey,hx,hy)=>l(`M${sx},-73 L${ex},${ey} L${hx},${hy}`,a,6.6);
  let hand=[16,-48];
  if(pose==='point'){front=arm(9,24,-72,41,-74);back=arm(-10,-16,-60,-14,-46);hand=[43,-74]}
  else if(pose==='raise'){front=arm(10,24,-86,22,-106);back=arm(-10,-24,-86,-22,-106);hand=[23,-108]}
  else if(pose==='offer'||pose==='bow'){front=arm(9,20,-60,35,-64)+arm(4,14,-57,33,-59);back=pose==='bow'?arm(-9,-14,-60,-10,-48):'';hand=[37,-62]}
  else if(pose==='think'){front=arm(10,19,-60,7,-82);back=arm(-10,-15,-58,4,-54);hand=[8,-82]}
  else if(pose==='strike'){front=arm(10,26,-90,16,-110);back=arm(-10,-22,-64,-28,-52);hand=[16,-111];lean=-6}
  else{front=arm(10,17,-60,15,-46);back=arm(-10,-17,-60,-15,-46);hand=[16,-46]}
  /* what makes each person recognisable */
  if(who==='king'||who==='queen')up+=p('M-10,-99 L-12,-113 L-5,-106 L0,-116 L5,-106 L12,-113 L10,-99Z',k)+l('M0,-76 V-50',b,2.4);
  if(who==='king')up+=p('M-7,-89 Q0,-70 7,-89Z',a);
  if(who==='queen'||who==='woman')up=c(-7,-95,7,a)+c(-10,-87,5,a)+up;
  if(who==='woman')up+=l('M-6,-49 H6',k,3.4);
  if(who==='soldier')up+=p('M-12,-91 A12,14 0 0 1 12,-91 L14,-86 H-12Z',a)+l('M0,-93 H11',b,2.4)+l('M-9,-103 Q0,-113 12,-106',k,4.5)+l('M-10,-66 L10,-54',b,2.6);
  if(who==='noble')up+=p('M-15,-98 H15 L9,-102 L7,-109 H-7 L-9,-102Z',a)+l('M6,-107 Q16,-120 -2,-122',k,3)+l('M-6,-77 L0,-70 L6,-77',b,3);
  if(who==='scholar')up+=p('M-17,-101 L0,-109 L17,-101 L0,-95Z',a)+l('M14,-101 V-90',k,2.2)+l('M-4,-76 V-50 M4,-76 V-50',b,2);
  if(who==='scientist')up+=l('M1,-92 H9 M-1,-77 L0,-48',b,2.4)+c(5,-92,3,b)+p('M-10,-96 Q-13,-108 -2,-104 Q6,-112 9,-98 Q0,-104 -10,-96Z',a);
  if(who==='elder')up+=p('M-6,-89 Q3,-66 9,-90Z',b)+l('M-10,-80 Q-13,-64 -10,-50',b,2);
  if(who==='trader')up+=p('M-17,-97 Q0,-101 17,-97 L10,-99 Q8,-110 0,-109 Q-8,-110 -10,-99Z',a)+l('M-11,-76 L9,-52',b,2.8);
  if(who==='man')up+=p('M0,-78 L-4,-70 L0,-56 L4,-70Z',b)+p('M-9,-95 Q-6,-105 4,-102 Q11,-101 9,-93 Q2,-99 -9,-95Z',a);
  if(who==='child')up+=p('M-9,-94 Q-4,-108 9,-96Z',a)+l('M-9,-60 H9',k,3);
  if(who==='stranger')up+=p('M-13,-84 C-17,-100 -6,-112 3,-108 C13,-104 14,-92 11,-84Z',a)+e(4,-92,5,7,b);
  const T=THINGS[holds];
  const held=T?`<g transform="translate(${hand[0]} ${hand[1]}) scale(${holds==='spear'||holds==='sword'||holds==='flag'?.5:change?.56:.42})${holds==='sword'&&pose!=='stand'?' rotate(155)':''}"><g transform="translate(0 ${holds==='sword'?84:holds==='spear'||holds==='flag'?60:34})">${inHand(T,holds,change,a,b,k)}</g></g>`:'';
  /* The body breathes, and the front arm moves from the shoulder together with whatever it holds. */
  const upper=`<g transform="translate(0 ${drop}) rotate(${lean} 0 -46)"><g class="${pose==='bow'?'dip':'bob'}" style="transform-origin:0 -46px">${back}${up}<g class="arm arm-${pose}" style="transform-origin:10px -73px">${gift?`<g class="act a-give" style="--gx:${gift}px">${held}</g>`:held}${front}</g></g></g>`;
  return pose==='walk'?`<g class="hop">${low+upper}</g>`:low+upper;
}
function inHand(T,holds,change,a,b,k){const body=GLOWS.has(holds)?T(a,b,k):T(k,a,b);if(change==='shine')return`<g class="act a-shine">${c(0,-50,95,'url(#hl)')}</g>`+body;return change?act(change,body,{out:1,air:true,down:230}):body}
function crowd(C,R){let s='';for(let i=0;i<9;i++){const x=-74+i*18.5+R()*6,h=.72+R()*.2;s+=`<g transform="translate(${x} ${i%2?-3:2}) scale(${h})">${c(0,-88,10,i%3?C.a:C.m)}${p('M-17,0 V-58 Q-16,-78 0,-78 Q16,-78 17,-58 V0Z',i%3?C.a:C.m)}</g>`}return s}

/* ---------- places: back paper, middle paper, ground paper ---------- */
function ridge(R,y,amp,n){let d=`M-40,${H+40} L-40,${y}`;const st=(W+80)/n;let py=y;for(let i=1;i<=n;i++){const x=-40+i*st,ny=y+(R()-.5)*2*amp;d+=` C${(x-st*.6).toFixed(0)},${py.toFixed(0)} ${(x-st*.4).toFixed(0)},${ny.toFixed(0)} ${x.toFixed(0)},${ny.toFixed(0)}`;py=ny}return d+` L${W+40},${H+40}Z`}
function peaks(R,y,amp,n){let d=`M-40,${H+40} L-40,${y}`;const st=(W+80)/n;for(let i=0;i<n;i++){const x=-40+i*st;d+=` L${(x+st*(.4+R()*.2)).toFixed(0)},${(y-amp*(.5+R()*.5)).toFixed(0)} L${(x+st).toFixed(0)},${(y-R()*amp*.15).toFixed(0)}`}return d+` L${W+40},${H+40}Z`}
function waves(y,a,n,o=0){let d=`M-60,${H+40} L-60,${y}`;const st=(W+120)/n;for(let i=0;i<n;i++){const x=-60+i*st;d+=` q${st/2},${-a*(i%2?1:.7)-o} ${st},0`}return d+` L${W+60},${H+40}Z`}
const pine=(x,y,s,f)=>`<g transform="translate(${x} ${y}) scale(${s})">${p('M0,-120 L-20,-80 H-11 L-30,-44 H-16 L-38,-8 H-5 V8 H5 V-8 H38 L16,-44 H30 L11,-80 H20Z',f)}</g>`;
const flat=(y)=>`M-40,${y} Q200,${y-10} 440,${y} V${H+40} H-40Z`;
const PLACES={
  hills:(T,R)=>[p(ridge(R,310,26,4),T[2]),p(ridge(R,372,22,3),T[3])+at(62,376,.55,THINGS.tree(T[3],T[2]))+at(350,372,.45,THINGS.tree(T[3],T[2])),p(ridge(R,GROUND,5,3),T[4])],
  mountains:(T,R)=>[p(peaks(R,350,170,4),T[2]),p(peaks(R,400,120,5),T[3]),p(ridge(R,GROUND,7,4),T[4])],
  city:(T,R)=>{const row=(y,n,mn,mx,f,w)=>{let s='';for(let i=0;i<n;i++){const x=-20+i*(440/n),h=mn+R()*(mx-mn),bw=440/n-3;s+=r(x.toFixed(0),(y-h).toFixed(0),bw.toFixed(0),h+200,1,f);if(R()>.5)s+=r((x+bw*.35).toFixed(0),(y-h-14).toFixed(0),(bw*.3).toFixed(0),16,0,f);if(w)for(let q=0;q<4;q++)if(R()>.45)s+=r((x+6+(q%2)*(bw-22)).toFixed(0),(y-h+14+(q>>1)*24).toFixed(0),9,12,1,w)}return s};return[row(330,9,70,170,T[2]),row(390,7,60,150,T[3],T[6]),p(flat(GROUND),T[4])]},
  village:(T,R)=>[p(ridge(R,320,26,4),T[2]),p(ridge(R,392,6,3),T[3])+at(64,396,.9,THINGS.house(T[3],T[2],T[6]))+at(150,394,.7,THINGS.house(T[3],T[2],T[6]))+at(338,396,1,THINGS.house(T[3],T[2],T[6])),p(flat(GROUND),T[4])],
  court:(T)=>[r(-20,60,440,400,0,T[1])+[60,155,250,345].map(x=>p(`M${x-30},420 V200 A30,44 0 0 1 ${x+30},200 V420Z`,T[0])).join('')+p('M-20,-20 H420 V120 Q200,150 -20,120Z',T[2]),[14,110,200,290,386].map(x=>r(x-11,130,22,310,0,T[3])+r(x-17,124,34,12,2,T[3])+r(x-17,404,34,40,2,T[3])).join('')+r(-20,96,440,30,0,T[3]),p(flat(GROUND-4),T[4])+p('M150,460 L176,444 H224 L250,460 V600 H150Z',T[3])],
  room:(T)=>[r(-20,-20,440,500,0,T[2])+p('M140,330 V170 A60,66 0 0 1 260,170 V330Z',T[0])+l('M200,106 V330 M140,230 H260',T[2],6),p('M-20,-20 H420 V40 Q310,40 292,130 Q284,230 330,330 H420 V480 H-20 V330 H70 Q116,230 108,130 Q90,40 -20,40Z',T[3]),p(flat(GROUND-4),T[4])],
  library:(T,R)=>{let s='';for(let y=0;y<4;y++){for(let x=0;x<26;x++){const h=34+R()*22;if(R()>.08)s+=r((-14+x*16.6).toFixed(0),(176+y*78-h).toFixed(0),13,h.toFixed(0),1,R()>.86?T[6]:R()>.5?T[3]:T[4])}s+=r(-20,176+y*78,440,9,0,T[4])}return[r(-20,-20,440,520,0,T[2]),s,p(flat(GROUND),T[4])]},
  lab:(T)=>[r(-20,-20,440,520,0,T[1])+[70,200,330].map(x=>r(x-46,110,92,130,6,T[0])).join(''),r(-20,300,440,9,0,T[3])+at(60,300,.7,THINGS.flask(T[3],T[1],T[6]))+at(126,300,.6,THINGS.flask(T[3],T[1],T[2]))+at(330,300,.8,THINGS.microscope(T[3],T[1]))+at(262,300,.55,THINGS.book(T[3],T[1])),p(flat(GROUND-4),T[4])],
  sea:(T)=>[p(waves(322,16,8),T[2]),`<g class="tide">${p(waves(376,22,6),T[3])}</g>`,`<g class="tide b">${p(waves(GROUND,24,5),T[4])}</g>`],
  shore:(T,R)=>[p(waves(326,12,8),T[2]),`<g class="tide">${p(waves(378,16,7),T[3])}</g>`,p(`M-40,${GROUND+6} Q90,${GROUND-22} 200,${GROUND-4} T440,${GROUND-14} V${H+40} H-40Z`,T[4])],
  forest:(T,R)=>[[...Array(9)].map((_,i)=>pine(i*52-6,350+R()*18,1.1+R()*.5,T[2])).join('')+p(ridge(R,346,8,3),T[2]),[...Array(6)].map((_,i)=>pine(i*82-4+R()*16,410+R()*10,1.4+R()*.6,T[3])).join('')+p(ridge(R,404,8,3),T[3]),p(ridge(R,GROUND,5,3),T[4])],
  garden:(T,R)=>[p(ridge(R,330,30,5),T[2])+[40,120,280,370].map(x=>c(x,316,40,T[2])).join(''),[20,90,310,380].map((x,i)=>at(x,410,.95,THINGS[i%2?'tree':'flower'](T[3],T[2],i%2?T[2]:T[6]))).join('')+p(ridge(R,404,6,3),T[3]),p(flat(GROUND),T[4])],
  desert:(T,R)=>[p('M40,360 L120,240 L200,360Z M190,360 L250,280 L310,360Z',T[2])+p(ridge(R,350,16,3),T[2]),p(ridge(R,398,24,2),T[3]),p(ridge(R,GROUND,10,2),T[4])],
  battlefield:(T,R)=>[p(ridge(R,330,22,4),T[2])+[30,58,92,300,336,372].map(x=>at(x,336,.6,THINGS.spear(T[2]))).join(''),p(ridge(R,396,12,3),T[3])+at(70,400,.8,THINGS.tent(T[3],T[2]))+at(344,400,.85,THINGS.flag(T[3],T[2],T[6])),p(ridge(R,GROUND,6,4),T[4])],
  road:(T,R)=>[p(ridge(R,316,20,4),T[2]),p(ridge(R,356,10,3),T[3]),p(ridge(R,GROUND-30,4,3),T[4])+p('M188,424 C230,452 120,470 90,600 H330 C300,500 230,462 206,424Z',T[3])],
  space:(T,R)=>[[...Array(46)].map(()=>c((R()*400).toFixed(0),(R()*420).toFixed(0),(R()*1.8+.6).toFixed(1),T[0])).join('')+c(330,120,46,T[2]),p('M-40,300 Q120,250 200,330 T440,300 V620 H-40Z',T[3]),p('M-60,600 A300,190 0 0 1 460,600Z',T[4])],
  underground:(T,R)=>[r(-20,-20,440,620,0,T[2])+e(200,280,150,170,T[0]),`<path fill-rule="evenodd" fill="${T[3]}" d="M-40,-40 H440 V600 H-40Z M80,440 C40,330 90,150 200,130 C320,150 360,330 322,440Z"/>`,p(ridge(R,GROUND,9,5),T[4])+p('M40,-20 L58,90 L76,-20Z M110,-20 L122,50 L136,-20Z M300,-20 L318,110 L338,-20Z',T[4])],
  /* Rings of paper around the light. For ideas that have no place. */
  idea:(T,R)=>{const hole=(k,f)=>{let d='M-60,-60 H460 V640 H-60Z M';const n=9,cx=200,cy=270;const P=[...Array(n)].map((_,i)=>{const t=i/n*Math.PI*2,q=k*(.9+R()*.2);return[cx+Math.cos(t)*q,cy+Math.sin(t)*q*1.18]});for(let i=0;i<n;i++){const a=P[i],b=P[(i+1)%n],m=[(a[0]+b[0])/2,(a[1]+b[1])/2];if(!i){const z=P[n-1];d+=`${((a[0]+z[0])/2).toFixed(1)},${((a[1]+z[1])/2).toFixed(1)}`}d+=` Q${a[0].toFixed(1)},${a[1].toFixed(1)} ${m[0].toFixed(1)},${m[1].toFixed(1)}`}return`<path fill-rule="evenodd" fill="${f}" d="${d}Z"/>`};return[hole(150,T[2]),hole(182,T[3]),hole(208,T[4])]}
};

/* ---------- diagrams for ideas ---------- */
function words(t,max=11){const w=String(t||'').trim().slice(0,40).split(/\s+/),out=[''];for(const x of w){const i=out.length-1;if((out[i]+' '+x).trim().length<=max||!out[i])out[i]=(out[i]+' '+x).trim();else out.push(x)}return out.slice(0,3)}
function label(x,y,t,f,size=16,max=11){const L=words(t,max);return `<text x="${x}" y="${y-(L.length-1)*size*.56+size*.34}" text-anchor="middle" font-family="Literata,Georgia,serif" font-weight="600" font-size="${size}" fill="${f}">${L.map((s,i)=>`<tspan x="${x}" dy="${i?size*1.12:0}">${esc(s)}</tspan>`).join('')}</text>`}
const pop=(i,s)=>`<g class="pop" style="--i:${i}">${s}</g>`;
const draw=(d,k,i,w=5)=>`<path class="draw" style="--i:${i}" pathLength="1" d="${d}" fill="none" stroke="${k}" stroke-width="${w}" stroke-linecap="round"/>`;
/* hot: an outline that lights up when it is this part's turn. bead: a point of light that travels along a line. */
const hot=(i,n,shape,k)=>`<g class="hot" style="--i:${i};--n:${n}" fill="none" stroke="${k}" stroke-width="5">${shape}</g>`;
const bead=(d,k,i,n,cls='')=>`<path class="bead ${cls}" style="--i:${i};--n:${n}" pathLength="1" d="${d}" fill="none" stroke="${k}" stroke-width="13" stroke-linecap="round"/>`;
const DIAGRAMS={
  steps:(L,T)=>{const n=L.length,gap=n>3?84:104,y0=275-(n-1)*gap/2;return L.map((t,i)=>{const x=200+(i%2?46:-46),y=y0+i*gap;const d=`M${400-x+(i%2?58:-58)},${y-gap+12} C${400-x+(i%2?92:-92)},${y-gap/2} ${x},${y-gap/2-8} ${x},${y-32}`;return(i?draw(d,T[6],i)+bead(d,T[6],i-1,n):'')+pop(i,e(x,y,68,31,T[5])+hot(i,n,`<ellipse cx="${x}" cy="${y}" rx="68" ry="31"/>`,T[6])+label(x,y,t,T[0]))}).join('')},
  cycle:(L,T)=>{const n=L.length,R=104;return `<circle class="draw" style="--i:0" pathLength="1" cx="200" cy="268" r="${R}" fill="none" stroke="${T[6]}" stroke-width="5"/>`+bead(`M200,${268-R} A${R},${R} 0 1 1 199.9,${268-R}`,T[6],0,n,'loop')+L.map((t,i)=>{const a=i/n*Math.PI*2-Math.PI/2,x=200+Math.cos(a)*R,y=268+Math.sin(a)*R;return pop(i,c(x.toFixed(1),y.toFixed(1),43,T[5])+hot(i,n,`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="43"/>`,T[6])+label(x.toFixed(1),y,t,T[0],14.5,10))}).join('')+L.map((t,i)=>{const a=(i+.5)/n*360-90;return`<g transform="rotate(${a} 200 268)">${p(`M${200+R-11},262 H${200+R+11} L${200+R},280Z`,T[6])}</g>`}).join('')},
  compare:(L,T,tip)=>{const s=tip==='left'?[1.18,.84]:tip==='right'?[.84,1.18]:[1,1];return[0,1].map(i=>{const x=i?290:110,h=150*s[i],w=68*Math.sqrt(s[i]); return `<g class="bar" style="--i:${i}">`+(`<rect x="${x-w}" y="${360-h*1.3}" width="${w*2}" height="${h*1.3}" rx="14" fill="${s[i]>1?T[6]:T[5]}"/>`+label(x,360-h*.65,L[i]||'',s[i]>1?T[5]:T[0],17,10))+'</g>'}).join('')+draw('M36,372 H364',T[5],2,6)},
  balance:(L,T,tip)=>{const a=tip==='left'?-9:tip==='right'?9:0;return p('M200,190 L176,400 H224Z',T[5])+`<g class="weigh" style="--a:${a}deg;transform:rotate(${a}deg);transform-origin:200px 190px">${l('M84,190 H316',T[5],9)}${[84,316].map((x,i)=>l(`M${x},190 V236`,T[5],3)+c(x,280,50,(a<0&&!i)||(a>0&&i)?T[6]:T[5])+`<g transform="rotate(${-a} ${x} 280)">${label(x,280,L[i]||'',(a<0&&!i)||(a>0&&i)?T[5]:T[0],15,10)}</g>`).join('')}</g>`+c(200,190,10,T[6])},
  layers:(L,T)=>{const n=L.length,h=Math.min(74,250/n);return L.map((t,i)=>{const w=150+i*(150/n),y=150+i*h;const d=`M${200-w/2},${y} H${200+w/2} L${200+w/2+75/n},${y+h-7} H${200-w/2-75/n}Z`;return pop(n-1-i,p(d,i?T[5]:T[6])+hot(i,n,`<path d="${d}"/>`,i?T[6]:T[0])+label(200,y+h/2-3,t,i?T[0]:T[5],16,22))}).join('')},
  rise:(L,T,tip)=>{const up=tip!=='left';return draw('M66,140 V384 H346',T[5],0,6)+draw(up?'M76,372 C170,366 230,330 330,164':'M76,164 C150,190 200,350 330,368',T[6],1,9)+bead(up?'M76,372 C170,366 230,330 330,164':'M76,164 C150,190 200,350 330,368',T[0],0,2,'slow')+pop(1,label(112,up?336:204,L[0]||'',T[5],16,12))+pop(2,label(288,up?140:330,L[1]||'',T[5],16,12))},
  parts:(L,T)=>{const m=L[0]||'',O=L.slice(1);return O.map((t,i)=>{const a=i/O.length*Math.PI*2-Math.PI/2+(O.length===2?Math.PI/2:0),x=200+Math.cos(a)*108,y=270+Math.sin(a)*126;return draw(`M200,270 L${x.toFixed(1)},${y.toFixed(1)}`,T[6],i,4)+pop(i+1,c(x.toFixed(1),y.toFixed(1),40,T[5])+hot(i,O.length,`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="40"/>`,T[6])+label(x.toFixed(1),y,t,T[0],14,10))}).join('')+pop(0,c(200,270,52,T[6])+label(200,270,m,T[5],16,10))}
};
const NEED={steps:[2,4],cycle:[3,5],compare:[2,2],balance:[2,2],layers:[2,4],rise:[2,2],parts:[3,6]};

/* ---------- moving pictures for ideas: the AI names one and gives labels and amounts from 1 to 5, the motion is drawn here ---------- */
const STILL=matchMedia('(prefers-reduced-motion:reduce)').matches;
/* words on their own dark tag, kept inside the opening */
function tag(x,y,t,T,lit){const L=words(t,14).slice(0,2),w=Math.max(...L.map(q=>q.length))*8.3+22,h=L.length*17+10;x=Math.min(356-w/2,Math.max(44+w/2,x));
  return `<rect x="${(x-w/2).toFixed(1)}" y="${(y-h/2).toFixed(1)}" width="${w.toFixed(1)}" height="${h}" rx="9" fill="${lit?T[6]:T[5]}"/>`+label(x.toFixed(1),y,L.join(' '),lit?T[5]:T[0],14.5,14)}
/* A dot that travels through points, moved by the Web Animations API: SVG's own animateMotion stood still inside these composited layers. */
const mover=(P,sec,ahead,R,f)=>`<circle class="along" cx="0" cy="0" r="${R}" fill="${f}" data-at="${P.map(q=>q[0].toFixed(1)+','+q[1].toFixed(1)).join(' ')}" data-sec="${sec}" data-ahead="${ahead}" style="transform:translate(${P[0][0].toFixed(1)}px,${P[0][1].toFixed(1)}px)"/>`;
function setOff(el){if(!STILL)for(const e of el.querySelectorAll('.along'))e.animate(e.dataset.at.split(' ').map(q=>{const[x,y]=q.split(',');return{transform:`translate(${x}px,${y}px)`}}),{duration:e.dataset.sec*1000,delay:-e.dataset.ahead*1000,iterations:Infinity})}
const amount=(s,i,d=3)=>{const v=Number((s.amounts||[])[i]);return v>=1&&v<=5?v:d};
const CURVES={straight:u=>u,'speeds-up':u=>(Math.exp(3.2*u)-1)/(Math.exp(3.2)-1),'slows-down':u=>(1-Math.exp(-3.6*u))/(1-Math.exp(-3.6)),falls:u=>1-u,'falls-fast':u=>Math.exp(-3.8*u),wave:u=>.5+.42*Math.sin(u*Math.PI*4),bell:u=>Math.exp(-Math.pow((u-.5)/.17,2)),'s-curve':u=>1/(1+Math.exp(-11*(u-.5)))};
const MOVING={
  waves:(L,T,s)=>{const n=L.length,h=n>1?104:150;return L.map((t,i)=>{const y=n>1?152+i*142:195,W1=300/(amount(s,i,2)+.5),A=h*.3;let d=`M${-W1},${h/2}`;for(let x=-W1;x<300+W1;x+=W1)d+=` q${W1/4},${-A*1.6} ${W1/2},0 q${W1/4},${A*1.6} ${W1/2},0`;
    return r(50,y,300,h,14,T[5])+`<svg x="50" y="${y}" width="300" height="${h}" viewBox="0 0 300 ${h}"><g class="travel" style="--w:${W1.toFixed(1)}px;--t:${(W1/52).toFixed(2)}s">${l(d,T[6],6)}</g></svg>`+tag(200,y-4,t,T)}).join('')},
  particles:(L,T,s,R)=>{const n=L.length,h=[210,112,76][n-1],gap=[0,34,28][n-1],y0=272-(n*h+(n-1)*gap)/2;return L.map((t,i)=>{const y=y0+i*(h+gap),a=amount(s,i,i*2+1);let o='';
      for(let k=0;k<14;k++){const tight=a<2,x0=tight?88+(k%7)*32:68+R()*264,yy=tight?y+h-14-(k>6?24:0):y+16+R()*(h-32),far=tight?2.5:a*13,dx=Math.max(62,Math.min(338,x0+(R()-.5)*2*far))-x0,dy=Math.max(y+12,Math.min(y+h-12,yy+(R()-.5)*2*far))-yy;
        o+=`<circle class="jig" style="--dx:${dx.toFixed(1)}px;--dy:${dy.toFixed(1)}px;--t:${((tight?.35:2.6/a)*(.8+R()*.5)).toFixed(2)}s" cx="${x0.toFixed(1)}" cy="${yy.toFixed(1)}" r="8" fill="${T[6]}"/>`}
      return r(50,y,300,h,14,T[5])+o+tag(200,y-6,t,T)}).join('')},
  orbit:(L,T)=>{const O=L.slice(1,4),Q=[[112],[82,134],[66,104,142]][O.length-1];return Q.map(q=>ring(200,270,q,2.5,T[5])).join('')+O.map((t,i)=>{const t0=[7,12,19][i],y=270-Q[i];
      return `<g class="orb" style="--t:${t0}s;--at:${i*135+40}deg;transform-origin:200px 270px"><g class="orb back" style="--t:${t0}s;--at:${-(i*135+40)}deg;transform-origin:200px ${y}px">${c(200,y,13,T[5])}${c(200,y,8,T[6])}${tag(200,y+27,t,T)}</g></g>`}).join('')+`<g class="pulse">${c(200,270,O.length>2?36:46,T[6])}</g>`+label(200,270,L[0],T[5],15,9)},
  graph:(L,T,s)=>{const f=CURVES[s.shape]||CURVES.straight,P=[...Array(41)].map((_,i)=>[74+i/40*250,366-f(i/40)*190]),d='M'+P.map(q=>q[0].toFixed(1)+','+q[1].toFixed(1)).join(' L');
    return r(44,136,312,264,16,T[5])+l('M66,152 V374 H340',T[2],4)+draw(d,T[6],1,7)+mover(P,5,0,11,T[0])+tag(110,136,L[1],T,true)+tag(280,400,L[0],T,true)},
  flow:(L,T)=>{const P=[[[112,268],[288,268]],[[112,180],[288,268],[112,356]],[[112,160],[288,232],[112,304],[288,376]]][L.length-2];const Q=[P[0]];for(let i=1;i<P.length;i++){const a=P[i-1],b=P[i];for(let k=1;k<=12;k++){const u=k/12,e=u*u*(3-2*u);Q.push([a[0]+(b[0]-a[0])*e,a[1]+(b[1]-a[1])*u])}}const d='M'+Q.map(q=>q[0].toFixed(1)+','+q[1].toFixed(1)).join(' L');
    return l(d,T[5],20)+[0,1,2,3,4,5].map(i=>mover(Q,L.length*2,i*L.length/3,6,T[6])).join('')+P.map((q,i)=>pop(i,c(q[0],q[1],46,T[5])+label(q[0],q[1],L[i],T[0],14.5,10))).join('')},
  forces:(L,T,s)=>{const D=[[1,0],[-1,0],[0,-1],[0,1]],on=D.map((v,i)=>L[i+1]&&!/^[-–—]$/.test(L[i+1])?amount(s,i+1):0),nx=on[0]-on[1],ny=on[3]-on[2];
    const arrows=D.map(([x,y],i)=>{if(!on[i])return'';const n=18+on[i]*13,a=[200+x*48,270+y*48],b=[200+x*(48+n),270+y*(48+n)];return l(`M${a} L${b}`,T[5],19)+l(`M${a} L${b}`,T[6],12)+`<g transform="translate(${b}) rotate(${Math.atan2(y,x)*180/Math.PI})">${l('M-2,-15 L22,0 L-2,15Z',T[5],8)}${p('M-2,-15 L22,0 L-2,15Z',T[6])}</g>`+(x?tag(200+x*122,270+(x>0?-38:38),L[i+1],T):tag(200,270+y*(48+n+38),L[i+1],T))}).join('');
    return `<g class="net" style="--nx:${nx*4}px;--ny:${ny*4}px">${arrows}${r(150,220,100,100,14,T[5])}${label(200,270,L[0],T[0],16,10)}</g>`},
  doubling:(L,T)=>{let o='',k='';for(let v=0;v<4;v++){const n=2**v,y=168+v*68;for(let i=0;i<n;i++){const x=200+(i-(n-1)/2)*(300/n);if(v){const px=200+((i>>1)-(n/2-1)/2)*(600/n);k+=draw(`M${px},${y-68} L${x},${y}`,T[5],v,3)}o+=pop(v,c(x,y,[22,19,17,14][v],v===3?T[6]:T[5]))}}return k+o+tag(200,132,L[0],T)+tag(200,408,L[1],T)},
  spreading:(L,T,s,R)=>{let o='';for(let k=0;k<16;k++){const x=70+R()*105,y=186+R()*158,go=k%2===0,tx=go?225+R()*105:70+R()*105,ty=186+R()*158;o+=`<circle class="${go?'cross':'jig'}" style="${go?`--gx:${(200-x).toFixed(1)}px;--gy:${(266-y+(R()-.5)*30).toFixed(1)}px;--dx:${(tx-x).toFixed(1)}px;--dy:${(ty-y).toFixed(1)}px;--t:${(6+R()*2).toFixed(1)}s`:`--dx:${(Math.min(178,x+18)-x).toFixed(1)}px;--dy:${(Math.min(346,y+14)-y).toFixed(1)}px;--t:${(1.6+R()).toFixed(1)}s`}" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="8" fill="${T[6]}"/>`}
    return r(50,166,300,200,14,T[5])+l('M200,170 V232 M200,300 V362',T[2],7)+o+tag(122,388,L[0],T)+tag(278,388,L[1],T)},
  attraction:(L,T,s)=>{const q=s.shape==='apart'?-1:1,arr=x=>`<g transform="translate(${200+x*30} 270) scale(${x*q} 1)">${p('M14,-13 L-8,0 L14,13Z',T[5])}</g>`;return arr(-1)+arr(1)+[-1,1].map((x,i)=>`<g class="pull" style="--dx:${-x*q*20}px;--dy:0px">${c(200+x*102,270,45,T[5])}${label(200+x*102,270,L[i],T[0],15,9)}</g>`).join('')}
};
for(const[k,f]of Object.entries(DIAGRAMS))DIAGRAMS[k]=(...a)=>`<g transform="translate(24 32.4) scale(.88)">${f(...a)}</g>`;
const NEEDS={waves:[1,2],particles:[1,3],orbit:[2,4],graph:[2,2],flow:[2,4],forces:[2,5],doubling:[2,2],spreading:[2,2],attraction:[2,2]};
/* A tall phone crops the sides of a scene, so these are drawn a little smaller to stay whole. */
for(const[k,f]of Object.entries(MOVING))MOVING[k]=(...a)=>`<g transform="translate(30 40.5) scale(.85)">${f(...a)}</g>`;

/* ---------- putting a scene together ---------- */
const X={'far-left':84,left:126,center:200,right:274,'far-right':316};
const svg=(cls,body,st='')=>`<svg class="pl-l ${cls}" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" aria-hidden="true" style="${st}">${body}</svg>`;
/* One change that plays again and again: before, the change, after. The picture without motion shows the drawing before it. */
let uid=0;
function act(name,body,o){
  if(name==='break'){const n='bk'+(++uid),z=[[-160,4],[-70,-9],[-48,8],[-26,-7],[20,5]].map(([y,x])=>`${x},${y}`);
    return[-1,1].map(q=>`<clipPath id="${n+(q>0?'r':'l')}"><path d="M${q*160},-160 L${z.join(' L')} L${q*160},20Z"/></clipPath><g class="act a-break" style="--q:${q}"><g clip-path="url(#${n+(q>0?'r':'l')})">${body}</g></g>`).join('')}
  return`<g class="act a-${name==='fall'&&o.air?'drop':name}" style="--out:${o.out};--down:${(o.down||0).toFixed(0)}px">${body}</g>`}
const pick=a=>ACTS.includes(a)?a:'';
const acting=(q,body,o)=>ACTS.includes(q.act)&&q.act!=='give'&&q.act!=='shine'?act(q.act,body,o):body;
function stage(s,T,R){
  const people=s.people||[],things=s.things||[];let far='',fore='',mid='',near='';const inside=INDOORS.has(s.place)||!PLACES[s.place];
  let last='';const n=people.length,big=n<2?1.72:n<3?1.52:1.34;
  /* Something placed where a table stands goes on the table. */
  const table=things.find(t=>t.kind==='table'),scale=t=>t.size==='large'?1.75:t.size==='small'?.72:1.15;
  let laid=0;[...things].sort((a,b)=>(b===table)-(a===table)).forEach((t,i)=>{const f=THINGS[t.kind];if(!f)return;const air=AIR.has(t.kind)&&t.level!=='ground'||t.level==='air';
    const hero=t.size==='large',on=table&&t!==table&&!air&&t.at===table.at,k=scale(t)*(n&&hero&&!air?.88:1)*(on?.7:1),glows=GLOWS.has(t.kind),lit=t.lit||['sun','moon','star','lightning','question','arrow','heart'].includes(t.kind);
    const x=(X[t.at]||200)+(on?[0,-40,40][laid++]*(table.size==='large'?1.5:1):0),y=air?(hero?(inside?352:300):(inside?290:232))-(i%2?16:0):on?GROUND-2-46*scale(table)*(n&&table.size==='large'?.88:1):GROUND+(hero?-2:10);
    const body=lit&&!glows?f(T[6],T[5],T[2]):f(T[5],T[2],T[6]);
    const shine=t.act==='shine'&&!lit,halo=`<circle class="halo" cx="${x}" cy="${y-50*k}" r="${62*k}" fill="url(#hl)"/>`;
    const g=(lit&&(!t.act||t.act==='shine')?halo:shine?`<g class="act a-shine">${halo}</g>`:'')+at(x,y,k,acting(t,body+(shine?`<g class="act a-shine">${glows?body:f(T[6],T[5],T[2])}</g>`:''),{air,out:x<200?-1:1,down:(GROUND-y)/k}),'m-'+(t.motion||'still'));
    if(air){if(SKY.has(t.kind)&&!inside)far+=g;else fore+=g}else if(hero||(on&&table.size==='large'))mid+=g;else near+=g});
  people.forEach((q,i)=>{const x=X[q.at]||200,C={a:q.lit?T[6]:T[5],b:q.lit?T[5]:T[2],k:q.lit?T[0]:T[6],m:T[4]};
    const come=q.act==='enter'?'come':'grow';
    if(q.who==='crowd'){mid+=at(x,GROUND+4,.86,acting(q,crowd(C,R),{out:x<200?-1:1}),come);return}
    const k=big*(q.who==='child'?.66:1),face=q.faces==='left'?-1:1,to=people.find(o=>o!==q);
    const gift=q.act==='give'&&THINGS[q.holds]?((to?Math.abs((X[to.at]||200)-x):110)/k-58).toFixed(0):0;
    const body=person(q.who,q.pose,C,q.holds,gift,pick(q.holdAct)),lit=q.act==='shine'&&!q.lit?`<g class="act a-shine">${person(q.who,q.pose,{a:T[6],b:T[5],k:T[0],m:T[4]},q.holds)}</g>`:'';
    const drawn=at(x,GROUND+10+(i%2?7:0),k,acting(q,body+lit,{out:(x<200?-1:1)*face}),come,face);if(gift)last+=drawn;else near+=drawn});near+=last;
  return{far,fore,mid,near}}
function frame(T,R){/* the front sheet: an uneven opening cut in dark paper */
  const j=q=>(R()-.5)*q;return `<path fill-rule="evenodd" fill="${T[5]}" d="M-60,-60 H460 V640 H-60Z M${16+j(6)},${70+j(10)} C${22+j(8)},${20+j(8)} ${90+j(20)},${14+j(6)} ${200+j(20)},${16+j(6)} C${310+j(20)},${12+j(6)} ${380+j(6)},${24+j(8)} ${385+j(5)},${80+j(10)} C${391},${190+j(20)} ${380+j(6)},${330+j(20)} ${387+j(5)},${640} H${13+j(5)} C${19+j(5)},${360+j(20)} ${9+j(5)},${200+j(20)} ${16},${70}Z"/>`}
function draws(s,seed){const T=LIGHTS[s.light]||LIGHTS.day,R=rng(seed),L=(s.labels||[]).filter(Boolean),need=NEED[s.diagram],mv=NEEDS[s.moving],dia=mv&&L.length>=mv[0]?MOVING[s.moving](L.slice(0,mv[1]),T,s,R):need&&L.length>=need[0]?DIAGRAMS[s.diagram](L.slice(0,need[1]),T,s.tip):'';
  const place=dia?PLACES.idea:PLACES[s.place]||PLACES.idea,[b,m,g]=place(T,R),idea=place===PLACES.idea;
  const it=stage(dia?{}:s,T,R),sx=s.place==='space'||idea?200:R()>.5?130:275,sy=idea?265:s.place==='underground'?270:150;
  const defs=`<defs><radialGradient id="hl"><stop offset="0" stop-color="${T[6]}" stop-opacity=".62"/><stop offset="1" stop-color="${T[6]}" stop-opacity="0"/></radialGradient></defs>`;
  const disc=idea||['court','room','library','lab','underground','space'].includes(s.place)?'':c(sx,sy,40,T[0]);
  const stageLayer=(k,body)=>svg('l'+k,defs+body);
  /* In an idea scene the things sit inside the rings, so the ground is the ring itself. */
  return{T,sx:sx/4,sy:sy/5.6,html:svg('l0',disc)+svg('l1',b)+(it.far?stageLayer('2 fly',it.far):'')+svg('l2',m)+(idea?svg('l3',g):'')+(it.fore?stageLayer('3 fly',it.fore):'')+(it.mid?stageLayer('3 up',it.mid):'')+(idea?'':svg('l3',g))+(it.near?stageLayer('4 up',it.near):'')+(dia?svg('l4',dia):'')+svg('l5',frame(T,R))}}
function render(s,seed='x'){const d=draws(s,seed),el=document.createElement('div');el.className='pl-art';el.style.setProperty('--front',d.T[5]);el.style.setProperty('--glow',d.T[0]);el.style.setProperty('--lit',d.T[6]);el.style.setProperty('--shade',d.T[5]);
  el.style.background=`radial-gradient(circle at ${d.sx}% ${d.sy}%,${d.T[0]} 0,${d.T[0]} 9%,${d.T[1]} 62%,${d.T[2]} 100%)`;el.innerHTML=d.html;setOff(el);return el}

/* ---------- the picture line ----------
   "p12 dusk court: king left raise crown; noble right bow leave; moon" is a scene, and so is "p14 sea steps: Heat > Vapour > Flame".
   Words may come in any order and unknown ones are skipped, so a small, cheap model can write it with very few tokens.
   Whatever the line leaves out (where to stand, which way to look, what glows) is filled in here. */
const PEOPLE=[...Object.keys(OUTFIT),'crowd'],POSES=['stand','walk','point','raise','offer','think','bow','kneel','sit','strike'];
const ACTS=['grow','shrink','fall','rise','enter','leave','break','fade','shine','shake','give','turn'];
const MOTIONS=['float','sway','spin','pulse'];
const ALIAS={merchant:'trader',knight:'soldier',warrior:'soldier',guard:'soldier',general:'soldier',emperor:'king',ruler:'king',prince:'noble',minister:'noble',courtier:'noble',master:'noble',boy:'child',girl:'child',teacher:'scholar',monk:'elder',priest:'elder',servant:'man',friend:'man',rival:'man',artist:'man',enemy:'stranger',thief:'stranger',spy:'stranger',people:'crowd',men:'crowd',coin:'coins',gold:'coins',money:'coins',scale:'scales',palace:'court',ocean:'sea',beach:'shore',cave:'underground',lightbulb:'bulb',medal:'star',trophy:'cup',mountain:'mountains',hill:'hills',broken:'break',crack:'break',shatter:'break',glow:'shine',collapse:'fall',drop:'fall',vanish:'fade',disappear:'fade',exit:'leave',arrive:'enter',big:'large',little:'small',tiny:'small',huge:'large',middle:'center',centre:'center',sky:'air',above:'air'};
/* Too big for a hand: "king sit throne" puts the throne behind the king. */
const BIG=new Set(['throne','table','ladder','door','bridge','ship','tree','sun','moon','cloud','lightning','castle','house','tent','column','statue','well','cannon','planet','wave','chest']);
const SHAPES=[...Object.keys(CURVES),'together','apart'];
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const known=w=>own(THINGS,w)||own(PLACES,w)||own(LIGHTS,w)||own(X,w)||own(NEED,w)||own(NEEDS,w)||PEOPLE.includes(w)||POSES.includes(w)||ACTS.includes(w)||MOTIONS.includes(w)||['small','medium','large','air','ground','lit'].includes(w);
function word(w){w=w.toLowerCase().replace(/^[^a-z]+|[^a-z]+$/g,'');for(const x of [w,w.replace(/s$/,''),w.replace(/es$/,''),w.replace(/ing$|ed$/,''),w.replace(/ing$|ed$/,'e')]){if(known(x))return x;if(own(ALIAS,x))return ALIAS[x]}return ''}
function read(line){
  const s={page:0,light:'day',place:'idea',people:[],things:[],diagram:'none',moving:'',labels:[],amounts:[],shape:'',tip:'level'};
  line=String(line||'').slice(0,600);const cut=line.indexOf(':'),head=cut<0?line:line.slice(0,cut),rest=cut<0?'':line.slice(cut+1);
  s.page=Number((head.match(/\d+/)||[0])[0]);let light=false;
  for(const w of head.split(/[\s,/]+/).map(word)){if(!w)continue;if(!light&&own(LIGHTS,w)){s.light=w;light=true;if(own(PLACES,w)&&s.place==='idea')s.place=w}else if(own(NEEDS,w))s.moving=w;else if(own(NEED,w))s.diagram=w;else if(own(PLACES,w))s.place=w;else if(w==='left'||w==='right')s.tip=w}
  s.shape=(head.toLowerCase().match(/[a-z-]+/g)||[]).find(w=>SHAPES.includes(w))||'';
  if(/>|→/.test(rest)||s.diagram!=='none'||s.moving){
    if(s.diagram==='none'&&!s.moving)s.diagram='steps';s.place='idea';s.labels=rest.split(/>|→|;|\||\bvs\.?\b/i).map(x=>x.replace(/\s+/g,' ').trim().replace(/[.,]$/,'')).filter(Boolean).slice(0,6);
    /* "Hot water 5" in a moving picture: the number is how strong or fast it is */
    if(s.moving){s.amounts=s.labels.map(x=>Number((x.match(/\s([1-5])$/)||[])[1])||0);s.labels=s.labels.map(x=>x.replace(/\s[1-5]$/,''))}return s}
  let last=null;
  for(const part of rest.split(/[;,]|\band\b/i)){const W=part.split(/\s+/).map(word).filter(Boolean),who=W.find(w=>PEOPLE.includes(w)),kinds=W.filter(w=>own(THINGS,w)),with_=/^\s*(hold|with|carr)/i.test(part);let it;
    if(who){const big=kinds.find(k=>BIG.has(k)),small=kinds.find(k=>!BIG.has(k));it={who,pose:'',at:'',faces:'',holds:small||'',holdAct:'',lit:false,act:''};s.people.push(it);if(big)s.things.push({kind:big,by:it,at:'',level:'',size:'large',lit:false,motion:'',act:''})}
    else if(kinds.length&&with_&&last&&last.who){it=last;it.holds=kinds[0]}
    else if(kinds.length){it={kind:kinds[0],at:'',level:'',size:'',lit:false,motion:'',act:''};s.things.push(it)}
    else it=last;
    if(!it)continue;last=it;
    let thing=false;for(const w of W){if(own(THINGS,w))thing=true;
      /* "king raise crown break": the word after the thing in the hand is about that thing */
      if(it.who&&thing&&it.holds&&['grow','shrink','fall','break','fade','shine','shake'].includes(w)){it.holdAct=w;continue}
      if(own(X,w))it.at=w;else if(w==='lit')it.lit=true;else if(ACTS.includes(w))it.act=it.who&&w==='break'?'fall':w;else if(it.who&&POSES.includes(w))it.pose=w;else if(!it.who){if(MOTIONS.includes(w))it.motion=w;else if(['small','medium','large'].includes(w))it.size=w;else if(w==='air'||w==='ground')it.level=w}}}
  return arrange(s)}
/* Give everyone a place of their own, let people look at each other, and pick what to light. */
function arrange(s){
  s.people=s.people.slice(0,3);s.things=s.things.slice(0,3);const P=s.people,G=s.things.filter(t=>!t.by&&!(t.level==='air'||AIR.has(t.kind)&&t.level!=='ground')),desk=G.find(t=>t.kind==='table'),used=new Set();
  const seat=(q,order)=>{if(!q.at||used.has(q.at))q.at=order.find(a=>!used.has(a))||'center';used.add(q.at)};
  const order=P.length===1?(G.length?['left','right','center']:['center','left','right']):['left','right','center'];
  P.filter(q=>q.at).forEach(q=>seat(q,order));P.filter(q=>!q.at).forEach(q=>seat(q,order));
  if(desk){desk.at=desk.at||'center';G.forEach(t=>{if(t!==desk)t.at=t.at||desk.at})}else G.forEach(t=>seat(t,['center','right','left','far-right','far-left']));
  for(const t of s.things)if(t.by){t.at=t.by.at;t.level=AIR.has(t.kind)?'air':'ground';delete t.by}
  const taken=new Set(s.things.map(t=>t.at)),free=['right','left','center','far-right'].filter(a=>!taken.has(a));s.things.forEach(t=>{if(!t.at){t.at=!P.length&&s.things.length===1?'center':free.shift()}
    t.level=t.level||(G.includes(t)?'ground':'air');t.size=t.size||(!P.length&&s.things.length===1?'large':'medium');t.motion=t.motion||(t.level==='air'&&!t.act?'float':'still')});
  for(const q of P){const other=P.find(o=>o!==q),x=X[q.at],to=other?X[other.at]:200;q.faces=q.faces||(to<x||(to===x&&x>200)?'left':'right');
    if(q.act==='leave')q.faces=x<200?'left':'right';if(!q.pose)q.pose=q.act==='leave'||q.act==='enter'?'walk':q.act==='give'?'offer':q.holds?'offer':'stand'}
  const all=[...s.things,...P];if(!all.some(q=>q.lit||q.act==='shine'||q.holdAct==='shine')&&s.things[0]&&!GLOWS.has(s.things[0].kind))s.things[0].lit=true;let one=false;for(const q of all){if(q.lit&&one)q.lit=false;one=one||q.lit}
  return s}
/* The words read() understands, written once for a prompt. */
const VOCAB=`light: ${Object.keys(LIGHTS).join(' ')}
place: ${Object.keys(PLACES).join(' ')}
person: ${PEOPLE.join(' ')}
pose: ${POSES.join(' ')}
thing: ${Object.keys(THINGS).join(' ')}
where: ${Object.keys(X).join(' ')}
change: ${ACTS.join(' ')}`;
window.StoryArt={render,read,word,vocab:VOCAB,LIGHTS,places:Object.keys(PLACES),things:Object.keys(THINGS),people:PEOPLE,poses:POSES,acts:ACTS,diagrams:Object.keys(NEED),moving:Object.keys(NEEDS),shapes:SHAPES,needs:{...NEED,...NEEDS},spots:Object.keys(X)};
}
