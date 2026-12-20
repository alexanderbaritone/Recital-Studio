/* Projection Lab. Wrapped in a function so the same code also runs in the downloadable copy (standalone=true),
   where the browser lets it use the microphone. */
function RS_LAB(standalone){
const $=id=>document.getElementById(id);
const N=2048,HOP=1024,LO=2000,HI=4000;
let takes=[],cur=-1,ctx=null,raf=0,count=0;

/* ---------- FFT ---------- */
const fft=(re,im)=>{const n=re.length;for(let i=1,j=0;i<n;i++){let b=n>>1;for(;j&b;b>>=1)j^=b;j^=b;if(i<j){[re[i],re[j]]=[re[j],re[i]];[im[i],im[j]]=[im[j],im[i]]}}
 for(let len=2;len<=n;len<<=1){const a=-2*Math.PI/len,wr=Math.cos(a),wi=Math.sin(a);for(let i=0;i<n;i+=len){let cr=1,ci=0;for(let k=0;k<len/2;k++){const p=i+k,q=p+len/2,tr=re[q]*cr-im[q]*ci,ti=re[q]*ci+im[q]*cr;re[q]=re[p]-tr;im[q]=im[p]-ti;re[p]+=tr;im[p]+=ti;const t=cr*wr-ci*wi;ci=cr*wi+ci*wr;cr=t}}}};
const hann=new Float64Array(N).map((_,i)=>.5-.5*Math.cos(2*Math.PI*i/(N-1)));
const db=v=>10*Math.log10(v+1e-12);

/* ---------- analysis ---------- */
function analyze(x,sr){
 const fr=[];for(let i=0;i+N<=x.length;i+=HOP){let s=0;for(let k=0;k<N;k++)s+=x[i+k]**2;fr.push({t:(i+N/2)/sr,ms:s/N})}
 let pk=0;for(const v of x)pk=Math.max(pk,Math.abs(v));
 const mx=Math.max(...fr.map(f=>f.ms),1e-12),thr=mx*10**(-30/10);
 const bin=f=>Math.round(f*N/sr),b0=bin(70),b1=bin(LO),b2=bin(HI),b3=Math.min(bin(8000),N/2-1);
 const sum=new Float64Array(N/2),re=new Float64Array(N),im=new Float64Array(N);let nv=0,eB=0,eT=0,eMs=0;const lv=[];
 for(let j=0;j<fr.length;j++){const f=fr[j];if(f.ms<thr){f.ring=null;continue}
  const o=j*HOP;for(let k=0;k<N;k++){re[k]=x[o+k]*hann[k];im[k]=0}fft(re,im);
  let lo=0,bd=0,tot=0;for(let k=b0;k<=b3;k++){const p=re[k]**2+im[k]**2;sum[k]+=p;tot+=p;if(k<b1)lo+=p;else if(k<=b2)bd+=p}
  f.ring=db(bd)-db(lo);eB+=bd;eT+=tot;eMs+=f.ms;nv++;lv.push(db(f.ms))}
 const spec=Array.from(sum,v=>nv?db(v/nv):-120);
 const sm=spec.map((_,k)=>{let s=0,c=0;for(let d=-2;d<=2;d++){const v=spec[k+d];if(v!==undefined){s+=10**(v/10);c++}}return db(s/c)});
 let pL=-1e9,pH=-1e9,fL=0,fH=0;for(let k=b0;k<=b2;k++){if(k<b1&&sm[k]>pL){pL=sm[k];fL=k*sr/N}if(k>=b1&&sm[k]>pH){pH=sm[k];fH=k*sr/N}}
 lv.sort((a,b)=>a-b);const q=p=>lv[Math.min(lv.length-1,Math.floor(p*lv.length))]??-120;
 return{fr,sr,len:x.length/sr,peak:20*Math.log10(pk+1e-9),avg:nv?db(eMs/nv):-120,range:nv?q(.95)-q(.1):0,pct:eT?100*eB/eT:0,spr:pH-pL,fH,fL,spec:sm}}

/* ---------- synthesized sample voices ---------- */
function synth(ring,seed){
 const sr=44100,dur=5.2,x=new Float32Array(Math.floor(sr*dur));let s=seed;const rnd=()=>(s=s*16807%2147483647)/2147483647-.5;
 const notes=[[392,0,1.2],[440,1.2,1],[493.9,2.2,1],[587.3,3.2,1.8]],ph=new Float64Array(40);
 const env=f=>1+3.2*Math.exp(-(((f-650)/220)**2))+2.2*Math.exp(-(((f-1100)/260)**2))+ring*Math.exp(-(((f-2900)/380)**2));
 for(let i=0;i<x.length;i++){const t=i/sr,n=notes.find(n=>t>=n[1]&&t<n[1]+n[2]);if(!n)continue;
  const lt=t-n[1],a=Math.min(1,lt/.12)*Math.min(1,(n[2]-lt)/.15)*(.55+.1*Math.sin(t*1.3)),f0=n[0]*(1+.012*Math.sin(2*Math.PI*5.6*t));let v=0;
  for(let h=1;h<40;h++){const f=h*f0;if(f>9000)break;ph[h]+=2*Math.PI*f/sr;v+=Math.sin(ph[h])*env(f)/h**1.15}
  x[i]=a*(v*.16+rnd()*.004)}
 return{x,sr}}

/* ---------- drawing ---------- */
const probe=document.createElement('span');document.body.append(probe);
const col=v=>{probe.style.color=`var(${v})`;return getComputedStyle(probe).color};
const prep=c=>{const r=c.getBoundingClientRect(),d=devicePixelRatio||1;c.width=Math.max(1,r.width*d);c.height=Math.max(1,r.height*d);const g=c.getContext('2d');g.setTransform(d,0,0,d,0,0);return[g,r.width,r.height]};

function drawWave(){const c=$('wc'),[g,W,H]=prep(c),t=takes[cur];g.clearRect(0,0,W,H);if(!t||$('live').classList.contains('show'))return;
 const a=t.a,x=t.x,top=10,strip=16,ax=20,h=H-top-strip-ax-14,mid=top+h/2,per=x.length/W;
 g.fillStyle='#fbeff2';for(let px=0;px<W;px++){let mn=0,mx=0;const s=Math.floor(px*per),e=Math.min(x.length,Math.floor((px+1)*per));for(let i=s;i<e;i++){const v=x[i];if(v<mn)mn=v;if(v>mx)mx=v}g.fillRect(px,mid-mx*h/2,1,Math.max(1,(mx-mn)*h/2))}
 g.fillStyle='#ffffff30';g.fillRect(0,mid,W,1);
 const sy=top+h+8;g.fillStyle='#ffffff14';g.fillRect(0,sy,W,strip);
 for(const f of a.fr){if(f.ring==null)continue;const k=Math.max(0,Math.min(1,(f.ring+40)/30));g.fillStyle=`rgba(92,242,214,${.12+.88*k})`;g.fillRect(f.t/a.len*W-HOP/a.sr/a.len*W/2,sy,Math.max(1,HOP/a.sr/a.len*W+.5),strip)}
 g.fillStyle='#e9c9d2';g.font='13px Inter,sans-serif';g.textBaseline='top';const step=a.len>40?10:a.len>16?5:a.len>6?2:1;
 for(let s=0;s<=a.len;s+=step){const px=s/a.len*W;if(px>W-30)break;g.fillText(s+' s',px+3,H-ax+2);g.fillRect(px,H-ax-2,1,4)}
 const pos=playPos();if(pos!=null){g.fillStyle='#5cf2d6';g.fillRect(pos/a.len*W-1,top,2,h+strip+8)}}

function drawSpec(){const c=$('sc'),[g,W,H]=prep(c),t=takes[cur];g.clearRect(0,0,W,H);if(!t)return;
 const a=t.a,ink=col('--ink'),mute=col('--mute'),line=col('--line'),ring=col('--ring'),L=44,R=14,T=16,B=30,f0=80,f1=8000,y0=-60;
 const X=f=>L+(Math.log(f/f0)/Math.log(f1/f0))*(W-L-R),mxv=Math.max(...a.spec.slice(Math.round(70*N/a.sr),Math.round(8000*N/a.sr))),Y=v=>T+(Math.max(y0,Math.min(0,v-mxv))/y0)*(H-T-B);
 g.fillStyle=ring;g.globalAlpha=.13;g.fillRect(X(LO),T,X(HI)-X(LO),H-T-B);g.globalAlpha=1;
 g.font='13px Inter,sans-serif';g.fillStyle=mute;g.strokeStyle=line;g.lineWidth=1;
 for(const v of[0,-20,-40,-60]){const y=Y(v+mxv);g.beginPath();g.moveTo(L,y);g.lineTo(W-R,y);g.stroke();g.textAlign='right';g.textBaseline='middle';g.fillText(v+' dB',L-6,y)}
 const fx=W<520?[100,1000,3000,8000]:[100,200,500,1000,2000,3000,5000,8000];g.textAlign='center';g.textBaseline='top';
 for(const f of fx)g.fillText(f>=1000?f/1000+'k':f,X(f),H-B+8);
 g.beginPath();let first=true;for(let k=1;k<a.spec.length;k++){const f=k*a.sr/N;if(f<f0||f>f1)continue;const px=X(f),py=Y(a.spec[k]);first?g.moveTo(px,py):g.lineTo(px,py);first=false}
 g.strokeStyle=ink;g.lineWidth=1.6;g.stroke();g.lineTo(X(f1),H-B);g.lineTo(X(f0),H-B);g.closePath();g.fillStyle=ink;g.globalAlpha=.08;g.fill();g.globalAlpha=1;
 g.setLineDash([5,4]);g.strokeStyle=ring;g.lineWidth=1.5;g.beginPath();g.moveTo(X(3000),T);g.lineTo(X(3000),H-B);g.stroke();g.setLineDash([]);
 const k=Math.round(a.fH*N/a.sr),px=X(a.fH),py=Y(a.spec[k]);g.fillStyle=ring;g.beginPath();g.arc(px,py,5,0,7);g.fill();
 g.font='600 14px Inter,sans-serif';g.textBaseline='bottom';g.textAlign=px>W-110?'right':'left';g.lineWidth=4;g.strokeStyle=col('--panel');const lab=`Ring peak ${Math.round(a.fH)} Hz`;g.strokeText(lab,px+(px>W-110?-8:8),py-6);g.fillText(lab,px+(px>W-110?-8:8),py-6)}

const fmt=(v,u,d=1)=>(v<=-119?'–':v.toFixed(d).replace('-','−')+u);
const zone=s=>s>-20?['Ringing','Strong energy near 3 kHz. This is the core of a projecting classical sound.']:s>-30?['Some ring','There is a 3 kHz peak, but the lower partials dominate. Try a brighter, more forward [i]-shaped resonance without pressing.']:['Little ring','Most of the energy sits below 2 kHz. The sound may be warm but will struggle to carry over a piano or orchestra.'];
function render(){const t=takes[cur];
 if(t){const a=t.a;$('takeName').textContent=`${t.name} · ${a.len.toFixed(1)} s`;$('fPk').textContent=fmt(a.peak,' dB');$('fAv').textContent=fmt(a.avg,' dB');$('fDr').textContent=a.range.toFixed(0)+' dB';$('fRg').textContent=a.pct.toFixed(1)+'%';$('fPf').textContent=Math.round(a.fH)+' Hz';
  const [v,txt]=zone(a.spr);$('vd').textContent=v;$('vdT').textContent=txt+(a.peak>-1?' Your peaks touch 0 dB, so the recording clipped; step back from the mic.':'');$('gSpr').textContent=fmt(a.spr,' dB');$('gPf').textContent=Math.round(a.fH)+' Hz';$('gLo').textContent=Math.round(a.fL)+' Hz';
  $('pin').style.left=Math.max(0,Math.min(100,(a.spr+40)/40*100))+'%';$('spT').textContent=`Ring peak at ${Math.round(a.fH)} Hz, ${Math.abs(a.spr).toFixed(0)} dB below your strongest low peak`}
 $('tb').innerHTML=takes.length?takes.map((t,i)=>{const a=t.a;return`<tr data-i="${i}" class="${i===cur?'cur':''}"><td><input aria-label="Take name" value="${t.name.replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')}"></td><td class="n">${a.len.toFixed(1)} s</td><td class="n">${fmt(a.avg,' dB')}</td><td class="n">${fmt(a.peak,' dB')}</td><td class="n">${a.pct.toFixed(1)}%</td><td class="n">${fmt(a.spr,' dB')}</td><td class="n hide-s">${Math.round(a.fH)} Hz</td><td><button type="button" data-del="${i}" aria-label="Delete take">Delete</button></td></tr>`}).join(''):'<tr><td colspan="8" class="empty">No takes yet. Record or upload one.</td></tr>';
 for(const id of['play','pBack','pSave'])$(id).disabled=!t;$('pSave').hidden=!t||!t.blob;ptime();drawWave();drawSpec()}

function addTake(x,sr,name){takes.push({name:name||`Take ${++count}`,x,a:analyze(x,sr)});stop();cur=takes.length-1;render()}

/* ---------- playback: a real audio element, so it also plays on iPhones with the silent switch on ---------- */
const ac=()=>ctx||(ctx=new (window.AudioContext||window.webkitAudioContext)());
const au=new Audio();au.preload='auto';au.addEventListener('timeupdate',()=>window.RS&&RS.ping&&RS.ping());
const wav=(x,sr)=>{const n=x.length,b=new ArrayBuffer(44+n*2),v=new DataView(b),w=(o,s)=>{for(let i=0;i<s.length;i++)v.setUint8(o+i,s.charCodeAt(i))};
 w(0,'RIFF');v.setUint32(4,36+n*2,true);w(8,'WAVE');w(12,'fmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,sr,true);v.setUint32(28,sr*2,true);v.setUint16(32,2,true);v.setUint16(34,16,true);w(36,'data');v.setUint32(40,n*2,true);
 for(let i=0;i<n;i++)v.setInt16(44+i*2,Math.max(-1,Math.min(1,x[i]))*32767,true);return new Blob([b],{type:'audio/wav'})};
const urlOf=t=>t.url||(t.url=URL.createObjectURL(t.blob||(t.wav||(t.wav=wav(t.x,t.a.sr)))));
let loaded=-1;
function load(){const t=takes[cur];if(!t)return false;if(loaded!==cur){au.src=urlOf(t);loaded=cur;au.playbackRate=+$('pRate').value}return true}
const playing=()=>!au.paused&&!au.ended;
function playPos(){return loaded===cur&&(playing()||au.currentTime>0)?au.currentTime:null}
const mmss=s=>{s=Math.max(0,s||0);return Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0')};
function ptime(){const t=takes[cur];$('pTime').textContent=t?`${mmss(playPos()||0)} / ${mmss(t.a.len)}`:'0:00 / 0:00'}
function stop(){au.pause();if(loaded>=0)try{au.currentTime=0}catch(e){}cancelAnimationFrame(raf);btn();ptime();drawWave()}
function btn(){$('play').textContent=playing()?'Pause':'Play';$('play').classList.toggle('on',playing())}
const tick=()=>{ptime();drawWave();if(playing())raf=requestAnimationFrame(tick)};
async function play(from){if(!load())return;if(from!=null)au.currentTime=from;au.loop=$('pLoop').checked;
 try{await au.play()}catch(e){note('This recording could not be played here. Try downloading it, or upload it as MP3 or WAV.');return}
 cancelAnimationFrame(raf);tick()}
au.onplay=au.onpause=()=>{btn();tick()};au.onended=()=>{btn();ptime();drawWave()};
au.onerror=()=>{if(loaded>=0)note('Your browser cannot play this file format. The analysis above is still correct; for playback, save the take as MP3 or WAV.')};
$('play').onclick=()=>{if(playing())au.pause();else play(au.ended?0:null)};
$('pBack').onclick=()=>{if(!load())return;au.currentTime=Math.max(0,au.currentTime-5);ptime();drawWave()};
$('pRate').onchange=()=>{au.playbackRate=+$('pRate').value};
$('pLoop').onchange=()=>{au.loop=$('pLoop').checked};
$('wave').onclick=e=>{if(!takes[cur]||mr)return;const r=$('wave').getBoundingClientRect();play(Math.max(0,(e.clientX-r.left)/r.width*takes[cur].a.len))};
$('pSave').onclick=async()=>{const t=takes[cur];if(!t||!t.blob)return;const ext=(t.blob.type.match(/(webm|ogg|wav|mpeg|mp4|aac|x-m4a|flac)/)||[])[1],name=t.name+'.'+({mpeg:'mp3',mp4:'m4a','x-m4a':'m4a'}[ext]||ext||'audio');
 const dl=!standalone&&window.claude&&window.claude.use?await window.claude.use('downloads').catch(()=>null):null;
 if(dl){try{await dl.save({filename:name,data:t.blob})}catch(e){if(e&&e.code!=='declined')note('The take could not be saved here.')}}
 else{const a=document.createElement('a');a.href=urlOf(t);a.download=name;document.body.append(a);a.click();a.remove()}};

/* ---------- saved takes: kept in this browser between visits ---------- */
const DB=(()=>{let p=null;const open=()=>p||(p=new Promise((ok,no)=>{try{const r=indexedDB.open('rs-lab',1);r.onupgradeneeded=()=>r.result.createObjectStore('takes',{keyPath:'id'});r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)}catch(e){no(e)}}));
 const tx=async(mode,fn)=>{const d=await open();return new Promise((ok,no)=>{const t=d.transaction('takes',mode),st=t.objectStore('takes'),r=fn(st);t.oncomplete=()=>ok(r&&r.result);t.onerror=()=>no(t.error)})};
 return{put:o=>tx('readwrite',s=>s.put(o)).catch(()=>{}),del:id=>tx('readwrite',s=>s.delete(id)).catch(()=>{}),all:()=>tx('readonly',s=>s.getAll()).catch(()=>[])}})();
const persist=t=>{if(t.id&&t.blob)DB.put({id:t.id,name:t.name,blob:t.blob,at:t.at})};

/* ---------- decode a file or blob ---------- */
async function decodeBlob(blob){const buf=await blob.arrayBuffer(),b=await ac().decodeAudioData(buf);const x=new Float32Array(b.length);for(let c=0;c<b.numberOfChannels;c++){const d=b.getChannelData(c);for(let i=0;i<x.length;i++)x[i]+=d[i]/b.numberOfChannels}return{x,sr:b.sampleRate}}
async function addBlob(blob,name,{id,at,save=true}={}){
 try{const {x,sr}=await decodeBlob(blob);const t={id:id||Date.now()+'-'+Math.random().toString(36).slice(2,7),at:at||Date.now(),name:name||`Take ${++count}`,x,blob,a:analyze(x,sr)};
  if(/^video\//.test(blob.type||'')||/\.(mp4|mov|m4v)$/i.test(blob.name||'')){t.blob=wav(x,sr)}
  takes.push(t);if(save)persist(t);return t}
 catch(e){note(`“${name||'That recording'}” could not be read. Try WAV, MP3, M4A or an MP4 video with sound.`);return null}}
async function addFiles(files){note('');stop();let last=null;for(const f of files){const t=await addBlob(f,f.name.replace(/\.[^.]+$/,''));if(t)last=t}if(last){cur=takes.indexOf(last);render()}}
$('file').onchange=async e=>{await addFiles([...e.target.files]);e.target.value=''};
$('cap').onchange=async e=>{await addFiles([...e.target.files]);e.target.value=''};
const note=m=>{$('note').textContent=m;$('note').classList.toggle('show',!!m)};
// drop audio files onto the waveform
$('wave').addEventListener('dragover',e=>{e.preventDefault()});$('wave').addEventListener('drop',e=>{e.preventDefault();const f=[...e.dataTransfer.files].filter(f=>/^audio|video\//.test(f.type)||/\.(wav|mp3|m4a|aac|ogg|webm|flac)$/i.test(f.name));if(f.length){if(!standalone&&$('labVin')&&$('labVin').classList.contains('vin'))$('labVin').dispatchEvent(Object.assign(new Event('rs-add'),{files:f}));else addFiles(f)}});

/* ---------- recording ---------- */
let mr=null,stream=null,an=null,t0=0,lraf=0;
const blocked=()=>{try{return document.featurePolicy&&!document.featurePolicy.allowsFeature('microphone')}catch(e){return false}};
function help(show){$('micHelp').hidden=!show}
async function startRec(){note('');stop();
 if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia||!window.MediaRecorder){help(true);return}
 try{stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false}})}
 catch(e){help(true);if(standalone)note(e&&e.name==='NotAllowedError'?'The browser was not allowed to use the microphone. Allow it in the address bar (or the browser\'s site settings) and press Record again.':'No microphone was found.');
  $('micHelp').scrollIntoView({behavior:'smooth',block:'nearest'});return}
 help(false);const c=ac();c.resume();const s=c.createMediaStreamSource(stream);an=c.createAnalyser();an.fftSize=4096;an.smoothingTimeConstant=.6;s.connect(an);
 const chunks=[];mr=new MediaRecorder(stream);mr.ondataavailable=e=>chunks.push(e.data);
 mr.onstop=async()=>{stream.getTracks().forEach(t=>t.stop());cancelAnimationFrame(lraf);$('live').classList.remove('show');mr=null;const b=new Blob(chunks,{type:chunks[0]?.type||'audio/webm'});const t=await addBlob(b);if(t){cur=takes.indexOf(t);render()}};
 mr.start();t0=performance.now();$('rec').classList.add('on');$('live').classList.add('show');drawWave();
 const td=new Float32Array(an.fftSize),fd=new Float32Array(an.frequencyBinCount),hz=c.sampleRate/an.fftSize;
 const loop=()=>{an.getFloatTimeDomainData(td);let s=0;for(const v of td)s+=v*v;const l=db(s/td.length);an.getFloatFrequencyData(fd);let lo=0,bd=0;
  for(let k=Math.round(70/hz);k<Math.round(HI/hz);k++){const p=10**(fd[k]/10);k<LO/hz?lo+=p:bd+=p}const r=db(bd)-db(lo);
  $('lvB').style.width=Math.max(0,(l+60)/60*100)+'%';$('lvV').textContent=fmt(l,' dB',0);$('rgB').style.width=l>-50?Math.max(0,Math.min(100,(r+35)/30*100))+'%':'0%';$('rgV').textContent=l>-50?fmt(r,' dB',0):'–';
  $('recT').textContent='Stop '+((performance.now()-t0)/1000).toFixed(1)+' s';lraf=requestAnimationFrame(loop)};loop()}
$('rec').onclick=()=>{try{ac().resume()}catch(e){}if(mr){mr.stop();$('rec').classList.remove('on');$('recT').textContent='Record'}else startRec()};
$('micHide').onclick=()=>help(false);
// uploads and recordings go through a preview first, then "Analyze recording" or "Analyze video" turns the sound into a take
if(standalone||!(window.RS&&RS.videoIn)){$('filmB').hidden=true;$('labVinB')&&$('labVinB').remove()}
else{const vb=$('labVinB');vb.hidden=false;
 const vw=RS.videoIn($('labVin'),{key:'lab',audio:true,keep:6,facing:'user',useLabel:k=>k==='audio'?'Analyze recording':'Analyze video',
  hint:'Sing a phrase or two at full voice. With a phone, hold it at arm\'s length or further and turn off any voice or noise "enhancement" in the recorder app.',
  onUse:async(f,item)=>{note('Analyzing…');const t=await addBlob(f,item.name);if(t){cur=takes.indexOf(t);render();note(`“${t.name}” is analyzed: the results are below the waveform.${item.kind==='video'?' The video stays further down to watch alongside it.':''}`);$('wave').scrollIntoView({behavior:'smooth',block:'center'})}}});
 // the header buttons open the same preview
 const fl=$('file').closest('label');fl.firstChild.textContent='Upload a recording or video';
 $('file').onchange=e=>{const fs=[...e.target.files];e.target.value='';fs.forEach(f=>vw.add(f))};
 $('cap').onchange=e=>{const f=e.target.files[0];e.target.value='';if(f)vw.add(new File([f],'Recording '+new Date().toLocaleString(undefined,{day:'numeric',month:'short',hour:'numeric',minute:'2-digit'})+((f.name.match(/\.\w+$/)||[''])[0]),{type:f.type}))};
 $('capL').firstChild.textContent='Take a recording';
 const fb=$('filmB');fb.textContent='Take a video';fb.removeAttribute('aria-expanded');fb.hidden=!matchMedia('(pointer:coarse)').matches;fb.onclick=()=>vw.pick('cap');
 $('labVinX').remove()}
// the phone's own recorder opens from a file input with "capture"; only offer it on touch screens
if(matchMedia('(pointer:coarse)').matches)$('capL').hidden=false;else $('capItem').hidden=true;

/* ---------- a copy of the lab to run in the browser, where the microphone works ---------- */
if(standalone){$('dlItem').hidden=true;$('micLead').textContent='If recording doesn\'t start, you can still record with another app and upload the file:'}
else $('labDl').onclick=async()=>{const css=[...document.querySelectorAll('style')].map(s=>s.textContent).join('\n'),fonts=[...document.querySelectorAll('link[rel=stylesheet],link[rel=preconnect]')].map(l=>l.outerHTML).join('');
 const page=`<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Projection Lab · Recital Studio</title>${fonts}<style>${css}</style></head><body>
<header class="hdr"><div class="wrap"><span class="brand" style="display:block;padding:14px 0">Recital Studio · Projection Lab</span></div></header>
${CLEAN}
<script>(${RS_LAB.toString().replace(/<\/(script)/gi,'<\\/$1')})(true)<\/script></body></html>`;
 const blob=new Blob([page],{type:'text/html'}),name='Projection Lab.html',dl=window.claude&&window.claude.use?await window.claude.use('downloads').catch(()=>null):null;
 if(dl){try{await dl.save({filename:name,data:blob});note('Saved. Open “Projection Lab.html” from your downloads in Chrome, Edge, Firefox or Safari, press Record and allow the microphone.')}catch(e){if(e&&e.code!=='declined')note('The file could not be saved here. Open Recital Studio in a web browser and try again.')}}
 else{const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.append(a);a.click();a.remove()}};

/* ---------- table ---------- */
$('tb').onclick=e=>{const d=e.target.closest('[data-del]');if(d){stop();const [t]=takes.splice(+d.dataset.del,1);if(t.id)DB.del(t.id);if(t.url)URL.revokeObjectURL(t.url);loaded=-1;cur=Math.min(cur,takes.length-1);render();return}
 const r=e.target.closest('tr[data-i]');if(r&&e.target.tagName!=='INPUT'&&+r.dataset.i!==cur){stop();cur=+r.dataset.i;render()}};
$('tb').onchange=e=>{const r=e.target.closest('tr[data-i]');if(r&&e.target.tagName==='INPUT'){const t=takes[+r.dataset.i];t.name=e.target.value.trim()||'Untitled';persist(t);render()}};

/* ---------- boot ---------- */
const ro=new ResizeObserver(()=>{drawWave();drawSpec()});ro.observe($('wave'));ro.observe($('sc'));
const mo=new MutationObserver(()=>drawSpec());mo.observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
matchMedia('(prefers-color-scheme: dark)').addEventListener('change',drawSpec);
const dark=synth(.15,7),bright=synth(4.2,11);
takes.push({name:'Sample: darker [a]',x:dark.x,a:analyze(dark.x,dark.sr)},{name:'Sample: ringing [a]',x:bright.x,a:analyze(bright.x,bright.sr)});cur=1;render();
if(blocked())help(true);
// takes saved on earlier visits
DB.all().then(async rows=>{rows=(rows||[]).sort((a,b)=>a.at-b.at);let any=null;for(const r of rows){const t=await addBlob(r.blob,r.name,{id:r.id,at:r.at,save:false});if(t)any=t}
 count=takes.filter(t=>/^Take \d+$/.test(t.name)).reduce((m,t)=>Math.max(m,+t.name.slice(5)),0);if(any){cur=takes.indexOf(any);note('');render()}});
addEventListener('rs-view',e=>{if(e.detail!=='lab'&&playing())au.pause()});
document.fonts?.ready.then(()=>{drawWave();drawSpec()});
}
// a clean copy of the lab's markup, taken before anything changes it, for the downloadable copy
const CLEAN=document.getElementById('v-lab').outerHTML;
RS_LAB(false);
