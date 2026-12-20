{
const $=id=>document.getElementById(id),esc=RS.esc;
const MARKS=[['Grave',25,45],['Largo',40,60],['Lento',45,60],['Larghetto',60,66],['Adagio',66,76],['Andante',76,108],['Andantino',80,108],['Moderato',108,120],['Allegretto',112,120],['Allegro',120,156],['Vivace',156,176],['Presto',168,200],['Prestissimo',200,240]];
const KEY=[['prestissimo',208],['presto',184],['vivacissimo',172],['vivace',164],['allegretto',116],['allegro',138],['moderato',112],['andantino',88],['andante',92],['adagietto',74],['adagio',70],['larghetto',63],['largo',50],['lento',52],['grave',40],['maestoso',84],['tempo di menuetto',108],['tempo di minuetto',108],['mouvement de menuet',104],['tres lent',44],['lent',52],['tres calme',56],['tres modere',96],['modere',104],['anime',132],['vif',150]];
RS.markBpm=m=>{const s=m.normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase();let best=null;for(const[k,b]of KEY){const i=s.search(new RegExp('\\b'+k+'\\b'));if(i>=0&&(!best||i<best[0]||(i===best[0]&&k.length>best[2])))best=[i,b,k.length]}return best?best[1]:null};
const NOTE={1:'whole note',2:'half note',4:'quarter note',8:'eighth note',16:'sixteenth note',32:'32nd note'};
const PRE=[[2,4],[3,4],[4,4],[5,4],[2,2],[3,2],[3,8],[6,8],[9,8],[12,8],[5,8,'3+2'],[7,8,'2+2+3'],[7,8,'3+2+2'],[11,8,'3+3+3+2']];

let st={bpm:96,num:4,den:4,grp:[],mul:1,sub:1,snd:'wood',vol:.8,acc:[]};
try{Object.assign(st,JSON.parse(localStorage.getItem('rs-met')||'{}'))}catch(e){}
const save=()=>{try{localStorage.setItem('rs-met',JSON.stringify(st))}catch(e){}};

const defGrp=(n,d)=>d>=8&&n>3&&n%3===0?Array(n/3).fill(3):d>=8&&n===5?[3,2]:d>=8&&n===7?[2,2,3]:[];
const groups=()=>st.grp.length?st.grp:Array(st.num).fill(1);
function defAcc(){const g=groups(),a=[];let simple=!st.grp.length;for(const n of g)for(let i=0;i<n;i++)a.push(a.length===0?3:i===0&&!simple?2:1);st.acc=a}
function unitOpts(){const o=[[1,NOTE[st.den]]];if(st.den>=2){o.push([2,NOTE[st.den/2]]);o.push([3,'dotted '+NOTE[st.den/2]])}
 $('mBeatU').innerHTML=o.map(([m,l])=>`<option value="${m}">${l[0].toUpperCase()+l.slice(1)}</option>`).join('');if(!o.some(x=>x[0]===st.mul))st.mul=1;$('mBeatU').value=st.mul}
const tname=b=>{let n=MARKS[0][0];if(b<25)return'Larghissimo';for(const[m,lo]of MARKS)if(b>=lo&&!['Lento','Andantino','Allegretto'].includes(m))n=m;return n};

function ui(){
 $('mBpm').textContent=Math.round(st.bpm);$('mSlide').value=st.bpm;$('mName').textContent=tname(st.bpm);
 const u=$('mBeatU').selectedOptions[0];$('mUnit').textContent=(u?u.textContent:'Beat')+' = '+Math.round(st.bpm)+' per minute';
 $('mNum').value=st.num;$('mDen').value=st.den;$('mGrp').value=st.grp.join('+');$('mSub').value=st.sub;$('mSnd').value=st.snd;$('mVol').value=Math.round(st.vol*100);
 for(const b of $('mPre').children)b.classList.toggle('on',+b.dataset.n===st.num&&+b.dataset.d===st.den&&(b.dataset.g||defGrp(+b.dataset.n,+b.dataset.d).join('+'))===st.grp.join('+'));
 let i=0;$('mBeats').innerHTML=groups().map(n=>`<div class="grp">${Array.from({length:n},()=>{const k=i++;return`<button type="button" class="pulse" data-p="${k}" data-a="${st.acc[k]}" aria-label="Pulse ${k+1}">${k+1}</button>`}).join('')}</div>`).join('');save()}

$('mPre').innerHTML=PRE.map(([n,d,g])=>`<button type="button" data-n="${n}" data-d="${d}" ${g?`data-g="${g}"`:''}>${n}/${d}${g?' ('+g+')':''}</button>`).join('');
$('mPre').onclick=e=>{const b=e.target.closest('button');if(!b)return;setMeter(+b.dataset.n,+b.dataset.d,b.dataset.g)};
function setMeter(n,d,g){st.num=Math.max(1,Math.min(32,n|0||4));st.den=[1,2,4,8,16,32].includes(d)?d:4;st.grp=g?g.split('+').map(Number):defGrp(st.num,st.den);
 const allThree=st.grp.length&&st.grp.every(x=>x===3);unitOpts();st.mul=allThree?3:1;$('mBeatU').value=st.mul;defAcc();pos=0;ui()}
RS.setMeter=setMeter;
RS.setMeterUnit=(n,d,mul)=>{setMeter(n,d);if([1,2,3].includes(mul)&&[...$('mBeatU').options].some(o=>+o.value===mul)){st.mul=mul;$('mBeatU').value=mul}ui()};
$('mNum').onchange=()=>setMeter(+$('mNum').value,st.den);
$('mDen').onchange=()=>setMeter(st.num,+$('mDen').value);
$('mGrp').onchange=()=>{const v=$('mGrp').value.trim(),g=v?v.split(/[+\s,]+/).map(Number).filter(x=>x>0):[];const sum=g.reduce((a,b)=>a+b,0);
 if(g.length&&sum!==st.num){$('mGrp').setCustomValidity('Groups must add up to '+st.num);$('mGrp').reportValidity();return}$('mGrp').setCustomValidity('');st.grp=g;defAcc();ui()};
$('mBeatU').onchange=()=>{st.mul=+$('mBeatU').value;ui()};
$('mSub').onchange=()=>{st.sub=+$('mSub').value;save()};
$('mSnd').onchange=()=>{st.snd=$('mSnd').value;save()};
$('mVol').oninput=()=>{st.vol=$('mVol').value/100;save()};
const setTempo=b=>{st.bpm=Math.max(10,Math.min(400,Math.round(b)));ui()};RS.setTempo=setTempo;
$('mSlide').oninput=()=>setTempo(+$('mSlide').value);
document.querySelectorAll('#v-metronome [data-d]').forEach(b=>b.onclick=()=>setTempo(st.bpm+ +b.dataset.d));
$('mBeats').onclick=e=>{const p=e.target.closest('.pulse');if(!p)return;const k=+p.dataset.p;st.acc[k]=(st.acc[k]+3)%4;p.dataset.a=st.acc[k];save()};
let taps=[];const tap=()=>{const t=performance.now();taps=taps.filter(x=>t-x<2500);taps.push(t);if(taps.length>1){const d=(taps[taps.length-1]-taps[0])/(taps.length-1);setTempo(60000/d)}};
$('mTap').onclick=tap;
$('tMarks').innerHTML=MARKS.map(([m,lo,hi])=>`<tr data-b="${Math.round((lo+hi)/2)}" style="cursor:pointer"><td><b>${m}</b></td><td class="n">${lo}–${hi}</td></tr>`).join('');
$('tMarks').onclick=e=>{const r=e.target.closest('tr');if(r)setTempo(+r.dataset.b)};

/* ---- audio ---- */
let ctx=null,noise=null,timer=0,next=0,pos=0,sub=0,bar=0,q=[],raf=0,running=false;
function ac(){window.MUS&&MUS.session&&MUS.session();if(!ctx){ctx=new (window.AudioContext||window.webkitAudioContext)();noise=ctx.createBuffer(1,ctx.sampleRate*.1,ctx.sampleRate);const d=noise.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=(Math.random()*2-1)*(1-i/d.length)**3}return ctx}
function tick(t,lvl){window.RS&&RS.ping&&RS.ping();if(lvl<=0)return;const c=ctx,g=c.createGain(),v=st.vol*[0,.3,.55,.8,1][lvl];g.connect(c.destination);
 const f={wood:[0,1400,1700,2100,2600],click:[0,900,1100,1400,1800],beep:[0,520,660,760,880],bell:[0,700,880,990,1320]}[st.snd][lvl];
 if(st.snd==='wood'){const s=c.createBufferSource(),bp=c.createBiquadFilter();s.buffer=noise;bp.type='bandpass';bp.frequency.value=f;bp.Q.value=6;s.connect(bp);bp.connect(g);g.gain.setValueAtTime(v*2.2,t);g.gain.exponentialRampToValueAtTime(.001,t+.06);s.start(t);s.stop(t+.08);return}
 const o=c.createOscillator();o.type=st.snd==='click'?'square':'sine';o.frequency.value=f;o.connect(g);const len=st.snd==='bell'?.6:st.snd==='beep'?.09:.025;
 g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(v*(st.snd==='click'?.35:.7),t+.003);g.gain.exponentialRampToValueAtTime(.0001,t+len);o.start(t);o.stop(t+len+.02);
 if(st.snd==='bell'){const o2=c.createOscillator(),g2=c.createGain();o2.frequency.value=f*2.76;o2.connect(g2);g2.connect(c.destination);g2.gain.setValueAtTime(v*.2,t);g2.gain.exponentialRampToValueAtTime(.0001,t+.25);o2.start(t);o2.stop(t+.3)}}
const muted=()=>$('gOn').checked&&(bar%((+$('gPlay').value||1)+(+$('gMute').value||1)))>=(+$('gPlay').value||1);
function schedule(){while(next<ctx.currentTime+.12){const pl=60/st.bpm/st.mul;
 if(pos>=st.num){pos=0;bar++;if($('tOn').checked&&bar%Math.max(1,+$('tBars').value||4)===0){const mx=+$('tMax').value||400;if(st.bpm<mx){st.bpm=Math.min(mx,st.bpm+(+$('tStep').value||1));ui()}}}
 const m=muted();if(!m)tick(next,sub===0?(st.acc[pos]??1):(st.acc[pos]===0?0:1));
 if(sub===0)q.push([next,pos,bar,m]);
 next+=pl/st.sub;if(++sub>=st.sub){sub=0;pos++}}}
function draw(){const t=ctx.currentTime;let cur=null;while(q.length&&q[0][0]<=t)cur=q.shift();
 if(cur){const[,p,b,m]=cur;for(const el of $('mBeats').querySelectorAll('.pulse'))el.classList.toggle('now',+el.dataset.p===p&&!m);$('mBar').textContent=b+1;$('mBeat').textContent=m?'silent':(p+1)+' of '+st.num}
 const tOn=$('tOn').checked;$('mTrainS').textContent=tOn?`Trainer: +${$('tStep').value} every ${$('tBars').value} bars → ${$('tMax').value}`:'Trainer off';raf=requestAnimationFrame(draw)}
function start(){const c=ac();c.resume();next=c.currentTime+.08;pos=0;sub=0;bar=0;q=[];timer=setInterval(schedule,25);schedule();draw();running=true;$('mGo').textContent='Stop';$('mGo').classList.add('on')}
function stop(){setTimeout(()=>window.MUS&&MUS.quiet&&MUS.quiet(),300);clearInterval(timer);cancelAnimationFrame(raf);running=false;$('mGo').textContent='Start';$('mGo').classList.remove('on');for(const el of $('mBeats').querySelectorAll('.pulse'))el.classList.remove('now');$('mBeat').textContent='–'}
$('mGo').onclick=()=>running?stop():start();
addEventListener('keydown',e=>{if($('v-metronome').hidden||e.target.closest('input,select,textarea')||e.metaKey||e.ctrlKey)return;
 if(e.code==='Space'){e.preventDefault();running?stop():start()}else if(e.key==='ArrowUp'||e.key==='ArrowRight'){e.preventDefault();setTempo(st.bpm+(e.shiftKey?5:1))}else if(e.key==='ArrowDown'||e.key==='ArrowLeft'){e.preventDefault();setTempo(st.bpm-(e.shiftKey?5:1))}else if(e.key==='t'||e.key==='T')tap()});
addEventListener('rs-view',e=>{if(e.detail!=='metronome'&&running)stop()});

unitOpts();if(!st.acc||st.acc.length!==st.num)defAcc();ui();
}
