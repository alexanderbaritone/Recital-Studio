{
/* Voice section: sight singing, levels 1–8, 24 keys, treble or bass clef. Uses MUS (music.js) for notation and sound. */
const $=id=>document.getElementById(id),M=window.MUS;
const LV=['','Steps from do to sol, quarters and halves','Steps across the octave, eighth notes','Skips in the tonic chord, dotted halves and whole notes','Any third, leaps of a 4th or 5th in the tonic chord, dotted quarters','Leaps in the dominant chord, sixths, rests','Octave leaps, syncopation','Chromatic neighbour notes (fi, si, di), sixteenths','Chromatic passing notes, wider leaps, dotted eighth and sixteenth'];
let st={key:'C',keySel:'',clef:'treble',ts:'4/4',lv:1,bpm:72,lab:'none',count:true,bars:2,auto:true,snd:'piano'};
try{Object.assign(st,JSON.parse(localStorage.getItem('rs-sight')||'{}'))}catch(e){}
st.lv=Math.min(8,Math.max(1,+st.lv||1));
const keep=()=>{try{localStorage.setItem('rs-sight',JSON.stringify(st))}catch(e){}};
let ex=null,scale=[];
const TON=[0,2,4],DOM=[4,6,1];

function range(K,clef,lv){const tm=K.pc+(clef==='treble'?60:48),[lo,hi]=clef==='treble'?[57,79]:[40,62],ok=[];
 for(let d=-7;d<=12;d++){const mm=M.spell(K,tm,d).midi;if(mm>=lo&&mm<=hi)ok.push(d)}
 let a=ok[0],b=ok[ok.length-1];const lim=lv===1?[0,4]:lv<=3?[-3,7]:lv===4?[-4,9]:null;
 if(lim){a=Math.max(a,lim[0]);b=Math.min(b,lim[1]);if(b-a<4){a=ok[0];b=Math.min(ok[ok.length-1],a+7)}}return{tm,lo:a,hi:b}}
function okMove(K,tm,a,b,lv){const iv=b-a,n=Math.abs(iv),ra=M.mod7(a),rb=M.mod7(b),semi=Math.abs(M.spell(K,tm,b).midi-M.spell(K,tm,a).midi);
 if(K.minor&&((ra===5&&rb===6)||(ra===6&&rb===5)))return false;
 if(ra===6&&iv!==1&&lv<6)return false;
 if(n<=1)return true;if(semi===6||semi===10&&lv<8||semi===11)return false;
 const inT=TON.includes(ra)&&TON.includes(rb),inD=DOM.includes(ra)&&DOM.includes(rb);
 if(n===2)return lv>=4||(lv===3&&inT);
 if(n<=4)return lv>=6||(lv>=4&&inT)||(lv>=5&&inD);
 if(n===5)return lv>=6||(lv===5&&inT);
 if(n===6)return lv>=8;
 if(n===7)return lv>=6&&TON.includes(ra);return false}
function melody(K,rg,n,lv){const W={0:lv>=2?5:8,1:50,2:lv>=3?20:0,3:lv>=4?9:0,4:lv>=4?9:0,5:lv>=5?4:0,6:lv>=8?2:0,7:lv>=6?3:0};
 const inR=d=>d>=rg.lo&&d<=rg.hi,ends=[0,7,-7].filter(inR).sort((a,b)=>Math.abs(a-(rg.lo+rg.hi)/2)-Math.abs(b-(rg.lo+rg.hi)/2));
 const starts=(lv===1?[0]:lv===2?[0,2]:lv===3?[0,2,4]:[0,2,4,-3,7]).filter(inR);
 for(let t=0;t<800;t++){const end=ends[0]??rg.lo,pens=[end+1,end-1,...(lv>=4?[end+4,end-3]:[])].filter(inR),pen=M.pick(pens);
  let d=M.pick(starts.length?starts:[end]);const m=[d];let ok=true;
  for(let i=1;i<n-2;i++){const cand=[];for(let iv=-7;iv<=7;iv++){const w=W[Math.abs(iv)];if(!w)continue;const nx=d+iv;if(!inR(nx)||!okMove(K,rg.tm,d,nx,lv))continue;
    if(iv===0&&m[i-2]===d)continue;const prev=i>1?d-m[i-2]:0;if(Math.abs(iv)>=3&&Math.abs(prev)>=3&&Math.sign(iv)===Math.sign(prev)&&lv<8)continue;cand.push([nx,w])}
   const nx=M.wpick(cand);if(nx===null){ok=false;break}m.push(d=nx)}
  if(!ok)continue;
  if(n>=3){const last=m[m.length-1];if(!okMove(K,rg.tm,last,pen,lv)||Math.abs(pen-last)>(lv<=2?1:lv<=4?4:7))continue;if(pen===last&&lv<=2)continue;m.push(pen,end)}
  else{m.length=0;m.push(pen,end)}
  if(m.length>n)m.splice(0,m.length-n);if(lv>2&&new Set(m).size<Math.min(4,n-1))continue;
  return m.map(d=>({d,alt:0}))}
 return Array.from({length:n},(_,i)=>({d:i===n-1?0:Math.min(i,4),alt:0}))}
// chromatic neighbours (level 7+) and passing notes (level 8)
function chroma(K,tm,ns,lv){if(lv<7)return;for(let i=1;i<ns.length-1;i++){const a=ns[i-1],b=ns[i],c=ns[i+1];if(b.alt||a.alt||c.alt)continue;
 const whole=(x,y)=>Math.abs(M.spell(K,tm,y).midi-M.spell(K,tm,x).midi)===2;
 if(a.d===c.d&&b.d===a.d-1&&whole(b.d,a.d)&&Math.random()<.7)b.alt=1;
 else if(lv>=8&&c.d===b.d+1&&a.d===b.d-1&&whole(b.d,c.d)&&Math.random()<.5)b.alt=1;
 else if(lv>=8&&c.d===b.d-1&&a.d===b.d+1&&whole(c.d,b.d)&&Math.random()<.5)b.alt=-1}}
function make(){const K=M.keyInfo(st.key),rg=range(K,st.clef,st.lv),bars=[];
 for(let tries=0;tries<40;tries++){bars.length=0;for(let b=0;b<st.bars;b++)bars.push(M.rhythmBar(st.ts,st.lv,b===st.bars-1,b===0));
  const n=bars.flat().filter(x=>!x.rest).length;if(n>=Math.min(3+st.lv,6+st.bars))break}
 const notes=bars.flat().filter(x=>!x.rest),degs=melody(K,rg,notes.length,st.lv);chroma(K,rg.tm,degs,st.lv);
 notes.forEach((x,i)=>Object.assign(x,degs[i],M.spell(K,rg.tm,degs[i].d,degs[i].alt),{keys:null}));
 for(const x of notes)x.keys=[x.key];
 ex={K,tm:rg.tm,bars,key:st.key,clef:st.clef,ts:st.ts,lv:st.lv};draw();info()}
function lab(x){if(st.lab==='solf')return M.solf(ex.K,x.deg,x.alt);if(st.lab==='deg')return M.degLabel(x.deg,x.alt);if(st.lab==='name')return M.pname(x.name);return''}
function draw(){if(!ex)return;const box=$('ssPaper');
 if(!M.VF){box.innerHTML='<p class="sswait">Loading the notation…</p>';M.loadVF().then(draw).catch(()=>{box.innerHTML='<p class="sswait">The music notation could not load. Check your connection and reload the page.</p>'});return}
 for(const x of ex.bars.flat())x.lab=x.rest?'':lab(x);
 M.engrave(box,{key:ex.key,ts:ex.ts,clefs:[ex.clef],bars:ex.bars.map(b=>[b]),label:`${M.NICE(ex.key)}, ${ex.clef} clef, ${ex.ts}: `+ex.bars.flat().map(x=>x.rest?'rest':x.name).join(' ')});
 const stm=ex.tm+12>(ex.clef==='treble'?81:64)?ex.tm-12:ex.tm,w=$('ssScale').clientWidth,degs=w<560?[0,1,2,3,4,5,6,7]:[0,1,2,3,4,5,6,7,6,5,4,3,2,1,0];
 scale=degs.map(d=>{const p=M.spell(ex.K,stm,d);return{...p,keys:[p.key],len:4,lab:st.lab==='none'?'':st.lab==='solf'?M.solf(ex.K,p.deg,0):st.lab==='name'?M.pname(p.name):M.degLabel(p.deg,0)}});
 const half=Math.ceil(scale.length/2);M.engrave($('ssScale'),{key:ex.key,ts:'4/4',clefs:[ex.clef],bars:[[scale]],label:`${M.NICE(ex.key)} scale`});
 $('ssScale').querySelectorAll('.vf-timesignature').forEach(e=>e.remove())}
function info(){const ns=ex.bars.flat().filter(x=>!x.rest),lo=ns.reduce((a,b)=>a.midi<b.midi?a:b),hi=ns.reduce((a,b)=>a.midi>b.midi?a:b),f=ns[0];
 $('ssInfo').innerHTML=`<span><b>${M.NICE(ex.key)}</b></span><span>${ex.clef==='treble'?'Treble':'Bass'} clef · ${ex.ts}</span><span>Starts on ${M.solf(ex.K,f.deg,0)} (${M.sub(f.name)})</span><span>Range ${M.sub(lo.name)}–${M.sub(hi.name)}</span><span>Level ${ex.lv}: ${LV[ex.lv]}</span>`;
 $('ssScaleT').textContent=`${M.NICE(ex.key)} scale`+(ex.K.minor?' (harmonic minor)':'')}

// ---- sound ----
let nowT=[];const now=t=>{$('ssNow').textContent=t||''};
function btns(){const p=M.playing();if(!p){nowT.forEach(clearTimeout);nowT=[];now('')}$('ssPlay').textContent=p==='ss-mel'?'Stop':'Play what is written';$('ssScaleP').textContent=p==='ss-sc'?'Stop':'Play the scale';$('ssPlay').classList.toggle('on',p==='ss-mel')}
function playMel(){if(M.playing()==='ss-mel'){M.stop();return}if(!ex)return;const s=M.sixteenth(ex.ts,st.bpm),ci=st.count?M.countIn(ex.ts,st.bpm):{clicks:[],dur:0};let at=ci.dur;const ev=[];
 for(const x of ex.bars.flat()){if(!x.rest)ev.push({m:x.midi,at,dur:x.len*s,sn:x.sn});at+=x.len*s}
 M.play('ss-mel',ev,{clicks:ci.clicks,kind:st.snd,onEnd:()=>setTimeout(btns)});btns();
 // say what is happening, so the count-in's silence isn't mistaken for no sound
 nowT.forEach(clearTimeout);nowT=[];if(ci.dur){now('Counting in…');nowT.push(setTimeout(()=>{if(M.playing()==='ss-mel')now('Playing the exercise')},(ci.dur+.15)*1000))}else now('Playing the exercise')}
function playScale(){if(M.playing()==='ss-sc'){M.stop();return}if(!ex)return;const d=Math.min(.5,60/st.bpm*.75);
 M.play('ss-sc',scale.map((x,i)=>({m:x.midi,at:i*d,dur:d*(i===scale.length-1?2:1),sn:x.sn})),{kind:st.snd,onEnd:()=>setTimeout(btns)});btns()}
function firstNote(){return ex.bars.flat().find(x=>!x.rest)}
function playTonic(){if(!ex)return;const t=[0,2,4].map(d=>M.spell(ex.K,ex.tm,d).midi),f=firstNote();
 M.play('ss-ton',[{m:t[0],at:0,dur:.45},{m:t[1],at:.45,dur:.45},{m:t[2],at:.9,dur:.45},{m:t,at:1.35,dur:1.1,vol:.14},{m:f.midi,at:2.7,dur:1.2,sn:f.sn}],{kind:st.snd,onEnd:()=>setTimeout(btns)});btns()}
function playStart(){if(!ex)return;const f=firstNote();M.play('ss-st',[{m:f.midi,at:0,dur:1.4,sn:f.sn}],{kind:st.snd,onEnd:()=>setTimeout(btns)});btns()}

// ---- controls ----
$('ssKey').innerHTML=M.keyOptions();
$('ssLv').innerHTML=LV.slice(1).map((t,i)=>`<option value="${i+1}">${i+1} · ${t}</option>`).join('');
function sync(){$('ssKey').value=st.keySel==='random'?'random':st.key;$('ssTs').value=st.ts;$('ssLv').value=st.lv;$('ssBpm').value=st.bpm;$('ssLab').value=st.lab;$('ssCount').checked=st.count;$('ssAuto').checked=st.auto;$('ssSnd').value=st.snd;$('ssBars').value=st.bars;
 for(const b of document.querySelectorAll('#ssClef button'))b.classList.toggle('on',b.dataset.c===st.clef)}
function fresh(){M.stop();btns();if(st.keySel==='random')st.key=M.pick([...M.MAJ,...M.MIN]);keep();make();
 // play it straight away; the notation may still be loading the first time, so wait for it
 if(st.auto){const go=()=>{if(ex&&ex.bars.flat().some(x=>x.sn))playMel()};if(M.VF)go();else M.loadVF().then(()=>setTimeout(go,50)).catch(()=>{})}}
$('ssKey').onchange=()=>{const v=$('ssKey').value;st.keySel=v==='random'?'random':'';if(v!=='random')st.key=v;fresh()};
$('ssClef').onclick=e=>{const b=e.target.closest('[data-c]');if(!b)return;st.clef=b.dataset.c;sync();fresh()};
$('ssTs').onchange=()=>{st.ts=$('ssTs').value;fresh()};
$('ssLv').onchange=()=>{st.lv=+$('ssLv').value;fresh()};
$('ssBars').onchange=()=>{st.bars=+$('ssBars').value;fresh()};
$('ssBpm').onchange=()=>{st.bpm=Math.min(200,Math.max(30,+$('ssBpm').value||72));$('ssBpm').value=st.bpm;keep()};
$('ssLab').onchange=()=>{st.lab=$('ssLab').value;keep();M.stop();draw()};
$('ssCount').onchange=()=>{st.count=$('ssCount').checked;keep()};
$('ssAuto').onchange=()=>{st.auto=$('ssAuto').checked;keep()};
$('ssSnd').onchange=()=>{st.snd=$('ssSnd').value;keep();if(M.playing()==='ss-mel'){M.stop();playMel()}};
$('ssNew').onclick=fresh;$('ssPlay').onclick=playMel;$('ssScaleP').onclick=playScale;$('ssTonic').onclick=playTonic;$('ssStart').onclick=playStart;
const ro=new ResizeObserver(()=>{if(ex&&M.VF&&!$('v-sight').hidden){const w=$('ssPaper').clientWidth;if(Math.abs(w-(ro.w||0))>4){ro.w=w;M.stop();btns();draw()}}});ro.observe($('ssPaper'));
addEventListener('rs-view',e=>{if(e.detail!=='sight')return;btns();if(!ex){sync();make()}else draw()});
}
