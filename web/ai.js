/* Paperlight AI: the one place that talks to Anthropic, with the person's own key.
   Rule: PLAI.ask runs only from a button the person pressed to make something. Opening, reading, typing and choosing never call it. */
{
const {esc,NAT,LS}=window.PL;

/* ---------- models and prices (US dollars per million tokens, platform.claude.com pricing, December 2026) ---------- */
const MODELS={
  haiku:{id:'claude-haiku-5-5',name:'Haiku 5.5',about:'Lowest cost',in:.1,out:.5},
  sonnet:{id:'claude-sonnet-5-6',name:'Sonnet 5.6',about:'Better writing',in:2,out:10},
  opus:{id:'claude-opus-5-6',name:'Opus 5.6',about:'Best for hard chapters',in:4,out:20}};
const MAX_CHARS=300000; /* about 95k tokens: above 100k, Haiku costs five times more */
const model=()=>MODELS[LS.get('storyModel','haiku')]||MODELS.haiku;
const money=d=>d<.01?'under 1¢':d<1?`about ${Math.round(d*100)}¢`:`about $${d.toFixed(2)}`;
/* chars: book text sent; extra: tokens of instructions and pictures; out: tokens expected back */
const guess=(m,chars,extra,out)=>money(((chars/3.2+extra)*m.in+out*m.out)/1e6);

/* ---------- the person's API key: Android's secure storage when the app offers it, else this browser ---------- */
const KEY={
  get(){try{if(NAT&&NAT.secretGet)return NAT.secretGet('anthropicKey')||''}catch(e){}return LS.get('anthropicKey','')||''},
  set(v){try{if(NAT&&NAT.secretSet){NAT.secretSet('anthropicKey',v);return}}catch(e){}if(v)LS.set('anthropicKey',v);else try{localStorage.removeItem('pl.anthropicKey')}catch(e){}},
  looksRight:v=>/^sk-ant-(?!admin)[\w-]{20,}$/.test(v)};
const keyForm=()=>`<form class="cv-key" data-st="key"><input type="password" autocomplete="off" spellcheck="false" placeholder="sk-ant-…" aria-label="Anthropic API key"><button class="btn" style="height:46px">Save key</button></form>`;
/* price: a function from model to text, or nothing */
const modelList=price=>`<div class="cv-m" role="radiogroup" aria-label="AI model">${Object.entries(MODELS).map(([k,m])=>`<button role="radio" data-st="model" data-model="${k}" aria-checked="${m===model()}"><span><b>${m.name}</b><small>${m.about}</small></span><em>${price?esc(price(m)):''}</em></button>`).join('')}</div>`;

/* ---------- schema and checking helpers ---------- */
const S={en:a=>({type:'string',enum:a}),ob:properties=>({type:'object',properties,required:Object.keys(properties),additionalProperties:false}),ar:items=>({type:'array',items}),str:{type:'string'},yes:{type:'boolean'},int:{type:'integer'}};
const pick=(v,a,d)=>a.includes(v)?v:d,text=(v,n)=>String(v??'').replace(/\s+/g,' ').trim().slice(0,n);

/* ---------- the request ---------- */
class AIError extends Error{}
let sdk;function loadSDK(){return sdk||(sdk=new Promise((res,rej)=>{if(window.AnthropicSDK)return res(window.AnthropicSDK.Anthropic);const t=document.createElement('script');t.src='anthropic.min.js';t.onload=()=>res(window.AnthropicSDK.Anthropic);t.onerror=()=>{sdk=null;t.remove();rej(new AIError('Part of the app did not load. Close Paperlight and open it again.'))};document.head.append(t)}))}
/* noun: what is being made, for messages: "story", "answer" or "animation" */
function explain(e,noun){
  const A=window.AnthropicSDK&&window.AnthropicSDK.Anthropic;
  if(e instanceof AIError)return e.message;
  if(A){
    if(e instanceof A.APIUserAbortError)return '';
    if(e instanceof A.AuthenticationError)return 'Anthropic did not accept this API key. Check it in Settings, under AI features.';
    if(e instanceof A.PermissionDeniedError)return 'This API key is not allowed to use the chosen model. Pick another model or key.';
    if(e instanceof A.RateLimitError)return 'Your Anthropic account has reached its limit for now. Wait a minute and try again.';
    if(e instanceof A.APIConnectionError)return /(^|\.)claude\.(ai|com)$|claudeusercontent/.test(location.hostname)?'AI features only work in the Paperlight app, not on this web page.':'Paperlight could not reach Anthropic. Check your internet connection and try again.';
    if(e instanceof A.BadRequestError&&/credit/i.test(e.message))return 'Your Anthropic account has no credit left. Add some in the Claude Console, then try again.';
    if(e instanceof A.InternalServerError)return 'Anthropic is busy right now. Try again in a few minutes.';
    if(e instanceof A.APIError)return `Anthropic could not make this ${noun}: `+text(e.error&&e.error.error&&e.error.error.message||e.message,200)}
  console.error(e);return `The ${noun} could not be made. Try again.`}
/* Returns {raw, cost, model}. With a schema raw is an object, without one it is plain text, which costs fewer tokens. onText gets everything written so far. */
async function ask({noun,system,schema,content,effort,maxTokens=32000,signal,onText}){
  const m=model(),A=await loadSDK(),client=new A({apiKey:KEY.get(),dangerouslyAllowBrowser:true});
  const params={model:m.id,max_tokens:maxTokens,system,output_config:schema?{effort,format:{type:'json_schema',schema}}:{effort},messages:[{role:'user',content}]};
  /* A wrongly declined request is retried on the model Anthropic recommends. Haiku has no such fallback. */
  if(m!==MODELS.haiku){params.betas=['server-side-fallback-2026-07-01'];params.fallbacks='default'}
  /* One press is one paid request, so an unusable reply is reported and never asked for again by itself. */
  const stream=client.beta.messages.stream(params,{signal});if(onText)stream.on('text',(d,all)=>onText(all));
  const msg=await stream.finalMessage(),cost=(msg.usage.input_tokens*m.in+msg.usage.output_tokens*m.out)/1e6;
  if(msg.stop_reason==='schema_enforcement_failed')throw new AIError(`The AI sent back an unreadable ${noun}. Try again.`);
  if(msg.stop_reason==='refusal')throw new AIError(`The AI declined to make this ${noun}. Try another model or fewer pages.`);
  if(msg.stop_reason!=='end_turn')throw new AIError(`The ${noun} was cut off before the end. Try again, or choose fewer pages.`);
  const blocks=msg.content.filter(b=>b.type==='text');
  if(!schema){const raw=blocks.map(b=>b.text).join('').trim();if(!raw)throw new AIError(`The AI sent back an empty ${noun}. Try again.`);return{raw,cost,model:m.name}}
  try{return{raw:JSON.parse(blocks[blocks.length-1].text),cost,model:m.name}}catch(e){throw new AIError(`The AI sent back an unreadable ${noun}. Try again.`)}}

/* ---------- a button that says something is ready while the person reads on ---------- */
function pill(label,fn){unpill();const b=document.createElement('button');b.id='stPill';b.textContent=label;b.onclick=()=>{b.remove();fn()};document.body.append(b);setTimeout(()=>b.remove(),12000)}
function unpill(){const b=document.getElementById('stPill');if(b)b.remove()}

window.PLAI={MODELS,MAX_CHARS,model,money,guess,KEY,keyForm,modelList,S,pick,text,AIError,explain,ask,pill,unpill};
}
