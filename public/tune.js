{
/* Strings, brass and winds: tuning and intonation. Live tuner from the microphone, an intonation report for a recording,
   reference tones (open strings or tuning notes) and a drone. */
const $=id=>document.getElementById(id),M=window.MUS,N=window.INST,esc=RS.esc;
const fam=()=>['strings','brass','winds'].includes(RS.sec)?RS.sec:'strings';
const ins=()=>N.LIST[N.get(fam())];
let names='w';try{names=localStorage.getItem('rs-names')||'w'}catch(e){}
const nm=m=>{const id=N.get(fam());return names==='w'&&N.LIST[id].tr?N.name(N.written(id,m)):N.name(m)};
const both=m=>{const id=N.get(fam()),t=N.LIST[id].tr;return t?`${N.name(N.written(id,m))} written · ${N.name(m)} concert`:N.name(m)};
const upd=N.bind($('tuIns'),fam,()=>{refs();droneUI();if(last)report(last)});
$('tuA4').innerHTML=[415,430,432,435,438,440,441,442,443,444,446].map(a=>`<option value="${a}">A = ${a} Hz</option>`).join('');
$('tuA4').onchange=()=>{M.setA4(+$('tuA4').value);if(drone){drone.set(droneNotes())}if(refOn)playRef(refOn.k,refOn.ms)};
$('tuNames').onchange=()=>{names=$('tuNames').value;try{localStorage.setItem('rs-names',names)}catch(e){}refs();droneUI();if(last)report(last)};
const msg=t=>{$('tuMsg').textContent=t||'';$('tuMsg').classList.toggle('show',!!t)};

// ---- live tuner ----
let stream=null,timer=0,an=null,hist=[];
function show(f,cl){if(!f){$('tuNote').textContent='–';$('tuHz').textContent='Listening…';$('tuCents').textContent='–';$('tuNeedle').style.left='50%';$('tuNeedle').className='';return}
 const m=69+12*Math.log2(f/M.A4),n=Math.round(m),c=(m-n)*100;hist.push(c);if(hist.length>5)hist.shift();const s=[...hist].sort((a,b)=>a-b)[hist.length>>1];
 $('tuNote').textContent=nm(n);$('tuHz').textContent=`${f.toFixed(1)} Hz${ins().tr?' · '+N.name(n)+' concert':''}`;$('tuCents').textContent=(s>0?'+':'')+s.toFixed(0)+' cents';
 $('tuNeedle').style.left=(50+Math.max(-50,Math.min(50,s)))+'%';$('tuNeedle').className=Math.abs(s)<=5?'ok':Math.abs(s)<=15?'near':'off'}
async function mic(){if(stream){stopMic();return}
 try{stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false}})}
 catch(e){msg('The microphone isn\'t available. Allow it in your browser\'s site settings, or record yourself with another app and use Analyse a recording instead.');stream=null;return}
 const a=M.actx(),src=a.createMediaStreamSource(stream);an=a.createAnalyser();an.fftSize=4096;src.connect(an);msg('');$('tuMic').textContent='Stop the microphone';$('tuMic').classList.add('on');
 const buf=new Float32Array(an.fftSize),I=ins(),fmin=M.hz(I.lo)*.85,fmax=M.hz(I.hi)*1.15,dec=Math.max(1,Math.min(6,Math.floor(a.sampleRate/(fmax*10))));
 timer=setInterval(()=>{an.getFloatTimeDomainData(buf);let r=0;for(const v of buf)r+=v*v;r=Math.sqrt(r/buf.length);if(r<.008){show(null);return}
  const x=dec>1?Float32Array.from({length:Math.floor(buf.length/dec)},(_,i)=>{let s=0;for(let k=0;k<dec;k++)s+=buf[i*dec+k];return s/dec}):buf;
  const p=M.yin(x,a.sampleRate/dec,fmin,fmax);if(p&&p.clarity>.8)show(p.f);else show(null)},70)}
function stopMic(){clearInterval(timer);if(stream)stream.getTracks().forEach(t=>t.stop());stream=null;$('tuMic').textContent='Use the microphone';$('tuMic').classList.remove('on')}
$('tuMic').onclick=mic;

// ---- analyse a recording ----
let last=null;
$('tuFile').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;stopMic();
 $('tuStat').textContent='Decoding…';msg('');
 try{const a=M.actx(),buf=await a.decodeAudioData(await f.arrayBuffer()),I=ins(),fmin=M.hz(I.lo)*.85,fmax=M.hz(I.hi)*1.15;
  const sr=Math.max(8000,Math.min(24000,Math.round(fmax*10))),dur=Math.min(buf.duration,240),off=new OfflineAudioContext(1,Math.ceil(dur*sr),sr),src=off.createBufferSource();
  src.buffer=buf;src.connect(off.destination);src.start(0,0,dur);const x=(await off.startRendering()).getChannelData(0);
  let win=1;while(win<2.5*sr/fmin)win*=2;win=Math.max(win,512);const hop=Math.round(sr*.025),frames=[];
  let peak=0;for(let i=0;i<x.length;i+=64)peak=Math.max(peak,Math.abs(x[i]));
  for(let i=0;i+win<x.length;i+=hop){const fr=x.subarray(i,i+win);let r=0;for(let k=0;k<win;k+=2)r+=fr[k]*fr[k];r=Math.sqrt(r/(win/2));
   let p=null;if(r>Math.max(.004,peak*.04))p=M.yin(fr,sr,fmin,fmax);frames.push(p&&p.clarity>.75?69+12*Math.log2(p.f/M.A4):null);
   if(frames.length%200===0){$('tuStat').textContent=`Analysing… ${Math.round(i/x.length*100)}%`;await new Promise(r=>setTimeout(r))}}
  last={frames,hop:hop/sr,name:f.name,dur,cut:buf.duration>240};report(last);$('tuStat').textContent=''}
 catch(err){$('tuStat').textContent='';msg('That file could not be read as audio. Try MP3, WAV or M4A.')}};
function segments(fr){const segs=[];let s=null;
 fr.forEach((m,i)=>{const n=m===null?null:Math.round(m);if(n!==null&&s&&s.n===n){s.v.push(m-n);s.e=i}else if(n!==null&&s&&i-s.e<=2&&Math.abs(m-s.n)<.6){s.v.push(m-s.n);s.e=i}else{if(s&&s.v.length>=5)segs.push(s);s=n===null?null:{n,b:i,e:i,v:[m-n]}}});
 if(s&&s.v.length>=5)segs.push(s);
 for(const g of segs){const v=g.v.slice(2).sort((a,b)=>a-b);g.c=v[v.length>>1]*100;g.sd=Math.sqrt(v.reduce((a,x)=>a+(x*100-g.c)**2,0)/v.length)}return segs}
function report(L){const segs=segments(L.frames);$('tuRes').hidden=false;
 if(!segs.length){$('tuSum').textContent='No steady notes were found. Use a recording of one instrument, close to the microphone, without accompaniment.';$('tuTable').innerHTML='';draw([],L);return}
 const inT=segs.filter(s=>Math.abs(s.c)<=10).length,avg=segs.reduce((a,s)=>a+s.c,0)/segs.length;
 $('tuSum').innerHTML=`<b>${esc(L.name)}</b>: ${segs.length} held notes${L.cut?' in the first 4 minutes':''}. <b>${Math.round(inT/segs.length*100)}%</b> were within 10 cents. On average you were ${Math.abs(avg)<3?'centred':(avg>0?'sharp':'flat')+' by '+Math.abs(avg).toFixed(0)+' cents'} at A = ${M.A4} Hz.`;
 const by={};for(const s of segs){(by[s.n]=by[s.n]||[]).push(s)}
 $('tuTable').innerHTML='<thead><tr><th>Note</th><th class="n">Times</th><th class="n">Average</th><th class="n">Steadiness</th><th>Verdict</th></tr></thead><tbody>'+Object.keys(by).map(Number).sort((a,b)=>a-b).map(n=>{const g=by[n],c=g.reduce((a,s)=>a+s.c,0)/g.length,sd=g.reduce((a,s)=>a+s.sd,0)/g.length;
  return`<tr><td>${esc(nm(n))}</td><td class="n">${g.length}</td><td class="n">${c>0?'+':''}${c.toFixed(0)} ¢</td><td class="n">±${sd.toFixed(0)} ¢</td><td class="${Math.abs(c)<=10?'tuok':'tuoff'}">${Math.abs(c)<=10?'In tune':c>0?'Sharp: lower it':'Flat: raise it'}</td></tr>`}).join('')+'</tbody>';
 draw(segs,L)}
function draw(segs,L){const cv=$('tuCv'),r=cv.getBoundingClientRect(),dpr=devicePixelRatio||1;cv.width=r.width*dpr;cv.height=r.height*dpr;const g=cv.getContext('2d'),w=cv.width,h=cv.height;g.clearRect(0,0,w,h);
 const css=getComputedStyle(document.body),ink=css.color,pad=34*dpr,y=c=>h/2-Math.max(-50,Math.min(50,c))/50*(h/2-18*dpr),n=L.frames.length||1,x=i=>pad+i/n*(w-pad-6*dpr);
 g.fillStyle='rgba(92,242,214,.16)';g.fillRect(pad,y(10),w-pad,y(-10)-y(10));
 g.strokeStyle=ink;g.globalAlpha=.25;g.lineWidth=dpr;for(const c of[-50,-25,0,25,50]){g.beginPath();g.moveTo(pad,y(c));g.lineTo(w,y(c));g.stroke()}g.globalAlpha=1;
 g.fillStyle=ink;g.font=`${11*dpr}px Inter,sans-serif`;g.textAlign='right';g.textBaseline='middle';for(const c of[-50,-25,0,25,50])g.fillText((c>0?'+':'')+c,pad-6*dpr,y(c));
 g.textAlign='center';g.textBaseline='bottom';
 for(const s of segs){const x0=x(s.b),x1=Math.max(x0+2*dpr,x(s.e)),col=Math.abs(s.c)<=10?'#13a07f':Math.abs(s.c)<=25?'#d89a14':'#d3123a';g.fillStyle=col;g.fillRect(x0,y(s.c)-3*dpr,x1-x0,6*dpr);
  if(x1-x0>22*dpr){g.fillStyle=ink;g.fillText(nm(s.n),(x0+x1)/2,y(s.c)-6*dpr)}}
 g.textAlign='left';g.textBaseline='top';g.fillStyle=ink;g.globalAlpha=.6;g.fillText('sharp',pad+4*dpr,4*dpr);g.textBaseline='bottom';g.fillText('flat',pad+4*dpr,h-2*dpr);g.globalAlpha=1}
new ResizeObserver(()=>{if(last&&!$('tuRes').hidden)report(last)}).observe($('tuFig'));

// ---- reference tones ----
let refOn=null;
function playRef(k,ms){if(refOn&&refOn.k===k&&refOn.d&&!ms.replay){refOn.d.stop();refOn=null;refs();return}if(refOn)refOn.d.stop();refOn={k,ms,d:M.drone(ms,{kind:ins().snd,vol:.13})};refs()}
function refs(){const I=ins(),f=fam();let items;
 if(f==='strings'){const o=I.open;items=o.map((m,i)=>[`s${i}`,[m],`${N.pc(m)} string`]).concat(o.slice(1).map((m,i)=>[`p${i}`,[o[i],m],`${N.pc(o[i])} + ${N.pc(m)}`]));
  $('tuRefP').textContent='Play each open string, then two at a time to tune the fifths pure (no beats). Tap again to stop.'}
 else{items=(I.tune||[69]).map((m,i)=>[`t${i}`,[m],`Concert ${N.name(m)}`+(I.tr?` (your ${N.name(N.written(N.get(f),m))})`:'')]).concat((I.tune||[]).includes(69)?[]:[['ta',[69],'Concert A4']]);
  $('tuRefP').textContent=f==='brass'?'Tune to the band\'s B♭ or the orchestra\'s A. Tap again to stop.':'Tune to the orchestra\'s A or the band\'s B♭. Tap again to stop.'}
 $('tuRefs').innerHTML=items.map(([k,ms,l])=>`<button type="button" class="pill ${refOn&&refOn.k===k?'on':''}" data-k="${k}" data-m="${ms.join(',')}">${esc(l)}</button>`).join('')}
$('tuRefs').onclick=e=>{const b=e.target.closest('[data-k]');if(b)playRef(b.dataset.k,b.dataset.m.split(',').map(Number))};

// ---- drone ----
let drone=null;
function droneUI(){const I=ins(),id=N.get(fam()),cur=$('tuDn').value;
 $('tuDn').innerHTML=Array.from({length:12},(_,p)=>{const w=((p-I.tr)%12+12)%12;return`<option value="${p}">${I.tr&&names==='w'?`${N.pc(p+48-I.tr).replace(/\d/,'')} (concert ${N.pc(p)})`:N.pc(p)}</option>`}).join('');
 $('tuDn').value=cur||String((I.open?I.open[0]:I.tune?I.tune[0]:60)%12);
 const lo=Math.floor(I.lo/12)-1,hi=Math.floor(I.hi/12)-1;$('tuDo').innerHTML=Array.from({length:hi-lo+1},(_,i)=>`<option value="${lo+i}">Octave ${lo+i}${i===0?' (low)':''}</option>`).join('');
 if(!$('tuDo').dataset.set)$('tuDo').value=String(Math.min(hi,lo+1));$('tuDs').innerHTML=`<option value="organ">Organ</option><option value="${I.snd}">${I.n}</option>`}
const droneNotes=()=>{const m=12*(+$('tuDo').value+1)+(+$('tuDn').value);return $('tuD5').checked?[m,m+7]:[m]};
$('tuDGo').onclick=()=>{if(drone){drone.stop();drone=null;$('tuDGo').textContent='Start the drone';$('tuDGo').classList.remove('on');return}
 drone=M.drone(droneNotes(),{kind:$('tuDs').value,vol:+$('tuDv').value/100*.25});$('tuDGo').textContent='Stop the drone';$('tuDGo').classList.add('on')};
for(const id of['tuDn','tuDo','tuD5'])$(id).onchange=()=>{$('tuDo').dataset.set=1;if(drone)drone.set(droneNotes())};
$('tuDs').onchange=()=>{if(drone){drone.stop();drone=M.drone(droneNotes(),{kind:$('tuDs').value,vol:+$('tuDv').value/100*.25})}};
$('tuDv').oninput=()=>{if(drone)drone.vol(+$('tuDv').value/100*.25)};
const LEAD={strings:'Tune your open strings, check your intonation against a drone, and see how in tune a recording of yourself really is.',brass:'Tune to the band\'s B♭ or the orchestra\'s A, practise against a drone, and see which notes run sharp or flat in a recording of yourself.',winds:'Tune to the orchestra\'s A, practise against a drone, and see which notes run sharp or flat in a recording of yourself.'};
function stopAll(){stopMic();if(drone){drone.stop();drone=null;$('tuDGo').textContent='Start the drone';$('tuDGo').classList.remove('on')}if(refOn){refOn.d.stop();refOn=null;refs()}}
addEventListener('rs-view',e=>{if(e.detail!=='tune'){stopAll();return}upd();$('tuA4').value=M.A4;$('tuNames').value=names;$('tuNamesF').hidden=!ins().tr&&fam()==='strings';
 $('tuLead').textContent=LEAD[fam()];refs();droneUI();show(null);$('tuHz').textContent='Use the microphone or analyse a recording'});
addEventListener('rs-inst',()=>{if(!$('v-tune').hidden){stopAll();$('tuNamesF').hidden=!ins().tr&&fam()==='strings'}});
}
