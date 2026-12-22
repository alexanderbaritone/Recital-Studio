(()=>{
/* Accompanist: sing with the piano part of a song or aria. The score is engraved with OpenSheetMusicDisplay; the
   app plays the piano part (and, if asked, the vocal line quietly) while a marker moves through the music and the
   page keeps it in view. Choose the key, the speed, where to start and a passage to repeat.
   The built-in scores (scores/*.mxl) are from the OpenScore Lieder Corpus: public domain (CC0), unchanged.
   Any other MusicXML score can be opened too; the part with words is taken to be the voice. */
const $=id=>document.getElementById(id),M=window.MUS,esc=RS.esc;
if(!$('acSong'))return;
const LIB='vendor/opensheetmusicdisplay.min.js';

/* ---------- the built-in scores ----------
   [file, title, composer, language, starting tempo in quarter notes per minute where the file's own is too slow
   for how the song is sung (0 = the file's), titles as they appear in the repertoire list] */
const S=[
 ['spirate','Spirate pur, spirate','Stefano Donaudy','it',0,'36 Arie di stile antico, no. 10'],
 ['ideale','Ideale','Francesco Paolo Tosti','it',0,''],
 ['sogno','Sogno','Francesco Paolo Tosti','it',0,''],
 ['mattinata','Mattinata','Ruggero Leoncavallo','it',0,''],
 ['solitaria','In solitaria stanza','Giuseppe Verdi','it',0,'Sei romanze (1838), no. 3'],
 ['an-die-musik','An die Musik, D. 547','Franz Schubert','de',84,''],
 ['forelle','Die Forelle, D. 550','Franz Schubert','de',0,''],
 ['wasser','Auf dem Wasser zu singen, D. 774','Franz Schubert','de',0,''],
 ['lindenbaum','Der Lindenbaum','Franz Schubert','de',0,'Winterreise, D. 911, no. 5'],
 ['gretchen','Gretchen am Spinnrade, D. 118','Franz Schubert','de',100,''],
 ['heidenroeslein','Heidenröslein, D. 257','Franz Schubert','de',0,''],
 ['ave-maria','Ellens Gesang III (Ave Maria), D. 839','Franz Schubert','de',52,''],
 ['staendchen','Ständchen (Leise flehen meine Lieder)','Franz Schubert','de',0,'Schwanengesang, D. 957, no. 4'],
 ['erlkoenig','Erlkönig, D. 328','Franz Schubert','de',0,''],
 ['widmung','Widmung','Robert Schumann','de',0,'Myrthen, Op. 25, no. 1'],
 ['mondnacht','Mondnacht','Robert Schumann','de',0,'Liederkreis, Op. 39, no. 5'],
 ['ich-grolle','Ich grolle nicht','Robert Schumann','de',0,'Dichterliebe, Op. 48, no. 7'],
 ['mainacht','Die Mainacht','Johannes Brahms','de',0,'Op. 43, no. 2'],
 ['ewige-liebe','Von ewiger Liebe','Johannes Brahms','de',0,'Op. 43, no. 1'],
 ['wiegenlied','Wiegenlied (Guten Abend, gut\u2019 Nacht)','Johannes Brahms','de',0,'Op. 49, no. 4'],
 ['morgen','Morgen!','Richard Strauss','de',0,'Op. 27, no. 4'],
 ['italien','Italien','Fanny Hensel','de',0,'published under Felix Mendelssohn\u2019s name, Op. 8, no. 3'],
 ['apres-un-reve','Après un rêve','Gabriel Fauré','fr',0,'Op. 7, no. 1'],
 ['lydia','Lydia','Gabriel Fauré','fr',0,'Op. 4, no. 2'],
 ['roses-ispahan','Les roses d\u2019Ispahan','Gabriel Fauré','fr',0,'Op. 39, no. 4'],
 ['en-sourdine','En sourdine','Gabriel Fauré','fr',0,'Cinq mélodies \u201cde Venise\u201d, Op. 58, no. 2'],
 ['green','Green','Gabriel Fauré','fr',0,'Cinq mélodies \u201cde Venise\u201d, Op. 58, no. 3'],
 ['mandoline-faure','Mandoline','Gabriel Fauré','fr',0,'Cinq mélodies \u201cde Venise\u201d, Op. 58, no. 1'],
 ['mandoline-debussy','Mandoline','Claude Debussy','fr',0,''],
 ['heure-exquise','L\u2019heure exquise','Reynaldo Hahn','fr',0,'Chansons grises, no. 5'],
 ['a-chloris','À Chloris','Reynaldo Hahn','fr',0,''],
 ['serenade-gounod','Sérénade (Quand tu chantes bercée)','Charles Gounod','fr',0,''],
 ['elegie','Élégie','Jules Massenet','fr',0,''],
 ['hermione','Scène d\u2019Hermione','Pauline Viardot','fr',0,'a dramatic scene for voice and piano'],
 ['blow-blow','Blow, blow, thou winter wind','Thomas Arne','en',0,'from As You Like It'],
 ['mistress','O Mistress Mine','Roger Quilter','en',0,'Three Shakespeare Songs, Op. 6, no. 2'],
 ['come-away','Come away, death','Roger Quilter','en',0,'Three Shakespeare Songs, Op. 6, no. 1'],
 ['loveliest','Loveliest of trees','George Butterworth','en',0,'Six Songs from A Shropshire Lad, no. 1'],
 ['never-told','She never told her love','Joseph Haydn','en',0,'Canzonettas, Hob. XXVIa:34'],
 ['tuneful','O tuneful voice','Joseph Haydn','en',0,'Hob. XXVIa:42'],
 ['maid-of-lodi','The Maid of Lodi','William Shield','en',0,''],
].map(([id,t,c,l,bpm,n])=>({id,t,c,l,bpm,n}));
const LANG={it:'Italian',de:'German',fr:'French',en:'English'};
const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/\(.*?\)|,?\s*(d|op|hob)\.?\s*[\d:a-z.]+.*$/g,'').replace(/[^a-z0-9]+/g,' ').trim();
// the repertoire list offers "Accompany me" on its matching entries
RS.accompFor=w=>{if(!w||w.k!=='v')return null;const t=norm(w.t),c=norm(w.c).split(' ').pop();
 return S.find(s=>norm(s.t)===t&&norm(s.c).split(' ').pop()===c)||null};

/* ---------- state ---------- */
const KEY='rs-accomp';
let st=(()=>{try{return JSON.parse(localStorage.getItem(KEY)||'{}')}catch(e){return{}}})();
st={seen:st.seen||0,song:st.song||'an-die-musik',keys:st.keys||{},rate:st.rate||1,ci:st.ci!==false,guide:!!st.guide,hold:st.hold!==false};
const keep=()=>{try{localStorage.setItem(KEY,JSON.stringify(st))}catch(e){}};
let grp=null,osmd=null,loading=null,cur=null,own=null,steps=[],events=[],endT=0,run=null,paused=null,fifths=0,minor=false,ts=[4,4],fileBpm=96,range=null,loadId=0;

/* ---------- controls ---------- */
$('acSong').innerHTML=Object.entries(LANG).map(([l,n])=>`<optgroup label="${n}">${S.filter(s=>s.l===l).map(s=>`<option value="${s.id}">${esc(s.t)} · ${esc(s.c.split(' ').pop())}</option>`).join('')}</optgroup>`).join('')+'<option value="own" hidden>Your score</option>';
$('acRate').innerHTML=[.6,.7,.8,.9,1,1.1,1.2].map(r=>`<option value="${r}">${r===1?'As marked':Math.round(r*100)+'%'}</option>`).join('');
$('acRate').value=String(st.rate);$('acCi').checked=st.ci;$('acGuide').checked=st.guide;$('acHold').checked=st.hold;
const note=t=>{$('acNote').hidden=!t;$('acNote').textContent=t||''};

function lib(){if(window.opensheetmusicdisplay)return Promise.resolve(window.opensheetmusicdisplay);if(loading)return loading;
 loading=new Promise((ok,no)=>{const s=document.createElement('script');s.src=LIB;s.onload=()=>window.opensheetmusicdisplay?ok(window.opensheetmusicdisplay):no();s.onerror=no;document.head.appendChild(s)});
 loading.catch(()=>{loading=null});return loading}
const binStr=buf=>{let s='';const u=new Uint8Array(buf);for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode.apply(null,u.subarray(i,i+32768));return s};
const fileBin=f=>new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(r.result);r.onerror=no;r.readAsBinaryString(f)});

/* ---------- keys ---------- */
const MAJ=['C','D♭','D','E♭','E','F','F♯','G','A♭','A','B♭','B'],MIN=['C','C♯','D','E♭','E','F','F♯','G','G♯','A','B♭','B'];
const keyName=semi=>{const pc=(((fifths*7)%12+12)%12+(minor?9:0)+semi+120)%12;return(minor?MIN:MAJ)[pc]+(minor?' minor':' major')};
const NOTE=['C','C♯','D','E♭','E','F','F♯','G','G♯','A','B♭','B'],nn=m=>NOTE[m%12]+(Math.floor(m/12)-1);
function keys(){const semi=semis();$('acKey').innerHTML=[-6,-5,-4,-3,-2,-1,0,1,2,3,4,5,6].map(n=>`<option value="${n}">${keyName(n)}${n===0?' (as written)':` (${n>0?'up':'down'} ${Math.abs(n)})`}</option>`).join('');$('acKey').value=String(semi)}
const semis=()=>cur?+(st.keys[cur.id]||0):0;

/* ---------- open a score ---------- */
async function load(entry,file){stop(true);const my=++loadId;cur=entry;own=file||null;
 $('acSong').value=entry.id==='own'?'own':entry.id;$('acSongOwn').hidden=entry.id!=='own';$('acSongOwn').textContent=entry.id==='own'?entry.t:'';
 $('acScore').innerHTML='';$('acBar').hidden=true;note(`Opening ${entry.t}…`);
 let L;try{L=await lib()}catch(e){note('The score engraver could not load. Check your connection and try again.');return}
 let data;try{
  if(file){const zipped=/\.mxl$/i.test(file.name);data=zipped?await fileBin(file):await file.text();if(!zipped&&!/<score-(partwise|timewise)/.test(data))throw new Error('not musicxml')}
  else{const r=await fetch(`scores/${entry.id}.mxl`);if(!r.ok)throw new Error(r.status);data=binStr(await r.arrayBuffer())}
  if(my!==loadId)return;
  if(!osmd){osmd=new L.OpenSheetMusicDisplay($('acScore'),{autoResize:true,backend:'svg',drawTitle:true,drawComposer:true,drawPartNames:false,drawLyricist:false,
   followCursor:false,cursorsOptions:[{type:0,color:'#e0245e',alpha:.4,follow:false}]});osmd.TransposeCalculator=new L.TransposeCalculator()}
  await osmd.load(data);if(my!==loadId)return;
  const k=osmd.Sheet.SourceMeasures[0]&&osmd.Sheet.SourceMeasures[0].FirstInstructionsStaffEntries[0];
  const ks=k&&k.Instructions.find(i=>'keyType'in i||'Key'in i);fifths=ks?(ks.keyType??ks.Key??0):0;minor=!!(ks&&ks.Mode===1);
  const sig=osmd.Sheet.SourceMeasures[0].ActiveTimeSignature;ts=sig?[sig.Numerator,sig.Denominator]:[4,4];
  keys();osmd.Sheet.Transpose=semis();osmd.zoom=innerWidth<600?.55:innerWidth<1000?.75:.9;osmd.render();
  build();osmd.cursor.reset();osmd.cursor.show();
  $('acBar').hidden=false;$('acFrom').max=$('acTo').max=bars();$('acFrom').value=1;$('acTo').value='';
  const voice=voiceIndex();
  note(`${bars()} bars · ${ts[0]}/${ts[1]}${range?` · voice part ${nn(range[0])}–${nn(range[1])}`:''}${voice<0?' · no part with words was found, so every part plays':''}`);
  $('acSrc').innerHTML=file?'Your own score, read on this device only.':`${esc(entry.c)}${entry.n?', '+esc(entry.n):''}. Score from the <a href="https://github.com/OpenScore/Lieder" rel="noopener" target="_blank">OpenScore Lieder Corpus</a>, public domain (CC0).`;
  pos();ui()}
 catch(e){if(my!==loadId)return;cur=null;note(file?`${file.name} could not be read as a MusicXML score. Export it as MusicXML (.musicxml or .mxl) from MuseScore, Finale, Sibelius or Dorico.`:'This score could not be opened. Check your connection and try again.')}}

const bars=()=>osmd?osmd.Sheet.SourceMeasures.length:0;
// the voice is the part with words; if no part has words, nothing is left out
function voiceIndex(){const I=osmd.Sheet.Instruments;let i=I.findIndex(x=>x.HasLyrics);
 if(i<0&&I.length>1)i=I.findIndex(x=>/voice|voix|stimme|voce|canto|chant|gesang|soprano|mezzo|alto|tenor|bariton|bass(?!oon)/i.test(x.Name||''));return i}

/* Walk the score once, following repeats and endings, and note when every position and every note falls, in
   seconds at the chosen tempo. A pause (fermata) holds for about as long again as its note. */
function build(){const it=osmd.cursor.Iterator,I=osmd.Sheet.Instruments,vi=voiceIndex(),FERM=window.opensheetmusicdisplay.ArticulationEnum;
 osmd.cursor.reset();steps=[];events=[];range=null;
 const first=osmd.Sheet.DefaultStartTempoInBpm||96;fileBpm=first;const scale=cur&&cur.bpm?cur.bpm/first:1;
 let bpm=first*scale,t=0,prev=0,hold=0,guard=0;
 while(!it.EndReached&&guard++<200000){const at=it.currentTimeStamp.RealValue,mb=it.CurrentMeasure&&it.CurrentMeasure.TempoInBPM;
  // a repeat jumps back in written time; the clock keeps going forward
  const d=at-prev;t+=(d>0?d:0)*240/bpm+hold;prev=at;hold=0;if(mb>0)bpm=mb*scale;
  steps.push({t,bar:it.CurrentMeasureIndex});let fermLen=0;
  for(const ve of it.CurrentVoiceEntries||[]){if(ve.IsGrace)continue;
   const ferm=st.hold&&(ve.Articulations||[]).some(a=>a&&(a.articulationEnum===FERM.fermata||a.articulationEnum===FERM.invertedfermata));
   let inst=-1;try{inst=I.indexOf(ve.ParentSourceStaffEntry.ParentStaff.ParentInstrument)}catch(e){}
   for(const n of ve.Notes){if(n.isRest&&n.isRest()){if(ferm)fermLen=Math.max(fermLen,n.Length.RealValue);continue}if(typeof n.halfTone!=='number')continue;
    let len=n.Length.RealValue;if(n.NoteTie){if(n.NoteTie.StartNote!==n)continue;len=n.NoteTie.Notes.reduce((a,x)=>a+x.Length.RealValue,0)}
    if(ferm)fermLen=Math.max(fermLen,n.Length.RealValue);
    const voice=vi>=0&&inst===vi,midi=n.halfTone+12;
    if(voice)range=range?[Math.min(range[0],midi),Math.max(range[1],midi)]:[midi,midi];
    events.push({t,dur:len*240/bpm,midi,voice,ferm})}}
  if(fermLen){hold=Math.min(3,fermLen*240/bpm);for(let i=events.length-1;i>=0&&events[i].t===t;i--)events[i].dur+=hold}
  it.moveToNext()}
 events.sort((a,b)=>a.t-b.t);endT=events.reduce((a,e)=>Math.max(a,e.t+e.dur),0);osmd.cursor.reset()}

/* ---------- playing ---------- */
const rate=()=>+$('acRate').value||1;
function beat(){const compound=ts[1]===8&&ts[0]%3===0&&ts[0]>3,q=steps.length>1?60/((cur&&cur.bpm)||fileBpm):.6;
 return{n:compound?ts[0]/3:ts[0],len:q*(4/ts[1])*(compound?3:1)}}
function stepAtBar(b){let i=steps.findIndex(s=>s.bar>=b);return i<0?0:i}
function play(fromStep,again){if(!steps.length)return;M.actx();
 const a=M.actx(),r=rate(),from=Math.max(1,Math.min(bars(),+$('acFrom').value||1))-1,toBar=+$('acTo').value||0;
 let si=fromStep!=null?fromStep:stepAtBar(from);
 const c=osmd.cursor;c.reset();for(let i=0;i<si;i++)c.next();c.show();
 const start=steps[si].t;let lead=0;
 if($('acCi').checked&&fromStep==null&&!again){const b=beat();for(let i=0;i<b.n;i++)M.click(a.currentTime+.15+i*b.len/r,i===0);lead=b.n*b.len/r}
 const off=a.currentTime+.15+lead-start/r;let ei=events.findIndex(e=>e.t>=start-1e-6);if(ei<0)ei=events.length;
 // the passage to repeat ends where bar "to" ends
 const loopEnd=toBar&&toBar>=from+1?(()=>{const j=steps.findIndex((s,k)=>k>si&&s.bar>toBar-1);return j<0?endT:steps[j].t})():0;
 const guide=$('acGuide').checked;if(grp)grp.stop();grp=M.group();const out=grp.node;
 run={si,off,r,timer:setInterval(tick,40)};
 function tick(){const now=a.currentTime;
  while(ei<events.length&&off+events[ei].t/r<now+.4){const e=events[ei++];if(loopEnd&&e.t>=loopEnd-1e-6){ei=events.length;break}
   if(e.voice&&!guide)continue;
   M.tone(Math.max(now,off+e.t/r),e.midi,Math.max(.08,e.dur/r*.96),e.voice?.09:.11,e.voice?'voice':'piano',out)}
  while(run.si+1<steps.length&&off+steps[run.si+1].t/r<=now&&!(loopEnd&&steps[run.si+1].t>=loopEnd-1e-6)){c.next();run.si++;follow()}
  pos();
  const end=loopEnd||endT;if(now>off+end/r+.15){if(loopEnd){clearInterval(run.timer);run=null;play(null,true);return}stop(true)}}
 ui();follow(true)}
const hush=()=>{if(grp){grp.stop();grp=null}};
function pause(){if(!run)return;clearInterval(run.timer);paused=run.si;run=null;hush();ui()}
function stop(reset){if(run){clearInterval(run.timer);run=null}paused=null;hush();if(reset&&osmd&&steps.length){osmd.cursor.reset();follow(true)}ui();pos()}
// keep the marker about a third of the way down the screen while the music moves on
function follow(force){const el=osmd&&osmd.cursor&&osmd.cursor.cursorElement;if(!el)return;const b=el.getBoundingClientRect();if(!b.height)return;
 const top=innerHeight*.18,bottom=innerHeight-(parseFloat(getComputedStyle(document.body).paddingBottom)||0)-90;
 if(force||b.top<top||b.bottom>bottom)scrollTo({top:scrollY+b.top-innerHeight*.3,behavior:run?'smooth':'auto'})}
function pos(){if(!osmd||!steps.length){$('acPos').textContent='';return}const i=run?run.si:paused!=null?paused:stepAtBar((+$('acFrom').value||1)-1);
 $('acPos').textContent=`Bar ${steps[i]?steps[i].bar+1:1} of ${bars()}`}
function ui(){const on=!!run;$('acPlay').textContent=on?'Pause':paused!=null?'Continue':'Play';$('acPlay').classList.toggle('on',on);$('acPlay').setAttribute('aria-pressed',on)}

/* ---------- events ---------- */
$('acPlay').onclick=()=>{if(run)pause();else if(paused!=null){const p=paused;paused=null;play(p)}else play()};
$('acRestart').onclick=()=>{const was=!!run;stop(true);if(was)play()};
$('acSong').onchange=()=>{const v=$('acSong').value;if(v==='own'){if(own)load(cur,own);return}const s=S.find(x=>x.id===v);if(s){st.song=s.id;keep();load(s)}};
$('acFile').onchange=e=>{const f=e.target.files[0];e.target.value='';if(f)load({id:'own',t:f.name.replace(/\.[^.]+$/,''),c:'',bpm:0},f)};
$('acKey').onchange=()=>{if(!cur||!osmd)return;stop(true);const n=+$('acKey').value;if(cur.id!=='own'){st.keys[cur.id]=n;keep()}
 osmd.Sheet.Transpose=n;osmd.updateGraphic();osmd.render();build();osmd.cursor.show();keys();$('acKey').value=String(n);
 note(`${bars()} bars · ${ts[0]}/${ts[1]} · ${keyName(n)}${range?` · voice part ${nn(range[0])}–${nn(range[1])}`:''}`)};
$('acRate').onchange=()=>{st.rate=rate();keep();if(run){const s=run.si;clearInterval(run.timer);run=null;hush();play(s)}};
$('acCi').onchange=()=>{st.ci=$('acCi').checked;keep()};
$('acGuide').onchange=()=>{st.guide=$('acGuide').checked;keep()};
$('acHold').onchange=()=>{st.hold=$('acHold').checked;keep();if(osmd&&steps.length){stop(true);build();osmd.cursor.show()}};
$('acFrom').onchange=()=>{paused=null;if(run){stop();play()}else{stop();if(osmd){const i=stepAtBar((+$('acFrom').value||1)-1);osmd.cursor.reset();for(let k=0;k<i;k++)osmd.cursor.next();follow(true)}}pos()};
$('acTo').onchange=()=>{if(run){const s=run.si;stop();play(s)}};
// tap a bar in the score to start there
$('acScore').addEventListener('click',e=>{if(!osmd||!steps.length)return;let best=null,dist=1e9;
 // each bar of each staff is drawn as <g class="vf-measure" id="osmd-m<bar>-<staff>">
 for(const g of $('acScore').querySelectorAll('g.vf-measure')){const m=/^osmd-m(\d+)-/.exec(g.id);if(!m)continue;const b=g.getBoundingClientRect();
  if(e.clientX<b.left||e.clientX>b.right)continue;const d=e.clientY<b.top?b.top-e.clientY:e.clientY>b.bottom?e.clientY-b.bottom:0;
  if(d<dist){dist=d;best=+m[1]}}
 if(best==null||dist>60)return;$('acFrom').value=best+1;$('acFrom').onchange()});
// a reminder on the other Voice pages that the Accompanist exists, until it is opened or hidden
const promo=v=>{$('acPromo').hidden=!(RS.sec==='voice'&&v!=='accomp'&&!st.seen)};
$('acPromoX').onclick=()=>{st.seen=1;keep();promo()};
addEventListener('rs-view',e=>{promo(e.detail);if(e.detail==='accomp'&&!st.seen){st.seen=1;keep()}});
addEventListener('rs-view',e=>{if(e.detail==='accomp'){if(!osmd&&!loadId){const s=S.find(x=>x.id===st.song)||S[0];load(s)}}else if(run)pause()});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&run)pause()});

// from the repertoire list
RS.openAccomp=s=>{st.song=s.id;keep();RS.go('voice-accomp');if(osmd||loadId)load(s)};
// opened straight on this page (a link, or the app restarting here)
if(!$('v-accomp').hidden){const s=S.find(x=>x.id===st.song)||S[0];load(s)}
})();
