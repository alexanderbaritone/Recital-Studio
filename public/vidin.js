{
/* Video input: upload a video, or take one (the phone's camera, or the computer's camera where the page may use it),
   then preview it with playback controls before using it. Recent videos are kept in this browser.
   RS.videoIn(host,{key,use,useLabel,facing,hint,onUse(file)}) */
const esc=RS.esc;
const DB=(()=>{let p=null;const open=()=>p||(p=new Promise((ok,no)=>{try{const r=indexedDB.open('rs-videos',1);r.onupgradeneeded=()=>r.result.createObjectStore('vids',{keyPath:'id'});r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)}catch(e){no(e)}}));
 const tx=async(mode,fn)=>{const d=await open();return new Promise((ok,no)=>{const t=d.transaction('vids',mode),r=fn(t.objectStore('vids'));t.oncomplete=()=>ok(r&&r.result);t.onerror=()=>no(t.error)})};
 return{put:o=>tx('readwrite',s=>s.put(o)),del:id=>tx('readwrite',s=>s.delete(id)).catch(()=>{}),all:()=>tx('readonly',s=>s.getAll()).catch(()=>[])}})();
const KEEP=3,MAXSAVE=400*1024*1024;
const touch=matchMedia('(pointer:coarse)').matches;
const camBlocked=()=>{try{return!!(document.featurePolicy&&!document.featurePolicy.allowsFeature('camera'))}catch(e){return false}};
const mmss=s=>!isFinite(s)?'–':`${Math.floor(s/60)}:${String(Math.floor(s%60)).padStart(2,'0')}`;
const size=b=>b>=1048576?(b/1048576).toFixed(b>=1e8?0:1)+' MB':Math.max(1,Math.round(b/1024))+' KB';
const isVideo=f=>f&&(/^video\//.test(f.type)||(!f.type&&/\.(mp4|mov|m4v|webm|ogv|mkv|3gp)$/i.test(f.name||'')));
const isAudio=f=>f&&(/^audio\//.test(f.type)||(!f.type&&/\.(wav|mp3|m4a|aac|ogg|oga|opus|flac|aif|aiff)$/i.test(f.name||'')));
const micBlocked=()=>{try{return!!(document.featurePolicy&&!document.featurePolicy.allowsFeature('microphone'))}catch(e){return false}};
const stamp=()=>new Date().toLocaleString(undefined,{day:'numeric',month:'short',hour:'numeric',minute:'2-digit'});

RS.videoIn=(host,o)=>{
 const opt={key:'video',useLabel:'Use this video',facing:'user',hint:'',audio:false,keep:KEEP,...o};const A=opt.audio;
 const useLabel=k=>typeof opt.useLabel==='function'?opt.useLabel(k):opt.useLabel;
 const id=s=>`${opt.key}-${s}`;
 host.classList.add('vin');
 host.innerHTML=`
 <div class="vinpick" data-drop>
  <div class="row vinbtns">
   <label class="pill acc vinup">${A?'Upload a recording or video':'Upload a video'}<input type="file" accept="${A?'audio/*,video/*,.wav,.mp3,.m4a,.aac,.ogg,.flac,.mp4,.mov,.m4v,.webm':'video/*,.mp4,.mov,.m4v,.webm'}" data-up ${A?'multiple':''}></label>
   <label class="pill vincap" ${touch&&A?'':'hidden'}>Take a recording<input type="file" accept="audio/*" capture data-acap></label>
   <label class="pill vincap" ${touch?'':'hidden'}>Take a video<input type="file" accept="video/*" capture="${opt.facing}" data-cap></label>
   <button type="button" class="pill" data-mic ${!A||touch||micBlocked()?'hidden':''}>Record with the microphone</button>
   <button type="button" class="pill" data-cam ${touch||camBlocked()?'hidden':''}>Record with the camera</button>
   <span class="small vindrop">${touch?'':A?'or drop a file here':'or drop a video file here'}</span>
  </div>
  ${opt.hint?`<p class="small vinhint">${opt.hint}</p>`:''}
  ${!touch&&(camBlocked()||(A&&micBlocked()))?`<p class="small vinhint">${A?'This page can\'t use your computer\'s microphone or camera here, so record with another app (Voice Memos, Voice Recorder, Camera, Photo Booth or QuickTime), then upload the file. On a phone or tablet, <b>Take a recording</b> and <b>Take a video</b> open the phone\'s recorder and camera.':'To film yourself on a computer, record with its camera app (Camera on Windows, Photo Booth or QuickTime on a Mac), then upload the video here. On a phone or tablet, <b>Take a video</b> opens the camera.'}</p>`:''}
 </div>
 <p class="vinnote" role="status" data-note></p>
 <div class="vinlive" data-live hidden>
  <div class="vinscreen" data-lscr><video muted playsinline data-lv></video><span class="vinrec" data-rt hidden>● 0:00</span></div>
  <div class="row"><button type="button" class="pill acc" data-rec>● Start recording</button><button type="button" class="pill" data-close>Close the camera</button></div>
 </div>
 <div class="vinprev" data-prev hidden>
  <div class="vinscreen" data-vscr><video controls playsinline preload="metadata" data-pv></video></div>
  <div class="vinaud" data-ascr hidden><span aria-hidden="true">♪</span><audio controls preload="metadata" data-pa></audio></div>
  <div class="vinmeta"><div><b data-name></b><small data-info></small></div>
   <label class="field inl"><span>Speed</span><select data-rate><option value="1">Normal</option><option value="0.5">Half speed</option><option value="0.25">Quarter speed</option></select></label></div>
  <div class="row vinact"><button type="button" class="pill acc" data-use>${esc(useLabel('video'))}</button><button type="button" class="pill" data-save>Save a copy</button><button type="button" class="pill" data-rm>Remove</button></div>
 </div>
 <div class="vinrecent" data-recent hidden><h4>${A?'Recent recordings and videos':'Recent videos'}</h4><ul data-list></ul></div>`;
 const q=s=>host.querySelector(s),pvV=q('[data-pv]'),pa=q('[data-pa]'),lv=q('[data-lv]');let pv=pvV;
 let cur=null,url='',recent=[],stream=null,mr=null,t0=0,tick=0;
 const note=m=>{q('[data-note]').textContent=m||''};

 async function show(item,{fresh=false}={}){note('');closeCam();cur=item;if(url)URL.revokeObjectURL(url);url=URL.createObjectURL(item.blob);
  pvV.pause();pa.pause();setKind(item.kind||(isAudio(item.blob)?'audio':'video'));
  pv.src=url;pv.playbackRate=+q('[data-rate]').value;q('[data-prev]').hidden=false;q('[data-name]').textContent=item.name;
  q('[data-info]').textContent=size(item.blob.size)+(item.live?' · recorded just now':'');
  pv.onloadedmetadata=()=>{if(pv===pvV&&!pv.videoWidth&&A){setKind('audio');pa.src=url;return}
   const d=isFinite(pv.duration)?pv.duration:item.dur;item.dur=d;q('[data-info]').textContent=[mmss(d),pv.videoWidth?`${pv.videoWidth}×${pv.videoHeight}`:'',size(item.blob.size)].filter(Boolean).join(' · ');pv.playbackRate=+q('[data-rate]').value;
   if(fresh){fresh=false;(item.kind==='video'?poster(item):Promise.resolve()).then(()=>keep(item))}if(pv===pvV&&!pv.videoWidth&&!A)note('This file has sound but no picture.')};
  pv.onerror=()=>{note(item.kind==='audio'?'This browser can\'t play this recording, but it may still be analysed. Try it, or save it as MP3, M4A or WAV.':'This browser can\'t show this video. Videos from an iPhone in HEVC (High Efficiency) often need Safari, or set the iPhone to Settings › Camera › Formats › Most Compatible. You can still try it.');if(fresh){fresh=false;keep(item)}};
  q('[data-prev]').scrollIntoView({behavior:'smooth',block:'nearest'});draw()}
 function setKind(k){if(cur)cur.kind=k;pv=k==='audio'?pa:pvV;q('[data-vscr]').hidden=k==='audio';q('[data-ascr]').hidden=k!=='audio';if(k==='audio'){pvV.removeAttribute('src');pvV.load()}else{pa.removeAttribute('src');pa.load()}
  q('[data-use]').textContent=useLabel(k);q('[data-prev]').setAttribute('aria-label',k==='audio'?'Recording preview':'Video preview')}
 // a still frame for the recent list
 function poster(item){return new Promise(ok=>{const v=document.createElement('video');v.muted=true;v.playsInline=true;v.preload='auto';const u=URL.createObjectURL(item.blob);v.src=u;
  const done=()=>{URL.revokeObjectURL(u);ok()};const to=setTimeout(done,4000);
  v.onloadeddata=()=>{v.currentTime=Math.min(1,(v.duration||2)/3)};
  v.onseeked=()=>{try{const c=document.createElement('canvas'),w=160;c.width=w;c.height=Math.round(w*v.videoHeight/v.videoWidth)||90;c.getContext('2d').drawImage(v,0,0,c.width,c.height);item.poster=c.toDataURL('image/jpeg',.7)}catch(e){}clearTimeout(to);done()};
  v.onerror=()=>{clearTimeout(to);done()}})}
 async function keep(item){if(item.blob.size>MAXSAVE){draw();return}
  recent=[item,...recent.filter(r=>r.id!==item.id)];const drop=recent.slice(KEEP);recent=recent.slice(0,opt.keep);
  try{await DB.put({id:item.id,key:opt.key,name:item.name,blob:item.blob,at:item.at,dur:item.dur,poster:item.poster||'',kind:item.kind})}catch(e){}
  for(const d of drop)DB.del(d.id);draw()}
 function draw(){const box=q('[data-recent]'),others=recent;box.hidden=!others.length;
  q('[data-list]').innerHTML=others.map(r=>`<li><button type="button" class="vinitem${cur&&cur.id===r.id?' on':''}" data-open="${esc(r.id)}" ${cur&&cur.id===r.id?'aria-current="true"':''}>${r.poster?`<img src="${r.poster}" alt="">`:`<span class="vinph" aria-hidden="true">${r.kind==='audio'?'♪':'▶'}</span>`}<span><b>${esc(r.name)}</b><small>${A?(r.kind==='audio'?'Recording · ':'Video · '):''}${r.dur&&isFinite(r.dur)?mmss(r.dur)+' · ':''}${esc(new Date(r.at).toLocaleDateString(undefined,{day:'numeric',month:'short'}))}</small></span></button></li>`).join('')}
 function addFile(f,name){if(!f)return;const v=isVideo(f),a=A&&isAudio(f);if(!v&&!a){note(A?'That file isn\'t a recording or a video. Choose an audio file (MP3, M4A, WAV…) or a video (MP4, MOV, WebM).':'That file isn\'t a video. Choose an MP4, MOV or WebM video.');return}
  show({id:Date.now().toString(36)+Math.random().toString(36).slice(2,6),name:name||(f.name||'Video').replace(/\.[^.]+$/,''),blob:f,at:Date.now(),kind:v?'video':'audio'},{fresh:true})}
 q('[data-up]').onchange=e=>{const fs=[...e.target.files];e.target.value='';fs.forEach(f=>addFile(f))};
 q('[data-acap]').onchange=e=>{const f=e.target.files[0];e.target.value='';if(f)addFile(f,'Recording '+stamp())};
 q('[data-cap]').onchange=e=>{const f=e.target.files[0];e.target.value='';if(f)addFile(f,'Video '+stamp())};
 const dz=q('[data-drop]');dz.addEventListener('dragover',e=>{e.preventDefault();dz.classList.add('over')});dz.addEventListener('dragleave',()=>dz.classList.remove('over'));
 dz.addEventListener('drop',e=>{e.preventDefault();dz.classList.remove('over');const fs=[...e.dataTransfer.files],ok=fs.filter(f=>isVideo(f)||(A&&isAudio(f)));(ok.length?ok:fs.slice(0,1)).forEach(f=>addFile(f))});
 q('[data-rate]').onchange=()=>{pv.playbackRate=+q('[data-rate]').value};

 // recording with the computer's camera, where the page is allowed to use it
 let liveKind='video';
 const openLive=async kind=>{note('');closeCam();liveKind=kind;if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder){note('This browser can\'t record here. Record with another app and upload the file.');return}
  const what=kind==='audio'?'microphone':'camera';
  try{stream=kind==='audio'?await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false}}):await navigator.mediaDevices.getUserMedia({video:{facingMode:opt.facing,width:{ideal:1280}},audio:A?{echoCancellation:false,noiseSuppression:false,autoGainControl:false}:true}).catch(()=>navigator.mediaDevices.getUserMedia({video:{facingMode:opt.facing}}))}
  catch(e){note(e&&e.name==='NotAllowedError'?`The ${what} wasn't allowed. Allow it in the browser's address bar, or record with another app and upload the file.`:`No ${what} was found. Record with another device and upload the file.`);return}
  q('[data-lscr]').classList.toggle('aud',kind==='audio');q('[data-rt]').hidden=kind!=='audio';q('[data-rt]').textContent=kind==='audio'?'Microphone ready':'● 0:00';
  lv.srcObject=kind==='audio'?null:stream;lv.classList.toggle('mir',opt.facing==='user');q('[data-live]').hidden=false;q('[data-prev]').hidden=true;await lv.play().catch(()=>{});q('[data-live]').scrollIntoView({behavior:'smooth',block:'nearest'})};
 q('[data-cam]').onclick=()=>openLive('video');q('[data-mic]').onclick=()=>openLive('audio');
 q('[data-rec]').onclick=()=>{if(mr){mr.stop();return}const chunks=[];
  const type=(liveKind==='audio'?['audio/mp4','audio/webm;codecs=opus','audio/webm']:['video/mp4','video/webm;codecs=vp9,opus','video/webm']).find(t=>MediaRecorder.isTypeSupported&&MediaRecorder.isTypeSupported(t))||'';
  mr=new MediaRecorder(stream,type?{mimeType:type}:{});mr.ondataavailable=e=>e.data.size&&chunks.push(e.data);
  mr.onstop=()=>{clearInterval(tick);const t=mr.mimeType||chunks[0]?.type||'video/webm';mr=null;q('[data-rt]').hidden=true;q('[data-rec]').textContent='● Start recording';
   const b=new Blob(chunks,{type:t.split(';')[0]});
   show({id:Date.now().toString(36),name:(liveKind==='audio'?'Recording ':'Video ')+stamp(),blob:b,at:Date.now(),live:true,kind:liveKind},{fresh:true})};
  mr.start(500);t0=Date.now();q('[data-rt]').hidden=false;q('[data-rec]').textContent='■ Stop recording';
  tick=setInterval(()=>{q('[data-rt]').textContent='● '+mmss((Date.now()-t0)/1000)},250)};
 function closeCam(){if(mr){mr.onstop=null;mr.stop();mr=null;clearInterval(tick)}if(stream){stream.getTracks().forEach(t=>t.stop());stream=null}lv.srcObject=null;q('[data-live]').hidden=true;q('[data-rt]').hidden=true;q('[data-rec]').textContent='● Start recording'}
 q('[data-close]').onclick=closeCam;

 q('[data-use]').onclick=async()=>{if(!cur)return;pv.pause();const f=cur.blob instanceof File?cur.blob:new File([cur.blob],cur.name+(/mp4/.test(cur.blob.type)?(cur.kind==='audio'?'.m4a':'.mp4'):'.webm'),{type:cur.blob.type});
  const b=q('[data-use]');b.disabled=true;try{await opt.onUse(f,cur)}finally{b.disabled=false}};
 q('[data-save]').onclick=async()=>{if(!cur)return;const ext=(cur.blob.name&&(cur.blob.name.match(/\.\w+$/)||[])[0])||(/mp4/.test(cur.blob.type)?(cur.kind==='audio'?'.m4a':'.mp4'):/quicktime/.test(cur.blob.type)?'.mov':/mpeg/.test(cur.blob.type)?'.mp3':/wav/.test(cur.blob.type)?'.wav':/ogg/.test(cur.blob.type)?'.ogg':'.webm'),fn=cur.name+ext;
  const dl=window.claude&&window.claude.use?await window.claude.use('downloads').catch(()=>null):null;
  if(dl){try{await dl.save({filename:fn,data:cur.blob});note('Saved.')}catch(e){if(e&&e.code!=='declined')note('The video could not be saved here.')}}
  else{const a=document.createElement('a');a.href=url;a.download=fn;document.body.append(a);a.click();a.remove()}};
 q('[data-rm]').onclick=()=>{if(!cur)return;for(const m of [pvV,pa]){m.pause();m.removeAttribute('src');m.load()}if(url)URL.revokeObjectURL(url);url='';DB.del(cur.id);recent=recent.filter(r=>r.id!==cur.id);cur=null;q('[data-prev]').hidden=true;note('');draw()};
 host.addEventListener('rs-add',e=>e.files.forEach(f=>addFile(f)));
 q('[data-list]').onclick=e=>{const b=e.target.closest('[data-open]');if(!b)return;const r=recent.find(x=>x.id===b.dataset.open);if(r)show(r)};
 addEventListener('rs-view',()=>{if(host.offsetParent===null){closeCam();pvV.pause();pa.pause()}});
 DB.all().then(a=>{recent=(a||[]).filter(r=>r.key===opt.key).map(r=>({...r,kind:r.kind||'video'})).sort((x,y)=>y.at-x.at).slice(0,opt.keep);draw()});
 return{close:closeCam,pause:()=>{pvV.pause();pa.pause()},add:f=>addFile(f),pick:w=>{const i=q(`[data-${w}]`);if(i)i.click()}}};
}
