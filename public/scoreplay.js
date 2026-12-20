{
/* Listening room: hear a score. Loads a MusicXML file (.musicxml, .xml or compressed .mxl), engraves it with
   OpenSheetMusicDisplay and plays it with the app's piano and voice sounds, with a cursor that follows the music. */
const $=id=>document.getElementById(id),M=window.MUS,esc=RS.esc;
const LIB='vendor/opensheetmusicdisplay.min.js';
let osmd=null,loading=null,steps=[],events=[],endT=0,run=null,scoreBpm=96,title='';
const INSTR=[[/oboe|hautbois|clarinet|klarinette|clarinetto|bassoon|fagott|fagotto|basson|sax|cor anglais|english horn|englischhorn/i,'reed'],[/flute|fl[oö]te|piccolo|flauto/i,'flute'],[/trumpet|cornet|horn|corno|trombone|posaune|tuba|euphonium|flugel|tromba|trompete/i,'brass'],[/violin|viola|violoncello|cello|contrabass|double ?bass|kontrabass|string|violino|geige/i,'strings'],[/organ|orgel/i,'organ']];
const kindOf=name=>{for(const [re,k] of INSTR)if(re.test(name))return k;return VOC.test(name)?'voice':'piano'};
const VOC=/voice|voix|stimme|voce|soprano|mezzo|alto|contralto|tenor|baritone|bariton|bass(?!oon)|basso|canto|chorus|choir|sing/i;
const note=t=>{$('lsScNote').hidden=!t;$('lsScNote').textContent=t||''};
function lib(){if(window.opensheetmusicdisplay)return Promise.resolve(window.opensheetmusicdisplay);if(loading)return loading;
 loading=new Promise((ok,no)=>{const s=document.createElement('script');s.src=LIB;s.onload=()=>window.opensheetmusicdisplay?ok(window.opensheetmusicdisplay):no();s.onerror=no;document.head.appendChild(s)});
 loading.catch(()=>{loading=null});return loading}
const binary=f=>new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(r.result);r.onerror=no;r.readAsBinaryString(f)});
async function open(file){stop();const band=$('lsScoreBand');band.hidden=false;$('lsScore').innerHTML='';$('lsScCtl').hidden=true;
 note(`Reading ${file.name}…`);band.scrollIntoView({behavior:'smooth',block:'start'});
 let L;try{L=await lib()}catch(e){note('The score reader could not load. Check your connection and try again.');return}
 try{const zipped=/\.mxl$/i.test(file.name),data=zipped?await binary(file):await file.text();
  if(!zipped&&!/<score-(partwise|timewise)/.test(data))throw new Error('not musicxml');
  if(!osmd)osmd=new L.OpenSheetMusicDisplay($('lsScore'),{autoResize:true,backend:'svg',drawTitle:true,drawComposer:true,drawPartNames:true,followCursor:true});
  await osmd.load(data);osmd.zoom=innerWidth<600?.6:.85;osmd.render();
  title=(osmd.Sheet.TitleString||file.name.replace(/\.[^.]+$/,'')).trim();build();
  osmd.cursor.reset();osmd.cursor.show();$('lsScCtl').hidden=false;$('lsScT').textContent=title;
  $('lsBar').max=osmd.Sheet.SourceMeasures.length;$('lsBar').value=1;
  note(`${osmd.Sheet.Instruments.map(i=>i.Name||'Part').join(', ')} · ${osmd.Sheet.SourceMeasures.length} bars · ${events.length} notes · written tempo ${Math.round(scoreBpm)} BPM`);ui()}
 catch(e){note(`${file.name} could not be read as a MusicXML score. Export the score as MusicXML (.musicxml or .mxl) from MuseScore, Finale, Sibelius or Dorico, or download the MusicXML version from IMSLP or MuseScore.`)}}
// walk the score once and collect every note with its start time and length in seconds at the written tempo
function build(){const it=osmd.cursor.Iterator;osmd.cursor.reset();steps=[];events=[];
 let bpm=osmd.Sheet.DefaultStartTempoInBpm||osmd.Sheet.userStartTempoInBPM||96,t=0,prev=0,guard=0;scoreBpm=bpm;
 while(!it.EndReached&&guard++<200000){const ts=it.currentTimeStamp.RealValue,mb=it.CurrentMeasure&&it.CurrentMeasure.TempoInBPM;
  t+=(ts-prev)*240/bpm;prev=ts;if(mb>0)bpm=mb;
  steps.push({t,bar:it.CurrentMeasureIndex});
  for(const ve of it.CurrentVoiceEntries||[]){if(ve.IsGrace)continue;
   for(const n of ve.Notes){if(n.isRest&&n.isRest())continue;if(typeof n.halfTone!=='number')continue;
    let len=n.Length.RealValue;if(n.NoteTie){if(n.NoteTie.StartNote!==n)continue;len=n.NoteTie.Notes.reduce((a,x)=>a+x.Length.RealValue,0)}
    let name='';try{name=n.ParentStaffEntry.ParentStaff.ParentInstrument.Name||''}catch(e){}
    events.push({t,dur:len*240/bpm,midi:n.halfTone+12,kind:kindOf(name)})}}
  it.moveToNext()}
 events.sort((a,b)=>a.t-b.t);endT=events.reduce((a,e)=>Math.max(a,e.t+e.dur),0)}
function stop(){if(!run)return;clearInterval(run.timer);run=null;ui()}
function play(){if(run){stop();return}if(!events.length)return;
 const rate=+$('lsScRate').value,bar=Math.max(1,+$('lsBar').value||1)-1;let si=steps.findIndex(s=>s.bar>=bar);if(si<0)si=0;
 const c=osmd.cursor;c.reset();for(let i=0;i<si;i++)c.next();c.show();
 const a=M.actx(),start=steps[si].t,t0=a.currentTime+.2-start/rate,ci=$('lsScCi').checked;let ei=events.findIndex(e=>e.t>=start-1e-6);if(ei<0)ei=events.length;
 let lead=0;if(ci){const beat=60/(scoreBpm*rate);for(let i=0;i<4;i++)M.click(a.currentTime+.2+i*beat,i===0);lead=4*beat}
 const off=t0+lead,voice=$('lsScVoice').checked;
 run={timer:setInterval(()=>{const now=a.currentTime;
  while(ei<events.length&&off+events[ei].t/rate<now+.5){const e=events[ei++];M.tone(Math.max(now,off+e.t/rate),e.midi,Math.max(.08,e.dur/rate*.95),e.kind!=='piano'&&voice?.15:.11,voice?e.kind:'piano')}
  while(si+1<steps.length&&off+steps[si+1].t/rate<=now){c.next();si++}
  if(ei>=events.length&&now>off+endT/rate+.3)stop()},40)};ui()}
function ui(){$('lsScPlay').textContent=run?'Stop':'Play the score';$('lsScPlay').classList.toggle('on',!!run)}
$('lsXml').onchange=e=>{const f=e.target.files[0];e.target.value='';if(f)open(f)};
$('lsScPlay').onclick=play;
$('lsScRate').onchange=()=>{if(run){stop();play()}};
$('lsScZoom').onchange=()=>{if(!osmd)return;osmd.zoom=+$('lsScZoom').value;osmd.render();osmd.cursor.show()};
$('lsScClose').onclick=()=>{stop();$('lsScoreBand').hidden=true};
addEventListener('rs-view',e=>{if(e.detail!=='listen')stop()});
}
