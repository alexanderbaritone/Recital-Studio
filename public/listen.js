{
/* Voice and Piano sections: listening room. Pick a piece, open recordings of it in a music service, play your own recordings
   here with slow-down and A–B loops, and keep listening notes. */
const $=id=>document.getElementById(id),esc=RS.esc,{W,T}=window.REP;
const INS=window.REP.INS||{},KIND={piano:'p',strings:'s',brass:'b',winds:'w'},ROOM={v:'voice',p:'piano',s:'strings',b:'brass',w:'woodwinds'},COACH={v:'vocal coach',p:'piano teacher',s:'string teacher',b:'brass teacher',w:'woodwind teacher'};
const LANG={it:'Italian',de:'German',fr:'French',en:'English',es:'Spanish'};
let kind='v',cur=null,q='';
let notes={};try{notes=JSON.parse(localStorage.getItem('rs-listen')||'{}')}catch(e){}
const saveNotes=()=>{try{localStorage.setItem('rs-listen',JSON.stringify(notes))}catch(e){}};
const id=w=>w.c+'|'+w.t;
const norm=s=>s.normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase();
// listening prompts for each challenge type
const ear=g=>`<b>${esc(T[g]?T[g][0]:g)}</b><span>Where does it happen, and what does the performer do to make it sound easy? Notice breath, tempo and colour around it.</span>`;

function list(){const qs=norm(q).split(/\s+/).filter(Boolean);
 const ws=W.filter(w=>w.k===kind&&qs.every(t=>norm(w.t+' '+w.c+' '+(w.f||'')+' '+(INS[w.ins]?.[0]||'')).includes(t))).slice(0,120);
 $('lsList').innerHTML=ws.length?ws.map(w=>`<button type="button" class="wbtn ${cur&&id(cur)===id(w)?'on':''}" data-i="${w.i}"><b>${esc(w.t)}</b><span>${esc(w.c)}${w.f?' · '+esc(w.f):''}${INS[w.ins]?' · '+esc(INS[w.ins][0]):''}${tracks.some(t=>t.piece===id(w))?' · ♪ your recording':''}</span></button>`).join(''):'<p class="empty">No pieces match.</p>'}
function q4(w){const n=INS[w.ins]?.[0]||'',xc=w.g.includes('au');return encodeURIComponent(`${w.c.replace(/ \(attr\.\)/,'')} ${w.t}${w.f&&w.k==='v'?' '+w.f:''}${n&&!w.t.toLowerCase().includes(n.toLowerCase())?' '+n.toLowerCase():''}${xc?' excerpt':''}`)}
function detail(){const w=cur;if(!w){$('lsDet').innerHTML='';return}
 const mine=tracks.filter(t=>t.piece===id(w));
 $('lsDet').innerHTML=`<h2>${esc(w.t)}</h2><p class="trby">${esc(w.c)}${w.f?' · '+esc(w.f):''} · ${esc(w.r)}, ${esc(w.e)}${w.k==='v'?' · '+LANG[w.l]:''}${INS[w.ins]?' · '+esc(INS[w.ins][0]):''}</p>
 <h4>Find a recording</h4><div class="row">
  <a class="pill" href="https://www.youtube.com/results?search_query=${q4(w)}" target="_blank" rel="noopener">YouTube</a>
  <a class="pill" href="https://open.spotify.com/search/${q4(w)}" target="_blank" rel="noopener">Spotify</a>
  <a class="pill" href="https://music.apple.com/us/search?term=${q4(w)}" target="_blank" rel="noopener">Apple Music</a>
  <a class="pill" href="https://imslp.org/index.php?title=Special:Search&search=${q4(w)}" target="_blank" rel="noopener">IMSLP (free scores and some recordings)</a></div>
 <p class="small" style="margin-top:8px">These open in your browser or music app. Download or buy a recording you like, then load it into the player above to slow it down and loop passages.</p>
 <div class="lshear"><h4>Hear the score in the app</h4><p>Load the MusicXML file of this piece and the app writes out the score and plays it, with a cursor that follows the music. Free MusicXML files for most pieces are on MuseScore and IMSLP.</p>
  <div class="row"><label class="pill acc" for="lsXml">Load a score file (MusicXML)</label>
  <a class="pill" href="https://musescore.com/sheetmusic?text=${q4(w)}" target="_blank" rel="noopener">Find it on MuseScore</a>
  <a class="pill" href="https://imslp.org/index.php?title=Special:Search&search=${q4(w)}%20musicxml" target="_blank" rel="noopener">Find it on IMSLP</a></div></div>
 <h4 style="margin-top:20px">What to listen for</h4><p style="margin:0 0 8px">${esc(w.n)}</p><ul class="chal">${w.g.map(g=>`<li>${ear(g)}</li>`).join('')}</ul>
 <div class="row" style="margin-top:12px"><button type="button" class="pill acc" id="lsAsk" ${RS.hasSample?'':'hidden'}>Ask Claude for a listening guide</button></div><div class="ai" id="lsAI"></div>
 <h4 style="margin-top:20px">Your recordings of this piece</h4>${mine.length?`<div class="row">${mine.map(t=>`<button type="button" class="pill ${t===track?'on':''}" data-t="${tracks.indexOf(t)}">♪ ${esc(t.name)}</button>`).join('')}</div>`:'<p class="small" style="margin:0">None yet. Recordings you load while this piece is selected are filed under it.</p>'}
 <label class="field" style="margin-top:20px"><span>Your listening notes (kept in this browser)</span><textarea id="lsNotes" rows="4" placeholder="Who did you hear? Tempo, breaths, rubato, ornaments, what you want to try…">${esc(notes[id(w)]||'')}</textarea></label>`;
 $('lsNotes').oninput=e=>{const v=e.target.value.trim();if(v)notes[id(w)]=e.target.value;else delete notes[id(w)];saveNotes()};
 const a=$('lsAsk');if(a)a.onclick=()=>ask(w,a)}
$('lsQ').oninput=e=>{q=e.target.value;list()};
$('lsList').onclick=e=>{const b=e.target.closest('[data-i]');if(!b)return;cur=W[+b.dataset.i];list();detail();if(matchMedia('(max-width:760px)').matches)$('lsDet').scrollIntoView({behavior:'smooth'})};
$('lsDet').addEventListener('click',e=>{const b=e.target.closest('[data-t]');if(b)load(tracks[+b.dataset.t],true)});

async function ask(w,btn){const sample=await RS.sample;if(!sample)return;btn.disabled=true;$('lsAI').innerHTML='<p>Asking Claude…</p>';
 const prompt=`You are a classical ${COACH[w.k]||'teacher'}${INS[w.ins]?' ('+INS[w.ins][0].toLowerCase()+')':''} giving a student a guided listening assignment for "${w.t}" by ${w.c}${w.f?' ('+w.f+')':''}.
Describe places by musical landmarks ("the opening phrase", "the return of the theme", "the cadenza"), not bar numbers unless certain.
Suggest well-known recordings only if you are confident they exist; name the performers only.
Reply with JSON only: {"overview":"2 sentences on the style and what makes a great performance","listen_for":[{"moment":"where","what":"what to notice"}],"compare":["3 interpretive choices that differ between performers"],"recordings":[{"performers":"names","why":"one line"}]}`;
 try{let r;try{r=await sample.json(prompt)}catch(e){if(e&&e.code)throw e;const t=await sample(prompt);r=JSON.parse(t.text.replace(/^[^{]*/,'').replace(/[^}]*$/,''))}
  if(cur!==w)return;
  $('lsAI').innerHTML=`<h4>Claude's listening guide</h4><p>${esc(r.overview)}</p><ul class="chal">${(r.listen_for||[]).map(x=>`<li><b>${esc(x.moment)}</b><span>${esc(x.what)}</span></li>`).join('')}</ul>
  ${r.compare?.length?`<h4 style="margin-top:12px">Compare performers on</h4><ul class="plan">${r.compare.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`:''}
  ${r.recordings?.length?`<h4 style="margin-top:12px">Recordings to look for</h4><ul class="plan">${r.recordings.map(x=>`<li><b>${esc(x.performers)}</b> · ${esc(x.why)}</li>`).join('')}</ul><p class="small">Suggestions from Claude; check the details before you buy.</p>`:''}`}
 catch(e){$('lsAI').innerHTML=`<p class="err">${e&&e.code==='rate_limited'?'Claude is busy. Try again in a minute.':'Could not get a guide right now.'}</p>`;btn.disabled=false}}

// ---- player ----
const au=new Audio();au.preload='auto';au.addEventListener('timeupdate',()=>window.RS&&RS.ping&&RS.ping());try{au.preservesPitch=true}catch(e){}
let tracks=[],track=null,peaks=null,A=null,B=null,raf=0;
const fmt=s=>!isFinite(s)?'–':Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0');
async function addFiles(files){for(const f of files){if(!/^audio\/|\.(mp3|wav|m4a|aac|ogg|oga|flac|webm|opus)$/i.test(f.type+' '+f.name))continue;
 const t={name:f.name.replace(/\.[^.]+$/,''),url:URL.createObjectURL(f),file:f,piece:cur?id(cur):'',pieceName:cur?cur.t:''};tracks.push(t);if(!track)load(t,false)}
 queue();list();detail()}
$('lsFile').onchange=e=>{addFiles([...e.target.files]);e.target.value=''};
const wave=$('lsWave');
wave.addEventListener('dragover',e=>{e.preventDefault();wave.classList.add('over')});wave.addEventListener('dragleave',()=>wave.classList.remove('over'));
wave.addEventListener('drop',e=>{e.preventDefault();wave.classList.remove('over');addFiles([...e.dataTransfer.files])});
function queue(){$('lsQueue').innerHTML=tracks.map((t,i)=>`<button type="button" class="pill ${t===track?'on':''}" data-q="${i}">${esc(t.name)}${t.pieceName?' · '+esc(t.pieceName):''}</button>`).join('')}
$('lsQueue').onclick=e=>{const b=e.target.closest('[data-q]');if(b)load(tracks[+b.dataset.q],true)};
async function load(t,autoplay){track=t;A=B=null;peaks=null;au.src=t.url;au.playbackRate=+$('lsRate').value;$('lsEmpty').hidden=true;$('lsNow').textContent=t.name;queue();detail();ui();drawWave();
 if(autoplay)au.play().catch(()=>{});
 try{const buf=await M.actx().decodeAudioData(await t.file.arrayBuffer());if(track!==t)return;const ch=buf.getChannelData(0),n=1200,step=Math.max(1,Math.floor(ch.length/n));
  peaks=new Float32Array(n);for(let i=0;i<n;i++){let mx=0;for(let j=i*step,e=Math.min(ch.length,j+step);j<e;j+=4){const v=Math.abs(ch[j]);if(v>mx)mx=v}peaks[i]=mx}drawWave()}catch(e){peaks=null;drawWave()}}
const M=window.MUS;
function drawWave(){const cv=$('lsCv'),r=cv.getBoundingClientRect(),dpr=devicePixelRatio||1;cv.width=Math.max(1,r.width*dpr);cv.height=Math.max(1,r.height*dpr);
 const g=cv.getContext('2d'),w=cv.width,h=cv.height,d=au.duration||0,p=d?au.currentTime/d:0;g.clearRect(0,0,w,h);if(!track)return;
 if(d&&A!==null){g.fillStyle='#5cf2d633';const x1=A/d*w,x2=(B??d)/d*w;g.fillRect(x1,0,x2-x1,h)}
 if(peaks){const n=peaks.length,bw=w/n;let mx=0;for(const v of peaks)mx=Math.max(mx,v);mx=mx||1;
  for(let i=0;i<n;i++){const v=peaks[i]/mx*h*.44;g.fillStyle=i/n<p?'#5cf2d6':'#ffffff66';g.fillRect(i*bw,h/2-v,Math.max(1,bw-.5),v*2)}}
 else{g.fillStyle='#ffffff33';g.fillRect(0,h/2-1,w,2);g.fillStyle='#5cf2d6';g.fillRect(0,h/2-2,w*p,4)}
 g.fillStyle='#fff';g.fillRect(w*p-1,0,2*dpr,h)}
wave.onclick=e=>{if(!track||!au.duration)return;const r=wave.getBoundingClientRect();au.currentTime=(e.clientX-r.left)/r.width*au.duration;drawWave();ui()};
function loop(){if(B!==null&&au.currentTime>=B)au.currentTime=A??0;ui();drawWave();if(!au.paused)raf=requestAnimationFrame(loop)}
au.onplay=()=>{cancelAnimationFrame(raf);loop()};au.onpause=au.onended=()=>{ui();drawWave()};au.onloadedmetadata=()=>{ui();drawWave()};
function ui(){$('lsPlay').textContent=au.paused?'Play':'Pause';$('lsTime').textContent=`${fmt(au.currentTime)} / ${fmt(au.duration)}`;
 $('lsLoopT').textContent=A===null?'No loop':`Loop ${fmt(A)}–${B===null?'end':fmt(B)}`;for(const x of['lsPlay','lsBack','lsFwd','lsA','lsB','lsClr'])$(x).disabled=!track}
$('lsPlay').onclick=()=>{if(!track)return;au.paused?au.play().catch(()=>{}):au.pause()};
$('lsBack').onclick=()=>{au.currentTime=Math.max(0,au.currentTime-5);ui();drawWave()};
$('lsFwd').onclick=()=>{au.currentTime=Math.min(au.duration||0,au.currentTime+5);ui();drawWave()};
$('lsA').onclick=()=>{A=au.currentTime;if(B!==null&&B<=A)B=null;ui();drawWave()};
$('lsB').onclick=()=>{if(A===null)A=0;if(au.currentTime>A){B=au.currentTime;au.currentTime=A}ui();drawWave()};
$('lsClr').onclick=()=>{A=B=null;ui();drawWave()};
$('lsRate').onchange=()=>{au.playbackRate=+$('lsRate').value};
new ResizeObserver(()=>drawWave()).observe(wave);
addEventListener('rs-view',e=>{if(e.detail!=='listen'){if(!au.paused)au.pause();return}
 const k=KIND[RS.sec]||'v';if(pending&&pending.k===k){kind=k;cur=pending;pending=null;$('lsQ').value=q=''}else pending=null;if(k!==kind||!cur){kind=k;cur=W.find(w=>w.k===kind&&w.d<=2)||W.find(w=>w.k===kind)}
 $('lsT').textContent='Listening room: '+ROOM[kind];list();detail();ui()});
RS.sample.then(s=>{if(s&&!$('v-listen').hidden)detail()});
// the repertoire's Listen button opens this piece here
let pending=null;RS.openListening=w=>{pending=w;if(RS.tool==='listen'){kind=w.k;cur=w;pending=null;list();detail();ui()}else RS.go('listen')};
}
