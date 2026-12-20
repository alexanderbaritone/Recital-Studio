{
const $=id=>document.getElementById(id),esc=RS.esc,{W,T,C}=window.REP;
const CDN='vendor/';
const MAXP=8;
const note=m=>{$('snote').textContent=m||'';$('snote').classList.toggle('show',!!m)};
const prog=(p,label)=>{$('prog').classList.toggle('show',p!=null);$('prog').firstChild.style.width=(p||0)*100+'%';if(label)$('dropS').textContent=label};
const load=src=>new Promise((ok,no)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=()=>no(new Error('load'));document.head.append(s)});
let lib=null;
RS.pdfjs=()=>pdfjs();
async function pdfjs(){if(lib)return lib;await load(CDN+'pdf.worker.min.js');await load(CDN+'pdf.min.js');lib=window.pdfjsLib;lib.GlobalWorkerOptions.workerSrc=CDN+'pdf.worker.min.js';return lib}

const drop=$('drop');
['dragenter','dragover'].forEach(t=>drop.addEventListener(t,e=>{e.preventDefault();drop.classList.add('over')}));
['dragleave','drop'].forEach(t=>drop.addEventListener(t,e=>{e.preventDefault();drop.classList.remove('over')}));
drop.addEventListener('drop',e=>{const f=e.dataTransfer.files[0];if(f)run(f)});
$('pdf').onchange=e=>{const f=e.target.files[0];if(f)run(f);e.target.value=''};

let urls=[];
$('sTr').onclick=()=>RS.translateScore&&RS.translateScore();
async function run(file){
 note('');if(!/pdf$/i.test(file.type)&&!/\.pdf$/i.test(file.name)){note('That file is not a PDF.');return}
 urls.forEach(u=>URL.revokeObjectURL(u));urls=[];
 $('dropT').textContent=file.name;prog(.05,'Loading the PDF reader…');
 let L;try{L=await pdfjs()}catch(e){prog(null,'Up to 8 pages are read.');note('The PDF reader could not load. Check your connection and try again.');return}
 const bytes=await file.arrayBuffer();let doc;try{doc=await L.getDocument({data:new Uint8Array(bytes.slice(0))}).promise;RS.score={doc,bytes,name:file.name};dispatchEvent(new Event('rs-score'))}catch(e){prog(null,'Up to 8 pages are read.');note('This PDF could not be opened. It may be damaged or password-protected.');return}
 const n=Math.min(MAXP,doc.numPages),blobs=[],texts=[];let big=[];
 for(let i=1;i<=n;i++){prog(.1+.5*(i-1)/n,`Reading page ${i} of ${n}…`);const pg=await doc.getPage(i),vp0=pg.getViewport({scale:1}),vp=pg.getViewport({scale:Math.min(2.2,1400/vp0.width)});
  const cv=document.createElement('canvas');cv.width=vp.width;cv.height=vp.height;const g=cv.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,cv.width,cv.height);
  await pg.render({canvasContext:g,viewport:vp}).promise;blobs.push(await new Promise(r=>cv.toBlob(r,'image/jpeg',.82)));
  const tc=await pg.getTextContent();const items=tc.items.filter(t=>t.str&&t.str.trim());texts.push(items.map(t=>t.str).join(' '));
  if(i===1)big=items.map(t=>({s:t.str.trim(),h:Math.abs(t.transform[3]),y:t.transform[5]}))}
 $('sEmpty').hidden=true;$('sOut').hidden=false;
 $('sPages').innerHTML=blobs.map((b,i)=>{const u=URL.createObjectURL(b);urls.push(u);return`<figure style="margin:0"><img src="${u}" alt="Page ${i+1}"><figcaption>Page ${i+1}${i===n-1&&doc.numPages>n?` · ${doc.numPages-n} more pages not read`:''}</figcaption></figure>`}).join('');
 const scan=quick(texts,big);showScan(scan);
 if(RS.score){RS.score.texts=texts;RS.score.blobs=blobs;RS.score.title=scan.title}
 $('sTitle').textContent=scan.title||file.name.replace(/\.pdf$/i,'');
 prog(.65,'Looking for challenges…');
 const sample=await RS.sample;
 if(!sample){fallback(scan);prog(null,'Drop another PDF to analyze it.');return}
 await deep(sample,blobs,texts,scan);prog(null,'Drop another PDF to analyze it.')}

/* ---- quick scan from the PDF's text layer ---- */
const STOP={it:['il','la','che','di','non','mio','per','con','del','mi','ti','sei','amor','cor','core'],de:['und','der','die','das','ich','nicht','mein','ist','mit','du','dich','ein','zu','wie'],fr:['le','la','les','et','je','tu','de','des','mon','qui','que','est','pour','dans'],en:['the','and','of','my','to','in','you','is','with','love','that','thy','thou'],es:['el','la','los','y','que','de','mi','tu','con','por','amor','las','del','como']};
const LANGN={it:'Italian',de:'German',fr:'French',en:'English',es:'Spanish'};
const TEMPI=['grave','largo','larghetto','lento','adagio','andante','andantino','moderato','allegretto','allegro','vivace','presto','prestissimo','maestoso','cantabile','langsam','mässig','massig','schnell','lebhaft','ruhig','bewegt','innig','lent','modéré','vif','animé','très calme','rubato','a tempo','rit.','accel.'];
const norm=s=>s.normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase();
function quick(texts,big){
 const all=texts.join(' '),low=norm(all),words=low.split(/[^a-z']+/).filter(Boolean);
 const lang=Object.entries(STOP).map(([k,v])=>[k,words.filter(w=>v.includes(w)).length]).sort((a,b)=>b[1]-a[1]);
 const tempi=[...new Set(TEMPI.filter(t=>new RegExp('(^|[^a-z])'+norm(t).replace('.','\\.')+'($|[^a-z])').test(low)))];
 const dyn=[...new Set((all.match(/(^|\s)(ppp|pp|p|mp|mf|f|ff|fff|sfz|sf|fp)(?=\s|$)/g)||[]).map(s=>s.trim()))];
 const comps=Object.keys(C).filter(c=>{const sur=norm(c.replace(/\(attr\.\)/,'').replace(/^[A-Z]\.\s*/,'').trim());return sur.length>3&&low.includes(sur)});
 const hmax=Math.max(0,...big.map(b=>b.h));const title=big.filter(b=>b.h>=hmax*.8&&b.s.length>1).sort((a,b)=>b.y-a.y).map(b=>b.s).join(' ').slice(0,80);
 const tn=norm(title+' '+all.slice(0,400));const match=W.filter(w=>{const t=norm(w.t).split(/[^a-z]+/).filter(x=>x.length>3);return t.length&&t.filter(x=>tn.includes(x)).length>=Math.min(2,t.length)&&(!comps.length||comps.includes(w.c))}).slice(0,3);
 return{chars:all.trim().length,lang:lang[0][1]>=4?LANGN[lang[0][0]]:'',tempi,dyn,comps,title,match}}
function showScan(s){
 $('sScan').innerHTML=s.chars<20?'<dt>Text</dt><dd>None found. This looks like a scanned image, so only the page images can be read.</dd>':
 [['Title (guess)',s.title||'–'],['Composer',s.comps.join(', ')||'–'],['Lyrics language',s.lang||'none detected'],['Tempo words',s.tempi.join(', ')||'–'],['Dynamics in text',s.dyn.join(' ')||'– (often drawn as symbols)'],['In the library',s.match.map(w=>w.t+' ('+w.c+')').join('; ')||'no match']].map(([a,b])=>`<dt>${a}</dt><dd>${esc(b)}</dd>`).join('')}

function fallback(s){
 const w=s.match[0];
 $('sFigs').innerHTML=fig('Composer',s.comps[0]||'–')+fig('Language',s.lang||'–')+fig('Tempo',s.tempi[0]||'–')+(w?fig('Difficulty',w.d+'/5'):'');
 $('sAI').innerHTML=`<p class="note show" style="background:var(--panel);color:var(--ink)">${RS.esc(RS.aiOff())} ${w?'Below are the library\'s challenges for the matching piece.':'Below is what the quick scan found.'}</p>`+
 (w?`<ul class="chal">${w.g.map(g=>`<li><b>${esc(T[g][0])}</b><span>${esc(T[g][1])}</span></li>`).join('')}</ul>`:'')}

const fig=(l,v)=>`<div>${esc(l)}<b>${esc(v)}</b></div>`;
async function deep(sample,blobs,texts,scan){
 let max=6;try{const lim=await sample.limits();if(!lim||!lim.images){max=0}else if(typeof lim.images==='number')max=lim.images;else if(lim.images.max)max=lim.images.max}catch(e){}
 const imgs=blobs.slice(0,Math.max(0,max));
 const prompt=`You are an expert classical ${RS.sec==='piano'?'piano teacher, reading this for a pianist':'voice teacher and vocal coach, reading this for a singer'}. Analyze this score${imgs.length?` (${imgs.length} page image${imgs.length>1?'s':''} attached, in order)`:''} for technical challenges a performer must master.
Text extracted from the PDF (may be partial or empty): """${texts.join('\n').slice(0,4000)}"""
${scan.match[0]?`It may be "${scan.match[0].t}" by ${scan.match[0].c}.`:''}
Read the notation itself: key and time signatures, tempo and expression marks, note values, range, leaps, runs, ornaments, chords, accompaniment figures, lyrics. Locate each challenge by page and bar number when bar numbers are printed or countable; otherwise by page and system ("p.2, system 3"). Do not invent details you cannot see.
Reply with JSON only:
{"title":"","composer":"","scoring":"e.g. voice and piano / solo piano","key":"","time_signatures":["3/4"],"tempo_marking":"","bpm_start":60,"bpm_target":72,"range":"lowest–highest sung note, or hand span for piano","language":"","difficulty":1-5,"difficulty_reason":"one sentence","challenges":[{"category":"e.g. Breath, Agility, High notes, Octaves, Voicing, Rhythm","where":"page/bar","severity":1-3,"what":"what is hard here","practice":"a concrete exercise"}],"plan":["4–6 steps in order"]}`;
 $('sAI').innerHTML='<p id="sLive">Claude is reading the score…</p>';
 try{const r=await sample(prompt,{images:imgs.length?imgs:undefined,modelTier:'complex',onText:({text})=>{const el=$('sLive');if(el)el.textContent=`Claude is reading the score… ${text.length} characters so far`}});
  const j=JSON.parse(r.text.slice(r.text.indexOf('{'),r.text.lastIndexOf('}')+1));render(j)}
 catch(e){$('sAI').innerHTML=`<p class="note show" style="background:var(--panel);color:var(--ink)">${e&&e.code==='not_granted'?'Claude access is turned off for this page.':e&&e.code==='rate_limited'?'Claude is busy right now; try again in a minute.':'The analysis did not come back in a readable form. Try again, or with fewer pages.'}</p>`;fallback(scan)}}

function render(j){
 if(j.title)$('sTitle').textContent=j.title+(j.composer?' · '+j.composer:'');
 const ts=(j.time_signatures||[]).join(', ');
 $('sFigs').innerHTML=fig('Difficulty',j.difficulty?j.difficulty+'/5':'–')+fig('Key',j.key||'–')+fig('Meter',ts||'–')+fig('Tempo',j.tempo_marking||'–')+fig('Range',j.range||'–')+(j.language?fig('Language',j.language):'');
 const ch=(j.challenges||[]).slice().sort((a,b)=>(b.severity||0)-(a.severity||0));
 const m=/(\d+)\s*\/\s*(\d+)/.exec(ts||'');
 $('sAI').innerHTML=`${j.difficulty_reason?`<p>${esc(j.difficulty_reason)}</p>`:''}
 <h4 style="margin:18px 0 8px">Challenges (${ch.length})</h4><ul class="chal">${ch.map(c=>{const s=Math.max(1,Math.min(3,c.severity|0||1));return`<li class="s${s}"><b>${esc(c.category)}${c.where?' · '+esc(c.where):''}<span class="sev s${s}">${['','minor','moderate','major'][s]}</span></b><span>${esc(c.what)}<br><strong>Practice:</strong> ${esc(c.practice)}</span></li>`}).join('')}</ul>
 ${j.plan&&j.plan.length?`<h4 style="margin:18px 0 8px">Practice plan</h4><ol class="plan">${j.plan.map(p=>`<li>${esc(p)}</li>`).join('')}</ol>`:''}
 ${j.bpm_start?`<div class="row" style="margin-top:16px"><button type="button" class="pill acc" id="sMet">Practise at ${Math.round(j.bpm_start)} BPM${m?' in '+m[1]+'/'+m[2]:''}</button>${j.bpm_target?`<span class="small" style="margin:0">Performance tempo about ${Math.round(j.bpm_target)}</span>`:''}</div>`:''}`;
 const b=$('sMet');if(b)b.onclick=()=>{if(m)RS.setMeter(+m[1],+m[2]);RS.setTempo(j.bpm_start);if(j.bpm_target){$('tMax').value=Math.round(j.bpm_target)}RS.go('metronome')}}
const SL={voice:['Score analyzer','Upload a PDF of your song or aria. The analyzer reads the pages and finds the vocal challenges, where they are, and how to practise them, and can translate the lyrics.'],piano:['Fingering and analysis','Upload a PDF of your piece. The analyzer finds the technical challenges and how to practise them, then prints fingering under the notes.']};
addEventListener('rs-view',e=>{if(e.detail!=='score')return;const t=SL[RS.sec]||SL.voice;document.querySelector('#v-score h1').textContent=t[0];document.querySelector('#v-score .lead').textContent=t[1]});
}
