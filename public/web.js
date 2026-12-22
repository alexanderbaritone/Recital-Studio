/* Recital Studio on the web.
   The app asks for a few services through claude.use(name), the way it does inside claude.ai. Here this file
   provides them itself: saving files ('downloads') and the AI ('sample', through this site's /api/ask).
   It also registers the service worker (offline use, reminders), asks the browser to keep saved data,
   and offers to install the app. */
(()=>{
const VERSION='1.0.0';
const coarse=matchMedia('(pointer:coarse)').matches;

/* ---------- saving files ---------- */
const downloads={async save({filename,data}){
 const blob=data instanceof Blob?data:new Blob([data]);
 // inside the phone app (mobile/), files go through the app's share sheet
 if(window.RSNative){await RSNative.save(filename,blob);return}
 // on phones, recordings, videos and PDFs go through the share sheet (Save to Files, Drive, AirDrop…)
 if(coarse&&/^(audio|video)\/|pdf/.test(blob.type)&&navigator.canShare){const file=new File([blob],filename,{type:blob.type});
  if(navigator.canShare({files:[file]})){try{await navigator.share({files:[file],title:filename});return}catch(e){if(e&&e.name==='AbortError'){const x=new Error('declined');x.code='declined';throw x}}}}
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000)}};

/* ---------- the AI, through this site's server ---------- */
let ai={state:'checking'};
const CODE='rs-access-code',getCode=()=>{try{return localStorage.getItem(CODE)||''}catch(e){return''}};
const aiReady=(async()=>{
 if(!navigator.onLine){ai={state:'offline'};return null}
 try{const r=await fetch('api/ask',{cache:'no-store'});if(!r.ok){ai={state:'off'};return null}const j=await r.json();ai={state:j.ok?'on':'off',code:j.code};return j.ok?sample:null}
 catch(e){ai={state:'offline'};return null}})();
addEventListener('online',()=>{if(ai.state==='offline')ai={state:'reload'}});

// page images: at most 2000 px on the long side, JPEG unless already small, then base64
async function image(b){
 try{const bm=await createImageBitmap(b),long=Math.max(bm.width,bm.height);
  if(long>2000||b.size>1.5e6){const s=Math.min(1,2000/long),c=document.createElement('canvas');c.width=Math.round(bm.width*s);c.height=Math.round(bm.height*s);
   const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.drawImage(bm,0,0,c.width,c.height);b=await new Promise(r=>c.toBlob(r,'image/jpeg',.88))}}catch(e){}
 const u=new Uint8Array(await b.arrayBuffer());let s='';for(let i=0;i<u.length;i+=0x8000)s+=String.fromCharCode.apply(null,u.subarray(i,i+0x8000));
 return{type:/^image\/(jpeg|png|webp|gif)$/.test(b.type)?b.type:'image/png',data:btoa(s)}}

async function call(prompt,{images,onText,json}={},retry=true){
 const imgs=images&&images.length?await Promise.all(images.map(image)):[];
 let r;try{r=await fetch('api/ask',{method:'POST',headers:{'content-type':'application/json','x-access-code':getCode()},body:JSON.stringify({prompt,images:imgs,json:!!json})})}
 catch(e){throw err('offline','No connection. The AI features need the internet.')}
 if(r.status===401&&retry){const j=await r.clone().json().catch(()=>({}));
  if(j.code==='signin'&&window.RSAuth){if(await RSAuth.require())return call(prompt,{images,onText,json},false);throw err('signin','Sign in to use the AI features.')}
  if(await askCode())return call(prompt,{images,onText,json},false);throw err('code','The AI features need the access code.')}
 if(!r.ok){const j=await r.json().catch(()=>({}));throw err(j.code||'http_'+r.status,j.error||`The AI service couldn't answer (${r.status}).`)}
 // newline-delimited JSON: {"t": more text} … {"done": true} or {"error", "code"}
 const rd=r.body.getReader(),dec=new TextDecoder();let buf='',text='',end=null;
 for(;;){const {value,done}=await rd.read();if(done)break;buf+=dec.decode(value,{stream:true});let i;
  while((i=buf.indexOf('\n'))>=0){const l=buf.slice(0,i).trim();buf=buf.slice(i+1);if(!l)continue;let m;try{m=JSON.parse(l)}catch(e){continue}
   if(typeof m.t==='string'){text+=m.t;if(onText)try{onText({text})}catch(e){}}else end=m}}
 if(end&&end.error)throw err(end.code||'upstream',end.error);
 if(!end)throw err('cut','The answer was cut off. Try again.');
 return{text}}
const err=(code,message)=>Object.assign(new Error(message),{code});
function sample(prompt,opts){return call(prompt,opts||{})}
sample.json=async(prompt,opts)=>{const {text}=await call(prompt,{...(opts||{}),json:true});
 const a=text.indexOf('{'),b=text.lastIndexOf('}'),a2=text.indexOf('['),b2=text.lastIndexOf(']');
 for(const s of [text,a>=0&&b>a?text.slice(a,b+1):'',a2>=0&&b2>a2?text.slice(a2,b2+1):''])if(s)try{return JSON.parse(s)}catch(e){}
 throw err('bad_json','The answer came back in the wrong shape. Try again.')};
sample.limits=async()=>({images:{max:6}});

// the access code, asked once and kept on this device
function askCode(){return new Promise(done=>{const d=document.createElement('dialog');d.className='aidlg';
 d.innerHTML=`<form method="dialog"><h2>Access code</h2><p>This site's owner asks for a code before the AI features can be used. You'll only need to enter it once on this device.</p>
 <label class="field"><span>Code</span><input name="c" autocomplete="off" autocapitalize="off" required></label><p class="err" hidden></p>
 <div class="row"><button type="button" class="pill" value="no">Cancel</button><button class="pill acc" value="ok">Continue</button></div></form>`;
 document.body.append(d);const f=d.querySelector('form');d.querySelector('[value=no]').onclick=()=>d.close('no');
 f.onsubmit=e=>{e.preventDefault();const v=f.c.value.trim();if(!v)return;try{localStorage.setItem(CODE,v)}catch(x){}d.close('ok')};
 d.onclose=()=>{d.remove();done(d.returnValue==='ok')};d.showModal()})}

window.claude={use:async name=>{
 if(name==='downloads')return downloads;
 if(name==='sample'){const s=await aiReady;if(s)return s;throw err('unavailable','AI unavailable')}
 throw err('unavailable',name+' is not available on the web')}};

window.RSWeb={version:VERSION,
 aiOff:()=>ai.state==='offline'?'You\'re offline. The AI features need an internet connection; everything else works offline.':ai.state==='reload'?'You\'re back online. Reload the page to use the AI features.':ai.state==='checking'?'Still connecting to the AI service. Try again in a moment.':'The AI features aren\'t set up on this site yet (the server needs an API key).',
 pushOn:()=>false};

/* ---------- offline, updates, keeping data ---------- */
if('serviceWorker'in navigator&&location.protocol!=='file:'){let asked=false;
 navigator.serviceWorker.register('sw.js').then(reg=>{
  const offer=w=>{if(!w||document.getElementById('updBar'))return;const b=document.createElement('div');b.className='updbar';b.id='updBar';b.setAttribute('role','status');
   b.innerHTML='<span>A new version of Recital Studio is ready.</span><button type="button">Update</button>';b.querySelector('button').onclick=()=>{asked=true;w.postMessage('skip-waiting')};document.body.append(b)};
  if(reg.waiting&&navigator.serviceWorker.controller)offer(reg.waiting);
  reg.addEventListener('updatefound',()=>{const w=reg.installing;w&&w.addEventListener('statechange',()=>{if(w.state==='installed'&&navigator.serviceWorker.controller)offer(w)})});
  setInterval(()=>reg.update().catch(()=>{}),6*3600e3)}).catch(()=>{});
 let reloading=false;const hadSW=!!navigator.serviceWorker.controller;navigator.serviceWorker.addEventListener('controllerchange',()=>{if((hadSW||asked)&&!reloading){reloading=true;location.reload()}})}
// ask the browser not to clear recordings, videos, streak and plans when space runs low
addEventListener('pointerdown',()=>{navigator.storage&&navigator.storage.persist&&navigator.storage.persist().catch(()=>{})},{once:true});

/* ---------- install ---------- */
let prompt=null;const standalone=matchMedia('(display-mode: standalone)').matches||navigator.standalone||!!window.RSNative;
addEventListener('beforeinstallprompt',e=>{e.preventDefault();prompt=e;show()});
addEventListener('appinstalled',()=>{prompt=null;show()});
const ios=/iphone|ipad|ipod/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
function show(){const f=document.querySelector('.homefoot .wrap');if(!f)return;let s=document.getElementById('instB');
 if(standalone){if(s)s.remove();return}
 if(!s){s=document.createElement('span');s.id='instB';f.prepend(s)}
 if(prompt){s.innerHTML='<button type="button" class="pill">Install the app</button>';s.querySelector('button').onclick=async()=>{prompt.prompt();await prompt.userChoice.catch(()=>{});prompt=null;show()}}
 else if(ios)s.textContent='Install: tap Share, then Add to Home Screen.';else s.remove()}
addEventListener('DOMContentLoaded',()=>{show();const v=document.getElementById('appVer');if(v)v.textContent='Version '+VERSION});
})();
