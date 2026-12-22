{
/* Welcome questions: before someone first uses the app, ask what they play, their level, when and how long they can
   practise, and their goals; then build a weekly practice plan around the answers and install it in the planner
   (RS.planApply), set the daily streak goal, the instrument and the sight-reading level. The answers stay in this
   browser (rs-profile). The home screen shows today's part of the plan, and the questions can be answered again. */
const KEY='rs-profile',esc=RS.esc,$=id=>document.getElementById(id);
let prof=null;try{prof=JSON.parse(localStorage.getItem(KEY)||'null')}catch(e){}
const keep=()=>{try{localStorage.setItem(KEY,JSON.stringify(prof))}catch(e){}};

/* ---------- what can be chosen ---------- */
const SECS={voice:['Voice','Singers of every voice type'],piano:['Piano','Solo, collaborative and keyboard'],conduct:['Conducting','Orchestra, choir, band and opera'],
 strings:['Strings','Violin, viola, cello, double bass'],brass:['Brass','Trumpet, horn, trombone, euphonium, tuba'],winds:['Woodwinds','Flute, oboe, clarinet, bassoon, saxophone']};
const SUB={voice:['Soprano','Mezzo-soprano','Contralto','Countertenor','Tenor','Baritone','Bass'],conduct:['Orchestra','Choir','Wind band','Opera'],piano:[]};
const subs=s=>SUB[s]||(window.INST?INST.FAM[s].map(id=>[id,INST.LIST[id].n]):[]);
const LEVELS=[['start','Just starting','Under two years of lessons or playing'],['mid','Intermediate','Several years in; working on fluency and repertoire'],
 ['adv','Advanced','Degree student or pre-professional'],['pro','Professional','Performing, teaching or auditioning for work']];
const GOALS={perform:'Prepare a recital or performance',audition:'Win an audition, competition or jury',technique:'Build my technique',reading:'Read music faster',
 repertoire:'Learn new repertoire',ear:'Listen and understand music better',intonation:'Play more in tune',diction:'Sing languages with good diction',
 gesture:'A clearer beat and gesture',study:'Know my scores inside out',habit:'Practise more regularly'};
const GOALS_FOR={voice:['perform','audition','technique','reading','repertoire','diction','ear','habit'],piano:['perform','audition','technique','reading','repertoire','ear','habit'],
 conduct:['perform','audition','study','gesture','technique','repertoire','habit'],strings:['perform','audition','technique','intonation','repertoire','ear','habit'],
 brass:['perform','audition','technique','intonation','repertoire','ear','habit'],winds:['perform','audition','technique','intonation','repertoire','ear','habit']};
const readName={voice:'Sight singing',piano:'Sight reading'};
const MINS=[15,20,30,45,60,90,120],DAYS=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'],DAYL=['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
const PTYPES={recital:'Recital',concert:'Concert',audition:'Audition',competition:'Competition',jury:'Jury or exam',performance:'Performance'};

/* ---------- practice blocks: [what, tool, base weight, goals that raise it] ---------- */
const WARM={voice:['Warm-up: breath, sirens and projection','voice-lab'],piano:['Warm-up: scales and arpeggios','piano-metronome'],
 conduct:['Warm-up: beat patterns at several tempos','conduct-metronome'],strings:['Warm-up: tuning and long bows','strings-bows'],
 brass:['Warm-up: breathing and long tones','brass-breath'],winds:['Warm-up: breathing and long tones','winds-breath']};
const rep=s=>['Repertoire: learn and polish your pieces',s+'-rep',3,{perform:3,audition:3,repertoire:3}],
 listen=s=>['Listening with the score',s+'-listen',1,{ear:3,repertoire:1}],
 drills=s=>['Rhythm and speed drills with the metronome',s+'-metronome',1,{technique:1.5,audition:1}],
 tune=s=>['Intonation: tuner and drone',s+'-tune',1,{intonation:3,audition:.5}];
const BLOCKS={
 voice:[rep('voice'),['Sing your songs through with the Accompanist','voice-accomp',1.5,{perform:3,audition:2,repertoire:2}],['Sight singing','voice-sight',1.5,{reading:3,ear:1.5}],['Diction: IPA and translation of your texts','voice-translate',1,{diction:3,perform:1,audition:1,repertoire:.5}],
  ['Technique: scales and agility with the metronome','voice-metronome',1.5,{technique:3,audition:.5}],['Score study: map the hard spots','voice-score',.8,{perform:1,audition:1,repertoire:1}],listen('voice')],
 piano:[rep('piano'),['Technique: études and hard passages, slow to fast','piano-metronome',2,{technique:3,audition:1}],['Sight reading','piano-reading',1.5,{reading:3,ear:.5}],
  ['Fingering and analysis of your pieces','piano-score',.8,{repertoire:1,perform:1,technique:1}],listen('piano')],
 conduct:[['Score study','conduct-library',3,{study:3,perform:2,audition:2,repertoire:3}],['Mark up your score: tempos, cues, breaths','conduct-markup',2,{study:1.5,perform:2,audition:1}],
  ['Beat coach: your gesture on video','conduct-beat',2,{gesture:3,technique:2,audition:1.5}],['Tempo control with the metronome','conduct-metronome',1,{technique:1.5,gesture:1}]],
 strings:[rep('strings'),['Scales and arpeggios with a drone','strings-scales',2,{technique:2.5,intonation:2,audition:1}],tune('strings'),drills('strings'),listen('strings')],
 brass:[rep('brass'),['Lip slurs and flexibility','brass-slurs',2,{technique:3,audition:.5}],['Tonguing and articulation','brass-tonguing',1.5,{technique:2,audition:1.5}],tune('brass'),drills('brass'),listen('brass')],
 winds:[rep('winds'),['Scales with a drone','winds-scales',2,{technique:2.5,intonation:2,audition:1}],['Tonguing and articulation','winds-tonguing',1.5,{technique:2,audition:1.5}],tune('winds'),drills('winds'),listen('winds')]};

const TIPS={perform:'Once a week, run your whole program without stopping, as if the audience were there.',
 audition:'Every two weeks, record a mock audition in one take and listen back the next day.',
 technique:'Keep the metronome slow enough to play it perfectly, then raise it a few beats at a time.',
 reading:'Read something new every session. Lots of easy reading helps more than a little hard reading.',
 repertoire:'Learn in short sections, and start each session with the newest one while you are fresh.',
 ear:'Listen with the score once a week and write down three things you would like to copy.',
 intonation:'Tune against a drone by ear before you look at the tuner.',
 diction:'Speak the text in rhythm, with the IPA, before you sing it.',
 gesture:'Watch your beat on video with the sound off. Can the players tell the tempo and the style?',
 study:'Before you conduct a piece, sing each main line and know where every entrance is.',
 habit:'The same time and place each day makes practice automatic. A short session on a planned day beats skipping it.'};
const LTIP={start:'Take a two-minute break every 20 to 25 minutes. A teacher\'s feedback each week saves months.',
 mid:'Keep a list of the three passages that need the most work, and start with them.',
 adv:'Plan each session before you start: what will be better by the end?',pro:'Keep maintenance short and spend the rest on the music you have coming up.'};

/* ---------- building the plan ---------- */
const r5=n=>Math.max(5,Math.round(n/5)*5);
const addT=(t,m)=>{const [h,mm]=t.split(':').map(Number),x=(h*60+mm+m)%1440;return String(Math.floor(x/60)).padStart(2,'0')+':'+String(x%60).padStart(2,'0')};
const fmtT=t=>{const [h,m]=t.split(':').map(Number);return new Date(2000,0,1,h,m).toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit'})};
function ranked(a){const near=a.perf&&a.perf.date&&(new Date(a.perf.date+'T12:00')-new Date())/864e5<45;
 return BLOCKS[a.sec].map(([what,tool,w,g],i)=>{let s=w;a.goals.forEach((k,j)=>{if(g[k])s+=g[k]*(j===0?1.3:1)});if(near&&/-(rep|library)$/.test(tool))s+=2;return{what,tool,s,i}})
  .sort((x,y)=>y.s-x.s||x.i-y.i)}
// one warm-up and one main block every day; the other slots alternate between two kinds of day, A and B
function build(a){const S=a.min,warm=S<=20?5:S<60?10:15,rest=S-warm,R=ranked(a),slots=rest<=15?1:rest<60?2:3;
 const mins=slots===1?[rest]:slots===2?[r5(rest*.55),0]:[r5(rest*.45),r5(rest*.3),0];mins[slots-1]=rest-mins.slice(0,slots-1).reduce((x,y)=>x+y,0);
 const days=[...a.days].sort(),A=days.filter((_,i)=>i%2===0),B=days.filter((_,i)=>i%2===1),others=R.slice(1);
 const out=[{what:WARM[a.sec][0],tool:WARM[a.sec][1],min:warm,days,at:0}];let at=warm;
 out.push({what:R[0].what,tool:R[0].tool,min:mins[0],days,at,main:true});at+=mins[0];
 for(let s=1;s<slots;s++){const x=others[(s-1)*2],y=others[(s-1)*2+1]||x;
  if(!B.length||x===y)out.push({what:x.what,tool:x.tool,min:mins[s],days,at});else{out.push({what:x.what,tool:x.tool,min:mins[s],days:A,at});out.push({what:y.what,tool:y.tool,min:mins[s],days:B,at})}at+=mins[s]}
 return out.map(b=>({...b,time:addT(a.time,b.at)}))}
function perfSteps(a){const s=['Program chosen and confirmed','Notes and rhythms learned in every piece'];
 if(a.sec==='voice')s.push('Texts translated and the IPA written in','Memorized');else if(a.sec==='piano')s.push('Fingering settled in the hard passages','Memorized');
 else if(a.sec==='conduct')s.push('Score marked: tempos, cues and breaths','Every entrance known without looking');else s.push('Hard passages at full tempo','Intonation checked against a drone');
 s.push('Full run-through without stopping','Performed for a friend or teacher','Recorded a run-through and listened back');return s}

/* ---------- the questions ---------- */
let A,step=0;
const fresh=()=>({sec:'',sub:'',level:'',days:[0,2,4],min:30,time:'18:00',goals:[],perf:{title:'',date:'',type:'recital'},remind:true});
const STEPS=['welcome','sec','level','time','goals','plan'];
const css=`.ob{position:fixed;inset:0;z-index:100;overflow:auto;background:radial-gradient(120% 90% at 50% 0%,var(--vel2),var(--vel));color:var(--cream);overscroll-behavior:contain}
.ob .obw{max-width:640px;margin:0 auto;min-height:100%;display:flex;flex-direction:column;padding:max(env(safe-area-inset-top),20px) 20px max(env(safe-area-inset-bottom),20px)}
.ob .obtop{display:flex;align-items:center;gap:12px;min-height:44px}.ob .obbar{flex:1;height:6px;border-radius:9px;background:#ffffff26;overflow:hidden}.ob .obbar i{display:block;height:100%;background:var(--mint);border-radius:9px;transition:width .3s}
.ob .obskip{background:none;border:0;color:var(--soft);font:500 15px Inter,sans-serif;min-height:44px;padding:0 6px;cursor:pointer;text-decoration:underline}
.ob h1,.ob h2{font-family:'Playfair Display',Georgia,serif;margin:18px 0 6px;line-height:1.15}.ob h1{font-size:clamp(30px,8vw,44px)}.ob h2{font-size:clamp(24px,6.5vw,32px)}.ob h2:focus,.ob h1:focus{outline:none}
.ob .obsub{color:var(--soft);margin:0 0 18px}.ob .obq{font-weight:600;margin:22px 0 10px}
.ob .obgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,180px),1fr));gap:10px}
.ob .obc{display:flex;flex-direction:column;align-items:flex-start;text-align:left;gap:2px;padding:14px 16px;border-radius:14px;border:1.5px solid #ffffff33;background:#ffffff12;color:var(--cream);font:600 16px Inter,sans-serif;cursor:pointer;min-height:56px}
.ob .obc small{font-weight:400;font-size:13px;color:var(--soft)}.ob .obc[aria-pressed=true]{background:var(--cream);color:var(--vel);border-color:var(--cream)}.ob .obc[aria-pressed=true] small{color:#6b2a3a}
.ob .obchips{display:flex;flex-wrap:wrap;gap:8px}.ob .obchip{min-height:44px;min-width:52px;padding:0 16px;border-radius:999px;border:1.5px solid #ffffff40;background:#ffffff12;color:var(--cream);font:600 15px Inter,sans-serif;cursor:pointer}
.ob .obchip[aria-pressed=true]{background:var(--cream);color:var(--vel);border-color:var(--cream)}
.ob :is(.obc,.obchip,.obbtn,.obskip,input,select):focus-visible{outline:3px solid var(--mint);outline-offset:2px}
.ob input,.ob select{font:16px Inter,sans-serif;min-height:46px;padding:0 12px;border-radius:10px;border:1.5px solid #ffffff40;background:#00000030;color:var(--cream);color-scheme:dark}
.ob .obf{display:flex;flex-direction:column;gap:6px;font-size:14px;color:var(--soft)}.ob .obrow{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,160px),1fr));gap:12px}
.ob .obperf{margin-top:12px;padding:14px;border-radius:14px;background:#00000026;display:grid;gap:12px}
.ob .obnav{margin-top:auto;padding-top:30px;background:linear-gradient(to bottom,transparent,#1b1013 34%);margin-left:-20px;margin-right:-20px;padding-left:20px;padding-right:20px;display:flex;gap:10px;justify-content:space-between;position:sticky;bottom:0;padding-bottom:4px}
.ob .obbtn{min-height:52px;padding:0 24px;border-radius:999px;border:1.5px solid #ffffff55;background:transparent;color:var(--cream);font:600 16px Inter,sans-serif;cursor:pointer}
.ob .obbtn.go{background:var(--mint);border-color:var(--mint);color:#0b2b26;flex:1;max-width:320px;margin-left:auto}.ob .obbtn.go:only-child{max-width:none;margin:0}.ob .obbtn:disabled{opacity:.45;cursor:default}
.ob .obmsg{color:var(--mint);min-height:1.4em;font-size:14px;margin:8px 0 0}
.ob .obweek{display:grid;gap:10px;margin:0;padding:0;list-style:none}.ob .obweek li{padding:12px 14px;border-radius:12px;background:#ffffff12}
.ob .obweek b{display:block}.ob .obweek span{display:block;color:var(--soft);font-size:14px}.ob .obtips{margin:0;padding-left:1.2em;color:var(--soft);display:grid;gap:6px}
.ob .obsum{background:#00000026;border-radius:14px;padding:14px 16px;margin:0 0 6px}.ob .obsum p{margin:0}
.ob .obtick{display:flex;gap:10px;align-items:flex-start;margin-top:16px;font-size:15px}.ob .obtick input{min-height:0;width:22px;height:22px;margin:1px 0 0;accent-color:var(--mint)}
.obcard{margin:0 0 22px;padding:18px 20px;border-radius:18px;background:var(--panel);color:var(--ink);border:1px solid var(--line)}
.obcard h2{margin:0 0 2px;font-size:20px}.obcard p{margin:0 0 10px;color:var(--mute);font-size:14px}.obcard ul{list-style:none;margin:0 0 12px;padding:0;display:grid;gap:6px}
.obcard li a{display:flex;gap:10px;align-items:center;justify-content:space-between;padding:10px 12px;border-radius:10px;background:var(--bg);border:1px solid var(--line);color:var(--ink);text-decoration:none;min-height:44px}
.obcard li a small{color:var(--mute);white-space:nowrap}.obcard li.ok a{opacity:.6}.obcard li.ok a b::before{content:'✓ ';color:var(--ring)}.obcard .row{display:flex;flex-wrap:wrap;gap:8px}`;
const st=document.createElement('style');st.textContent=css;document.head.append(st);

let box=null,lastFocus=null;
function open(redo){A=redo&&prof&&prof.sec?{...fresh(),...JSON.parse(JSON.stringify(prof))}:fresh();if(!A.perf)A.perf=fresh().perf;step=redo&&prof&&prof.sec?1:0;lastFocus=document.activeElement;
 if(!box){box=document.createElement('div');box.className='ob';box.setAttribute('role','dialog');box.setAttribute('aria-modal','true');box.setAttribute('aria-labelledby','obH');document.body.append(box);
  box.addEventListener('click',onClick);box.addEventListener('input',onInput);box.addEventListener('change',onInput);box.addEventListener('keydown',trap)}
 box.hidden=false;document.documentElement.style.overflow='hidden';for(const el of document.body.children)if(el!==box&&el.tagName!=='SCRIPT'&&el.tagName!=='STYLE'){if(!el.hasAttribute('inert'))el.dataset.obInert='1';el.inert=true}
 render()}
function close(){box.hidden=true;document.documentElement.style.overflow='';for(const el of document.querySelectorAll('[data-ob-inert]')){el.inert=false;delete el.dataset.obInert}
 if(lastFocus&&lastFocus.focus&&document.contains(lastFocus))lastFocus.focus();card()}
function trap(e){if(e.key!=='Tab')return;const f=[...box.querySelectorAll('button:not(:disabled),input,select,a[href]')].filter(x=>x.offsetParent);if(!f.length)return;
 const a=f[0],z=f[f.length-1];if(e.shiftKey&&document.activeElement===a){e.preventDefault();z.focus()}else if(!e.shiftKey&&document.activeElement===z){e.preventDefault();a.focus()}}
const pressed=(on)=>`aria-pressed="${!!on}"`;
const valid=()=>({welcome:1,sec:!!A.sec,level:!!A.level,time:A.days.length>0&&/^\d\d:\d\d$/.test(A.time),goals:A.goals.length>0,plan:1})[STEPS[step]];
function body(){const s=STEPS[step],name=A.sec?SECS[A.sec][0]:'';
 if(s==='welcome')return`<h1 id="obH" tabindex="-1">Welcome to Recital Studio</h1><p class="obsub">Answer four quick questions and we'll build a weekly practice plan around your instrument, your time and your goals. It takes about a minute, and you can change it any time.</p>`;
 if(s==='sec'){const sb=A.sec?subs(A.sec):[];return`<h2 id="obH" tabindex="-1">What do you play?</h2><p class="obsub">Choose your main instrument. Every studio stays open to you.</p>
  <div class="obgrid" role="group" aria-label="Instrument">${Object.entries(SECS).map(([k,[n,d]])=>`<button type="button" class="obc" data-sec="${k}" ${pressed(A.sec===k)}>${n}<small>${d}</small></button>`).join('')}</div>
  ${sb.length?`<p class="obq" id="obSubQ">${A.sec==='voice'?'Your voice type':A.sec==='conduct'?'What do you mostly conduct?':'Which instrument?'} <small style="font-weight:400;color:var(--soft)">(optional)</small></p>
  <div class="obchips" role="group" aria-labelledby="obSubQ">${sb.map(x=>{const [v,l]=Array.isArray(x)?x:[x,x];return`<button type="button" class="obchip" data-sub="${esc(v)}" ${pressed(A.sub===v)}>${esc(l)}</button>`}).join('')}</div>`:''}`}
 if(s==='level')return`<h2 id="obH" tabindex="-1">Where are you as a musician?</h2><p class="obsub">This sets how much each session holds and where sight reading starts.</p>
  <div class="obgrid" role="group" aria-label="Level">${LEVELS.map(([k,n,d])=>`<button type="button" class="obc" data-level="${k}" ${pressed(A.level===k)}>${n}<small>${d}</small></button>`).join('')}</div>`;
 if(s==='time')return`<h2 id="obH" tabindex="-1">How often can you practise?</h2><p class="obsub">Be realistic: a plan you can keep beats an ambitious one. ${A.days.length?`<b style="color:var(--cream)">${A.days.length} ${A.days.length===1?'day':'days'} a week, ${A.min} minutes each, about ${Math.round(A.days.length*A.min/60*10)/10} hours a week.</b>`:''}</p>
  <p class="obq" id="obDQ">Which days?</p><div class="obchips" role="group" aria-labelledby="obDQ">${DAYS.map((d,i)=>`<button type="button" class="obchip" data-day="${i}" ${pressed(A.days.includes(i))} aria-label="${DAYL[i]}">${d}</button>`).join('')}</div>
  <p class="obq" id="obMQ">How long each time?</p><div class="obchips" role="group" aria-labelledby="obMQ">${MINS.map(m=>`<button type="button" class="obchip" data-min="${m}" ${pressed(A.min===m)}>${m<60?m+' min':m===60?'1 hour':m===90?'1½ hours':'2 hours'}</button>`).join('')}</div>
  <p class="obq"><label for="obTime">Usually starting at</label></p><input type="time" id="obTime" value="${esc(A.time)}" style="max-width:200px">`;
 if(s==='goals'){const perf=A.goals.includes('perform')||A.goals.includes('audition');return`<h2 id="obH" tabindex="-1">What are your goals?</h2><p class="obsub">Choose up to three, most important first. Your plan gives them the most time.</p>
  <div class="obgrid" role="group" aria-label="Goals">${GOALS_FOR[A.sec||'voice'].map(k=>{const n=A.goals.indexOf(k);return`<button type="button" class="obc" data-goal="${k}" ${pressed(n>=0)}${n<0&&A.goals.length>=3?' disabled':''}>${k==='reading'&&readName[A.sec]?(A.sec==='voice'?'Sight-sing with confidence':'Sight-read with confidence'):GOALS[k]}${n>=0?`<small>Goal ${n+1}</small>`:''}</button>`}).join('')}</div>
  ${perf?`<div class="obperf"><p class="obq" style="margin:0">Is there a date coming up? <small style="font-weight:400;color:var(--soft)">(optional)</small></p><div class="obrow">
   <label class="obf"><span>What it is</span><select id="obPType">${Object.entries(PTYPES).map(([k,v])=>`<option value="${k}"${A.perf.type===k?' selected':''}>${v}</option>`).join('')}</select></label>
   <label class="obf"><span>Name</span><input id="obPTitle" maxlength="80" placeholder="Spring recital" value="${esc(A.perf.title)}"></label>
   <label class="obf"><span>Date</span><input type="date" id="obPDate" min="${RS.planToday?RS.planToday():''}" value="${esc(A.perf.date)}"></label></div>
   <p style="margin:0;font-size:14px;color:var(--soft)">With a date, the plan adds a countdown, a checklist of steps, and more time on your pieces as the day gets close.</p></div>`:''}`}
 // the plan
 const P=build(A),days=[...A.days].sort(),inst=A.sub?(Array.isArray(subs(A.sec)[0])?(subs(A.sec).find(x=>x[0]===A.sub)||[])[1]:A.sub):'';
 const lines=days.map(d=>{const bl=P.filter(b=>b.days.includes(d)).sort((x,y)=>x.at-y.at);return`<li><b>${DAYL[d]}, ${esc(fmtT(A.time))} to ${esc(fmtT(addT(A.time,A.min)))}</b><span>${bl.map(b=>`${esc(b.what.split(':')[0])} ${b.min}′`).join(' · ')}</span></li>`}).join('');
 const tips=[...A.goals.map(g=>TIPS[g]),LTIP[A.level]].filter(Boolean).slice(0,4);
 return`<h2 id="obH" tabindex="-1">Your practice plan</h2>
  <div class="obsum"><p><b>${esc(inst||name)}</b> · ${esc((LEVELS.find(l=>l[0]===A.level)||[])[1]||'')} · ${A.days.length}× a week, ${A.min} min · focus: ${A.goals.map(g=>esc(GOALS[g].toLowerCase())).join(', ')}${A.perf.date?` · ${esc(A.perf.title||PTYPES[A.perf.type])} on ${esc(new Date(A.perf.date+'T12:00').toLocaleDateString(undefined,{day:'numeric',month:'long'}))}`:''}</p></div>
  <p class="obq">Each practice day</p><ul class="obweek">${P.filter(b=>b.days.length===days.length||b.at===0).map(b=>`<li><b>${esc(b.what)}</b><span>${b.min} minutes, every practice day</span></li>`).join('')}
  ${P.filter(b=>b.days.length!==days.length&&b.at!==0).length?`<li><b>Alternating</b><span>${[...new Set(P.filter(b=>b.days.length!==days.length&&b.at!==0).map(b=>`${b.what} (${b.days.map(d=>DAYS[d]).join(', ')})`))].map(esc).join('<br>')}</span></li>`:''}</ul>
  <p class="obq">Your week</p><ul class="obweek">${lines}</ul>
  <p class="obq">Tips for you</p><ul class="obtips">${tips.map(t=>`<li>${esc(t)}</li>`).join('')}</ul>
  <label class="obtick"><input type="checkbox" id="obRem"${A.remind?' checked':''}> <span>Remind me when it's time to practise</span></label>
  <p class="obsub" style="margin:10px 0 0;font-size:14px">The plan goes into your practice planner, where you can change any part of it. Each session links to the tool it uses.</p>`}
function render(){const s=STEPS[step],pc=Math.round(step/(STEPS.length-1)*100);
 box.innerHTML=`<div class="obw"><div class="obtop">${step?`<div class="obbar" role="progressbar" aria-label="Progress" aria-valuenow="${pc}" aria-valuemin="0" aria-valuemax="100"><i style="width:${pc}%"></i></div>`:'<span style="flex:1"></span>'}<button type="button" class="obskip" data-act="skip">${prof&&prof.sec?'Cancel':'Skip for now'}</button></div>
  ${body()}<p class="obmsg" id="obMsg" role="status"></p>
  <div class="obnav">${step>(prof&&prof.sec?1:0)?'<button type="button" class="obbtn" data-act="back">Back</button>':''}<button type="button" class="obbtn go" data-act="next"${valid()?'':' disabled'}>${s==='welcome'?'Let\'s start':s==='plan'?'Start with this plan':s==='goals'?'Build my plan':'Next'}</button></div></div>`;
 box.scrollTop=0;const h=$('obH');if(h)h.focus({preventScroll:true})}
// redraw a step without losing the place, then put focus back on the control that was used
function redo(sel){const y=box.scrollTop;render();box.scrollTop=y;const el=sel&&box.querySelector(sel);if(el)el.focus({preventScroll:true})}
function onInput(e){const t=e.target;if(t.id==='obTime'){A.time=t.value;box.querySelector('[data-act=next]').disabled=!valid()}
 else if(t.id==='obPTitle')A.perf.title=t.value.trim();else if(t.id==='obPDate')A.perf.date=t.value;else if(t.id==='obPType')A.perf.type=t.value;else if(t.id==='obRem')A.remind=t.checked}
function onClick(e){const b=e.target.closest('button');if(!b||b.disabled)return;const d=b.dataset;
 if(d.act==='skip'){if(!prof||!prof.sec){prof={skipped:true,at:Date.now()};keep()}close();return}
 if(d.act==='back'){step--;render();return}
 if(d.act==='next'){if(!valid())return;if(STEPS[step]==='plan'){finish(b);return}step++;render();return}
 if(d.sec){if(A.sec!==d.sec){A.sec=d.sec;A.sub='';A.goals=A.goals.filter(g=>GOALS_FOR[A.sec].includes(g))}redo(`[data-sec="${d.sec}"]`);return}
 if(d.sub!==undefined){A.sub=A.sub===d.sub?'':d.sub;redo(`[data-sub="${CSS.escape(d.sub)}"]`);return}
 if(d.level){A.level=d.level;redo(`[data-level="${d.level}"]`);return}
 if(d.day){const i=+d.day;A.days=A.days.includes(i)?A.days.filter(x=>x!==i):[...A.days,i].sort();redo(`[data-day="${i}"]`);return}
 if(d.min){A.min=+d.min;redo(`[data-min="${d.min}"]`);return}
 if(d.goal){const k=d.goal;A.goals=A.goals.includes(k)?A.goals.filter(x=>x!==k):A.goals.length<3?[...A.goals,k]:A.goals;redo(`[data-goal="${k}"]`)}}

/* ---------- putting the plan to work ---------- */
const fire=(id,type='change')=>{const el=$(id);if(el)el.dispatchEvent(new Event(type,{bubbles:true}))};
async function finish(btn){btn.disabled=true;const P=build(A),hasPerf=(A.goals.includes('perform')||A.goals.includes('audition'))&&A.perf.date;
 const ev=hasPerf?{id:'ob-ev-'+Date.now().toString(36),type:A.perf.type,title:A.perf.title||PTYPES[A.perf.type],date:A.perf.date}:null;
 const goal=ev?{id:'ob-g-'+Date.now().toString(36),title:`Ready for ${ev.title}`,eventId:ev.id,due:ev.date,kind:'check',steps:perfSteps(A).map(t=>({t,done:false}))}:null;
 const plans=P.map(b=>({what:b.what,days:b.days,time:b.time,min:b.min,tool:b.tool,goalId:goal&&b.main?goal.id:'',notes:'From your welcome answers.'}));
 if(RS.planApply)RS.planApply({plans,events:ev?[ev]:[],goals:goal?[goal]:[],on:A.remind});
 // the daily streak goal: the longest preset that one planned session covers
 const sg=$('stkGoal');if(sg){const v=[...sg.options].map(o=>+o.value).filter(v=>v<=A.min).pop()||5;sg.value=String(v);fire('stkGoal')}
 // the instrument, the clef and where sight reading starts
 if(window.INST&&INST.FAM[A.sec]&&INST.FAM[A.sec].includes(A.sub))INST.set(A.sec,A.sub);
 const lv={start:1,mid:3,adv:5,pro:6}[A.level]||1;
 if(A.sec==='voice'){const s=$('ssLv');if(s){s.value=String(lv);fire('ssLv')}const c=document.querySelector(`#ssClef [data-c="${['Baritone','Bass'].includes(A.sub)?'bass':'treble'}"]`);if(c)c.click()}
 if(A.sec==='piano'){const s=$('rdLv');if(s){s.value=String(lv);fire('rdLv')}}
 prof={...A,v:1,done:true,at:Date.now()};keep();
 // reminders: ask for permission while the tap still counts as the person's own
 let msg='';if(A.remind){if(window.RSWeb&&RSWeb.pushEnable){try{const r=await RSWeb.pushEnable();if(!r.on)msg=r.msg}catch(x){}}
  else if('Notification'in window&&Notification.permission==='default'){try{await Notification.requestPermission()}catch(x){}}}
 if(msg){$('obMsg').textContent=msg+' Your plan is saved; reminders show while the app is open.';btn.textContent='Continue';btn.disabled=false;btn.dataset.act='';btn.onclick=()=>{close();location.hash=''};return}
 close();if(location.hash&&location.hash!=='#')location.hash='';else if(RS.show)RS.show()}

/* ---------- on the home screen ---------- */
function card(){const home=document.querySelector('#v-home .wrap');if(!home)return;let c=$('obCard');
 if(!c){c=document.createElement('section');c.className='obcard';c.id='obCard';c.setAttribute('aria-labelledby','obCardH');const lead=home.querySelector('.lead');(lead||home.firstChild).after(c)}
 // their studio first
 for(const d of document.querySelectorAll('.doors .door'))d.style.order=prof&&prof.sec&&d.dataset.sec===prof.sec?'-1':'';
 if(!prof||!prof.sec){c.innerHTML=`<h2 id="obCardH">Get a practice plan made for you</h2><p>Four questions about your instrument, your time and your goals.</p><div class="row"><button type="button" class="pill acc" data-ob="open">Answer the questions</button></div>`;return}
 const k=RS.planToday?RS.planToday():'',all=RS.planDay?RS.planDay(k):[],today=all.filter(s=>s.mine);
 let next='';if(!today.length&&RS.planDay)for(let i=1;i<8;i++){const kk=RS.planAddDays(k,i);if(RS.planDay(kk).some(s=>s.mine)){next=new Date(kk+'T12:00').toLocaleDateString(undefined,{weekday:'long'});break}}
 const left=today.filter(s=>!s.done).reduce((n,s)=>n+s.min,0);
 c.innerHTML=`<h2 id="obCardH">${today.length?'Today\'s practice':'Your practice plan'}</h2>
  <p>${today.length?(left?`${left} minutes to go${today[0].time?`, starting ${esc(fmtT(today[0].time))}`:''}.`:'All done for today. Well played.'):`A rest day.${next?` Next practice: ${esc(next)}.`:''}`}</p>
  ${today.length?`<ul>${today.map(s=>`<li class="${s.done?'ok':''}"><a href="#${esc(s.tool||'plan')}"><b>${esc(s.what)}</b><small>${s.min} min</small></a></li>`).join('')}</ul>`:''}
  <div class="row"><a class="pill" href="#plan">Open the planner</a><button type="button" class="pill" data-ob="redo">Change my answers</button></div>`}
document.addEventListener('click',e=>{const b=e.target.closest('[data-ob]');if(!b)return;const dl=b.closest('dialog');if(dl&&dl.open)dl.close();open(b.dataset.ob==='redo')});
for(const ev of['rs-view','rs-plan','rs-practice'])addEventListener(ev,()=>{if(!$('v-home')||!$('v-home').hidden)card()});
RS.onboard=open;
card();
// first visit: the questions come before anything else
if(!prof){if(window.RSAuth)RSAuth.ready.then(u=>{if(!prof&&(u||u===null))open(false)});else open(false)}
}
