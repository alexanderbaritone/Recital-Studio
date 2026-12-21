{
/* Practice planner: a year calendar of performances (recitals, concerts, gigs, auditions…), goals with progress
   measured against the time left, weekly practice plans (what, when, how long), and reminders about consistency.
   Everything is kept in this browser; it can be exported to a calendar and backed up to a file. */
const $=id=>document.getElementById(id),esc=RS.esc;
const KEY='rs-plan';
const TYPES={recital:'Recital',concert:'Concert',performance:'Performance',gig:'Gig',audition:'Audition',competition:'Competition',jury:'Jury or exam',lesson:'Lesson',rehearsal:'Rehearsal',other:'Other'};
const DAYS=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'],DAYL=['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'],ICSD=['MO','TU','WE','TH','FR','SA','SU'];
let P={events:[],goals:[],plans:[],done:{},inbox:[],sent:{},set:{on:false,lead:10,cons:true,count:true,goal:true}};
try{const o=JSON.parse(localStorage.getItem(KEY)||'{}');P={...P,...o,set:{...P.set,...(o.set||{})}}}catch(e){}
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(P))}catch(e){}dispatchEvent(new Event('rs-plan'))};
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const pad=n=>String(n).padStart(2,'0');
const dk=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const kd=k=>new Date(k+'T12:00:00');
const today=()=>dk(new Date());
const addD=(k,n)=>{const d=kd(k);d.setDate(d.getDate()+n);return dk(d)};
const diff=(a,b)=>Math.round((kd(b)-kd(a))/864e5);
const wd=k=>(kd(k).getDay()+6)%7;
const fmtD=(k,o={weekday:'short',day:'numeric',month:'short'})=>kd(k).toLocaleDateString(undefined,o);
const fmtT=t=>{if(!t)return'';const [h,m]=t.split(':').map(Number),d=new Date(2000,0,1,h,m);return d.toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit'})};
const mins=k=>{const L=RS.practiceLog?RS.practiceLog():{days:{}},D=L.days[k];return D?(D.s||0)/60+(D.m||0):0};
const goalMin=()=>RS.practiceLog?RS.practiceLog().goal:10;
const evById=id=>P.events.find(e=>e.id===id),goalById=id=>P.goals.find(g=>g.id===id),planById=id=>P.plans.find(p=>p.id===id);

/* ---------- sessions and consistency ---------- */
const planEnd=p=>p.until||(p.goalId&&goalById(p.goalId)?.due)||(p.eventId&&evById(p.eventId)?.date)||'';
function sessionsOn(k){return P.plans.filter(p=>p.days.includes(wd(k))&&(!p.from||k>=p.from)&&(!planEnd(p)||k<=planEnd(p))).sort((a,b)=>(a.time||'').localeCompare(b.time||'')).map(p=>({p,k,key:k+'|'+p.id}))}
// a session counts as done when ticked, or when the day's recorded practice covers it (in time order)
function isDone(s){const x=P.done[s.key];if(x===true||x===false)return x;if(s.k>today())return false;
 let left=mins(s.k);for(const o of sessionsOn(s.k)){const ox=P.done[o.key];if(ox===false)continue;if(ox===true){continue}if(left>=o.p.min*.9){left-=o.p.min;if(o.key===s.key)return'auto'}else return false}return false}
// past sessions in [from, to]; today's count only once done, so the day isn't held against you before it ends
function record(from,to,planId){let n=0,d=0;const t=today();for(let k=from;k<=to;k=addD(k,1)){for(const s of sessionsOn(k)){if(planId&&s.p.id!==planId)continue;const ok=!!isDone(s);if(k<t||ok){n++;if(ok)d++}}}return{n,d}}

/* ---------- goals ---------- */
function prog(g){if(g.kind==='check'){const st=g.steps||[];return st.length?st.filter(x=>x.done).length/st.length:0}
 if(g.kind==='num'){const a=+g.start,b=+g.target,c=+g.cur;if(!(b!==a))return c>=b?1:0;return Math.max(0,Math.min(1,(c-a)/(b-a)))}return Math.max(0,Math.min(1,(+g.pct||0)/100))}
function expected(g){if(!g.due)return null;const a=g.created||today(),tot=diff(a,g.due);if(tot<=0)return 1;return Math.max(0,Math.min(1,diff(a,today())/tot))}
function status(g){const p=prog(g),e=expected(g);if(p>=1)return['done','✓','Achieved'];if(g.due&&g.due<today())return['bad','!','Past its date'];if(e===null)return['ok','•','In progress'];
 if(p>=e-.1)return['ok','✓','On track'];if(p>=e-.25)return['mid','!','A little behind'];return['bad','!','Behind']}

/* ---------- reminders ---------- */
function push(text,{notify=true}={}){P.inbox.unshift({t:Date.now(),text,read:false});P.inbox=P.inbox.slice(0,50);save();if(notify&&RS.notify)RS.notify(text);badge();if(!$('v-plan').hidden)inbox()}
function badge(){const n=P.inbox.filter(x=>!x.read).length,b=$('plBadge');b.textContent=n;b.hidden=!n;$('plLink').setAttribute('aria-label',n?`Practice planner, ${n} new ${n===1?'reminder':'reminders'}`:'Practice planner')}
const nextEv=()=>P.events.filter(e=>e.date>=today()&&e.type!=='lesson'&&e.type!=='rehearsal').sort((a,b)=>(a.date+(a.time||'')).localeCompare(b.date+(b.time||'')))[0];
function goalsFor(eid){return P.goals.filter(g=>g.eventId===eid)}
function check(){if(!P.set.on)return;const now=new Date(),k=today(),cur=now.getHours()*60+now.getMinutes(),morning=now.getHours()>=9;let changed=false;const once=(key,text)=>{if(P.sent[key])return;P.sent[key]=1;changed=true;push(text)};
 // sessions
 for(const s of sessionsOn(k)){if(!s.p.time||isDone(s))continue;const [h,m]=s.p.time.split(':').map(Number),at=h*60+m;
  if(cur>=at-(+P.set.lead||0)&&cur<at+90){const g=s.p.goalId&&goalById(s.p.goalId),e=(s.p.eventId&&evById(s.p.eventId))||(g&&g.eventId&&evById(g.eventId));
   once('s|'+s.key,`${P.set.lead&&cur<at?'At '+fmtT(s.p.time)+': ':'Practice now: '}${s.p.what}, ${s.p.min} min${e?` (${e.title} in ${diff(k,e.date)} ${diff(k,e.date)===1?'day':'days'})`:''}.`)}}
 if(morning){
  // countdowns
  if(P.set.count)for(const e of P.events){const d=diff(k,e.date);if(e.type==='lesson'||e.type==='rehearsal'||![30,14,7,3,1,0].includes(d))continue;const gs=goalsFor(e.id),ok=gs.filter(g=>['ok','done'].includes(status(g)[0])).length;
   once(`c|${e.id}|${d}`,d===0?`Today: ${e.title}${e.time?' at '+fmtT(e.time):''}. You've prepared for this. Enjoy it!`:`${e.title} is in ${d} ${d===1?'day':'days'} (${fmtD(e.date)}).${gs.length?` Goals: ${ok} of ${gs.length} on track.`:''}`)}
  // missed sessions in a row
  if(P.set.cons)for(const p of P.plans){const past=[];for(let i=14;i>=1;i--){const kk=addD(k,-i);for(const s of sessionsOn(kk))if(s.p.id===p.id)past.push(s)}
   const last=past.slice(-2);if(last.length===2&&last.every(s=>!isDone(s)))once(`m|${p.id}|${last[1].k}`,`You've missed your last 2 planned sessions of ${p.what}. Even 10 minutes today gets you back on track.`)}
  // weekly review on Mondays
  if(P.set.cons&&wd(k)===0){const r=record(addD(k,-7),addD(k,-1));if(r.n){const pc=Math.round(r.d/r.n*100);once('w|'+k,`Last week: ${r.d} of ${r.n} planned sessions (${pc}%). ${pc>=80?'Great consistency. Keep it going.':pc>=50?'Good. Aim for one more this week.':'Let\'s get back to the plan this week.'}${nextEv()?` ${nextEv().title} is in ${diff(k,nextEv().date)} days.`:''}`)}}
  // goals behind (once a week each)
  if(P.set.goal){const wk=addD(k,-wd(k));for(const g of P.goals){const [c]=status(g);if(c==='bad'&&g.due>=k){const e=expected(g);once(`g|${g.id}|${wk}`,`Goal behind: ${g.title}. ${Math.round(prog(g)*100)}% done, about ${Math.round(e*100)}% expected by now. Due ${fmtD(g.due)}.`)}}}}
 if(changed){const ks=Object.keys(P.sent);if(ks.length>400)for(const x of ks.slice(0,ks.length-300))delete P.sent[x];save()}}
setInterval(check,30000);

/* ---------- drawing ---------- */
let view='month',cur=(()=>{const d=new Date();return{y:d.getFullYear(),m:d.getMonth()}})(),sel=today();
function summary(){const k=today(),e=nextEv(),wk=addD(k,-wd(k)),r=record(wk,addD(wk,6)),gs=P.goals.filter(g=>status(g)[0]!=='done'),ok=gs.filter(g=>status(g)[0]==='ok').length;
 let planned=0;for(let i=0;i<7;i++)planned+=sessionsOn(addD(wk,i)).length;
 const r14=record(addD(k,-13),k);
 $('plSum').innerHTML=`<div><span>Next performance</span>${e?`<b>${esc(e.title)}</b><small>${diff(k,e.date)===0?'Today':diff(k,e.date)===1?'Tomorrow':'In '+diff(k,e.date)+' days'} · ${esc(fmtD(e.date))}</small>`:'<b>–</b><small>Add your recitals, concerts and gigs</small>'}</div>
 <div><span>This week</span><b>${r.d} of ${planned}</b><small>planned sessions done</small></div>
 <div><span>Consistency, last 14 days</span><b>${r14.n?Math.round(r14.d/r14.n*100)+'%':'–'}</b><small>${r14.n?`${r14.d} of ${r14.n} sessions`:'No sessions planned yet'}</small></div>
 <div><span>Goals</span><b>${gs.length?`${ok} of ${gs.length}`:'–'}</b><small>${gs.length?'on track':'Add goals for each performance'}</small></div>`}
function inbox(){const box=$('plInbox'),un=P.inbox.filter(x=>!x.read);box.hidden=!P.inbox.length;if(!P.inbox.length)return;
 const list=P.inbox.slice(0,6);box.innerHTML=`<div class="row" style="justify-content:space-between"><h3>Reminders${un.length?` <span class="plnew">${un.length} new</span>`:''}</h3><div class="row">${un.length?'<button type="button" class="pill" data-act="read">Mark all as read</button>':''}<button type="button" class="pill" data-act="clear">Clear</button></div></div>
 <ul>${list.map(x=>`<li class="${x.read?'':'new'}"><span>${esc(x.text)}</span><small>${esc(new Date(x.t).toLocaleString(undefined,{weekday:'short',hour:'numeric',minute:'2-digit'}))}</small></li>`).join('')}</ul>`}
const evChip=e=>`<button type="button" class="plev" data-ev="${e.id}" title="${esc((TYPES[e.type]||'Event')+': '+e.title)}" aria-label="${esc((TYPES[e.type]||'Event')+': '+e.title+'. Edit')}">${esc(e.title)}</button>`;
function month(){const {y,m}=cur,first=new Date(y,m,1,12),start=new Date(first);start.setDate(1-((first.getDay()+6)%7));const k0=today();let h='';
 h+=`<div class="plgrid" role="grid" aria-label="${esc(first.toLocaleDateString(undefined,{month:'long',year:'numeric'}))}">${DAYS.map((d,i)=>`<div class="plwd" role="columnheader"><abbr title="${DAYL[i]}">${d}</abbr></div>`).join('')}`;
 for(let i=0;i<42;i++){const d=new Date(start);d.setDate(start.getDate()+i);if(i===35&&d.getMonth()!==m)break;const k=dk(d),out=d.getMonth()!==m,evs=P.events.filter(e=>e.date===k),ss=sessionsOn(k),mn=mins(k);
  h+=`<div class="plcell${out?' out':''}${k===k0?' now':''}${k===sel?' sel':''}" role="gridcell" data-k="${k}" tabindex="${k===sel?0:-1}" aria-label="${esc(fmtD(k,{weekday:'long',day:'numeric',month:'long'}))}${evs.length?', '+evs.length+' event':''}${ss.length?', '+ss.length+' session':''}">
   <span class="pld">${d.getDate()}</span>${evs.map(evChip).join('')}
   ${ss.slice(0,3).map(s=>{const dn=isDone(s);return`<span class="plss${dn?' ok':''}">${dn?'✓':'○'} ${esc(s.p.time?fmtT(s.p.time)+' ':'')}${esc(s.p.what)}</span>`}).join('')}${ss.length>3?`<span class="plss">+${ss.length-3} more</span>`:''}
   ${mn>=1?`<span class="plmin">${Math.round(mn)} min</span>`:''}</div>`}
 return h+'</div>'}
function year(){const {y}=cur,k0=today(),g=goalMin();let h='<div class="plyear">';
 for(let m=0;m<12;m++){const first=new Date(y,m,1,12),off=(first.getDay()+6)%7,n=new Date(y,m+1,0).getDate();
  h+=`<div class="plmini"><button type="button" class="plmt" data-m="${m}">${esc(first.toLocaleDateString(undefined,{month:'long'}))}</button><div class="plmg">${DAYS.map(d=>`<i>${d[0]}</i>`).join('')}${'<span></span>'.repeat(off)}`;
  for(let d=1;d<=n;d++){const k=`${y}-${pad(m+1)}-${pad(d)}`,mn=mins(k),lv=mn<1?0:mn<g?1:mn<2*g?2:3,ev=P.events.some(e=>e.date===k);
   h+=`<button type="button" class="pldy l${lv}${ev?' ev':''}${k===k0?' now':''}${k===sel?' sel':''}" data-k="${k}" aria-label="${esc(fmtD(k,{weekday:'long',day:'numeric',month:'long'}))}${ev?', performance':''}${mn>=1?', '+Math.round(mn)+' minutes practised':''}">${d}</button>`}
  h+='</div></div>'}
 return h+`</div><p class="small plleg"><span class="pldy l1 key"></span> some practice <span class="pldy l2 key"></span> daily goal <span class="pldy l3 key"></span> twice the goal <span class="pldy ev key"></span> performance or event</p>`}
function upcoming(){const k=today(),evs=P.events.filter(e=>e.date>=k).sort((a,b)=>(a.date+(a.time||'')).localeCompare(b.date+(b.time||'')));
 if(!evs.length&&!P.plans.length)return'<p class="plempty">Nothing planned yet. Add a performance, then the goals and practice that lead up to it.</p>';
 let h='<div class="plup">';for(const e of evs.slice(0,30)){const d=diff(k,e.date),gs=goalsFor(e.id);
  h+=`<div class="plupi"><div class="plcd"><b>${d===0?'Today':d}</b><span>${d===0?'':d===1?'day':'days'}</span></div><div><div class="row" style="gap:8px"><span class="pltype">${esc(TYPES[e.type])}</span><b>${esc(e.title)}</b></div>
   <p class="small">${esc(fmtD(e.date,{weekday:'long',day:'numeric',month:'long',year:'numeric'}))}${e.time?' · '+esc(fmtT(e.time)):''}${e.place?' · '+esc(e.place):''}</p>
   ${e.program&&e.program.length?`<p class="small">Program: ${e.program.map(esc).join('; ')}</p>`:''}
   ${gs.length?`<div class="plgmini">${gs.map(g=>{const [c,ic,l]=status(g);return`<span class="plst ${c}"><b>${ic}</b> ${esc(g.title)}: ${esc(l)}, ${Math.round(prog(g)*100)}%</span>`}).join('')}</div>`:''}
   <div class="row"><button type="button" class="pill" data-edit-ev="${e.id}">Edit</button><button type="button" class="pill" data-add-goal="${e.id}">Add a goal for this</button></div></div></div>`}
 return h+'</div>'}
function day(){const k=sel,evs=P.events.filter(e=>e.date===k),ss=sessionsOn(k),gs=P.goals.filter(g=>g.due===k),mn=mins(k),past=k<=today();
 $('plDay').innerHTML=`<h3>${esc(fmtD(k,{weekday:'long',day:'numeric',month:'long'}))}</h3>
 ${evs.map(e=>`<div class="pldev"><span class="pltype">${esc(TYPES[e.type])}</span><b>${esc(e.title)}</b><p class="small">${e.time?esc(fmtT(e.time)):''}${e.place?' · '+esc(e.place):''}</p>${e.program&&e.program.length?`<ul class="small">${e.program.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`:''}${e.notes?`<p class="small">${esc(e.notes)}</p>`:''}<button type="button" class="pill" data-edit-ev="${e.id}">Edit</button></div>`).join('')}
 <h4>Practice ${past?'':'planned'}</h4>${ss.length?`<ul class="plsl">${ss.map(s=>{const dn=isDone(s),tool=s.p.tool?toolLabel(s.p.tool):'';return`<li><button type="button" class="plchk${dn?' ok':''}" data-done="${s.key}" aria-pressed="${!!dn}" aria-label="${dn?'Done':'Not done'}: ${esc(s.p.what)}">${dn?'✓':''}</button><div><b>${esc(s.p.what)}</b><small>${s.p.time?esc(fmtT(s.p.time))+' · ':''}${s.p.min} min${dn==='auto'?' · counted from your practice time':''}</small>${tool&&k===today()?`<a class="pill" href="#${esc(s.p.tool)}">Open ${esc(tool)}</a>`:''}</div></li>`}).join('')}</ul>`:'<p class="small">No sessions planned.</p>'}
 <p class="small">${mn>=1?`Practised ${Math.round(mn)} minutes${past?'':''}.`:past?'No practice recorded.':''}</p>
 ${gs.length?`<h4>Goals due</h4>${gs.map(g=>`<p class="small">${esc(g.title)}: ${Math.round(prog(g)*100)}%</p>`).join('')}`:''}
 <div class="row"><button type="button" class="pill acc" data-new-ev="${k}">Add an event on this day</button></div>`}
function goals(){const box=$('plGoals');if(!P.goals.length){box.innerHTML='<p class="plempty">No goals yet. A good goal is specific and measurable: "Aria memorized", "Scales at ♩ = 120", "Run the whole program twice".</p>';return}
 const k=today(),gs=[...P.goals].sort((a,b)=>(status(a)[0]==='done')-(status(b)[0]==='done')||(a.due||'9').localeCompare(b.due||'9'));
 box.innerHTML=gs.map(g=>{const p=prog(g),e=expected(g),[c,ic,l]=status(g),ev=g.eventId&&evById(g.eventId),pl=P.plans.filter(x=>x.goalId===g.id),r=pl.length?record(addD(k,-13),k,null):null;
  let rr=null;if(pl.length){let n=0,d=0;for(const x of pl){const q=record(addD(k,-13),k,x.id);n+=q.n;d+=q.d}rr={n,d}}
  return`<div class="plgoal card"><div class="row" style="justify-content:space-between;align-items:flex-start"><div><b>${esc(g.title)}</b><p class="small">${ev?esc(ev.title)+' · ':''}${g.due?'Due '+esc(fmtD(g.due))+(g.due>=k?` (${diff(k,g.due)} days)`:''):'No date'}</p></div><span class="plst ${c}"><b>${ic}</b> ${l}</span></div>
  <div class="plbar" role="img" aria-label="${Math.round(p*100)}% done${e!==null&&p<1?`, ${Math.round(e*100)}% expected by now`:''}"><i style="width:${p*100}%"></i>${e!==null&&p<1?`<em style="left:${e*100}%"></em>`:''}</div>
  <p class="small">${Math.round(p*100)}% done${e!==null&&p<1?` · about ${Math.round(e*100)}% expected by now`:''}${rr&&rr.n?` · practice plan: ${rr.d} of ${rr.n} sessions in the last 14 days`:''}</p>
  ${g.kind==='check'?`<ul class="plsteps">${(g.steps||[]).map((s,i)=>`<li><label class="check"><input type="checkbox" data-step="${g.id}|${i}" ${s.done?'checked':''}> ${esc(s.t)}</label></li>`).join('')}</ul>`:
   g.kind==='num'?`<div class="row"><label class="field inl"><span>Now</span><input type="number" step="any" value="${esc(g.cur)}" data-num="${g.id}" style="width:7em"></label><span class="small">from ${esc(g.start)} to ${esc(g.target)} ${esc(g.unit||'')}</span></div>`:
   `<label class="field"><span>Progress <b>${Math.round(+g.pct||0)}%</b></span><input type="range" min="0" max="100" step="5" value="${+g.pct||0}" data-pct="${g.id}"></label>`}
  ${g.notes?`<p class="small">${esc(g.notes)}</p>`:''}
  <div class="row"><button type="button" class="pill" data-edit-goal="${g.id}">Edit</button><button type="button" class="pill" data-plan-for="${g.id}">Plan practice for this</button></div></div>`}).join('')}
function toolLabel(r){const m=/^(\w+)-(\w+)$/.exec(r||'');if(!m||!RS.SEC||!RS.SEC[m[1]])return'';const t=RS.SEC[m[1]].tools.find(x=>x[0]===m[2]);return t?`${RS.SEC[m[1]].name}: ${t[1]}`:''}
function plans(){const box=$('plPlans');if(!P.plans.length){box.innerHTML='<p class="plempty">No practice plans yet. Say what you\'ll practise, on which days, when and for how long; the app tracks whether you keep to it.</p>';return}
 const k=today();box.innerHTML=P.plans.map(p=>{const r=record(addD(k,-13),k,p.id),g=p.goalId&&goalById(p.goalId),end=planEnd(p);
  return`<div class="plplan card"><b>${esc(p.what)}</b><p class="small">${p.days.length===7?'Every day':p.days.map(d=>DAYS[d]).join(', ')}${p.time?' at '+esc(fmtT(p.time)):''} · ${p.min} min${end?' · until '+esc(fmtD(end)):''}${g?' · for '+esc(g.title):''}</p>
  <p class="small">${r.n?`Last 14 days: <b>${r.d} of ${r.n}</b> sessions (${Math.round(r.d/r.n*100)}%)`:'No sessions due yet'}</p>${p.notes?`<p class="small">${esc(p.notes)}</p>`:''}
  <div class="row">${p.tool&&toolLabel(p.tool)?`<a class="pill" href="#${esc(p.tool)}">Open ${esc(toolLabel(p.tool))}</a>`:''}<button type="button" class="pill" data-edit-plan="${p.id}">Edit</button></div></div>`}).join('')}
function draw(){if($('v-plan').hidden)return;const {y,m}=cur;
 for(const b of document.querySelectorAll('#plView button'))b.classList.toggle('on',b.dataset.v===view),b.setAttribute('aria-pressed',b.dataset.v===view);
 $('plTitle').textContent=view==='year'?String(y):view==='month'?new Date(y,m,1).toLocaleDateString(undefined,{month:'long',year:'numeric'}):'Coming up';
 $('plNav').hidden=view==='list';$('plCal').innerHTML=view==='year'?year():view==='month'?month():upcoming();
 summary();inbox();day();goals();plans();
 $('plOn').checked=P.set.on;$('plLead').value=P.set.lead;$('plCons').checked=P.set.cons;$('plCount').checked=P.set.count;$('plGoalN').checked=P.set.goal;$('plRemOpts').classList.toggle('off',!P.set.on);
 $('plChan').innerHTML=RS.notifyReady&&RS.notifyReady()?'Notifications are allowed on this device.':'Notifications aren\'t set up on this device yet: set them up under <a href="#streak">Reminders on the streak page</a>, or add your plan to your calendar. Every reminder also appears in the planner.'}

/* ---------- forms ---------- */
const dlg=$('plDlg'),form=$('plForm');let editing=null;
const opt=(o,v)=>Object.entries(o).map(([k,l])=>`<option value="${esc(k)}"${k===v?' selected':''}>${esc(l)}</option>`).join('');
function openForm(kind,obj,pre={}){editing={kind,id:obj&&obj.id};const o=obj||{};let h='';
 if(kind==='ev'){h=`<h2>${obj?'Edit':'Add'} a performance or event</h2>
  <div class="cols2"><label class="field"><span>Type</span><select name="type">${opt(TYPES,o.type||pre.type||'recital')}</select></label><label class="field"><span>Title</span><input name="title" required maxlength="120" value="${esc(o.title||'')}" placeholder="Spring recital"></label></div>
  <div class="cols2"><label class="field"><span>Date</span><input type="date" name="date" required value="${esc(o.date||pre.date||today())}"></label><label class="field"><span>Time (optional)</span><input type="time" name="time" value="${esc(o.time||'')}"></label></div>
  <label class="field"><span>Place (optional)</span><input name="place" maxlength="120" value="${esc(o.place||'')}"></label>
  <label class="field"><span>Program, one piece per line</span><textarea name="program" rows="4">${esc((o.program||[]).join('\n'))}</textarea></label>
  <div class="row"><label class="field" style="flex:1"><span>Add a piece from the repertoire</span><input id="plRepIn" list="plRepList" placeholder="Start typing a title or composer"></label><button type="button" class="pill" id="plRepAdd">Add</button></div>
  <label class="field"><span>Notes (optional)</span><textarea name="notes" rows="2">${esc(o.notes||'')}</textarea></label>`}
 else if(kind==='goal'){const evs=P.events.slice().sort((a,b)=>a.date.localeCompare(b.date));
  h=`<h2>${obj?'Edit':'Add'} a goal</h2>
  <label class="field"><span>Goal</span><input name="title" required maxlength="140" value="${esc(o.title||'')}" placeholder="Memorize all three songs"></label>
  <div class="cols2"><label class="field"><span>For (optional)</span><select name="eventId"><option value="">No event</option>${evs.map(e=>`<option value="${e.id}"${e.id===(o.eventId||pre.eventId)?' selected':''}>${esc(e.title)} · ${esc(fmtD(e.date))}</option>`).join('')}</select></label>
  <label class="field"><span>Reach it by</span><input type="date" name="due" value="${esc(o.due||pre.due||'')}"></label></div>
  <label class="field"><span>How will you measure it?</span><select name="kind">${opt({check:'A checklist of steps',num:'A number (tempo, minutes, run-throughs…)',pct:'A percentage I set myself'},o.kind||'check')}</select></label>
  <div data-k="check"><label class="field"><span>Steps, one per line</span><textarea name="steps" rows="4" placeholder="Learn notes and rhythm&#10;Memorize verse 1&#10;Memorize verse 2&#10;Perform it for a friend">${esc((o.steps||[]).map(s=>s.t).join('\n'))}</textarea></label></div>
  <div data-k="num" class="cols3"><label class="field"><span>Start</span><input type="number" step="any" name="start" value="${esc(o.start??'')}" placeholder="80"></label><label class="field"><span>Target</span><input type="number" step="any" name="target" value="${esc(o.target??'')}" placeholder="120"></label><label class="field"><span>Unit</span><input name="unit" maxlength="20" value="${esc(o.unit||'')}" placeholder="BPM"></label></div>
  <label class="field"><span>Notes (optional)</span><textarea name="notes" rows="2">${esc(o.notes||'')}</textarea></label>`}
 else{const gs=P.goals.filter(g=>status(g)[0]!=='done'||g.id===o.goalId),tools=RS.SEC?Object.entries(RS.SEC).flatMap(([s,S])=>S.tools.map(t=>[`${s}-${t[0]}`,`${S.name}: ${t[1]}`])):[];const days=o.days||pre.days||[0,2,4];
  h=`<h2>${obj?'Edit':'Add'} a practice plan</h2>
  <label class="field"><span>What will you practise?</span><input name="what" required maxlength="120" value="${esc(o.what||pre.what||'')}" placeholder="Scales and arpeggios, then the Schubert"></label>
  <fieldset class="pldays"><legend>On these days</legend>${DAYS.map((d,i)=>`<label><input type="checkbox" name="d${i}" ${days.includes(i)?'checked':''}><span>${d}</span></label>`).join('')}</fieldset>
  <div class="cols3"><label class="field"><span>At</span><input type="time" name="time" value="${esc(o.time||'18:00')}"></label><label class="field"><span>For (minutes)</span><input type="number" name="min" min="5" max="480" step="5" required value="${esc(o.min||30)}"></label><label class="field"><span>Starting</span><input type="date" name="from" value="${esc(o.from||today())}"></label></div>
  <div class="cols2"><label class="field"><span>Towards a goal (optional)</span><select name="goalId"><option value="">No goal</option>${gs.map(g=>`<option value="${g.id}"${g.id===(o.goalId||pre.goalId)?' selected':''}>${esc(g.title)}</option>`).join('')}</select></label>
  <label class="field"><span>Until (optional)</span><input type="date" name="until" value="${esc(o.until||'')}"></label></div>
  <p class="small">With a goal and no end date, the plan runs until the goal's date.</p>
  <label class="field"><span>Tool to open (optional)</span><select name="tool"><option value="">None</option>${tools.map(([r,l])=>`<option value="${esc(r)}"${r===o.tool?' selected':''}>${esc(l)}</option>`).join('')}</select></label>
  <label class="field"><span>Notes (optional)</span><textarea name="notes" rows="2">${esc(o.notes||'')}</textarea></label>`}
 form.innerHTML=h+`<p class="plerr" id="plErr" role="alert"></p><div class="row pldlgb">${obj?'<button type="button" class="pill pldel" id="plDel">Delete</button>':''}<span style="flex:1"></span><button type="button" class="pill" id="plCancel">Cancel</button><button type="submit" class="pill acc">Save</button></div>`;
 if(kind==='goal'){const ks=form.elements.kind,sync=()=>form.querySelectorAll('[data-k]').forEach(x=>x.hidden=x.dataset.k!==ks.value);ks.onchange=sync;sync();
  form.elements.eventId.onchange=()=>{const e=evById(form.elements.eventId.value);if(e&&!form.elements.due.value)form.elements.due.value=e.date}}
 if(kind==='ev'){$('plRepAdd').onclick=()=>{const v=$('plRepIn').value.trim();if(!v)return;const t=form.elements.program;t.value=(t.value.trim()?t.value.trim()+'\n':'')+v;$('plRepIn').value='';$('plRepIn').focus()}}
 $('plCancel').onclick=()=>dlg.close();if($('plDel'))$('plDel').onclick=del;
 dlg.showModal();form.querySelector('input[name=title],input[name=what]')?.focus()}
function del(){const {kind,id}=editing;const b=$('plDel');if(b.dataset.sure!=='1'){b.dataset.sure='1';b.textContent='Delete for good?';return}
 if(kind==='ev'){P.events=P.events.filter(e=>e.id!==id);P.goals.forEach(g=>{if(g.eventId===id)g.eventId=''})}
 else if(kind==='goal'){P.goals=P.goals.filter(g=>g.id!==id);P.plans.forEach(p=>{if(p.goalId===id)p.goalId=''})}
 else P.plans=P.plans.filter(p=>p.id!==id);save();dlg.close();draw()}
form.onsubmit=e=>{e.preventDefault();const f=form.elements,v=n=>(f[n]?f[n].value:'').trim(),{kind,id}=editing,err=t=>{$('plErr').textContent=t};let o;
 if(kind==='ev'){if(!v('title')||!v('date'))return err('Give it a title and a date.');o={type:v('type'),title:v('title'),date:v('date'),time:v('time'),place:v('place'),program:v('program').split('\n').map(x=>x.trim()).filter(Boolean).slice(0,40),notes:v('notes')};
  if(id)Object.assign(evById(id),o);else P.events.push({id:uid(),...o});sel=o.date;const d=kd(o.date);cur={y:d.getFullYear(),m:d.getMonth()}}
 else if(kind==='goal'){if(!v('title'))return err('Write the goal.');o={title:v('title'),eventId:v('eventId'),due:v('due')||(evById(v('eventId'))||{}).date||'',kind:v('kind'),notes:v('notes')};
  if(o.kind==='check'){const old=id?goalById(id).steps||[]:[];o.steps=v('steps').split('\n').map(x=>x.trim()).filter(Boolean).slice(0,30).map(t=>({t,done:!!(old.find(s=>s.t===t)||{}).done}));if(!o.steps.length)return err('Add at least one step.')}
  if(o.kind==='num'){if(v('start')===''||v('target')==='')return err('Give a start and a target.');o.start=+v('start');o.target=+v('target');o.unit=v('unit');if(!id||goalById(id).kind!=='num')o.cur=o.start}
  if(id)Object.assign(goalById(id),o);else P.goals.push({id:uid(),created:today(),pct:0,...o})}
 else{const days=DAYS.map((_,i)=>i).filter(i=>f['d'+i].checked);if(!v('what'))return err('Say what you\'ll practise.');if(!days.length)return err('Pick at least one day.');
  o={what:v('what'),days,time:v('time'),min:Math.max(5,Math.min(480,Math.round(+v('min')||30))),from:v('from')||today(),until:v('until'),goalId:v('goalId'),tool:v('tool'),notes:v('notes')};
  if(o.until&&o.until<o.from)return err('The end date is before the start.');if(id)Object.assign(planById(id),o);else P.plans.push({id:uid(),...o})}
 save();dlg.close();draw()};
dlg.addEventListener('click',e=>{if(e.target===dlg)dlg.close()});

/* ---------- interaction ---------- */
$('plV').addEventListener('click',e=>{const t=e.target;
 const vb=t.closest('#plView button');if(vb){view=vb.dataset.v;draw();return}
 const c=t.closest('[data-k]');const ev=t.closest('[data-ev],[data-edit-ev]');if(ev){openForm('ev',evById(ev.dataset.ev||ev.dataset.editEv));return}
 if(t.closest('[data-new-ev]')){openForm('ev',null,{date:t.closest('[data-new-ev]').dataset.newEv});return}
 const ag=t.closest('[data-add-goal]');if(ag){openForm('goal',null,{eventId:ag.dataset.addGoal,due:evById(ag.dataset.addGoal).date});return}
 const eg=t.closest('[data-edit-goal]');if(eg){openForm('goal',goalById(eg.dataset.editGoal));return}
 const pf=t.closest('[data-plan-for]');if(pf){const g=goalById(pf.dataset.planFor);openForm('plan',null,{goalId:g.id,what:g.title});return}
 const ep=t.closest('[data-edit-plan]');if(ep){openForm('plan',planById(ep.dataset.editPlan));return}
 const dn=t.closest('[data-done]');if(dn){const key=dn.dataset.done,[k,pid]=key.split('|'),s={key,k,p:planById(pid)};P.done[key]=!isDone(s);save();draw();return}
 const mt=t.closest('[data-m]');if(mt&&t.closest('.plmini')&&!t.closest('[data-k]')){cur={y:cur.y,m:+mt.dataset.m};view='month';draw();return}
 if(c&&c.closest('#plCal')){sel=c.dataset.k;const d=kd(sel);if(view==='month'&&d.getMonth()!==cur.m)cur={y:d.getFullYear(),m:d.getMonth()};draw();if(view==='month')document.querySelector(`#plCal [data-k="${sel}"]`)?.focus();return}
 const a=t.closest('[data-act]');if(a){if(a.dataset.act==='read')P.inbox.forEach(x=>x.read=true);else P.inbox=[];save();badge();draw()}});
$('plV').addEventListener('change',e=>{const t=e.target;
 if(t.dataset.step){const [gid,i]=t.dataset.step.split('|');const g=goalById(gid);g.steps[+i].done=t.checked;save();draw()}
 else if(t.dataset.num){const g=goalById(t.dataset.num);if(t.value!==''){g.cur=+t.value;save();draw()}}
 else if(t.dataset.pct){const g=goalById(t.dataset.pct);g.pct=+t.value;save();draw()}});
$('plV').addEventListener('keydown',e=>{const c=e.target.closest('.plcell');if(!c)return;const mv={ArrowLeft:-1,ArrowRight:1,ArrowUp:-7,ArrowDown:7}[e.key];
 if(mv){e.preventDefault();sel=addD(c.dataset.k,mv);const d=kd(sel);cur={y:d.getFullYear(),m:d.getMonth()};draw();document.querySelector(`#plCal [data-k="${sel}"]`)?.focus()}
 else if(e.key==='Enter'||e.key===' '){e.preventDefault();sel=c.dataset.k;draw();$('plDay').querySelector('button,a')?.focus()}});
$('plPrev').onclick=()=>{if(view==='year')cur={y:cur.y-1,m:cur.m};else cur=cur.m?{y:cur.y,m:cur.m-1}:{y:cur.y-1,m:11};draw()};
$('plNext').onclick=()=>{if(view==='year')cur={y:cur.y+1,m:cur.m};else cur=cur.m<11?{y:cur.y,m:cur.m+1}:{y:cur.y+1,m:0};draw()};
$('plToday').onclick=()=>{const d=new Date();cur={y:d.getFullYear(),m:d.getMonth()};sel=today();draw()};
$('plAddE').onclick=()=>openForm('ev',null,{date:sel>=today()?sel:today()});$('plAddG').onclick=()=>openForm('goal');$('plAddP').onclick=()=>openForm('plan');
$('plOn').onchange=()=>{P.set.on=$('plOn').checked;save();draw();if(P.set.on)check()};
$('plLead').onchange=()=>{P.set.lead=+$('plLead').value;save()};
for(const [i,k] of [['plCons','cons'],['plCount','count'],['plGoalN','goal']])$(i).onchange=()=>{P.set[k]=$(i).checked;save()};

/* ---------- calendar export and backup ---------- */
const icsEsc=t=>String(t||'').replace(/\\/g,'\\\\').replace(/;/g,'\\;').replace(/,/g,'\\,').replace(/\r?\n/g,'\\n');
const fold=l=>{const out=[];let s=l;while(s.length>74){out.push(s.slice(0,74));s=' '+s.slice(74)}out.push(s);return out.join('\r\n')};
async function saveFile(name,blob,okMsg){const dl=window.claude&&window.claude.use?await window.claude.use('downloads').catch(()=>null):null;
 if(dl){try{await dl.save({filename:name,data:blob});$('plFileS').textContent=okMsg}catch(e){if(e&&e.code!=='declined')$('plFileS').textContent='The file could not be saved here.'}}
 else{const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.append(a);a.click();a.remove();$('plFileS').textContent=okMsg}}
$('plIcs').onclick=()=>{const u=new Date(),stamp=`${u.getUTCFullYear()}${pad(u.getUTCMonth()+1)}${pad(u.getUTCDate())}T${pad(u.getUTCHours())}${pad(u.getUTCMinutes())}00Z`,L=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Recital Studio//Practice planner//EN','CALSCALE:GREGORIAN','X-WR-CALNAME:Practice plan'];
 const k8=k=>k.replace(/-/g,''),t6=t=>t.replace(':','')+'00';
 for(const e of P.events){L.push('BEGIN:VEVENT',`UID:${e.id}-ev@recital-studio`,`DTSTAMP:${stamp}`,...(e.time?[`DTSTART:${k8(e.date)}T${t6(e.time)}`,'DURATION:PT2H']:[`DTSTART;VALUE=DATE:${k8(e.date)}`,`DTEND;VALUE=DATE:${k8(addD(e.date,1))}`]),
  `SUMMARY:${icsEsc(TYPES[e.type]+': '+e.title)}`,...(e.place?[`LOCATION:${icsEsc(e.place)}`]:[]),`DESCRIPTION:${icsEsc([(e.program||[]).length?'Program: '+e.program.join('; '):'',e.notes].filter(Boolean).join('\n'))}`,
  'BEGIN:VALARM','ACTION:DISPLAY',`DESCRIPTION:${icsEsc(e.title+' tomorrow')}`,'TRIGGER:-P1D','END:VALARM','BEGIN:VALARM','ACTION:DISPLAY',`DESCRIPTION:${icsEsc(e.title+' in a week')}`,'TRIGGER:-P7D','END:VALARM','END:VEVENT')}
 for(const p of P.plans){let s=p.from||today();for(let i=0;i<7&&!p.days.includes(wd(s));i++)s=addD(s,1);const end=planEnd(p),t=p.time||'18:00';
  L.push('BEGIN:VEVENT',`UID:${p.id}-plan@recital-studio`,`DTSTAMP:${stamp}`,`DTSTART:${k8(s)}T${t6(t)}`,`DURATION:PT${p.min}M`,`RRULE:FREQ=WEEKLY;BYDAY=${p.days.map(d=>ICSD[d]).join(',')}${end?`;UNTIL=${k8(end)}T235959`:''}`,
   `SUMMARY:${icsEsc('Practice: '+p.what)}`,`DESCRIPTION:${icsEsc(`${p.min} minutes. Mark it done in Recital Studio's planner.${p.notes?'\n'+p.notes:''}`)}`,'BEGIN:VALARM','ACTION:DISPLAY',`DESCRIPTION:${icsEsc('Practice: '+p.what)}`,`TRIGGER:-PT${+P.set.lead||0}M`,'END:VALARM','END:VEVENT')}
 L.push('END:VCALENDAR');if(L.length<7){$('plFileS').textContent='Add a performance or a practice plan first.';return}
 saveFile('Practice plan.ics',new Blob([L.map(fold).join('\r\n')+'\r\n'],{type:'text/calendar'}),'Saved. Open the file to add your performances and practice sessions, with alerts, to your calendar.')};
$('plBak').onclick=()=>saveFile(`Recital Studio plan ${today()}.json`,new Blob([JSON.stringify({app:'recital-studio-plan',v:1,events:P.events,goals:P.goals,plans:P.plans,done:P.done},null,1)],{type:'application/json'}),'Backup saved.');
$('plRestore').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;try{const o=JSON.parse(await f.text());if(o.app!=='recital-studio-plan'||!Array.isArray(o.events))throw 0;
 const clean=a=>Array.isArray(a)?a.filter(x=>x&&typeof x==='object'&&typeof x.id==='string'):[];P.events=clean(o.events).filter(e=>/^\d{4}-\d\d-\d\d$/.test(e.date));P.goals=clean(o.goals);P.plans=clean(o.plans).filter(p=>Array.isArray(p.days));P.done=o.done&&typeof o.done==='object'?o.done:{};save();draw();$('plFileS').textContent='Plan restored from the backup.'}
 catch(x){$('plFileS').textContent='That file isn\'t a Recital Studio plan backup.'}};

// repertoire suggestions for programs
if(window.REP){const seen=new Set();$('plRepList').innerHTML=REP.W.map(w=>{const t=`${w.t}, ${w.c}`;if(seen.has(t))return'';seen.add(t);return`<option value="${esc(t)}">`}).join('')}
addEventListener('rs-view',e=>{if(e.detail==='plan'){P.inbox.forEach(x=>x.read=true);save();badge();draw()}});
addEventListener('rs-practice',()=>{if(!$('v-plan').hidden&&!dlg.open&&!document.activeElement?.closest('#plV input,#plV select'))summary()});
// the welcome questions (onboard.js) install their plan through this; their items carry src:'onboard' and replace each other
RS.planApply=({plans=[],events=[],goals=[],on})=>{const mine=x=>x.src==='onboard';
 P.plans=P.plans.filter(x=>!mine(x)).concat(plans.map(x=>({id:uid(),from:today(),until:'',goalId:'',notes:'',...x,src:'onboard'})));
 P.events=P.events.filter(x=>!mine(x)).concat(events.map(x=>({id:uid(),time:'',place:'',program:[],notes:'',...x,src:'onboard'})));
 P.goals=P.goals.filter(x=>!mine(x)).concat(goals.map(x=>({id:uid(),created:today(),pct:0,notes:'',...x,src:'onboard'})));
 if(on!==undefined)P.set.on=!!on;save();badge();if(!$('v-plan').hidden)draw()};
RS.planDay=k=>sessionsOn(k||today()).map(s=>({what:s.p.what,min:s.p.min,time:s.p.time,tool:s.p.tool,done:!!isDone(s),mine:s.p.src==='onboard'}));
RS.planToday=today;RS.planAddDays=addD;
badge();setTimeout(check,3000);
}
