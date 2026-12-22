{
/* Shared music engine for sight singing and sight reading: keys and spelling, rhythm cells, VexFlow engraving, synth playback. */
const M=window.MUS={};
M.MAJ=['C','G','D','A','E','B','F#','Db','Ab','Eb','Bb','F'];
M.MIN=['Am','Em','Bm','F#m','C#m','G#m','Ebm','Bbm','Fm','Cm','Gm','Dm'];
M.NICE=k=>k.replace('m','').replace('#','♯').replace(/([A-G])b/,'$1♭')+(k.endsWith('m')?' minor':' major');
M.keyOptions=()=>`<option value="random">Random key</option><optgroup label="Major keys">${M.MAJ.map(k=>`<option value="${k}">${M.NICE(k)}</option>`).join('')}</optgroup><optgroup label="Minor keys">${M.MIN.map(k=>`<option value="${k}">${M.NICE(k)}</option>`).join('')}</optgroup>`;
const LET='CDEFGAB',NAT=[0,2,4,5,7,9,11],SC={maj:[0,2,4,5,7,9,11],min:[0,2,3,5,7,8,11]};
const ACC={'-2':'bb','-1':'b','0':'','1':'#','2':'##'},ACCU={'-2':'𝄫','-1':'♭','0':'','1':'♯','2':'𝄪'};
M.SOLF={maj:['do','re','mi','fa','sol','la','ti'],min:['do','re','me','fa','sol','le','ti']};
const RAISE={do:'di',re:'ri',me:'mi',mi:'mi',fa:'fi',sol:'si',le:'la',la:'li'},LOWER={ti:'te',la:'le',sol:'se',mi:'me',re:'ra',le:'le'};
M.keyInfo=k=>{const minor=k.endsWith('m'),t=k.replace('m',''),li=LET.indexOf(t[0]),a=t.length>1?(t[1]==='#'?1:-1):0;return{minor,li,pc:(NAT[li]+a+12)%12,iv:minor?SC.min:SC.maj,name:k}};
M.mod7=d=>((d%7)+7)%7;
// degree d (0 = tonic; any integer) with chromatic alteration alt -> pitch, VexFlow key and printed name
M.spell=(K,tm,d,alt=0)=>{const o=Math.floor(d/7),r=M.mod7(d),midi=tm+K.iv[r]+12*o+alt,li=(K.li+r)%7,carry=Math.floor((K.li+r)/7);
 let oct=Math.floor(tm/12)-1+o+carry,a=midi-(NAT[li]+12*(oct+1));if(a>6){a-=12;oct++}else if(a<-6){a+=12;oct--}
 return{midi,key:LET[li].toLowerCase()+ACC[a]+'/'+oct,name:LET[li]+ACCU[a]+oct,deg:r,alt}};
M.solf=(K,r,alt)=>{const b=M.SOLF[K.minor?'min':'maj'][r];return alt>0?RAISE[b]||b:alt<0?LOWER[b]||b:b};
M.degLabel=(r,alt)=>(alt>0?'♯':alt<0?'♭':'')+(r+1);
M.pname=n=>n.replace(/\d+$/,'');
M.sub=n=>M.pname(n)+'<sub>'+n.match(/\d+$/)[0]+'</sub>';
M.pick=a=>a[Math.floor(Math.random()*a.length)];
M.wpick=pairs=>{let s=0;for(const p of pairs)s+=p[1];if(!s)return null;let r=Math.random()*s;for(const p of pairs){if((r-=p[1])<=0)return p[0]}return pairs[pairs.length-1][0]};

// ---- rhythm: lengths in sixteenths, negative = rest ----
M.METER={'2/4':{len:8,beat:4,n:2,d:4},'3/4':{len:12,beat:4,n:3,d:4},'4/4':{len:16,beat:4,n:4,d:4},'6/8':{len:12,beat:6,n:6,d:8}};
M.DUR={1:'16',2:'8',3:'8d',4:'q',6:'qd',8:'h',12:'hd',16:'w'};
const CELLS={s:[[[4],[8]],[[2,2]],[[12],[16]],[[6,2]],[[-4],[4,2,2]],[[2,4,2],[-2,2]],[[1,1,1,1],[2,1,1],[1,1,2]],[[3,1],[1,2,1],[-2,1,1]]],
 c:[[[6],[12]],[[4,2]],[[2,2,2]],[[2,4]],[[-2,2,2],[4,-2]],[[3,1,2]],[[2,1,1,2],[1,1,2,2]],[[1,1,1,1,2],[2,2,1,1],[3,1,1,1]]]};
const FINAL={'2/4':[4,8],'3/4':[4,8,12],'4/4':[8,16,4,12],'6/8':[6,12]};
// one bar; final=true ends it on a held note
M.rhythmBar=(ts,lv,final,first)=>{const m=M.METER[ts],C=CELLS[ts==='6/8'?'c':'s'];
 for(let tries=0;tries<60;tries++){const pool=[];C.slice(0,lv).forEach((cs,i)=>cs.forEach(c=>pool.push([c,i===lv-1?3:i>=lv-3?2:1])));
  let end=m.len,fin=null;if(final){fin=M.pick(FINAL[ts].filter(f=>f<m.len||lv<=2));end=m.len-fin}
  const out=[];let pos=0,ok=true;
  while(pos<end){const fit=pool.filter(([c])=>{const s=c.reduce((a,b)=>a+Math.abs(b),0);if(pos+s>end)return false;if(s>m.beat&&ts==='4/4'&&pos%8)return false;if(s===16&&pos)return false;if(s===12&&ts!=='6/8'&&pos)return false;return true});
   const c=M.wpick(fit);if(!c){ok=false;break}for(const x of c)out.push(x);pos+=c.reduce((a,b)=>a+Math.abs(b),0)}
  if(!ok)continue;if(fin)out.push(fin);
  if(first&&out[0]<0)continue;if(final&&out.length>1&&out[out.length-2]<0&&lv<6)continue;
  return out.map(x=>({len:Math.abs(x),rest:x<0}))}
 return final?[{len:m.len,rest:false}]:Array.from({length:m.len/m.beat},()=>({len:m.beat,rest:false}))};

// ---- notation ----
const VFURL='vendor/vexflow.js';let loading=null;
M.VF=null;
M.loadVF=()=>{if(window.Vex){M.VF=window.Vex.Flow;return Promise.resolve(M.VF)}if(loading)return loading;
 loading=new Promise((ok,no)=>{const s=document.createElement('script');s.src=VFURL;s.onload=()=>window.Vex?ok(M.VF=window.Vex.Flow):no();s.onerror=no;document.head.appendChild(s)});
 loading.catch(()=>{loading=null});return loading};
/* spec: {key, ts, clefs:['treble'] or ['treble','bass'], bars:[[staff0 items],[staff1 items]], label:'' }
   item: {keys:['c/4'], len, rest, lab (text under), top (text above)}; sets item.sn for highlighting */
M.engrave=(box,spec)=>{const F=M.VF,W=Math.max(280,box.clientWidth),m=M.METER[spec.ts],cl=spec.clefs,grand=cl.length>1;
 box.innerHTML='';const r=new F.Renderer(box,F.Renderer.Backends.SVG),c=r.getContext();
 const nb=spec.bars.length,most=Math.max(...spec.bars.map(b=>Math.max(...b.map(s=>s.length)))),labs=spec.bars.some(b=>b.some(s=>s.some(i=>i.lab)));
 const tmp=x=>{const s=new F.Stave(0,0,200).addClef(x).addKeySignature(spec.key);return s.getNoteStartX()};
 const pre0=Math.max(...cl.map(tmp))+(()=>{const s=new F.Stave(0,0,200).addTimeSignature(spec.ts);return s.getNoteStartX()-new F.Stave(0,0,200).getNoteStartX()})()+6,pre=Math.max(...cl.map(tmp))+6;
 const minBar=Math.max(120,most*30),maxPer=Math.max(1,Math.min(nb,Math.floor((W-12-pre0)/minBar)));let per=1;for(let k=maxPer;k>=1;k--){if(nb%k===0){per=k;break}}if(per<maxPer/2&&nb>4)per=maxPer;
 const arts=spec.bars.some(b=>b.some(s=>s.some(i=>i.art))),sysH=(grand?250:150)+(labs?18:0)+(arts?14:0),staffGap=grand?120:0,top=grand?30:24,systems=Math.ceil(nb/per);
 r.resize(W,systems*sysH+8);
 for(let sy=0;sy<systems;sy++){const y=sy*sysH+top,p=sy===0?pre0:pre,bw=(W-12-p)/per;
  for(let k=0;k<per;k++){const bi=sy*per+k;if(bi>=nb)break;const x=k===0?6:6+p+bw*k,w=k===0?p+bw:bw;
   const st=cl.map((clef,si)=>{const s=new F.Stave(x,y+si*staffGap,w);if(k===0){s.addClef(clef).addKeySignature(spec.key);if(sy===0)s.addTimeSignature(spec.ts)}if(bi===nb-1)s.setEndBarType(F.Barline.type.END);return s});
   if(k===0){const nx=Math.max(...st.map(s=>s.getNoteStartX()));st.forEach(s=>s.setNoteStartX(nx))}
   st.forEach(s=>s.setContext(c).draw());
   if(grand){if(k===0){new F.StaveConnector(st[0],st[1]).setType(F.StaveConnector.type.BRACE).setContext(c).draw();new F.StaveConnector(st[0],st[1]).setType(F.StaveConnector.type.SINGLE_LEFT).setContext(c).draw()}
    new F.StaveConnector(st[0],st[1]).setType(bi===nb-1?F.StaveConnector.type.BOLD_DOUBLE_RIGHT:F.StaveConnector.type.SINGLE_RIGHT).setContext(c).draw()}
   const voices=[],beams=[];
   spec.bars[bi].forEach((items,si)=>{const clef=cl[si];const notes=items.map(it=>{
     const sn=new F.StaveNote({clef,keys:it.rest?[clef==='treble'?'b/4':'d/3']:it.keys,duration:M.DUR[it.len]+(it.rest?'r':''),auto_stem:true});
     if(it.len===3||it.len===6||it.len===12)F.Dot.buildAndAttach([sn],{all:true});
     if(it.lab){const a=new F.Annotation(it.lab).setVerticalJustification(F.Annotation.VerticalJustify.BOTTOM);a.setFont('Inter',13,'600');sn.addModifier(a,0)}
     if(it.top){const a=new F.Annotation(it.top).setVerticalJustification(F.Annotation.VerticalJustify.TOP);a.setFont('Inter',13,'600');sn.addModifier(a,0)}
     if(it.art)sn.addModifier(new F.Articulation(it.art).setPosition(F.Modifier.Position.ABOVE),0);
     it.sn=sn;return sn});
    // notes under one slur share a stem direction, so the slur sits on one side
    let slurred=false;{let g=null;for(const it of items){if(it.slur==='start')g=[it];else if(g){g.push(it);if(it.slur==='end'){const ns=g.filter(x=>!x.rest).map(x=>x.sn),up=ns.filter(n=>n.getStemDirection()===1).length;const d=up*2>=ns.length?1:-1;ns.forEach(n=>n.setStemDirection(d));slurred=true;g=null}}}}
    items.slurred=slurred;
    const v=new F.Voice({num_beats:m.n,beat_value:m.d}).setMode(F.Voice.Mode.SOFT).addTickables(notes);
    F.Accidental.applyAccidentals([v],spec.key);
    beams.push(...F.Beam.generateBeams(notes,{groups:[ts68(spec.ts)?new F.Fraction(3,8):new F.Fraction(1,4)],maintain_stem_directions:!!items.slurred}));voices.push(v)});
   const fm=new F.Formatter();voices.forEach(v=>fm.joinVoices([v]));fm.format(voices,Math.max(40,st[0].getNoteEndX()-st[0].getNoteStartX()-14));
   voices.forEach((v,si)=>v.draw(c,st[si]));beams.forEach(b=>b.setContext(c).draw());
   spec.bars[bi].forEach(items=>{let start=null;for(const it of items){if(it.slur==='start')start=it;else if(it.slur==='end'&&start){new F.Curve(start.sn,it.sn,{cps:[{x:0,y:12},{x:0,y:12}]}).setContext(c).draw();start=null}}})}}
 const svg=box.querySelector('svg');svg.setAttribute('role','img');if(spec.label)svg.setAttribute('aria-label',spec.label)};
const ts68=ts=>ts==='6/8';

// ---- sound ----
let ac=null,bus=null,master=null;
M.vol=1.4;try{const v=+localStorage.getItem('rs-vol');if(v>=.2&&v<=3)M.vol=v}catch(e){}
// iPhones mute Web Audio with the silent switch; telling the page it plays media, and keeping a silent media
// element running while music plays, makes it sound like a music app instead
let keep=null;const silentURL=()=>{const n=8000,b=new ArrayBuffer(44+n),v=new DataView(b),w=(o,t)=>{for(let i=0;i<t.length;i++)v.setUint8(o+i,t.charCodeAt(i))};
 w(0,'RIFF');v.setUint32(4,36+n,true);w(8,'WAVE');w(12,'fmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,8000,true);v.setUint32(28,8000,true);v.setUint16(32,1,true);v.setUint16(34,8,true);w(36,'data');v.setUint32(40,n,true);
 for(let i=0;i<n;i++)v.setUint8(44+i,128);return URL.createObjectURL(new Blob([b],{type:'audio/wav'}))};
const session=()=>{try{if(navigator.audioSession&&navigator.audioSession.type!=='playback')navigator.audioSession.type='playback'}catch(e){}
 try{if(!keep){keep=new Audio(silentURL());keep.loop=true;keep.setAttribute('playsinline','');keep.preload='auto'}if(keep.paused)keep.play().catch(()=>{})}catch(e){}};
const quiet=()=>{if(keep&&!keep.paused&&!cur)keep.pause()};M.session=session;M.quiet=quiet;
M.actx=()=>{if(!ac){ac=new(window.AudioContext||window.webkitAudioContext)({latencyHint:'interactive'});master=ac.createGain();master.gain.value=M.vol;bus=ac.createDynamicsCompressor();bus.threshold.value=-14;bus.ratio.value=4;bus.connect(master).connect(ac.destination);
  // a phone can suspend or interrupt the audio (a call, another app); wake it on the next touch
  ac.onstatechange=()=>{if(ac.state!=='running')armWake()}}
 session();if(ac.state!=='running')ac.resume().catch(()=>{});return ac};
const armWake=()=>{const w=()=>{if(ac&&ac.state!=='running'){ac.resume().catch(()=>{});try{const b=ac.createBuffer(1,1,22050),s=ac.createBufferSource();s.buffer=b;s.connect(ac.destination);s.start()}catch(e){}}};
 for(const ev of['pointerdown','keydown','touchend'])addEventListener(ev,w,{once:true,capture:true})};
armWake();
M.setVol=v=>{M.vol=Math.min(3,Math.max(.2,+v||1));if(master)master.gain.setTargetAtTime(M.vol,ac.currentTime,.03);try{localStorage.setItem('rs-vol',M.vol)}catch(e){}};
// resolves once sound is really running (or after 1.5 s), so that notes aren't scheduled into a stopped clock
M.ready=()=>{const a=M.actx();if(a.state==='running')return Promise.resolve(a);return Promise.race([a.resume().then(()=>a,()=>a),new Promise(r=>setTimeout(()=>r(a),1500))])};
M.A4=440;try{const a=+localStorage.getItem('rs-a4');if(a>=400&&a<=470)M.A4=a}catch(e){}
M.setA4=a=>{M.A4=Math.min(470,Math.max(400,+a||440));try{localStorage.setItem('rs-a4',M.A4)}catch(e){}};
const hz=m=>M.A4*2**((m-69)/12);M.hz=hz;
// timbres: partials [harmonic, amplitude, wave], low-pass multiple, attack (s), vibrato depth (fraction of pitch)
const TIMB={voice:{p:[[1,1,'triangle'],[2,.25,'sine']],lp:6,att:.02},strings:{p:[[1,1,'sawtooth']],lp:5,att:.07,vib:.004},brass:{p:[[1,1,'sawtooth'],[2,.15,'sine']],lp:4,att:.035,sweep:1},
 reed:{p:[[1,1,'square'],[2,.18,'sine']],lp:5,att:.03},flute:{p:[[1,1,'sine'],[2,.14,'sine'],[3,.05,'sine']],lp:9,att:.05,vib:.003},organ:{p:[[1,1,'sine'],[2,.5,'sine'],[3,.25,'sine'],[4,.1,'sine']],lp:10,att:.2}};
// a group of notes that can be silenced together (out: a group's node; leave it out for the main mix)
M.group=()=>{const a=M.actx(),node=a.createGain();node.connect(bus);return{node,stop(){const now=a.currentTime;node.gain.cancelScheduledValues(now);node.gain.setValueAtTime(node.gain.value,now);node.gain.linearRampToValueAtTime(0,now+.08);setTimeout(()=>{try{node.disconnect()}catch(e){}},400)}}};
M.tone=(t,m,dur,vol=.2,kind='voice',out)=>{const a=M.actx(),g=a.createGain(),lp=a.createBiquadFilter(),f=hz(m),T=TIMB[kind]||TIMB.voice;lp.type='lowpass';g.connect(lp).connect(out||bus);
 const lowBoost=Math.max(0,Math.min(1,(60-m)/24)),parts=kind==='piano'?[[1,1,'triangle'],[2,.35+.45*lowBoost,'sine'],[3,.12+.25*lowBoost,'sine'],[4,.06+.12*lowBoost,'sine']]:T.p,end=t+Math.max(.1,dur);
 const lpf=Math.min(9000,f*(kind==='piano'?8:T.lp));lp.frequency.value=lpf;if(T.sweep&&kind!=='piano'){lp.frequency.setValueAtTime(f*1.5,t);lp.frequency.exponentialRampToValueAtTime(lpf,t+.09)}
 let lfo=null;if(T.vib&&kind!=='piano'&&dur>.35){lfo=a.createOscillator();lfo.frequency.value=5.5;const lg=a.createGain();lg.gain.setValueAtTime(0,t);lg.gain.linearRampToValueAtTime(f*T.vib,t+.35);lfo.connect(lg);lfo.lg=lg}
 const oscs=parts.map(([h,amp,type])=>{const o=a.createOscillator(),gg=a.createGain();o.type=type;o.frequency.value=f*h;if(kind==='piano')o.detune.value=(h-1)*1.5;gg.gain.value=amp;o.connect(gg).connect(g);if(lfo){const k=a.createGain();k.gain.value=h;lfo.lg.connect(k).connect(o.frequency)}return o});
 g.gain.setValueAtTime(0,t);
 if(kind==='piano'){g.gain.linearRampToValueAtTime(vol,t+.006);g.gain.setTargetAtTime(vol*.12,t+.006,Math.max(.25,1.1-(m-48)*.015));g.gain.setTargetAtTime(0,end,.05)}
 else if(kind==='voice'){g.gain.linearRampToValueAtTime(vol,t+.02);g.gain.exponentialRampToValueAtTime(vol*.6,t+.2);g.gain.setValueAtTime(vol*.6,Math.max(t+.21,end-.07));g.gain.linearRampToValueAtTime(0,end)}
 else{const v=kind==='reed'||kind==='brass'?vol*.6:vol;g.gain.linearRampToValueAtTime(v,t+T.att);g.gain.setValueAtTime(v,Math.max(t+T.att+.01,end-.06));g.gain.linearRampToValueAtTime(0,end)}
 oscs.forEach(o=>{o.start(t);o.stop(end+.35)});if(lfo){lfo.start(t);lfo.stop(end+.35)}};
// a sustained drone on one or more notes until stopped
M.drone=(midis,{kind='organ',vol=.12}={})=>{const a=M.actx(),T=TIMB[kind]||TIMB.organ,out=a.createGain(),lp=a.createBiquadFilter();lp.type='lowpass';lp.frequency.value=2400;out.gain.value=0;out.connect(lp).connect(bus);
 let voices=[];const t=a.currentTime;out.gain.setTargetAtTime(vol,t,.12);
 const set=ms=>{const now=a.currentTime;voices.forEach(v=>{v.g.gain.setTargetAtTime(0,now,.05);v.o.forEach(o=>o.stop(now+.4))});
  voices=[].concat(ms).map(m=>{const g=a.createGain();g.gain.value=0;g.gain.setTargetAtTime(1/Math.sqrt([].concat(ms).length),now,.08);g.connect(out);
   return{g,o:T.p.map(([h,amp,type])=>{const o=a.createOscillator(),gg=a.createGain();o.type=type;o.frequency.value=hz(m)*h;gg.gain.value=amp*(kind==='organ'?1:.5);o.connect(gg).connect(g);o.start(now);return o})}})};
 set(midis);
 return{set,vol:v=>out.gain.setTargetAtTime(v,a.currentTime,.05),stop:()=>{const now=a.currentTime;out.gain.setTargetAtTime(0,now,.08);voices.forEach(v=>v.o.forEach(o=>o.stop(now+.6)))}}};
// YIN pitch detection: returns {f, clarity} or null
M.yin=(x,sr,fmin,fmax)=>{const maxT=Math.min(Math.floor(sr/fmin),Math.floor(x.length/2)),minT=Math.max(2,Math.floor(sr/fmax)),W=x.length-maxT,d=new Float32Array(maxT+1);
 for(let t=1;t<=maxT;t++){let s=0;for(let i=0;i<W;i++){const v=x[i]-x[i+t];s+=v*v}d[t]=s}
 let run=0,best=-1;const c=new Float32Array(maxT+1);c[0]=1;
 for(let t=1;t<=maxT;t++){run+=d[t];c[t]=run?d[t]*t/run:1}
 for(let t=minT;t<maxT;t++){if(c[t]<.15){while(t+1<maxT&&c[t+1]<c[t])t++;best=t;break}}
 if(best<0)return null;const a=c[best-1]??c[best],b=c[best],e=c[best+1]??c[best],den=a-2*b+e,sh=den?(a-e)/(2*den):0;
 return{f:sr/(best+sh),clarity:1-b}};
M.click=(t,acc)=>{const a=M.actx(),o=a.createOscillator(),g=a.createGain();o.frequency.value=acc?1600:1100;o.connect(g).connect(bus);g.gain.setValueAtTime(.35,t);g.gain.exponentialRampToValueAtTime(.001,t+.05);o.start(t);o.stop(t+.06)};
const hot=(sn,on)=>{const el=sn&&sn.getSVGElement&&sn.getSVGElement();if(el)el.classList.toggle('hot',on)};
let cur=null;
M.stop=()=>{if(!cur)return;const c=cur;cur=null;c.dead=true;c.timers.forEach(clearTimeout);c.sns.forEach(s=>hot(s,false));if(c.out){const t=ac.currentTime;c.out.gain.setTargetAtTime(0,t,.02)}c.onEnd&&c.onEnd();setTimeout(quiet,400)};
M.playing=()=>cur&&cur.id;
// events: [{m: midi or [midi], at: s, dur: s, sn?, vol?}], clicks: [{at, acc}]
M.play=(id,events,{clicks=[],kind='voice',onEnd}={})=>{M.stop();const timers=[],sns=[],me={id,timers,sns,onEnd};cur=me;
 // wait until the audio clock runs, then schedule everything against it; the highlight follows the same clock
 M.ready().then(a=>{if(me.dead)return;if(a.state!=='running')dispatchEvent(new CustomEvent('rs-sound-blocked'));const out=a.createGain();out.connect(bus);me.out=out;const t0=a.currentTime+.15,lag=a.outputLatency||a.baseLatency||0;
  const was=bus;bus=out;try{
  for(const c of clicks)M.click(t0+c.at,c.acc);let endAt=0;
  for(const e of events){[].concat(e.m).forEach(mm=>M.tone(t0+e.at,mm,e.dur*.96,e.vol||(kind==='piano'?.2:.24),kind));endAt=Math.max(endAt,e.at+e.dur);
   if(e.sn){sns.push(e.sn);const on=e.at+.15+lag;timers.push(setTimeout(()=>hot(e.sn,true),on*1000),setTimeout(()=>hot(e.sn,false),(on+e.dur-.02)*1000))}}
  timers.push(setTimeout(()=>{if(cur===me){cur=null;me.onEnd&&me.onEnd();setTimeout(quiet,300)}},(endAt+.4+lag)*1000))}finally{bus=was}})};
// play a short test chord; resolves true if the audio clock is running
M.test=async()=>{const a=await M.ready();const t=a.currentTime+.08;[60,64,67,72].forEach((m,i)=>M.tone(t+i*.12,m,.9-i*.12,.2,'piano'));setTimeout(()=>{if(!cur)quiet()},1500);return a.state==='running'};
// seconds per sixteenth: tempo counts quarters, or dotted quarters in 6/8
M.sixteenth=(ts,bpm)=>ts==='6/8'?60/bpm/6:60/bpm/4;
M.countIn=(ts,bpm)=>{const m=M.METER[ts],beats=ts==='6/8'?2:m.n,bd=m.len*M.sixteenth(ts,bpm)/beats;return{clicks:Array.from({length:beats},(_,i)=>({at:i*bd,acc:i===0})),dur:beats*bd}};
addEventListener('rs-view',()=>{M.stop();setTimeout(quiet,500)});
}
