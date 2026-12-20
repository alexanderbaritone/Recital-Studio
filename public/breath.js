{
/* Brass and winds: long tones and breathing. Strings: long bows. A counted cycle (breathe in, play, rest, or down bow,
   up bow) with a dynamic shape, an optional sustained pitch that can climb or fall each time, and a big visual guide. */
const $=id=>document.getElementById(id),M=window.MUS,N=window.INST,esc=RS.esc;
const fam=()=>['strings','brass','winds'].includes(RS.sec)?RS.sec:'brass';
const SHAPE={steady:'Steady',cresc:'Crescendo',dim:'Diminuendo',messa:'Crescendo, then diminuendo',fp:'Forte-piano, then crescendo'};
let st={bpm:60,inb:4,play:8,rest:4,reps:6,shape:'messa',tone:'step',move:-1,note:-1,click:true};try{Object.assign(st,JSON.parse(localStorage.getItem('rs-br')||'{}'))}catch(e){}
const keep=()=>{try{localStorage.setItem('rs-br',JSON.stringify(st))}catch(e){}};
const I=()=>N.LIST[N.get(fam())];
const level=(sh,p)=>sh==='cresc'?.25+.75*p:sh==='dim'?1-.75*p:sh==='messa'?.25+.75*Math.sin(Math.PI*p):sh==='fp'?(p<.08?1:.25+.75*(p-.08)/.92):.7;
let run=null;
function phases(rep){const f=fam();return f==='strings'?[['down','Down bow ⊓',st.play],['up','Up bow V',st.play]]:[['in','Breathe in',st.inb],['play','Play',st.play],...(st.rest?[['rest','Rest',st.rest]]:[])]}
function base(){if(st.note>=0)return st.note;const L=I();return L.tune?L.tune[0]:L.open?L.open[1]:69}
function start(){if(run){stop();return}const a=M.actx();let rep=0,ph=0,beat=0,t=a.currentTime+.2;
 run={timer:0,ui:[],d:null};const L=I(),snd=L.snd;
 const pitchOf=r=>{let m=base()+(st.tone==='step'?st.move*r:0);while(m<L.lo)m+=12;while(m>L.hi)m-=12;return m};
 const tick=()=>{while(t<a.currentTime+.12){const P=phases(rep),[k,lab,n]=P[ph],b=60/st.bpm;
   if(st.click)M.click(t,beat===0);
   if(beat===0&&(k==='play'||k==='down'||k==='up')&&st.tone!=='off'){const m=pitchOf(rep),dur=n*b,g=M.actx();
    // a sustained tone that follows the dynamic shape
    const d=M.drone([m],{kind:snd,vol:.001});const steps=24;for(let i=0;i<=steps;i++){const tt=t+dur*i/steps,v=.2*level(st.shape,i/steps);setTimeout(()=>d.vol(v),Math.max(0,(tt-g.currentTime)*1000))}
    setTimeout(()=>d.stop(),Math.max(0,(t+dur-g.currentTime)*1000));run.ui.push(()=>d.stop())}
   const when=Math.max(0,(t-a.currentTime)*1000),r=rep,bb=beat,ph0=ph;
   run.ui.push(setTimeout(()=>paint(k,lab,bb,n,r),when));
   t+=b;beat++;if(beat>=n){beat=0;ph++;if(ph>=P.length){ph=0;rep++;if(rep>=st.reps){const end=Math.max(0,(t-a.currentTime)*1000);run.ui.push(setTimeout(()=>{stop();$('brPhase').textContent='Done'},end));clearInterval(run.timer);return}}}}};
 tick();run.timer=setInterval(tick,25);$('brGo').textContent='Stop';$('brGo').classList.add('on')}
function stop(){if(!run)return;clearInterval(run.timer);run.ui.forEach(x=>typeof x==='function'?x():clearTimeout(x));run=null;$('brGo').textContent='Start';$('brGo').classList.remove('on');paint('','Ready',0,1,0)}
function paint(k,lab,beat,n,rep){const p=n?(beat+1)/n:0,f=fam();$('brPhase').textContent=lab;$('brCount').textContent=k?beat+1:'';$('brRep').textContent=k?`${rep+1} of ${st.reps}`:'';
 const ring=$('brRing');ring.dataset.k=k;ring.style.setProperty('--p',k?p:0);
 const lv=k==='play'||k==='down'||k==='up'?level(st.shape,(beat+.5)/n):0;$('brDyn').style.height=(lv*100)+'%';
 if(k){const L=I(),m=base()+(st.tone==='step'?st.move*rep:0);$('brNote').textContent=st.tone==='off'?'':`${N.name(N.written(N.get(f),Math.max(L.lo,Math.min(L.hi,m))))}`}}
function fill(){const f=fam(),L=I(),id=N.get(f);
 $('brT').textContent=f==='strings'?'Long bows':'Long tones and breathing';
 $('brLead').textContent=f==='strings'?'Whole bows at an even speed and sound, from frog to tip and back, with a dynamic shape to follow. Count, listen and watch the contact point.':'A counted cycle of breathing in, playing a long tone and resting, with a dynamic shape to follow and a note that moves each time.';
 $('brInF').hidden=f==='strings';$('brRestF').hidden=f==='strings';$('brPlayL').textContent=f==='strings'?'Beats per bow':'Beats to play';
 $('brShape').innerHTML=Object.entries(SHAPE).map(([k,l])=>`<option value="${k}">${l}</option>`).join('');
 $('brNoteSel').innerHTML=`<option value="-1">${L.tune?'Tuning note':'Open string'} (concert ${N.name(L.tune?L.tune[0]:L.open?L.open[1]:69)})</option>`+Array.from({length:L.hi-L.lo+1},(_,i)=>L.lo+i).filter(m=>m<=L.hi-4).map(m=>`<option value="${m}">${N.name(N.written(id,m))}${L.tr?' (concert '+N.name(m)+')':''}</option>`).join('');
 if(st.note>=0&&(st.note<L.lo||st.note>L.hi))st.note=-1;
 for(const [k,v] of Object.entries({brBpm:st.bpm,brIn:st.inb,brPlay:st.play,brRest:st.rest,brReps:st.reps,brShape:st.shape,brTone:st.tone,brMove:st.move,brNoteSel:st.note}))$(k).value=v;$('brClick').checked=st.click;
 $('brTips').innerHTML=(f==='strings'?['Keep the bow parallel to the bridge and the speed even: divide the bow into as many parts as there are beats.','Forte: more weight and a contact point nearer the bridge. Piano: less weight, nearer the fingerboard. Change one thing at a time.','Change bow at the frog with a flexible hand and fingers so the sound doesn\'t bump.']
  :f==='brass'?['Breathe in through the corners of the mouth in rhythm, so the air is moving before the note starts.','Start each tone with the air ("poo" or "hoo") before using the tongue, and keep the pitch steady through the dynamics.','Lip-buzz or play on the mouthpiece alone for a few cycles before you use the instrument.']
  :['Breathe in in rhythm, low and relaxed, filling from the bottom up without lifting the shoulders.','Keep the pitch steady through the crescendo and diminuendo: flutes tend to go sharp when loud and flat when soft; reeds the other way round.','Use a tuner on the stand and a drone to check the pitch as you change dynamics.']).map(t=>`<li>${esc(t)}</li>`).join('')}
const upd=N.bind($('brIns'),fam,()=>{stop();fill()});
for(const [id,k,lo,hi] of [['brBpm','bpm',30,160],['brIn','inb',1,16],['brPlay','play',1,32],['brRest','rest',0,16],['brReps','reps',1,24]])$(id).onchange=()=>{st[k]=Math.min(hi,Math.max(lo,+$(id).value||lo));$(id).value=st[k];keep()};
$('brShape').onchange=()=>{st.shape=$('brShape').value;keep()};$('brTone').onchange=()=>{st.tone=$('brTone').value;keep()};$('brMove').onchange=()=>{st.move=+$('brMove').value;keep()};
$('brNoteSel').onchange=()=>{st.note=+$('brNoteSel').value;keep()};$('brClick').onchange=()=>{st.click=$('brClick').checked;keep()};
$('brGo').onclick=start;
addEventListener('rs-view',e=>{if(e.detail!=='breath'){stop();return}upd();fill();paint('','Ready',0,1,0)});
}
