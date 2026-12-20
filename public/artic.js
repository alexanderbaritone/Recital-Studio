{
/* Brass and winds: articulation trainer. Single, double and triple tonguing against a metronome that speeds up,
   in continuous or burst patterns, on clicks or on a note in the instrument's sound. */
const $=id=>document.getElementById(id),M=window.MUS,N=window.INST,esc=RS.esc;
const fam=()=>RS.sec==='winds'?'winds':'brass';
const TONG={single:[['ta'],'Single tonguing'],double:[['ta','ka'],'Double tonguing'],legato:[['da','ga'],'Legato double tonguing'],triple:[['ta','ta','ka'],'Triple tonguing (ta-ta-ka)'],triple2:[['ta','ka','ta'],'Triple tonguing (ta-ka-ta)'],konly:[['ka'],'"Ka" alone, to strengthen the back of the tongue']};
const PATS={cont:'Continuous',burst:'Bursts: one beat on, one beat rest',long:'Bursts with a long note: one beat, then hold',ladder:'Ladder: 1, 2, 3, then 4 beats, then rest'};
let st={t:'double',per:4,pat:'burst',bpm:80,goal:132,step:4,every:2,snd:'note',note:-1};try{Object.assign(st,JSON.parse(localStorage.getItem('rs-art')||'{}'))}catch(e){}
const keep=()=>{try{localStorage.setItem('rs-art',JSON.stringify(st))}catch(e){}};
const I=()=>N.LIST[N.get(fam())];
let run=null;
const perOpts=t=>t.startsWith('triple')?[3,6]:t==='single'||t==='konly'?[2,3,4]:[2,4];
// which beats of a 4-beat bar sound: 'n' notes, 'h' held note, '-' rest
function plan(barNo){switch(st.pat){case'burst':return['n','-','n','-'];case'long':return['n','h','n','h'];case'ladder':return[['n','-','-','-'],['n','n','-','-'],['n','n','n','-'],['n','n','n','n']][barNo%4];default:return['n','n','n','n']}}
function pitch(){if(st.note>=0)return st.note;const t=I().tune;return t?t[0]:69}
function start(){if(run){stop();return}const a=M.actx();let bpm=st.bpm,bar=0,beat=0,t=a.currentTime+.15,bars=0;
 run={timer:0,ui:[]};
 const sy=TONG[st.t][0],kind=st.snd==='note'?I().snd:null;
 const tick=()=>{while(t<a.currentTime+.12){const b=60/bpm,p=plan(bar)[beat],sub=b/st.per;
   M.click(t,beat===0);
   if(p==='n')for(let i=0;i<st.per;i++){const tt=t+i*sub,s=sy[i%sy.length];if(kind)M.tone(tt,pitch(),sub*.75,.16,kind);else if(i)M.click(tt,false);
    const d=(tt-a.currentTime)*1000;run.ui.push(setTimeout(()=>light(i,s,bpm,bars),Math.max(0,d)))}
   else if(p==='h'&&kind){M.tone(t,pitch(),b*.9,.16,kind);run.ui.push(setTimeout(()=>light(-1,'hold',bpm,bars),Math.max(0,(t-a.currentTime)*1000)))}
   else run.ui.push(setTimeout(()=>light(-1,p==='h'?'hold':'rest',bpm,bars),Math.max(0,(t-a.currentTime)*1000)));
   t+=b;beat++;if(beat>=4){beat=0;bar++;bars++;if(bars%st.every===0&&bpm<st.goal)bpm=Math.min(st.goal,bpm+st.step)}}
  run.ui=run.ui.slice(-64)};
 tick();run.timer=setInterval(tick,25);$('arGo').textContent='Stop';$('arGo').classList.add('on')}
function stop(){if(!run)return;clearInterval(run.timer);run.ui.forEach(clearTimeout);run=null;$('arGo').textContent='Start';$('arGo').classList.remove('on');light(-2,'',st.bpm,0)}
function light(i,s,bpm,bars){$('arBpm').textContent=Math.round(bpm);$('arBar').textContent=bars?`Bar ${bars+1}`:'';
 const p=Math.max(0,Math.min(1,(bpm-st.bpm)/Math.max(1,st.goal-st.bpm)));$('arProg').style.width=(p*100)+'%';
 for(const [k,el] of [...$('arSyl').children].entries())el.classList.toggle('on',k===i);$('arState').textContent=i>=0?'':s==='rest'?'Rest and breathe':s==='hold'?'Hold':''}
function syl(){const sy=TONG[st.t][0];$('arSyl').innerHTML=Array.from({length:st.per},(_,i)=>`<span>${sy[i%sy.length]}</span>`).join('')}
function fill(){$('arT').innerHTML=Object.entries(TONG).map(([k,[,l]])=>`<option value="${k}">${l}</option>`).join('');$('arT').value=st.t;
 const po=perOpts(st.t);if(!po.includes(st.per))st.per=po[po.length-1];$('arPer').innerHTML=po.map(p=>`<option value="${p}">${p} per beat (${{2:'eighths',3:'triplets',4:'sixteenths',6:'sextuplets'}[p]})</option>`).join('');$('arPer').value=st.per;
 $('arPat').innerHTML=Object.entries(PATS).map(([k,l])=>`<option value="${k}">${l}</option>`).join('');$('arPat').value=st.pat;
 const id=N.get(fam()),L=I();$('arNote').innerHTML=`<option value="-1">Tuning note (concert ${N.name(L.tune?L.tune[0]:69)})</option>`+Array.from({length:L.hi-L.lo+1},(_,i)=>L.lo+i).filter(m=>m<=L.hi-5).map(m=>`<option value="${m}">${N.name(N.written(id,m))}${L.tr?' (concert '+N.name(m)+')':''}</option>`).join('');
 if(st.note>=0&&(st.note<L.lo||st.note>L.hi))st.note=-1;$('arNote').value=st.note;
 $('arSnd').value=st.snd;$('arStart').value=st.bpm;$('arGoal').value=st.goal;$('arStep').value=st.step;$('arEvery').value=st.every;$('arBpm').textContent=st.bpm;syl();
 $('arTip').textContent=st.t==='single'?'Keep the air moving between notes; the tongue only interrupts it. Tongue tip just behind the teeth (or on the reed).':st.t==='konly'?'Play the whole pattern on "ka" until it sounds as clear as "ta". This is the slowest part to build: be patient.':st.t==='legato'?'"Da-ga" is softer and more connected: use it for lyrical fast passages.':'Say the syllables first, then whisper them through the instrument, then play. If "ka" lags, drop the tempo, not the pattern.'}
const upd=N.bind($('arIns'),fam,()=>{stop();fill()});
for(const [idd,k,num] of [['arT','t'],['arPer','per',1],['arPat','pat'],['arSnd','snd'],['arNote','note',1]])$(idd).onchange=()=>{st[k]=num?+$(idd).value:$(idd).value;keep();const r=!!run;stop();fill();if(r)start()};
for(const [idd,k,lo,hi] of [['arStart','bpm',30,240],['arGoal','goal',30,300],['arStep','step',0,40],['arEvery','every',1,32]])$(idd).onchange=()=>{st[k]=Math.min(hi,Math.max(lo,+$(idd).value||lo));$(idd).value=st[k];if(st.goal<st.bpm){st.goal=st.bpm;$('arGoal').value=st.goal}keep();fill()};
$('arGo').onclick=start;
addEventListener('rs-view',e=>{if(e.detail!=='artic'){stop();return}upd();fill()});
}
