{
/* Practice streak and reminders. Practice time counts while a practice tool is in use: while you interact with it,
   or while it makes sound (exercises, metronome, drones, recordings). A day counts once it reaches the daily goal.
   Reminders are opt-in: in the desktop app (real notifications), in a browser tab that allows notifications,
   in your calendar (a daily event with an alert), and as a banner in the app. */
const $=id=>document.getElementById(id),esc=RS.esc;
const KEY='rs-streak';
let S={goal:10,days:{},rem:{on:false,time:'18:00',late:true},sent:{}};
try{const o=JSON.parse(localStorage.getItem(KEY)||'{}');S={...S,...o,rem:{...S.rem,...(o.rem||{})},days:o.days||{},sent:o.sent||{}}}catch(e){}
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}};
const dk=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const today=()=>dk(new Date());
const back=(n,from=new Date())=>{const d=new Date(from);d.setHours(12,0,0,0);d.setDate(d.getDate()-n);return dk(d)};
const day=k=>S.days[k]||(S.days[k]={s:0,m:0});
const mins=k=>{const d=S.days[k];return d?d.s/60+(d.m||0):0};
const met=k=>{const d=S.days[k];return !!(d&&(d.ok||mins(k)>=S.goal))};
function streak(){let n=0,i=met(today())?0:1;while(met(back(i))){n++;i++}return n}
function best(){const ks=Object.keys(S.days).filter(met).sort();let b=0,run=0,prev=null;
 for(const k of ks){const d=new Date(k+'T12:00:00');run=prev&&Math.round((d-prev)/864e5)===1?run+1:1;b=Math.max(b,run);prev=d}return b}
const left=()=>Math.max(0,Math.ceil(S.goal-mins(today())));

/* ---------- counting practice time ---------- */
const QUIET=new Set(['home','repertoire','streak','']);let view='',lastInt=0,lastSound=0,drones=0;
RS.ping=()=>{lastSound=Date.now()};
for(const ev of['pointerdown','keydown','input','wheel'])addEventListener(ev,()=>{lastInt=Date.now()},{capture:true,passive:true});
addEventListener('rs-view',e=>{view=e.detail;paint()});
const M=window.MUS;if(M){const t=M.tone,c=M.click,d=M.drone;M.tone=(...a)=>{RS.ping();return t(...a)};M.click=(...a)=>{RS.ping();return c(...a)};
 M.drone=(...a)=>{const o=d(...a);drones++;let on=true;const st=o.stop;return{...o,stop:(...b)=>{if(on){on=false;drones--}return st(...b)}}}}
let lastTick=Date.now();
setInterval(()=>{const now=Date.now(),dt=Math.min(10,(now-lastTick)/1000);lastTick=now;if(QUIET.has(view))return;
 const sound=now-lastSound<8000||drones>0||(M&&M.playing()),act=document.visibilityState==='visible'&&now-lastInt<120000;
 if(!sound&&!act)return;const k=today(),was=met(k),D=day(k);D.s+=dt;const sc=RS.sec||'other';D.x=D.x||{};D.x[sc]=(D.x[sc]||0)+dt;if(!was&&met(k)){D.ok=true;celebrate()}save();paint()},5000);

/* ---------- drawing ---------- */
const flame='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5c.6 3.4-1.4 5-2.9 6.8C7.6 11 6.5 12.6 6.5 15a5.5 5.5 0 0 0 11 0c0-2.3-1-4-2.2-5.4-.2 1.3-.8 2.2-1.8 2.6.6-3.8-.3-7.2-1.5-9.7z"/></svg>';
function chip(){const n=streak(),k=today(),p=Math.min(1,mins(k)/S.goal);const c=$('stkChip');c.querySelector('b').textContent=n;
 c.style.setProperty('--p',p);c.classList.toggle('done',met(k));
 c.setAttribute('aria-label',`Practice streak: ${n} ${n===1?'day':'days'}. Today ${Math.floor(mins(k))} of ${S.goal} minutes.`)}
function bar(){const b=$('stkBar'),k=today(),n=streak(),now=new Date(),[h,m]=S.rem.time.split(':').map(Number),due=now.getHours()*60+now.getMinutes()>=h*60+m;
 const show=S.rem.on&&due&&!met(k)&&S.sent['bar-'+k]!=='x'&&view!=='streak';b.hidden=!show;if(!show)return;
 $('stkBarT').textContent=n?`Practise ${left()} more ${left()===1?'minute':'minutes'} today to keep your ${n}-day streak.`:`Time to practise: ${left()} ${left()===1?'minute':'minutes'} today starts a new streak.`}
function page(){if($('v-streak').hidden)return;const k=today(),n=streak(),mn=mins(k);
 $('stkN').textContent=n;$('stkNl').textContent=n===1?'day streak':'day streak';$('stkBest').textContent=best();$('stkTotal').textContent=Object.keys(S.days).filter(met).length;
 $('stkToday').textContent=`${Math.floor(mn)} of ${S.goal} min`;$('stkProg').style.width=Math.min(100,mn/S.goal*100)+'%';
 $('stkMsg').textContent=met(k)?(n>1?`Done for today. ${n} days in a row.`:'Done for today. Come back tomorrow to start a streak.'):n?`${left()} more ${left()===1?'minute':'minutes'} keeps your streak going.`:`${left()} ${left()===1?'minute':'minutes'} today starts your streak.`;
 // last five weeks, Monday first
 const t=new Date();t.setHours(12,0,0,0);const dow=(t.getDay()+6)%7,start=new Date(t);start.setDate(t.getDate()-dow-28);const cells=[];
 for(let i=0;i<35;i++){const d=new Date(start);d.setDate(start.getDate()+i);const kk=dk(d),fut=d>t,mm=mins(kk);
  cells.push(`<span class="${fut?'fut':met(kk)?'ok':mm>0?'part':''}${kk===k?' now':''}" title="${d.toLocaleDateString(undefined,{weekday:'short',day:'numeric',month:'short'})}: ${fut?'':Math.round(mm)+' min'}">${d.getDate()}</span>`)}
 $('stkCal').innerHTML=['M','T','W','T','F','S','S'].map(x=>`<b>${x}</b>`).join('')+cells.join('');
 $('stkGoal').value=S.goal;$('remOn').checked=S.rem.on;$('remTime').value=S.rem.time;$('remLate').checked=S.rem.late;$('remBox').classList.toggle('off',!S.rem.on)}
function paint(){chip();bar();page();tray();dispatchEvent(new CustomEvent('rs-practice'))}
// read-only view of the log for the monthly chart
RS.practiceLog=()=>({days:S.days,goal:S.goal,today:today()});
function celebrate(){const n=streak();$('stkToast').textContent=n>1?`Goal reached: ${n}-day streak!`:'Goal reached for today!';$('stkToast').hidden=false;setTimeout(()=>{$('stkToast').hidden=true},4500);
 if(window.MUS&&MUS.playing&&!MUS.playing())try{const a=MUS.actx(),t0=a.currentTime+.05;[72,76,79].forEach((m,i)=>MUS.tone(t0+i*.09,m,.35,.08,'piano'))}catch(e){}}

/* ---------- reminders ---------- */
let D=null;const hasApp=()=>!!(D&&D.notification);
async function notify(body){if(hasApp()){try{await D.notification.show({body});return true}catch(e){return false}}
 // with reminders from the server on, a hidden page leaves the alert to them, so it doesn't come twice
 if(window.RSWeb&&RSWeb.pushOn()&&document.hidden)return true;
 try{if('Notification'in window&&Notification.permission==='granted'){
  const reg=navigator.serviceWorker&&await navigator.serviceWorker.getRegistration().catch(()=>null);
  if(reg){await reg.showNotification('Recital Studio',{body,tag:'rs-'+Date.now(),icon:'icons/icon-192.png',badge:'icons/badge-96.png',data:{url:'./#streak'}});return true}
  new Notification('Recital Studio',{body,tag:'rs-practice',icon:'icons/icon-192.png'});return true}}catch(e){}return false}
function due(){if(!S.rem.on)return;const now=new Date(),k=today(),n=streak(),cur=now.getHours()*60+now.getMinutes(),[h,m]=S.rem.time.split(':').map(Number);
 if(met(k))return;
 if(cur>=h*60+m&&!S.sent[k]){S.sent[k]=1;save();notify(n?`Time to practise. ${left()} minutes today keeps your ${n}-day streak going.`:`Time to practise: ${left()} minutes today starts a new streak.`)}
 if(S.rem.late&&n>0&&cur>=21*60+30&&cur>h*60+m&&S.sent[k]!==2){S.sent[k]=2;save();notify(`Your ${n}-day practice streak ends at midnight. ${left()} minutes is enough to keep it.`)}
 // keep the sent list short
 const ks=Object.keys(S.sent);if(ks.length>40){for(const x of ks.sort().slice(0,ks.length-20))delete S.sent[x];save()}}
setInterval(()=>{due();bar()},30000);
// the planner sends its reminders through the same channels
RS.notify=body=>notify(body);RS.notifyReady=()=>hasApp()||('Notification'in window&&Notification.permission==='granted');
async function status(){const out=[];
 // desktop app (only where the page offers it)
 if($('mDesk')){ if(hasApp()){let st='prompt';try{st=await D.permissions.state('notifications')}catch(e){}
  $('mDesk').innerHTML=st==='granted'?'<b class="good">On.</b> Notifications come from the Recital Studio app while it is open or in the menu bar.':st==='denied'?'Notifications were turned off for this app. <button type="button" class="pill" id="deskManage">Change permissions</button>':'<button type="button" class="pill acc" id="deskAllow">Allow notifications</button>'}
 else{let st='unavailable';try{st=D&&D.install?await D.install.state():'unavailable'}catch(e){}
  $('mDesk').innerHTML=st==='available'?'<button type="button" class="pill acc" id="deskInstall">Install Recital Studio as an app</button> Then open it from your apps and turn reminders on there. Notifications come while the app is open, or kept in the menu bar.':st==='installed'?(D.install.open?'<button type="button" class="pill acc" id="deskOpen">Open the Recital Studio app</button> and turn reminders on there.':'Recital Studio is installed: open it from your apps and turn reminders on there.'):'Available in the Claude desktop app for Mac and Windows: open Recital Studio there and choose Install as app.'}}
 // browser
 const N='Notification'in window?Notification.permission:'none',framed=window.top!==window;
 $('mWeb').innerHTML=N==='granted'?'<b class="good">On</b> while Recital Studio is open in this tab.':N==='denied'?(framed?'Blocked: this page is shown inside another site, which doesn\'t allow notifications. Use your calendar instead.':'Blocked in this browser\'s site settings. Allow notifications for this site there, then come back.'):N==='none'?'This browser does not offer notifications.':`<button type="button" class="pill" id="webAllow">Allow browser notifications</button> Only while Recital Studio is open in a tab.${framed?' Inside claude.ai most browsers refuse.':''}`}
async function deskSetup(){try{await D.permissions.request(['notifications','menu-bar'])}catch(e){}status();tray(true)}
$('remBox').addEventListener('click',async e=>{const b=e.target.closest('button');if(!b)return;
 if(b.id==='deskInstall'){try{await D.install.request()}catch(x){}status()}
 else if(b.id==='deskOpen'){try{await D.install.open()}catch(x){}}
 else if(b.id==='deskAllow')deskSetup();
 else if(b.id==='deskManage'){try{await D.permissions.manage()}catch(x){}status()}
 else if(b.id==='webAllow'){try{await Notification.requestPermission()}catch(x){}status()}
 else if(b.id==='remTest'){const ok=await notify('This is how your practice reminder will look.');$('remTestS').textContent=ok?'Sent.':'No notifications here yet: allow them above, or use the calendar reminder.'}
 else if(b.id==='remIcs')ics()});
function ics(){const [h,m]=S.rem.time.split(':').map(Number),d=new Date();if(d.getHours()*60+d.getMinutes()>=h*60+m)d.setDate(d.getDate()+1);
 const p=n=>String(n).padStart(2,'0'),dt=`${d.getFullYear()}${p(d.getMonth()+1)}${p(d.getDate())}T${p(h)}${p(m)}00`,u=new Date(),stamp=`${u.getUTCFullYear()}${p(u.getUTCMonth()+1)}${p(u.getUTCDate())}T${p(u.getUTCHours())}${p(u.getUTCMinutes())}${p(u.getUTCSeconds())}Z`;
 const text=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Recital Studio//Practice reminder//EN','CALSCALE:GREGORIAN','BEGIN:VEVENT',`UID:rs-practice-${Date.now().toString(36)}@recital-studio`,`DTSTAMP:${stamp}`,`DTSTART:${dt}`,`DURATION:PT${Math.max(5,S.goal)}M`,'RRULE:FREQ=DAILY',
  'SUMMARY:Practice (Recital Studio)',`DESCRIPTION:${S.goal} minutes of practice keeps your streak going. Open Recital Studio and pick a tool.`,'BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:Time to practise','TRIGGER:PT0M','END:VALARM','END:VEVENT','END:VCALENDAR'].join('\r\n')+'\r\n';
 const blob=new Blob([text],{type:'text/calendar'}),name='Practice reminder.ics';
 (async()=>{const dl=window.claude&&window.claude.use?await window.claude.use('downloads').catch(()=>null):null;
  if(dl){try{await dl.save({filename:name,data:blob});$('remIcsS').textContent='Saved. Open the file to add the daily reminder to your calendar.'}catch(e){if(e&&e.code!=='declined')$('remIcsS').textContent='The file could not be saved here.'}}
  else{const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.append(a);a.click();a.remove();$('remIcsS').textContent='Saved. Open the file to add the daily reminder to your calendar.'}})()}

/* ---------- the desktop app: icon, and a menu bar item that keeps reminders coming with the window closed ---------- */
function icon(size,fg,bg){const c=document.createElement('canvas');c.width=c.height=size;const g=c.getContext('2d'),s=size/24;
 if(bg){g.fillStyle=bg;g.beginPath();g.roundRect?g.roundRect(0,0,size,size,size*.22):g.rect(0,0,size,size);g.fill()}
 g.save();if(bg){g.translate(size*.18,size*.16);g.scale(.64,.64)}g.scale(s,s);g.fillStyle=fg;g.fill(new Path2D('M12 2.5c.6 3.4-1.4 5-2.9 6.8C7.6 11 6.5 12.6 6.5 15a5.5 5.5 0 0 0 11 0c0-2.3-1-4-2.2-5.4-.2 1.3-.8 2.2-1.8 2.6.6-3.8-.3-7.2-1.5-9.7z'));g.restore();return c.toDataURL('image/png')}
let trayOn=false,trayKey='';
async function tray(force){if(!hasApp()||!D.tray)return;if(!force&&!trayOn)return;const n=streak(),k=today(),key=`${n}|${Math.floor(mins(k))}|${S.goal}`;if(!force&&key===trayKey)return;trayKey=key;
 try{let st='granted';try{st=await D.permissions.state('menu-bar')}catch(e){}if(st!=='granted')return;
  trayOn=await D.tray.set({icon:icon(36,'#000'),title:String(n),toolTip:`${n}-day practice streak`,menu:[{label:`Today: ${Math.floor(mins(k))} of ${S.goal} min`,enabled:false},{label:'Open Recital Studio',click:()=>D.window.show()},{type:'separator'},{label:'Practice streak',click:()=>{D.window.show();location.hash='streak'}}]})}catch(e){}}
(async()=>{if(!(window.claude&&window.claude.use))return status();D=await window.claude.use('desktop').catch(()=>null);
 if(hasApp()){D.app.dock.setIcon(icon(256,'#ffd27a','#5e0b1f')).catch(()=>{});try{if(await D.permissions.state('menu-bar')==='granted')tray(true)}catch(e){}}
 status();paint()})();

/* ---------- controls ---------- */
$('stkGoal').onchange=()=>{S.goal=+$('stkGoal').value||10;save();paint()};
$('remOn').onchange=async()=>{S.rem.on=$('remOn').checked;save();paint();if(S.rem.on&&hasApp())deskSetup();
 else if(S.rem.on&&'Notification'in window&&Notification.permission==='default'){try{await Notification.requestPermission()}catch(e){}status()}};
$('remTime').onchange=()=>{if(/^\d\d:\d\d$/.test($('remTime').value)){S.rem.time=$('remTime').value;delete S.sent[today()];save();paint()}};
$('remLate').onchange=()=>{S.rem.late=$('remLate').checked;save()};
$('stkAdd').onclick=()=>{const v=Math.round(+$('stkMin').value);if(!(v>0&&v<=600)){$('stkMin').focus();return}const k=today(),was=met(k),D2=day(k);D2.m=(D2.m||0)+v;if(!was&&met(k)){D2.ok=true;celebrate()}save();$('stkMin').value='';paint();
 $('stkAddS').textContent=`Added ${v} ${v===1?'minute':'minutes'} to today.`};
$('stkBarX').onclick=()=>{S.sent['bar-'+today()]='x';save();bar()};
addEventListener('rs-view',e=>{if(e.detail==='streak'){status();page()}});
paint();
}
