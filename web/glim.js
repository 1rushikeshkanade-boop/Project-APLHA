/* Glim, Paperlight's paper lantern. Glows brighter with every finished task, reacts to each glass, set and skincare step, and hands over the coins.
   Every line and movement is built in: no AI and no requests. garden.js says what was earned. */
{
const {$,esc,LS,R}=window.PL,F=window.Flowers;
const C=Object.assign({fun:true,sound:true},LS.get('glim',{})),saveC=()=>LS.set('glim',C);
const still=()=>matchMedia('(prefers-reduced-motion:reduce)').matches;

/* ---------- the drawing, 160 x 190, feet at the bottom ---------- */
const arm=(x,side)=>`<g transform="translate(${x} 100)"><g class="g-arm ${side}"><path d="M0 0Q${side==='l'?-9:9} 12 ${side==='l'?-5:5} 25" fill="none" stroke="#20424a" stroke-width="7" stroke-linecap="round"/><circle cx="${side==='l'?-5:5}" cy="28" r="7.500" fill="#ffd98a"/><g class="p-flower" transform="translate(${side==='l'?-29:-19} -44)"><svg width="48" height="64" viewBox="0 0 60 80"><use href="#fl-zinnia"/></svg></g></g></g>`;
const eye=x=>`<g transform="translate(${x} 88)"><g class="g-eye"><ellipse rx="8" ry="10" fill="#2a1c14"/><circle cx="2.800" cy="-4" r="3.200" fill="#fff"/><circle cx="-2.500" cy="3.500" r="1.600" fill="#fff"/></g><path class="g-smile" d="M-8 3Q0 -9 8 3" fill="none" stroke="#2a1c14" stroke-width="4.500" stroke-linecap="round"/><path class="g-nap" d="M-8 0Q0 7 8 0" fill="none" stroke="#2a1c14" stroke-width="4" stroke-linecap="round"/></g>`;
const DRAW=`<ellipse class="g-shadow" cx="80" cy="184" rx="38" ry="5"/><g class="g-all">
  <path d="M66 148V176M94 148V176" stroke="#20424a" stroke-width="7" stroke-linecap="round"/><path d="M56 181Q57 171 68 172Q73 175 72 181zM104 181Q103 171 92 172Q87 175 88 181z" fill="#d6453d"/>
  <g class="g-body"><path d="M80 40V24" stroke="#20424a" stroke-width="4"/><circle cx="80" cy="17" r="7.500" fill="none" stroke="#20424a" stroke-width="4.500"/>
    <path d="M80 44C122 44 137 68 137 98S122 151 80 151 23 128 23 98 38 44 80 44z" fill="url(#glPaper)"/>
    <path d="M42 57Q80 66 118 57M28 76Q80 88 132 76M23 98Q80 112 137 98M27 119Q80 134 133 119M41 137Q80 148 119 137" fill="none" stroke="#e79a1f" stroke-width="2.200" opacity=".5"/>
    <path d="M58 38H102L107 50H53z" fill="#0a7d86"/><path d="M55 145H105L100 155H60z" fill="#0a7d86"/>
    <ellipse cx="46" cy="106" rx="8.500" ry="5.500" fill="#ff7d5c" opacity=".75"/><ellipse cx="114" cy="106" rx="8.500" ry="5.500" fill="#ff7d5c" opacity=".75"/>${eye(60)}${eye(100)}
    <path class="g-m calm" d="M71 106Q80 114 89 106" fill="none" stroke="#2a1c14" stroke-width="4" stroke-linecap="round"/><g class="g-m open"><path d="M65 103Q80 107 95 103Q95 125 80 125T65 103z" fill="#6b1f1c"/><path d="M71 119Q80 112 89 119Q86 125 80 125T71 119z" fill="#ff7d6b"/></g><ellipse class="g-m sip" cx="80" cy="110" rx="4.500" ry="5" fill="#6b1f1c"/><ellipse class="g-m nap" cx="80" cy="109" rx="4" ry="3" fill="#6b1f1c"/>
    <g class="p-foam" fill="#fff"><circle cx="54" cy="58" r="11"/><circle cx="70" cy="50" r="13"/><circle cx="88" cy="50" r="12"/><circle cx="104" cy="58" r="11"/><circle cx="42" cy="110" r="8"/><circle cx="52" cy="117" r="7"/><circle cx="118" cy="110" r="8"/><circle cx="108" cy="117" r="7"/></g></g>
  ${arm(30,'l')}${arm(130,'r')}
  <g class="p-glass"><path d="M98 112L104 144H128L134 112z" fill="#dff4f8" opacity=".9"/><path class="g-water" d="M100 118L104.500 142H127.500L132 118z" fill="#38a9c4"/><path d="M116 140L104 100L84 109" fill="none" stroke="#d6453d" stroke-width="3.500" stroke-linejoin="round" stroke-linecap="round"/></g>
  <g class="p-bar"><path d="M22 0H138" stroke="#8a949c" stroke-width="5"/><rect x="6" y="-19" width="11" height="38" rx="3" fill="#2b3338"/><rect x="18" y="-14" width="8" height="28" rx="3" fill="#4d5a62"/><rect x="143" y="-19" width="11" height="38" rx="3" fill="#2b3338"/><rect x="134" y="-14" width="8" height="28" rx="3" fill="#4d5a62"/></g>
  <g class="p-pouch"><path d="M122 118C104 130 106 160 128 161S154 132 140 118z" fill="#8a4b2a"/><path d="M119 119H143L139 111H123z" fill="#a9643b"/><path d="M118 120H144" stroke="#f5c542" stroke-width="4" stroke-linecap="round"/><circle cx="131" cy="141" r="9" fill="#f5c542"/><path d="M131 136V146M126 141H136" stroke="#a86c08" stroke-width="2.500" stroke-linecap="round"/></g>
</g><g class="p-bub" fill="none" stroke="#9fdcea" stroke-width="2.500"><circle cx="22" cy="60" r="7"/><circle cx="140" cy="50" r="9"/><circle cx="128" cy="28" r="5"/><circle cx="38" cy="30" r="5"/></g><g class="p-z" fill="#cfd4ff" font-family="Literata,Georgia,serif" font-weight="700"><text x="122" y="52" font-size="17">z</text><text x="135" y="34" font-size="23">z</text></g>`;
const paper=document.createElement('div');paper.className='gl-defs';paper.setAttribute('aria-hidden','true');paper.innerHTML='<svg width="0" height="0"><radialGradient id="glPaper" cx=".5" cy=".56" r=".62"><stop offset="0" stop-color="#fff3b8"/><stop offset=".5" stop-color="#ffdb70"/><stop offset="1" stop-color="#ffb52e"/></radialGradient></svg>';document.body.append(paper);
/* mood: nap, calm, happy, wow or sip. act: '', drink, lift, wash, cheer, giggle, give, toss or dance. */
const svg=(mood='calm',act='')=>`<svg class="glim m-${mood}${act?' a-'+act:''}" viewBox="0 0 160 190" aria-hidden="true">${DRAW}</svg>`;

/* ---------- what Glim says ---------- */
const SAY={
  drink:['Glug glug glug!','Splash! That was a good one.','Cheers to you!','Ahh, so fresh.','Your body says thank you.'],
  lift:['Look at you go!','Strong! I felt that from here.','Boom! Another one done.','Those arms mean business.','Heavy? You made it look easy.'],
  best:['New best! You beat your old self!','A new record! I need to sit down.'],
  wash:['Squeaky clean!','Ooh, somebody is glowing.','So fresh! And I am the lantern here.'],
  own:['Ticked off! Here are your coins.','You said it and you did it!','One less thing to carry. Well done!'],
  poke:['Hehe, that tickles!','Hey! Careful, I am made of paper.','Boop!','Were you looking for a flower? Finish a task!'],
  water:['All your water, done. You legend!','Not one drop short. So proud of you!','Shabash! You drank it all.'],
  workout:['What a champion! That workout is finished.','You showed up and you did it. Superstar!','Shabash! Sweat today, strong tomorrow.'],
  am:['Good job! Your day starts fresh.','Morning routine done. Look at that glow!'],
  pm:['Good job! Your skin can rest now.','Evening routine done. Sweet dreams, star!'],
  full:['Every single one! I am so bright I can hardly see.','A perfect day. Come on, dance with me!']
};
const TITLE={water:'Water goal reached',workout:'Workout done',am:'Morning skincare done',pm:'Evening skincare done',full:'Everything done today'};
const last={};
/* Never the same line twice in a row. */
const say=k=>{const L=SAY[k];let i=Math.floor(Math.random()*L.length);if(L.length>1&&i===last[k])i=(i+1)%L.length;last[k]=i;return L[i]};

/* ---------- small sounds, made on the phone ---------- */
let audio=null;
function notes(L){if(!C.sound||document.visibilityState==='hidden')return;try{audio=audio||new AudioContext();if(audio.state==='suspended')audio.resume();const t0=audio.currentTime+.02;
  for(const [at,hz,len=.18,vol=.07] of L){const o=audio.createOscillator(),g=audio.createGain();o.type='triangle';o.frequency.value=hz;g.gain.setValueAtTime(0,t0+at);g.gain.linearRampToValueAtTime(vol,t0+at+.012);g.gain.exponentialRampToValueAtTime(.0004,t0+at+len);o.connect(g).connect(audio.destination);o.start(t0+at);o.stop(t0+at+len+.03)}}catch(e){console.warn(e)}}
const SOUND={drink:[[0,420,.1],[.13,470,.1],[.26,530,.14]],lift:[[0,196,.12],[.12,294,.2]],wash:[[0,880,.1,.04],[.09,1175,.1,.04],[.18,1480,.16,.04]],own:[[0,659],[.1,880,.25]],poke:[[0,740,.08],[.08,988,.1]],win:[[0,523],[.12,659],[.24,784],[.36,1047,.5]],full:[[0,523],[.11,659],[.22,784],[.33,1047],[.44,1319],[.58,1047],[.69,1319,.7]]};
const coin=i=>notes([[0,1319+i*40,.07,.05],[.05,1760+i*40,.16,.05]]);

/* ---------- Glim's place on Today ---------- */
const home=$('#glimHome');home.innerHTML=`<button type="button" class="gl-me" data-gl="poke" aria-label="Glim the lantern">${svg()}</button><div class="gl-say"><p></p><span class="gl-run" hidden></span></div>`;
const me=home.querySelector('svg'),line=home.querySelector('p');
let now={done:0,water:0,run:0},busy=0;
function greeting(){const h=new Date().getHours(),n=now.done;
  if(n>=4)return 'We did it all today! Look how bright I am.';if(n===3)return 'Just one flower left. So close!';if(n===2)return 'Halfway there. I can feel myself glowing!';if(n===1)return 'One flower planted! What is next?';
  if(now.water)return 'Nice start! Keep sipping.';if(h<5)return 'It is late. Rest well, we start again in the morning.';if(h<12)return 'Good morning! One glass of water and we are off.';if(h<17)return 'Hello! What shall we finish first?';return 'There is still time. Pick one small thing!'}
const mood=()=>now.done>=4?'wow':now.done||now.water?'happy':new Date().getHours()<5?'nap':'calm';
function settle(){clearTimeout(busy);busy=0;me.setAttribute('class','glim m-'+mood());line.textContent=greeting()}
/* d: {done: tasks finished today out of 4, water: share of the goal, run: days in a row, on: today counts already} */
function paint(d){now=d;home.style.setProperty('--glow',(.25+.75*Math.min(1,(d.done+Math.min(1,d.water)*.5)/4)).toFixed(2));home.classList.toggle('bright',d.done>=4);
  const r=home.querySelector('.gl-run');r.hidden=!d.run;r.innerHTML=d.run?`${FLAME}${d.run} day${d.run===1?'':'s'} in a row${d.on?'':'. Finish one task to keep it'}`:'';if(!busy)settle()}
const FLAME='<svg viewBox="0 0 20 24" aria-hidden="true"><path d="M10 1C12 6 18 9 18 15.500A8 8 0 0 1 2 15.500C2 12 4 10 5.500 7.500 6.500 9 7 10 8 10.500 9 8 9 4 10 1z" fill="#f2702a"/><path d="M10 11.500C11.500 14 14 15 14 18A4 4 0 0 1 6 18C6 15.500 9 14.500 10 11.500z" fill="#ffd04f"/></svg>';

/* ---------- a quick reaction: on Today itself, or popping up when Glim is out of sight ---------- */
const pop=document.createElement('div');pop.id='glimPop';pop.hidden=true;pop.setAttribute('aria-hidden','true');document.body.append(pop);
let popT=0;
const LONG={drink:2200,lift:2200,wash:2100,cheer:2300,giggle:1300};
const inSight=()=>{const r=me.getBoundingClientRect();return !$('#v-day').hidden&&!document.querySelector('.sheetp.on')&&r.top>40&&r.bottom<innerHeight-50};
function react(act,text,sound,extra=''){if(!C.fun)return;notes(SOUND[sound]||[]);const face=act==='drink'?'sip':act==='giggle'||act==='wash'?'happy':'wow';
  if(inSight()){clearTimeout(busy);me.setAttribute('class','glim');me.getBoundingClientRect();me.setAttribute('class',`glim m-${face} a-${act}`);line.innerHTML=esc(text)+extra;busy=setTimeout(settle,LONG[act]);return}
  clearTimeout(popT);pop.innerHTML=`${svg(face,act)}<p>${esc(text)}${extra}</p>`;pop.hidden=false;pop.classList.remove('on');pop.getBoundingClientRect();pop.classList.add('on');popT=setTimeout(()=>{pop.hidden=true},LONG[act]+300)}

/* ---------- the celebration: Glim floats down, praises, and hands over the coins ---------- */
const COIN='<svg class="coin" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="9.500" fill="#c98a12"/><circle cx="10" cy="10" r="7.500" fill="#f5c542"/><path d="M10 10c-2.500-6 2.500-6 0 0 5.700-3.200 5.700 3.200 0 0 2.500 6-2.500 6 0 0-5.700 3.200-5.700-3.200 0 0z" fill="#a86c08"/></svg>';
const party=document.createElement('div');party.id='cheer';party.hidden=true;party.setAttribute('role','dialog');party.setAttribute('aria-modal','true');party.setAttribute('aria-labelledby','cheerT');document.body.append(party);
const queue=[];let at=null,from=null,timers=[];
const later=(f,ms)=>timers.push(setTimeout(f,ms));
/* e: {task, flower, coins, before: coins before this one, run} */
function celebrate(e){if(!C.fun)return false;if(busy)settle();/* a small reaction must not outlast the celebration */queue.push(e);if(!at)queueMicrotask(next);return true}
const PAPER=['#ff7d5c','#ffc93a','#5b8cf0','#e6508f','#5fc48a','#dccffa'];
function next(){if(at)return;const e=queue.shift();if(!e){party.hidden=true;if(from&&from!==document.body&&from.isConnected)from.focus({preventScroll:true});else{const b=$('#dayBody [data-dy=drink]');if(b&&!$('#v-day').hidden&&!document.querySelector('.sheetp.on'))b.focus({preventScroll:true})}from=null;return}
  if(party.hidden)from=document.activeElement;at=e;const full=e.task==='full',L=full?['cornflower','marigold','daisy','moonflower']:[e.flower];pop.hidden=true;
  party.className=full?'full':'';party.innerHTML=`<div class="ch-scene"><div class="ch-purse">${COIN}<b>${Math.max(0,e.before)}</b></div><i class="ch-glow"></i><div class="ch-rain" aria-hidden="true">${still()?'':Array.from({length:full?44:26},(_,i)=>`<i style="left:${(i*37%100)+(i%3)}%;background:${PAPER[i%6]};animation-delay:${(.5+i*.053%1.500).toFixed(2)}s;animation-duration:${(2.200+i%5*.32).toFixed(2)}s"></i>`).join('')}</div>
    <svg class="ch-hill" viewBox="0 0 360 60" preserveAspectRatio="none" aria-hidden="true"><path d="M0 26C80 4 280 4 360 26V60H0z" fill="#3b8a56"/></svg><div class="ch-row">${L.slice(0,2).map(f=>F.svg(f)).join('')}<div class="ch-glim">${svg('wow',full?'dance':'give')}</div>${L.slice(2).map(f=>F.svg(f)).join('')}</div></div>
   <div class="ch-text"><h2 id="cheerT">${TITLE[e.task]}!</h2><p>${esc(say(e.task))}</p>${e.run>1?`<p class="ch-run">${FLAME}${e.run} days in a row</p>`:''}<button type="button" class="btn" data-gl="collect">${e.coins?`Collect ${e.coins} coins`:'Hooray!'}</button></div>`;
  party.hidden=false;party.querySelector('.btn').focus({preventScroll:true});later(()=>notes(SOUND[full?'full':'win']),still()?0:550)}
/* The coins hop from the pouch to the purse one by one, and the purse counts up. */
function collect(){const e=at;if(!e||e.taken)return;e.taken=true;const b=party.querySelector('.btn'),purse=party.querySelector('.ch-purse'),num=purse.querySelector('b');b.disabled=true;
  if(!e.coins||still()){num.textContent=Math.max(0,e.before+e.coins);finish(e.coins?500:0);return}
  const g=party.querySelector('.ch-glim'),s=party.querySelector('.ch-glim svg');s.setAttribute('class','glim m-happy a-toss');const n=Math.min(10,e.coins),A=g.getBoundingClientRect(),B=purse.querySelector('.coin').getBoundingClientRect(),x0=A.left+A.width*.82,y0=A.top+A.height*.72,dx=B.left+B.width/2-x0,dy=B.top+B.height/2-y0;
  for(let i=0;i<n;i++){const c=document.createElement('i');c.className='ch-coin';c.innerHTML=COIN;c.style.left=x0-13+'px';c.style.top=y0-13+'px';party.append(c);
    c.animate([{transform:'scale(.3)',opacity:0},{transform:`translate(${dx*.3+(i%2?26:-22)}px,${Math.min(-60,dy*.55)}px) scale(1.250) rotate(${i%2?120:-120}deg)`,opacity:1,offset:.45,easing:'cubic-bezier(.5,0,.8,.6)'},{transform:`translate(${dx}px,${dy}px) scale(.8)`,opacity:1}],{duration:620,delay:i*75,fill:'both',easing:'cubic-bezier(.2,.7,.5,1)'});
    later(()=>{c.remove();num.textContent=Math.max(0,Math.round(e.before+e.coins*(i+1)/n));purse.classList.remove('hop');purse.getBoundingClientRect();purse.classList.add('hop');coin(i)},620+i*75)}
  finish(620+n*75+550)}
function finish(ms){if(ms)later(close,ms);else close()}
function close(){for(const t of timers)clearTimeout(t);timers=[];at=null;next()}
party.addEventListener('click',e=>{if(!at)return;if(e.target.closest('[data-gl=collect]'))collect();else if(at.taken)close()});
/* Back and Escape take the coins at once. */
const back=window.plBack;window.plBack=()=>{if(at){close();return true}return back()};
addEventListener('keydown',e=>{if(!at)return;if(e.key==='Escape'){e.stopImmediatePropagation();close()}else if(e.key==='Tab')e.preventDefault()},true);

/* ---------- noticing what the user does ---------- */
let changed=false;addEventListener('pl-day',()=>{changed=true});
document.addEventListener('click',()=>{changed=false},true);
document.addEventListener('click',e=>{const t=e.target.closest&&e.target.closest('[data-dy]');if(!t||!changed||queue.length||at)return;const a=t.dataset.dy;
  if(a==='drink')react('drink',say('drink'),'drink');
  else if(a==='saveset')react('lift',say(/^New best/.test($('#toast').textContent)?'best':'lift'),'lift');
  else if(a==='skin'&&t.getAttribute('aria-checked')==='false')react('wash',say('wash'),'wash')});
home.addEventListener('click',e=>{if(e.target.closest('[data-gl=poke]'))react('giggle',say('poke'),'poke')});
/* An own or challenge task: a quick cheer, with its flower and coins. */
const cheer=(flower,coins)=>{react('cheer',say('own'),'own',`<span>${F.svg(flower)}${coins?`${COIN}<b>+${coins}</b>`:''}</span>`);return C.fun};

const settings=()=>[['fun','Reactions and celebrations','Glim cheers for you and hands over your coins'],['sound','Sounds','Short sounds when Glim reacts']].map(([k,n,s])=>`<div class="sw"><span>${n}<small>${s}</small></span><button type="button" class="tg" role="switch" data-glset="${k}" aria-checked="${C[k]}" aria-label="${n}"></button></div>`).join('');
document.addEventListener('click',e=>{const t=e.target.closest&&e.target.closest('[data-glset]');if(!t)return;const k=t.dataset.glset;C[k]=!C[k];saveC();t.setAttribute('aria-checked',C[k]);if(k==='sound')notes(SOUND.own)});
window.Glim={paint,celebrate,cheer,settings,svg,say:SAY};
}
