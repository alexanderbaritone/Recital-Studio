{
/* Conductor's score markup: Claude reads each page and pencils in tempo, meter, cues, fermatas, dynamics and warnings; then builds a tempo plan. */
const $=id=>document.getElementById(id),esc=RS.esc;
const CAT={tempo:['Tempo','#1f5fd1'],meter:['Meter & beat','#0b8a8a'],cue:['Cues','#1a8a3c'],dynamic:['Dynamics & balance','#d0021b'],fermata:['Fermatas & transitions','#7b3fc4'],structure:['Structure','#b85c00'],warning:['Watch out','#c2185b']};
const LIBPDF='vendor/pdf-lib.min.js';
let doc=null,bytes=null,fname='',pages=[],plan=null,hidden=new Set(),adding=false,sel=null;
const note=m=>{$('kNote').textContent=m||'';$('kNote').hidden=!m};
const prog=p=>{$('kProg').classList.toggle('show',p!=null);$('kProg').firstChild.style.width=(p||0)*100+'%'};
$('kLegend').innerHTML=Object.entries(CAT).map(([k,[l,c]])=>`<button type="button" class="pill on" data-c="${k}" style="--c:${c}"><i></i>${l}</button>`).join('');
$('kLegend').onclick=e=>{const b=e.target.closest('[data-c]');if(!b)return;const c=b.dataset.c;hidden.has(c)?hidden.delete(c):hidden.add(c);b.classList.toggle('on',!hidden.has(c));pages.forEach(draw)};

const drop=$('kDrop');
['dragenter','dragover'].forEach(t=>drop.addEventListener(t,e=>{e.preventDefault();drop.classList.add('over')}));
['dragleave','drop'].forEach(t=>drop.addEventListener(t,e=>{e.preventDefault();drop.classList.remove('over')}));
drop.addEventListener('drop',e=>{const f=e.dataTransfer.files[0];if(f)open(f)});
$('kFile').onchange=e=>{const f=e.target.files[0];if(f)open(f);e.target.value=''};
async function open(f){note('');if(!/pdf/i.test(f.type)&&!/\.pdf$/i.test(f.name)){note('That file is not a PDF.');return}
 let L;try{L=await RS.pdfjs()}catch(e){note('The PDF reader could not load. Check your connection.');return}
 bytes=await f.arrayBuffer();try{doc=await L.getDocument({data:new Uint8Array(bytes.slice(0))}).promise}catch(e){note('This PDF could not be opened.');return}
 fname=f.name;$('kDropT').textContent=f.name;$('kDropS').textContent=`${doc.numPages} pages. Choose which pages to mark below.`;
 $('kStart').max=doc.numPages;$('kStart').value=1;$('kCtl').hidden=false;if(!$('kWork').value)$('kWork').value=f.name.replace(/\.pdf$/i,'').replace(/[_-]+/g,' ')}

function grid(cv){const k=document.createElement('canvas');k.width=cv.width;k.height=cv.height;const g=k.getContext('2d');g.drawImage(cv,0,0);
 g.strokeStyle='rgba(0,120,255,.35)';g.lineWidth=1;g.fillStyle='rgba(0,90,220,.9)';g.font=`600 ${Math.round(cv.width/70)}px Arial`;g.textAlign='center';g.textBaseline='middle';
 for(let i=0;i<=10;i++){const x=i*cv.width/10;g.beginPath();g.moveTo(x,0);g.lineTo(x,cv.height);g.stroke();if(i<10){g.fillText('ABCDEFGHIJ'[i],x+cv.width/20,12);g.fillText('ABCDEFGHIJ'[i],x+cv.width/20,cv.height-12)}}
 for(let j=0;j<=14;j++){const y=j*cv.height/14;g.beginPath();g.moveTo(0,y);g.lineTo(cv.width,y);g.stroke();if(j<14){g.fillText(j+1,12,y+cv.height/28);g.fillText(j+1,cv.width-14,y+cv.height/28)}}
 return k}
const cellXY=c=>{const m=/^([A-J])\s*(\d{1,2})$/i.exec(String(c||'').trim());return m?[('ABCDEFGHIJ'.indexOf(m[1].toUpperCase())+.5)*10,(Math.min(14,+m[2])-.5)*100/14]:null};

$('kGo').onclick=async()=>{if(!doc)return;const sample=await RS.sample;
 if(!sample){note(RS.aiOff());return}
 const s0=Math.max(1,Math.min(doc.numPages,+$('kStart').value||1)),n=Math.min(+$('kCount').value,doc.numPages-s0+1),work=$('kWork').value.trim();
 $('kGo').disabled=true;pages=[];plan=null;$('kOut').innerHTML='';$('kPlan').innerHTML='';note('');
 for(let i=0;i<n;i++){const pn=s0+i;prog(i/(n+1));
  const pg=await doc.getPage(pn),v0=pg.getViewport({scale:1}),vp=pg.getViewport({scale:Math.min(3,1600/v0.width)}),cv=document.createElement('canvas');cv.width=Math.round(vp.width);cv.height=Math.round(vp.height);
  const g=cv.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,cv.width,cv.height);await pg.render({canvasContext:g,viewport:vp}).promise;
  const P={p:pn,vp,W:cv.width,H:cv.height,url:URL.createObjectURL(await new Promise(r=>cv.toBlob(r,'image/jpeg',.85))),marks:[],info:null};pages.push(P);draw(P);
  const img=await new Promise(r=>grid(cv).toBlob(r,'image/jpeg',.85));
  const prompt=`You are an experienced orchestral conductor marking a score in pencil before the first rehearsal. The image is page ${pn} of ${work?`"${work}"`:'an orchestral score'}. A light blue grid is drawn over it: columns A–J from left to right, rows 1–14 from top to bottom.
Mark what a conductor must see at a glance: tempo changes and printed metronome marks; meter changes and how to beat them (in 1, 2, 3, 4, subdivided); key changes; fermatas and caesuras (how to cut off and restart); important entrances to cue (name the instrument); sudden dynamic changes and balance problems (for example a melody in the violas under the brass); rehearsal letters or numbers; repeats; tricky transitions and exposed solos.
Only mark what you can actually see on this page. Give each mark at the exact spot in the music: x and y as a percentage of the page width and height, and the grid cell.
Reply with JSON only:
{"bars":"bar numbers on this page if printed, else ''","summary":"one sentence on what happens musically on this page","tempo":{"marking":"","mm":"printed metronome mark or ''","meter":"e.g. 3/4","beat":"how to beat it"},"marks":[{"type":"tempo|meter|cue|dynamic|fermata|structure|warning","x":0,"y":0,"cell":"C4","label":"pencil text of at most 18 characters, e.g. 'in 2', 'Cue hn 1', 'subito p', 'cut-off'","detail":"one sentence explaining why"}]}`;
  try{const r=await sample(prompt,{images:[img],modelTier:'complex'}),j=JSON.parse(r.text.slice(r.text.indexOf('{'),r.text.lastIndexOf('}')+1));
   P.info=j;P.marks=(j.marks||[]).filter(m=>CAT[m.type]).map(m=>{let x=+m.x,y=+m.y;if(!(x>=0&&x<=100&&y>=0&&y<=100)){const c=cellXY(m.cell);if(!c)return null;[x,y]=c}return{type:m.type,x,y,label:String(m.label||'').slice(0,24),detail:String(m.detail||'')}}).filter(Boolean)}
  catch(e){note(e&&e.code==='rate_limited'?'Claude is busy; some pages were skipped. Try again in a minute.':e&&e.code==='not_granted'?'Claude access is turned off for this page.':'Some pages could not be marked. You can add marks by hand.')}
  draw(P)}
 prog(n/(n+1));await tempoPlan(sample,work);prog(null);$('kGo').disabled=false;$('kSave').disabled=!pages.length};

async function tempoPlan(sample,work){const info=pages.filter(p=>p.info).map(p=>({page:p.p,bars:p.info.bars,summary:p.info.summary,tempo:p.info.tempo}));if(!info.length)return;
 const lib=(window.PODIUM||[]).find(w=>work&&w.w.toLowerCase().split(/[^a-z0-9]+/).filter(x=>x.length>3).every(x=>work.toLowerCase().includes(x)));
 const prompt=`You are an experienced conductor helping a colleague choose tempos for ${work?`"${work}"`:'this orchestral score'}. Page notes from the score: ${JSON.stringify(info)}.
${lib?`Reference: ${JSON.stringify(lib.mv.map(m=>({mv:m.t,marking:m.m,meter:m.me,composer_mm:m.mm||'',typical:m.r?m.r.join('–')+' ('+m.u+')':''})))}`:''}
For each tempo section on these pages, recommend a tempo. Base it on: the printed marking and any metronome mark (say if it is the composer's own), the fastest note values and whether players can articulate them, the character, the meter and beat unit, historical performance practice, and practical limits (wind breathing, string bowing, the hall).
Reply with JSON only: {"sections":[{"where":"page and bars","marking":"","printed_mm":"","meter":"e.g. 6/8","beat":"in 2","unit":"e.g. dotted quarter","recommended":0,"low":0,"high":0,"why":"2 sentences"}],"advice":["up to 4 short, practical points for deciding the tempo in rehearsal"]}`;
 try{const r=await sample(prompt,{modelTier:'complex'});plan=JSON.parse(r.text.slice(r.text.indexOf('{'),r.text.lastIndexOf('}')+1));renderPlan()}catch(e){}}
function unitMul(meter,unit){const m=/(\d+)\s*\/\s*(\d+)/.exec(meter||''),u=(unit||'').toLowerCase();if(!m)return null;const n=+m[1],d=+m[2];
 const val={whole:1,half:2,quarter:4,eighth:8,sixteenth:16}[(u.match(/whole|half|quarter|eighth|sixteenth/)||[])[0]];if(!val)return[n,d,1];
 const dotted=u.includes('dotted');if(dotted&&val*2===d)return[n,d,3];if(!dotted&&val===d)return[n,d,1];if(!dotted&&val*2===d)return[n,d,2];if(!dotted&&val===d*2)return[n*2,val,1];return[n,d,1]}
function renderPlan(){if(!plan||!plan.sections)return;
 $('kPlan').innerHTML=`<h3>Tempo plan</h3><div class="scroll"><table class="tt kplan"><thead><tr><th>Where</th><th>Marking</th><th>Beat</th><th class="n">Range</th><th class="n">Suggested</th><th></th></tr></thead><tbody>${plan.sections.map((s,i)=>`<tr><td>${esc(s.where)}</td><td><b>${esc(s.marking)}</b>${s.printed_mm?`<br><small>${esc(s.printed_mm)}</small>`:''}<br><small>${esc(s.why)}</small></td><td>${esc(s.meter)} ${esc(s.beat)}<br><small>${esc(s.unit)}</small></td><td class="n">${+s.low||'–'}–${+s.high||'–'}</td><td class="n"><b>${+s.recommended||'–'}</b></td><td>${+s.recommended?`<button type="button" class="pill" data-try="${i}">Try it</button>`:''}</td></tr>`).join('')}</tbody></table></div>
 ${(plan.advice||[]).length?`<ul class="ftips">${plan.advice.map(a=>`<li>${esc(a)}</li>`).join('')}</ul>`:''}`}
$('kPlan').onclick=e=>{const b=e.target.closest('[data-try]');if(!b)return;const s=plan.sections[+b.dataset.try],u=unitMul(s.meter,s.unit);if(u)RS.setMeterUnit(u[0],u[1],u[2]);RS.setTempo(+s.recommended);RS.go('metronome')};

/* ---------- drawing, moving, editing ---------- */
function draw(P){let el=document.getElementById('kp'+P.p);
 if(!el){el=document.createElement('figure');el.className='fpage kpage';el.id='kp'+P.p;el.innerHTML=`<div class="fimg"><img alt="Score page ${P.p} with conductor's marks"><div class="flayer"></div></div><figcaption></figcaption>`;$('kOut').append(el)}
 el.querySelector('img').src=P.url;
 el.querySelector('.flayer').innerHTML=P.marks.map((m,i)=>hidden.has(m.type)?'':`<button type="button" class="km${sel&&sel.P===P&&sel.i===i?' sel':''}" data-p="${P.p}" data-i="${i}" style="left:${m.x}%;top:${m.y}%;--c:${CAT[m.type][1]}" title="${esc(m.detail)}"><i></i><span>${esc(m.label)}</span></button>`).join('');
 const inf=P.info;el.querySelector('figcaption').innerHTML=`<b>Page ${P.p}</b>${inf&&inf.bars?' · bars '+esc(inf.bars):''}${inf&&inf.summary?' · '+esc(inf.summary):''}`}
let drag=null;
$('kOut').addEventListener('pointerdown',e=>{const b=e.target.closest('.km');const fl=e.target.closest('.flayer');
 if(b){const P=pages.find(p=>p.p===+b.dataset.p),i=+b.dataset.i;sel={P,i};drag={P,i,b,moved:false,fl:b.parentElement};b.setPointerCapture(e.pointerId);showSel();pages.forEach(draw);return}
 if(adding&&fl){const P=pages.find(p=>'kp'+p.p===fl.closest('.kpage').id),r=fl.getBoundingClientRect();P.marks.push({type:$('kAddType').value,x:(e.clientX-r.left)/r.width*100,y:(e.clientY-r.top)/r.height*100,label:$('kAddText').value.trim()||'mark',detail:''});adding=false;$('kAdd').classList.remove('on');sel={P,i:P.marks.length-1};draw(P);showSel()}});
$('kOut').addEventListener('pointermove',e=>{if(!drag)return;const r=drag.fl.getBoundingClientRect(),m=drag.P.marks[drag.i];m.x=Math.max(0,Math.min(100,(e.clientX-r.left)/r.width*100));m.y=Math.max(0,Math.min(100,(e.clientY-r.top)/r.height*100));
 const b=drag.fl.querySelector(`[data-i="${drag.i}"]`);if(b){b.style.left=m.x+'%';b.style.top=m.y+'%'}});
addEventListener('pointerup',()=>{drag=null});
function showSel(){if(!sel){$('kSel').hidden=true;return}const m=sel.P.marks[sel.i];if(!m){$('kSel').hidden=true;return}$('kSel').hidden=false;
 $('kSelT').value=m.label;$('kSelType').value=m.type;$('kSelD').textContent=m.detail||'Your own mark.';$('kSelW').textContent=`Page ${sel.P.p}`}
$('kSelType').innerHTML=$('kAddType').innerHTML=Object.entries(CAT).map(([k,[l]])=>`<option value="${k}">${l}</option>`).join('');
$('kSelT').oninput=()=>{if(!sel)return;sel.P.marks[sel.i].label=$('kSelT').value.slice(0,24);draw(sel.P)};
$('kSelType').onchange=()=>{if(!sel)return;sel.P.marks[sel.i].type=$('kSelType').value;draw(sel.P)};
$('kSelDel').onclick=()=>{if(!sel)return;sel.P.marks.splice(sel.i,1);const P=sel.P;sel=null;draw(P);showSel()};
$('kAdd').onclick=()=>{adding=!adding;$('kAdd').classList.toggle('on',adding);note(adding?'Tap the page where the new mark goes.':'')};

$('kSave').onclick=async()=>{const btn=$('kSave');btn.disabled=true;
 try{if(!window.PDFLib)await new Promise((ok,no)=>{const s=document.createElement('script');s.src=LIBPDF;s.onload=ok;s.onerror=no;document.head.append(s)});
  const{PDFDocument,StandardFonts,rgb}=window.PDFLib,out=await PDFDocument.load(bytes.slice(0),{ignoreEncryption:true}),font=await out.embedFont(StandardFonts.HelveticaBold);
  const hex=h=>rgb(parseInt(h.slice(1,3),16)/255,parseInt(h.slice(3,5),16)/255,parseInt(h.slice(5,7),16)/255);
  for(const P of pages){const page=out.getPage(P.p-1),sc=P.vp.scale,size=Math.max(7,P.W/sc/90);
   for(const m of P.marks){if(hidden.has(m.type))continue;const[px,py]=P.vp.convertToPdfPoint(m.x/100*P.W,m.y/100*P.H),col=hex(CAT[m.type][1]);
    page.drawCircle({x:px,y:py,size:size*.45,borderColor:col,borderWidth:1.2});const t=m.label.replace(/[^\x20-\x7E]/g,'');if(t)page.drawText(t,{x:px+size*.7,y:py-size*.35,size,font,color:col})}}
  const data=await out.save(),name=fname.replace(/\.pdf$/i,'')+' (marked).pdf',dl=window.claude&&window.claude.use?await window.claude.use('downloads').catch(()=>null):null;
  if(dl){try{await dl.save({filename:name,data:new Blob([data],{type:'application/pdf'})})}catch(e){if(e&&e.code!=='declined')note('The PDF could not be saved here.')}}
  else{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([data],{type:'application/pdf'}));a.download=name;document.body.append(a);a.click();a.remove()}}
 catch(e){note('The marked PDF could not be built. The original file may be protected.')}
 btn.disabled=false};
RS.markWork=w=>{$('kWork').value=w};
}
