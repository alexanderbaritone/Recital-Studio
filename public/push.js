/* Reminders while the app is closed (Web Push).
   The app works out the reminders for the coming week (streak reminders and the planner's sessions, countdowns
   and weekly review) and sends them to this site's server whenever they change. The server sends a push when
   one is due; the service worker fetches the text and shows it. While the app is visible, the in-app reminders
   handle it instead, so nothing arrives twice.
   Inside the phone app (mobile/, window.RSNative), the same reminders are scheduled as notifications on the phone
   itself instead, so nothing goes to the server. */
(()=>{
const $=id=>document.getElementById(id);
if(!$('mPush')||location.protocol==='file:')return;
const KEY='rs-push';
let st=(()=>{try{return JSON.parse(localStorage.getItem(KEY)||'null')}catch(e){return null}})()||{};
const keep=()=>{try{localStorage.setItem(KEY,JSON.stringify(st))}catch(e){}};
const rnd=()=>{const a=new Uint8Array(24);crypto.getRandomValues(a);return btoa(String.fromCharCode(...a)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')};
const NATIVE=window.RSNative||null;
const supported=!!NATIVE||('serviceWorker'in navigator&&'PushManager'in window&&'Notification'in window);
const ios=/iphone|ipad|ipod/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
const standalone=!!NATIVE||matchMedia('(display-mode: standalone)').matches||navigator.standalone;
let pub=null;const keyReady=fetch('api/push/key',{cache:'no-store'}).then(r=>r.ok?r.json():null).then(j=>(pub=j&&j.key)||null).catch(()=>null);
RSWeb.pushOn=()=>NATIVE?!!st.native:!!(st.on&&'Notification'in window&&Notification.permission==='granted');
// the welcome questions turn reminders on through this, and show what it says
RSWeb.pushEnable=async()=>{await enable();return{on:RSWeb.pushOn(),msg:$('mPushS').textContent}};

const post=(path,body,keepalive)=>fetch('api/push/'+path,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({id:st.id,key:st.key,...body}),keepalive});
const u8=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')+'==='.slice((s.length+3)%4)),c=>c.charCodeAt(0));
// the service worker reads the device id from here to collect a reminder's text
async function shareId(){try{const c=await caches.open('rs-meta');await c.put('push-id',new Response(JSON.stringify({id:st.id,key:st.key})))}catch(e){}}

async function enable(){const out=$('mPushS');out.textContent='';
 if(NATIVE){let ok=false;try{ok=await NATIVE.call('notify-permission')}catch(e){}
  if(!ok){st.native=false;keep();paint();$('mPushS').textContent='Notifications are off for Recital Studio. Turn them on in your phone\'s Settings, then try again.';return}
  st.native=true;st.last='';keep();await sync(true);paint();$('mPushS').textContent='On. Reminders will arrive even when Recital Studio is closed.';return}
 if(!supported){out.textContent='This browser can\'t receive reminders while the app is closed.';return}
 if(ios&&!standalone){out.textContent='On iPhone and iPad, add Recital Studio to your Home Screen first (Share, then Add to Home Screen), open it from there, and turn this on.';return}
 if(!(await keyReady)){out.textContent='Reminders from the server aren\'t set up on this site.';return}
 const p=await Notification.requestPermission().catch(()=>'denied');if(p!=='granted'){out.textContent='Notifications weren\'t allowed. Allow them in the browser\'s site settings, then try again.';paint();return}
 try{const reg=await navigator.serviceWorker.ready;let sub=await reg.pushManager.getSubscription();
  if(!sub)sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:u8(pub)});
  if(!st.id){st.id=rnd();st.key=rnd()}
  const r=await post('subscribe',{sub:sub.toJSON()});if(!r.ok)throw new Error(r.status);
  st.on=true;st.last='';keep();await shareId();await sync(true);paint();out.textContent='On. Reminders will arrive even when Recital Studio is closed.'}
 catch(e){out.textContent='Reminders couldn\'t be turned on here. Try again later.'}}
async function disable(){if(NATIVE){st.native=false;keep();paint();NATIVE.call('schedule',{items:[]}).catch(()=>{});$('mPushS').textContent='Off.';return}
 st.on=false;keep();paint();
 try{const reg=await navigator.serviceWorker.ready,sub=await reg.pushManager.getSubscription();if(sub)await sub.unsubscribe()}catch(e){}
 if(st.id)post('unsubscribe',{}).catch(()=>{});$('mPushS').textContent='Off.'}

/* ---------- the coming week's reminders, from the streak and the planner ---------- */
const pad=n=>String(n).padStart(2,'0'),dk=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const at=(d,t)=>{const [h,m]=(t||'18:00').split(':').map(Number),x=new Date(d);x.setHours(h,m,0,0);return x.getTime()};
const wd=d=>(d.getDay()+6)%7;
function items(){const now=Date.now(),out=[],read=k=>{try{return JSON.parse(localStorage.getItem(k)||'{}')}catch(e){return{}}};
 const S=read('rs-streak'),P=read('rs-plan'),days=S.days||{},goal=S.goal||10;
 const mins=k=>{const D=days[k];return D?(D.s||0)/60+(D.m||0):0},met=k=>mins(k)>=goal;
 const t0=new Date();t0.setHours(12,0,0,0);
 let streak=0;{const d=new Date(t0);if(!met(dk(d)))d.setDate(d.getDate()-1);while(met(dk(d))){streak++;d.setDate(d.getDate()-1)}}
 for(let i=0;i<7;i++){const d=new Date(t0);d.setDate(d.getDate()+i);const k=dk(d),today=i===0;
  // streak reminders: not on a day whose goal is already reached
  if(S.rem&&S.rem.on&&!(today&&met(k))){const left=Math.max(1,Math.ceil(goal-(today?mins(k):0)));
   out.push({at:at(d,S.rem.time),tag:'streak-'+k,url:'./#streak',body:streak&&today?`Time to practise. ${left} minutes today keeps your ${streak}-day streak going.`:`Time to practise: ${goal} minutes today ${streak?'keeps your streak going':'starts a new streak'}.`});
   if(S.rem.late&&(today?streak>0:true))out.push({at:at(d,'21:30'),tag:'late-'+k,url:'./#streak',body:today?`Your ${streak}-day practice streak ends at midnight. ${left} minutes is enough to keep it.`:'Haven\'t practised yet today? Your streak ends at midnight. A few minutes keeps it.'})}
  // the planner
  const set=P.set||{};if(!set.on)continue;
  for(const p of P.plans||[]){if(!(p.days||[]).includes(wd(d))||(p.from&&k<p.from))continue;const end=p.until||'';if(end&&k>end)continue;
   const key=k+'|'+p.id;if(P.done&&P.done[key]===true)continue;if(today&&mins(k)>=p.min*.9)continue;
   out.push({at:at(d,p.time)-(+set.lead||0)*60000,tag:'plan-'+key,url:'./#plan',body:`${set.lead?`At ${p.time}: `:'Practice now: '}${p.what}, ${p.min} min.`})}
  if(set.count!==false)for(const e of P.events||[]){if(e.type==='lesson'||e.type==='rehearsal')continue;const n=Math.round((new Date(e.date+'T12:00:00')-d)/864e5);
   if([30,14,7,3,1,0].includes(n))out.push({at:at(d,'09:00'),tag:`count-${e.id}-${n}`,url:'./#plan',body:n===0?`Today: ${e.title}${e.time?' at '+e.time:''}. You've prepared for this. Enjoy it!`:`${e.title} is in ${n} ${n===1?'day':'days'}.`})}
  if(set.cons!==false&&wd(d)===0&&(P.plans||[]).length)out.push({at:at(d,'09:00'),tag:'week-'+k,url:'./#plan',body:'A new week of practice. Open the planner to see how last week went and what\'s planned.'})}
 return out.filter(x=>x.at>now+30000).sort((a,b)=>a.at-b.at).slice(0,150)}

let timer=0;
async function sync(force,keepalive){if(!RSWeb.pushOn()||!(st.id||NATIVE))return;const list=items(),sig=JSON.stringify(list);
 // send only when something changed, and at least once a day so the week stays covered
 const day=new Date().toDateString();if(!force&&sig===st.last&&st.day===day)return;
 try{if(NATIVE){await NATIVE.call('schedule',{items:list});st.last=sig;st.day=day;keep();return}
  const r=await post('schedule',{items:list},keepalive);if(r.ok){st.last=sig;st.day=day;keep()}}catch(e){}}
const later=()=>{clearTimeout(timer);timer=setTimeout(()=>sync(),8000)};
addEventListener('rs-practice',later);addEventListener('rs-plan',later);
document.addEventListener('visibilitychange',()=>{if(document.hidden)sync(false,true)});
setTimeout(()=>{if(RSWeb.pushOn())(NATIVE?Promise.resolve():shareId()).then(()=>sync())},4000);

/* ---------- the switch on the streak page ---------- */
async function paint(){const box=$('mPush');const on=RSWeb.pushOn();
 if(!supported){box.innerHTML='This browser can\'t receive reminders while the app is closed. Use the calendar reminder below.';return}
 if(!NATIVE&&!(await keyReady)){box.innerHTML='Not set up on this site yet. Use the calendar reminder below.';return}
 box.innerHTML=`<label class="check"><input type="checkbox" id="mPushOn" ${on?'checked':''}> Remind me even when Recital Studio is closed</label>
 <span class="small" id="mPushS" role="status">${ios&&!standalone?'On iPhone and iPad this works once the app is on your Home Screen.':'Covers your streak reminders and the practice planner\'s reminders.'}</span>`;
 $('mPushOn').onchange=e=>e.target.checked?enable():disable()}
addEventListener('rs-view',e=>{if(e.detail==='streak')paint()});paint();
})();
