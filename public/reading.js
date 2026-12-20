{
/* Piano section: sight reading on the grand staff, levels 1–8 in 24 keys, with playback of what is written. */
const $=id=>document.getElementById(id),M=window.MUS;
const LV=['','Right hand in five-finger position; left hand holds the root','Both hands in five-finger position; left hand plays root and fifth; eighth notes','Right hand moves past five fingers; left hand broken chords; I, IV and V','Dotted rhythms; left hand blocked fifths; ii and vi chords','Alberti bass; leaps in the right hand; rests','Thirds and sixths in the right hand; block chords; syncopation','Sixteenths; V7 chords; chromatic neighbour notes','Wide range; bass-and-chord left hand; secondary dominants; dotted eighth and sixteenth'];
let st={key:'C',keySel:'',ts:'4/4',lv:1,bpm:72,bars:4,hands:'both',play:'both',count:true,chords:false,auto:0};
try{Object.assign(st,JSON.parse(localStorage.getItem('rs-read')||'{}'))}catch(e){}
st.lv=Math.min(8,Math.max(1,+st.lv||1));
const keep=()=>{try{localStorage.setItem('rs-read',JSON.stringify(st))}catch(e){}};
let ex=null,timer=0;
// chords as degree lists; t = chord tones [{d,a}] from the root up
const CH={I:[0,2,4],ii:[1,3,5],IV:[3,5,7],V:[4,6,8],vi:[5,7,9],V7:[4,6,8,10],'V/V':[1,3,5]};
const ROMAN={maj:{I:'I',ii:'ii',IV:'IV',V:'V',vi:'vi',V7:'V7','V/V':'V/V'},min:{I:'i',ii:'iv',IV:'iv',V:'V',vi:'VI',V7:'V7','V/V':'V/V'}};
function prog(lv,nb){const T=lv<=2?[['I','V','V','I'],['I','I','V','I'],['I','V','I','V']]:lv===3?[['I','IV','V','I'],['I','V','IV','I'],['I','IV','I','V']]:
 lv<=6?[['I','IV','V','I'],['I','vi','V','I'],['I','ii','V','I'],['I','vi','IV','V']]:lv===7?[['I','IV','V7','I'],['I','vi','V7','I'],['I','ii','V7','I']]:[['I','V/V','V7','I'],['I','vi','V/V','V7'],['I','IV','V/V','V7']];
 const out=[];for(let i=0;i<nb;i+=4){const t=M.pick(T).slice();if(i+4>=nb){if(t[3]!=='I'){t.push('I');t.splice(0,1)}}else{if(t[3]==='I')t[3]=lv>=7?'V7':'V'}out.push(...t)}
 return out.slice(0,nb)}
function tones(K,name){let ds=CH[name];if(K.minor&&name==='ii')ds=CH.IV;return ds.map((d,i)=>({d,a:name==='V/V'&&(i===1||(i===2&&K.minor))?1:0}))}
function rhRange(lv){return lv<=2?[0,4]:lv===3?[-3,8]:lv<=5?[-5,10]:[-7,12]}
function rightHand(K,tm,chords,bars,lv){const [lo,hi]=rhRange(lv),m=M.METER[st.ts];let prev=lv<=2?0:M.pick([0,2,4,-3,-5].filter(x=>{const mm=M.spell(K,tm,x).midi;return mm>=60&&mm<=76&&x>=lo}));
 const maxLeap=lv<=2?2:lv<=4?4:lv<=6?5:7;
 bars.forEach((bar,bi)=>{const ct=tones(K,chords[bi]),isCT=x=>ct.some(t=>M.mod7(t.d)===M.mod7(x)),last=bi===bars.length-1;let pos=0;
  bar.forEach((it,ii)=>{if(it.rest){pos+=it.len;return}
   const fin=last&&ii===bar.length-1;let d;
   if(fin){d=[0,7,-7].filter(x=>x>=lo&&x<=hi&&(lv<3||(M.spell(K,tm,x).midi>=59&&M.spell(K,tm,x).midi<=81))).sort((a,b)=>Math.abs(a-prev)-Math.abs(b-prev))[0]??0}
   else{const strong=pos%m.beat===0,cand=[];
    for(let x=lo;x<=hi;x++){const iv=Math.abs(x-prev);if(lv>=3){const mm=M.spell(K,tm,x).midi;if(mm<59||mm>81)continue}if(iv>maxLeap)continue;if(strong&&!isCT(x))continue;if(!strong&&iv>2&&!isCT(x))continue;
     if(M.mod7(prev)===6&&x!==prev+1&&lv<6&&iv)continue;if(K.minor&&((M.mod7(prev)===5&&M.mod7(x)===6)||(M.mod7(prev)===6&&M.mod7(x)===5)))continue;
     cand.push([x,iv===0?3:iv===1?24:iv===2?14:iv<=4?(lv>=4?6:2):lv>=5?3:0])}
    d=M.wpick(cand)??prev}
   let alt=0;const tt=ct.find(t=>M.mod7(t.d)===M.mod7(d));if(tt&&tt.a)alt=tt.a;
   it.d=d;it.alt=alt;prev=d;pos+=it.len})});
 // chromatic neighbours from level 7
 if(lv>=7){const ns=bars.flat().filter(x=>!x.rest);for(let i=1;i<ns.length-1;i++){const a=ns[i-1],b=ns[i],c=ns[i+1];if(a.d===c.d&&b.d===a.d-1&&!b.alt&&M.spell(K,tm,a.d).midi-M.spell(K,tm,b.d).midi===2&&Math.random()<.6)b.alt=1}}
 for(const it of bars.flat())if(!it.rest){const p=M.spell(K,tm,it.d,it.alt);it.midi=[p.midi];it.keys=[p.key];it.name=p.name;
  // thirds and sixths under the melody on strong, longer notes from level 6
  if(lv>=6&&it.len>=4&&Math.random()<.45){const below=[it.d-2,it.d-5].find(x=>x>=-5);if(below!==undefined){const q=M.spell(K,tm,below);it.midi.unshift(q.midi);it.keys.unshift(q.key)}}}}
function leftHand(K,tmL,chords,lv){const m=M.METER[st.ts],L=m.len,b=m.beat,prevRoot={v:0};
 return chords.map((name,bi)=>{const ct=tones(K,name),last=bi===chords.length-1;
  let r=ct[0].d;const opts=[r,r-7,r+7].filter(x=>{const mm=M.spell(K,tmL,x).midi;return mm>=40&&mm<=55});r=opts.sort((a,b)=>Math.abs(a-prevRoot.v)-Math.abs(b-prevRoot.v))[0]??r;prevRoot.v=r;
  const off=r-ct[0].d,P=i=>{const t=ct[Math.min(i,ct.length-1)],p=M.spell(K,tmL,t.d+off,t.a);return p},n=(len,idx,lo8)=>{const ps=idx.map(P);if(lo8){const q=M.spell(K,tmL,r-7,ct[0].a);if(q.midi>=33)ps.unshift(q)}return{len,keys:ps.map(p=>p.key),midi:ps.map(p=>p.midi),name:ps.map(p=>p.name).join(' ')}};
  const triad=ct.length>3?[0,1,3]:[0,1,2],R=[0],F5=[2],T3=[1],top=ct.length>3?3:2;
  if(last)return[n(L,lv<=3?R:lv<=5?[0,2]:triad)];
  const per=(len,seq)=>{const out=[];for(let p=0,i=0;p<L;p+=len,i++)out.push(n(len,seq[i%seq.length]));return out};
  switch(lv){
   case 1:return[n(L,R)];
   case 2:return st.ts==='3/4'?[n(8,R),n(4,F5)]:st.ts==='6/8'?[n(6,R),n(6,F5)]:[n(L/2,R),n(L/2,F5)];
   case 3:return st.ts==='6/8'?per(2,[R,T3,F5,[top],F5,T3]):per(4,st.ts==='3/4'?[R,T3,F5]:[R,F5,T3,F5]);
   case 4:return st.ts==='3/4'?[n(12,[0,2])]:st.ts==='6/8'?[n(6,[0,2]),n(6,[0,2])]:[n(L/2,[0,2]),n(L/2,[0,2])];
   case 5:case 7:return st.ts==='6/8'?per(2,[R,[top],T3,[top],T3,[top]]):per(2,[R,[top],T3,[top]]);
   case 6:return st.ts==='3/4'?[n(4,R),n(4,triad.slice(1)),n(4,triad.slice(1))]:st.ts==='6/8'?[n(6,triad),n(6,triad)]:per(L/2,[triad]);
   default:return st.ts==='6/8'?[n(2,R,true),n(2,triad.slice(1)),n(2,triad.slice(1)),n(2,F5),n(2,triad.slice(1)),n(2,triad.slice(1))]:st.ts==='3/4'?[n(4,R,true),n(4,triad.slice(1)),n(4,triad.slice(1))]:per(4,[R,triad.slice(1),F5,triad.slice(1)]).map((x,i)=>i===0?n(4,R,true):x)}})}
function make(){const K=M.keyInfo(st.key),tm=K.pc+60,tmL=K.pc+48,chords=prog(st.lv,st.bars);
 let bars;for(let t=0;t<30;t++){bars=[];for(let b=0;b<st.bars;b++)bars.push(M.rhythmBar(st.ts,st.lv,b===st.bars-1,b===0));if(bars.flat().filter(x=>!x.rest).length>=st.bars*2)break}
 rightHand(K,tm,chords,bars,st.lv);const lh=leftHand(K,tmL,chords,st.lv);
 ex={K,key:st.key,ts:st.ts,lv:st.lv,chords,rh:bars,lh};draw();info();arm()}
function draw(){if(!ex)return;const box=$('rdPaper');
 if(!M.VF){box.innerHTML='<p class="sswait">Loading the notation…</p>';M.loadVF().then(draw).catch(()=>{box.innerHTML='<p class="sswait">The music notation could not load. Check your connection and reload the page.</p>'});return}
 const rom=ROMAN[ex.K.minor?'min':'maj'];ex.rh.forEach((b,i)=>{b.forEach(x=>x.top='');if(st.chords)b[0].top=rom[ex.chords[i]]});
 const clefs=st.hands==='right'?['treble']:st.hands==='left'?['bass']:['treble','bass'];
 const bars=ex.rh.map((b,i)=>st.hands==='right'?[b]:st.hands==='left'?[ex.lh[i]]:[b,ex.lh[i]]);
 if(st.hands==='left'&&st.chords)ex.lh.forEach((b,i)=>{b.forEach(x=>x.top='');b[0].top=rom[ex.chords[i]]});else ex.lh.forEach(b=>b.forEach(x=>x.top=''));
 M.engrave(box,{key:ex.key,ts:ex.ts,clefs,bars,label:`Piano sight reading in ${M.NICE(ex.key)}, ${ex.ts}, level ${ex.lv}`})}
function info(){const rom=ROMAN[ex.K.minor?'min':'maj'];
 $('rdInfo').innerHTML=`<span><b>${M.NICE(ex.key)}</b></span><span>${ex.ts} · ${ex.rh.length} bars</span><span>Level ${ex.lv}: ${LV[ex.lv]}</span><span>Chords ${ex.chords.map(c=>rom[c]).join(' – ')}</span>`}
// ---- playback ----
function btns(){const p=M.playing();$('rdPlay').textContent=p==='rd'?'Stop':'Play what is written';$('rdPlay').classList.toggle('on',p==='rd')}
function play(){clearTimeout(timer);$('rdCount').textContent='';if(M.playing()==='rd'){M.stop();return}if(!ex)return;
 const s=M.sixteenth(ex.ts,st.bpm),ci=st.count?M.countIn(ex.ts,st.bpm):{clicks:[],dur:0},ev=[];
 const add=(bars,on)=>{if(!on)return;let at=ci.dur;for(const x of bars.flat()){if(!x.rest)ev.push({m:x.midi,at,dur:x.len*s,sn:x.sn});at+=x.len*s}};
 const shown=st.hands;add(ex.rh,(st.play==='both'||st.play==='right')&&shown!=='left');add(ex.lh,(st.play==='both'||st.play==='left')&&shown!=='right');
 if(!ev.length)return;M.play('rd',ev,{clicks:ci.clicks,kind:'piano',onEnd:()=>setTimeout(btns)});btns()}
function arm(){clearTimeout(timer);$('rdCount').textContent='';if(!st.auto)return;let left=st.auto;
 const tick=()=>{if($('v-reading').hidden||!ex)return;if(left<=0){$('rdCount').textContent='';play();return}$('rdCount').textContent=`Reading time: ${left} s`;left--;timer=setTimeout(tick,1000)};tick()}
// ---- controls ----
$('rdKey').innerHTML=M.keyOptions();
$('rdLv').innerHTML=LV.slice(1).map((t,i)=>`<option value="${i+1}">${i+1} · ${t}</option>`).join('');
function sync(){$('rdKey').value=st.keySel==='random'?'random':st.key;$('rdLv').value=st.lv;$('rdTs').value=st.ts;$('rdBars').value=st.bars;$('rdBpm').value=st.bpm;$('rdHands').value=st.hands;$('rdPlayH').value=st.play;$('rdCi').checked=st.count;$('rdChords').checked=st.chords;$('rdAuto').value=st.auto}
function fresh(){M.stop();btns();if(st.keySel==='random')st.key=M.pick([...M.MAJ,...M.MIN]);keep();make()}
$('rdKey').onchange=()=>{const v=$('rdKey').value;st.keySel=v==='random'?'random':'';if(v!=='random')st.key=v;fresh()};
for(const [id,k,num] of [['rdLv','lv',1],['rdTs','ts',0],['rdBars','bars',1]])$(id).onchange=()=>{st[k]=num?+$(id).value:$(id).value;fresh()};
$('rdHands').onchange=()=>{st.hands=$('rdHands').value;keep();M.stop();btns();draw()};
$('rdPlayH').onchange=()=>{st.play=$('rdPlayH').value;keep()};
$('rdBpm').onchange=()=>{st.bpm=Math.min(200,Math.max(30,+$('rdBpm').value||72));$('rdBpm').value=st.bpm;keep()};
$('rdCi').onchange=()=>{st.count=$('rdCi').checked;keep()};
$('rdChords').onchange=()=>{st.chords=$('rdChords').checked;keep();M.stop();btns();draw()};
$('rdAuto').onchange=()=>{st.auto=+$('rdAuto').value;keep();arm()};
$('rdNew').onclick=fresh;$('rdPlay').onclick=play;
const ro=new ResizeObserver(()=>{if(ex&&M.VF&&!$('v-reading').hidden){const w=$('rdPaper').clientWidth;if(Math.abs(w-(ro.w||0))>4){ro.w=w;M.stop();btns();draw()}}});ro.observe($('rdPaper'));
addEventListener('rs-view',e=>{if(e.detail!=='reading'){clearTimeout(timer);return}btns();if(!ex){sync();make()}else draw()});
}
