{
/* Beat coach: track the baton tip (by colour or motion) in a camera feed or a video, find each ictus, and check the beat pattern and rebounds. */
const $=id=>document.getElementById(id),esc=RS.esc;
/* Ictus positions in the conductor's own view (x: + is the conductor's right, y: up), and the subdivision weight of each beat. */
const P={
 '1':{n:1,pts:[[0,0]],w:[1]},
 '2':{n:2,pts:[[0,0],[.35,.12]],w:[1,1]},
 '3':{n:3,pts:[[0,0],[.75,.04],[.35,.38]],w:[1,1,1]},
 '4':{n:4,pts:[[0,0],[-.65,.06],[.75,.04],[.3,.38]],w:[1,1,1,1]},
 '5a':{n:5,pts:[[0,0],[-.45,.08],[-.85,.08],[.7,.04],[.3,.38]],w:[1,1,1,1,1]},
 '5b':{n:5,pts:[[0,0],[-.6,.06],[.4,.04],[.85,.07],[.3,.38]],w:[1,1,1,1,1]},
 '6':{n:6,pts:[[0,0],[-.25,.1],[-.65,.06],[.45,.04],[.8,.07],[.3,.38]],w:[1,1,1,1,1,1]}
};
const METERS=[
 ['2/4','2','2/4: two beats, down and up.'],['3/4','3','3/4: down, right, up.'],['4/4','4','4/4: down, left, right, up.'],['2/2','2','2/2 (cut time): the 2-pattern, with half-note beats.'],
 ['3/4 in 1','1','Fast 3/4 in one: a single down-up per bar.'],['5/4 (3+2)','5a','5/4 grouped 3+2: down, left, left, right, up.'],['5/4 (2+3)','5b','5/4 grouped 2+3: down, left, right, right, up.'],
 ['6/8 in 2','2','Compound duple: two dotted-quarter beats; let each beat carry three eighths inside it.'],['6/8 in 6','6','6/8 subdivided: down, small left, left, right (big), small right, up.'],
 ['6/4 in 2','2','6/4 in two: two dotted-half beats.'],['6/4 in 6','6','6/4 subdivided, same shape as 6/8 in 6.'],['9/8 in 3','3','Compound triple: three dotted-quarter beats.'],['12/8 in 4','4','Compound quadruple: the 4-pattern with dotted-quarter beats.'],
 ['3/8 in 1','1','3/8 in one: one beat per bar.'],['5/8 (3+2) in 2','2','Uneven 2: the first beat is longer (3 eighths), the second shorter (2).',[3,2]],['5/8 (2+3) in 2','2','Uneven 2: short then long.',[2,3]],
 ['7/8 (2+2+3) in 3','3','Uneven 3: short, short, long.',[2,2,3]],['7/8 (3+2+2) in 3','3','Uneven 3: long, short, short.',[3,2,2]]];
$('gMeter').innerHTML=METERS.map((m,i)=>`<option value="${i}">${esc(m[0])}</option>`).join('');
const pat=()=>{const m=METERS[+$('gMeter').value],p=P[m[1]];return{...p,w:m[3]||p.w,label:m[0],tip:m[2]}};
RS.beatMeter=label=>{const i=METERS.findIndex(m=>m[0]===label);if(i>=0){$('gMeter').value=i;drawIdeal()}};

/* path through the ictuses with an upward rebound arc between them */
function path(p,bars,fps,bpm,opt={}){const pts=[],per=60/bpm,a=opt.arc||[];let t=0;
 for(let b=0;b<bars;b++)for(let k=0;k<p.n;k++){const from=p.pts[(k-1+p.n)%p.n],to=p.pts[k],last=k===0,h=(a[k]??(last?.85:k===1?.42:.3)),dur=per*(p.w[(k-1+p.n)%p.n]/ (p.w.reduce((x,y)=>x+y)/p.n)),steps=Math.max(4,Math.round(dur*fps));
  const f=opt.wrong&&opt.wrong(b,k)?[-to[0],to[1]]:to;
  for(let s=1;s<=steps;s++){const u=s/steps,e=u*u,hh=(opt.small&&opt.small(b,k))?h*.45:h;pts.push({t:t+u*dur,x:from[0]+(f[0]-from[0])*e,y:from[1]+(f[1]-from[1])*u+hh*Math.pow(Math.sin(Math.PI*u),.85)})}t+=dur}
 return pts}

function drawIdeal(){const p=pat();$('gTip').textContent=p.tip;svgPattern($('gIdeal'),p,null)}
function svgPattern(svg,p,res){const W=svg.clientWidth||320,H=svg.clientHeight||260,ideal=path(p,1,60,60),all=ideal.concat(res?res.trace:[]);
 const xs=all.map(q=>q.x),ys=all.map(q=>q.y),x0=Math.min(...xs,-.9),x1=Math.max(...xs,.9),y0=Math.min(...ys,-.15),y1=Math.max(...ys,1),sc=Math.min((W-40)/(x1-x0),(H-40)/(y1-y0));
 const X=x=>20+(x-x0)*sc+((W-40)-(x1-x0)*sc)/2,Y=y=>H-20-(y-y0)*sc;
 const line=(pts,cls)=>`<path class="${cls}" d="${pts.map((q,i)=>(i?'L':'M')+X(q.x).toFixed(1)+' '+Y(q.y).toFixed(1)).join('')}"/>`;
 let s=line(ideal.concat([ideal[0]]),res?'gi faint':'gi');
 if(!res)s+=p.pts.map((q,k)=>`<circle class="gd" cx="${X(q[0])}" cy="${Y(q[1])}" r="6"/><text class="gt" x="${X(q[0])}" y="${Y(q[1])+22}">${k+1}</text>`).join('');
 else{s+=line(res.trace,'gu');s+=res.marks.map(m=>`<circle class="${m.ok?'gok':'gbad'}" cx="${X(m.x)}" cy="${Y(m.y)}" r="6"/><text class="gt" x="${X(m.x)}" y="${Y(m.y)+22}">${m.k+1}</text>`).join('')}
 svg.innerHTML=s}
const roI=new ResizeObserver(()=>{drawIdeal();if(last)svgPattern($('gYours'),last.p,last)});roI.observe($('gIdeal'));
$('gMeter').onchange=()=>{drawIdeal();if(samples.length>20)analyze()};

/* ---------- analysis ---------- */
let samples=[],last=null,srcW=200,srcH=150;
function analyze(demo){const p=pat();if(samples.length<20){note('Not enough movement was tracked. Check the tracking colour, the light, and that the baton stays in the picture.');return}
 const facing=$('gView').value==='facing',lefty=$('gHand').value==='left';
 let pts=samples.map(s=>({t:s.t,x:(facing?-1:1)*(s.x-srcW/2)*(lefty?-1:1),y:-(s.y)}));
 pts=pts.map((q,i)=>{const a=pts.slice(Math.max(0,i-1),i+2);return{t:q.t,x:a.reduce((s,v)=>s+v.x,0)/a.length,y:a.reduce((s,v)=>s+v.y,0)/a.length}});
 const sy=pts.map(q=>q.y).sort((a,b)=>a-b),Hr=sy[Math.floor(sy.length*.95)]-sy[Math.floor(sy.length*.05)];
 if(Hr<srcH*.06&&!demo){note('The movement is very small in the picture. Move closer to the camera or make the pattern bigger, then try again.');return}
 const thr=Hr*.05,ext=[];let dir=0,ei=0;
 for(let i=1;i<pts.length;i++){const q=pts[i],e=pts[ei];if(dir>=0){if(q.y>e.y)ei=i;else if(e.y-q.y>thr){ext.push({...e,i:ei,type:'top'});dir=-1;ei=i}}else{if(q.y<e.y)ei=i;else if(q.y-e.y>thr){ext.push({...e,i:ei,type:'bot'});dir=1;ei=i}}}
 const ict=[];ext.forEach((e,j)=>{if(e.type!=='bot')return;const pre=ext[j-1],post=ext[j+1];if(!pre||!post)return;ict.push({...e,down:pre.y-e.y,up:post.y-e.y,topAfter:post,approach:speed(pts,e.i,3)/Math.max(1e-6,speed(pts,e.i-3,5))})});
 if(ict.length<p.n*2){note(`Only ${ict.length} beats were found. Conduct at least ${Math.max(4,p.n*3)} bars, with a clear bounce on each beat.`);return}
 // period check
 const per=k=>{let best=0;for(let ph=0;ph<k;ph++){const a=ict.filter((_,i)=>i%k===ph).map(c=>c.down),b=ict.filter((_,i)=>i%k!==ph).map(c=>c.down);const m=a.reduce((s,v)=>s+v,0)/a.length-(b.length?b.reduce((s,v)=>s+v,0)/b.length:0);best=Math.max(best,m)}return best/Hr};
 const scores=[1,2,3,4,5,6].map(per),guess=scores.indexOf(Math.max(...scores.slice(1)))+1;
 // bars, resyncing on the biggest fall
 let i=0,bars=[],resync=0;{let best=-1,bp=0;for(let ph=0;ph<p.n;ph++){const m=ict.filter((_,j)=>j%p.n===ph).reduce((s,c)=>s+c.down,0);if(m>best){best=m;bp=ph}}i=bp}
 while(i+p.n<=ict.length){const win=ict.slice(i,i+p.n);if(p.n>1){const m=win.reduce((a,c,j)=>c.down>win[a].down?j:a,0);if(m!==0&&win[m].down>win[0].down*1.25){i+=m;resync++;continue}}bars.push(win);i+=p.n}
 const H=Hr,beat=Array.from({length:p.n},()=>({ok:0,tot:0,r:[],side:[]}));const marks=[];
 for(const bar of bars){const o=bar[0];bar.forEach((c,k)=>{const B=beat[k];B.tot++;let ok=true;
   if(k>0){const tdx=p.pts[k][0]-p.pts[k-1][0],tdy=p.pts[k][1]-p.pts[k-1][1],dx=(c.x-bar[k-1].x)/H,dy=(c.y-bar[k-1].y)/H;
    if(Math.abs(tdx)>=.2)ok=Math.sign(dx)===Math.sign(tdx)&&Math.abs(dx)>.1;else if(tdy>=.15)ok=dy>.05}
   else if(p.n>1)ok=c.down>=Math.max(...bar.slice(1).map(b=>b.down))*.9;
   if(ok)B.ok++;B.r.push(c.up/Math.max(1e-6,o.down));B.side.push(Math.abs(c.topAfter.x-c.x)/Math.max(1e-6,c.up));
   if(bars.indexOf(bar)<4)marks.push({x:(c.x-o.x)/H*1.1,y:(c.y-o.y)/H*1.1,k,ok})})}
 const b0=bars[0]?bars[0][0].i:0,bN=bars[Math.min(3,bars.length-1)];const endI=bN?bN[bN.length-1].i+8:pts.length;
 const trace=bars.length?pts.slice(b0,Math.min(pts.length,endI)).map(q=>({x:(q.x-bars[0][0].x)/H*1.1,y:(q.y-bars[0][0].y)/H*1.1})):[];
 const ws=p.w.reduce((a,b)=>a+b,0),units=[];for(let j=1;j<ict.length;j++){const k=bars.length?0:0;units.push(ict[j].t-ict[j-1].t)}
 const barDur=bars.slice(0,-1).map((b,j)=>bars[j+1][0].t-b[0].t),med=a=>{const s=[...a].sort((x,y)=>x-y);return s[Math.floor(s.length/2)]||0};
 const bpm=barDur.length?60/(med(barDur)/p.n):60/med(units),cv=barDur.length>2?Math.sqrt(barDur.reduce((s,v)=>s+(v-barDur.reduce((a,b)=>a+b)/barDur.length)**2,0)/barDur.length)/(barDur.reduce((a,b)=>a+b)/barDur.length):0;
 const prop=p.w.map((_,k)=>med(bars.slice(0,-1).map((b,j)=>((k<p.n-1?b[k+1].t:bars[j+1][0].t)-b[k].t))));
 const plane=p.n>2?(()=>{const hs=bars.flatMap(b=>b.slice(0,-1).map(c=>(c.y-b[0].y)/H));const m=hs.reduce((a,b)=>a+b,0)/hs.length;return Math.sqrt(hs.reduce((s,v)=>s+(v-m)**2,0)/hs.length)})():0;
 const clear=ict.filter(c=>c.approach>1.05).length/ict.length;
 last={p,trace,marks,beat,bars,bpm,cv,prop,plane,clear,guess,scores,resync,demo};render(last)}
const speed=(pts,i,n)=>{let s=0,c=0;for(let j=Math.max(1,i-n);j<=i&&j<pts.length;j++){const a=pts[j-1],b=pts[j];s+=Math.hypot(b.x-a.x,b.y-a.y)/Math.max(1e-6,b.t-a.t);c++}return c?s/c:0};

function render(R){const p=R.p,items=[];const pct=v=>Math.round(v*100)+'%';
 const acc=R.beat.reduce((s,b)=>s+b.ok,0)/Math.max(1,R.beat.reduce((s,b)=>s+b.tot,0));
 const avg=a=>a.length?a.reduce((s,v)=>s+v,0)/a.length:0,reb=R.beat.map(b=>avg(b.r)),side=R.beat.map(b=>avg(b.side));
 if(R.guess!==p.n&&R.scores[R.guess-1]>R.scores[p.n-1]*1.4&&R.scores[R.guess-1]>.15)items.push(['fix','Beats per bar',`Your strongest downbeat repeats every ${R.guess} beats, but ${p.label} needs ${p.n}. Check the meter you chose, or make beat 1 the clearest, longest fall.`]);
 if(R.resync>Math.max(1,R.bars.length*.2))items.push(['fix','Steady bar shape',`The pattern lost its shape ${R.resync} times (a beat merged or an extra bounce appeared). Keep every beat a single, clear bounce.`]);
 R.beat.forEach((b,k)=>{if(!b.tot||p.n===1)return;const r=b.ok/b.tot;if(r<.85){const tdx=k?p.pts[k][0]-p.pts[k-1][0]:0;
  items.push(['fix',`Beat ${k+1} direction`,k===0?'Beat 1 should be the biggest fall, straight down from the top of the pattern.':Math.abs(tdx)>=.2?`Beat ${k+1} should travel to your ${tdx<0?'left':'right'}${k===2&&p.n===4?', crossing past beat 1':''}. It went the right way in ${pct(r)} of bars.`:`Beat ${k+1} should land higher than beat ${k}, moving up. It did in ${pct(r)} of bars.`])}});
 const lastR=reb[p.n-1],inner=reb.slice(0,Math.max(1,p.n-1));
 if(p.n===1)items.push([avg(reb)<.6?'fix':'good','Rebound',avg(reb)<.6?`In one, the rebound is the preparation for the next bar: let it rise as high as the beat falls (yours reached ${pct(avg(reb))}).`:`Your rebound rises ${pct(avg(reb))} of the fall, enough to prepare each bar.`]);
 else if(avg(inner)<.15)items.push(['fix','Rebound too small','The baton stops dead at the beat. Release the wrist right after each ictus and let the baton bounce up about half as high as it fell, like a ball. Without a rebound every beat looks the same and players can\'t predict the next one.']);
 else if(avg(inner)>.75)items.push(['fix','Rebound too big','Your rebounds rise nearly as high as the downbeat falls, so the beat points are hard to read. Keep inner rebounds to about a third of the downbeat\'s fall and save the big lift for the last beat.']);
 else items.push(['good','Rebound size',`Rebounds rise about ${pct(avg(inner))} of the downbeat\'s fall. A healthy range is roughly 20–60%.`]);
 if(p.n>1&&lastR<.6)items.push(['fix',`Beat ${p.n} preparation`,`The rebound of the last beat is the preparation for beat 1. Let it rise to the top of the pattern (it reached ${pct(lastR)} of the downbeat\'s fall) so the downbeat has room to fall.`]);
 if(avg(side)>1.3)items.push(['fix','Rebound direction','The baton slides sideways straight out of the beat. Bounce up first, then travel to the next beat: "bounce, then move".']);
 if(R.plane>.18)items.push(['fix','Beat plane','Your beats land at different heights. Keep an imaginary table at about chest height and let every beat except the last land on it.']);
 if(R.clear<.5)items.push(['fix','Clear ictus','Many beats float into place. Speed up slightly into each beat point and bounce off it, so the "click" of the beat is visible.']);
 if(R.cv>.08)items.push(['fix','Steady tempo',`Bar lengths vary by about ${pct(R.cv)}. Practise with the metronome until the variation is under 5%.`]);else if(R.cv)items.push(['good','Steady tempo',`Bar lengths vary by only ${pct(R.cv)}.`]);
 if(new Set(p.w).size>1){const tot=R.prop.reduce((a,b)=>a+b,0),ws=p.w.reduce((a,b)=>a+b,0),err=Math.max(...R.prop.map((v,k)=>Math.abs(v/tot-p.w[k]/ws)));items.push([err>.07?'fix':'good','Long and short beats',err>.07?`Your beats are ${R.prop.map(v=>(v/tot*100).toFixed(0)+'%').join(' : ')} of the bar; they should be ${p.w.map(w=>(w/ws*100).toFixed(0)+'%').join(' : ')} (${p.w.join('+')}). Keep the short beats short.`:'The long and short beats are in proportion.'])}
 if(acc>=.8&&!items.some(i=>i[1].startsWith('Beat ')))items.unshift(['good','Pattern shape',`${pct(acc)} of beats went in the right direction.`]);
 const target=+$('gBpm').value;
 $('gScore').innerHTML=`<div>Pattern<b>${pct(acc)}</b></div><div>Tempo<b>${Math.round(R.bpm)}</b>${target?`<small>${R.bpm>target*1.05?'faster than':R.bpm<target*.95?'slower than':'on'} target ${target}</small>`:'<small>beats per minute</small>'}</div><div>Rebound<b>${pct(avg(inner))}</b><small>of the downbeat fall</small></div><div>Bars<b>${R.bars.length}</b></div>`;
 $('gFeed').innerHTML=items.map(([k,t,x])=>`<li class="${k}"><b>${esc(t)}</b><span>${esc(x)}</span></li>`).join('');
 $('gTable').innerHTML=`<thead><tr><th>Beat</th><th class="n">Direction right</th><th class="n">Rebound</th></tr></thead><tbody>${R.beat.map((b,k)=>`<tr><td>${k+1}</td><td class="n">${b.tot?pct(b.ok/b.tot):'–'}</td><td class="n">${b.tot?pct(reb[k]):'–'}</td></tr>`).join('')}</tbody>`;
 $('gRes').hidden=false;$('gResT').textContent=R.demo?'Demo analysis (synthetic conductor)':'Your analysis';svgPattern($('gYours'),p,R)}
const note=m=>{$('gNote').textContent=m||'';$('gNote').hidden=!m};

/* ---------- tracking ---------- */
const v=$('gVid'),ov=$('gOv'),pc=document.createElement('canvas'),pg=pc.getContext('2d',{willReadFrequently:true});
let pick=null,prev=null,lastPt=null,running=false,stream=null,fileUrl='';
const hsv=(r,g,b)=>{r/=255;g/=255;b/=255;const M=Math.max(r,g,b),m=Math.min(r,g,b),d=M-m;let h=0;if(d){h=M===r?((g-b)/d)%6:M===g?(b-r)/d+2:(r-g)/d+4;h*=60;if(h<0)h+=360}return[h,M?d/M:0,M]};
function setSize(){srcW=200;srcH=Math.round(200*(v.videoHeight||3)/(v.videoWidth||4));pc.width=srcW;pc.height=srcH}
function grab(){pg.drawImage(v,0,0,srcW,srcH);return pg.getImageData(0,0,srcW,srcH).data}
function locate(d){
 if($('gMode').value==='color'&&pick){let sx=0,sy=0,n=0;const R=lastPt?srcW*.3:1e9;
  for(let y=0;y<srcH;y++)for(let x=0;x<srcW;x++){if(lastPt&&Math.abs(x-lastPt.x)>R)continue;const j=(y*srcW+x)*4,[h,s,vv]=hsv(d[j],d[j+1],d[j+2]);
   const ok=pick[1]<.2?(s<.25&&vv>Math.max(.7,pick[2]-.15)):(Math.min(Math.abs(h-pick[0]),360-Math.abs(h-pick[0]))<16&&Math.abs(s-pick[1])<.35&&Math.abs(vv-pick[2])<.4);
   if(ok){sx+=x;sy+=y;n++}}
  if(n<3){if(lastPt){lastPt=null;return locate(d)}return null}return{x:sx/n,y:sy/n}}
 if(!prev){prev=d.slice();return null}let sx=0,sy=0,n=0;
 for(let i=0;i<srcW*srcH;i++){const j=i*4,a=(d[j]+d[j+1]+d[j+2])/3,b=(prev[j]+prev[j+1]+prev[j+2])/3;if(Math.abs(a-b)>28){const x=i%srcW,y=(i/srcW)|0;const wgt=1+(srcH-y)/srcH;sx+=x*wgt;sy+=y*wgt;n+=wgt}}
 prev=d.slice();return n>8?{x:sx/n,y:sy/n}:null}
function trail(){const r=ov.getBoundingClientRect(),dpr=devicePixelRatio||1;ov.width=r.width*dpr;ov.height=r.height*dpr;const g=ov.getContext('2d');g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,r.width,r.height);
 const mir=v.classList.contains('mir'),pts=samples.slice(-60),X=x=>(mir?srcW-x:x)/srcW*r.width,Y=y=>y/srcH*r.height;
 g.lineWidth=3;g.strokeStyle='#5cf2d6';g.beginPath();pts.forEach((q,i)=>i?g.lineTo(X(q.x),Y(q.y)):g.moveTo(X(q.x),Y(q.y)));g.stroke();
 const q=pts[pts.length-1];if(q){g.fillStyle='#d3123a';g.beginPath();g.arc(X(q.x),Y(q.y),6,0,7);g.fill()}}
function frame(now,meta){if(!running)return;const t=meta&&meta.mediaTime!=null?meta.mediaTime:v.currentTime;const p=locate(grab());if(p){lastPt=p;samples.push({t,...p})}trail();
 $('gStat').textContent=`${samples.length} points tracked · ${t.toFixed(1)} s`;next()}
const next=()=>{if(v.requestVideoFrameCallback)v.requestVideoFrameCallback(frame);else requestAnimationFrame(()=>frame(0,null))};

v.addEventListener('click',e=>{if(!v.videoWidth)return;setSize();const r=v.getBoundingClientRect();let x=(e.clientX-r.left)/r.width*srcW;if(v.classList.contains('mir'))x=srcW-x;const y=(e.clientY-r.top)/r.height*srcH,d=grab();
 let R=0,G=0,B=0,n=0;for(let yy=Math.max(0,y-2|0);yy<=Math.min(srcH-1,y+2|0);yy++)for(let xx=Math.max(0,x-2|0);xx<=Math.min(srcW-1,x+2|0);xx++){const j=(yy*srcW+xx)*4;R+=d[j];G+=d[j+1];B+=d[j+2];n++}
 pick=hsv(R/n,G/n,B/n);$('gSw').style.background=`rgb(${R/n|0},${G/n|0},${B/n|0})`;$('gMode').value='color';$('gPickT').textContent='Tracking colour set. ';if(fileUrl&&!running)note('Tracking colour set. Press Analyze video.');lastPt={x,y}});

$('gCam').onclick=async()=>{note('');stopAll();try{stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:'user',width:640}});}catch(e){note('The camera is not available in this view. Open the page in your own browser to use it live, or record yourself conducting (phone facing you) and upload the video.');return}
 v.srcObject=stream;$('gBar').hidden=true;v.classList.add('mir');$('gView').value='facing';await v.play();setSize();$('gGo').textContent='Start tracking';$('gGo').disabled=false;$('gStage').classList.add('on')};
function loadVideo(f){note('');stopAll();fileUrl=URL.createObjectURL(f);v.srcObject=null;v.src=fileUrl;v.muted=true;v.classList.remove('mir');
 v.onloadeddata=()=>{setSize();v.currentTime=Math.min(.2,v.duration/2);bar()};$('gGo').textContent='Analyze video';$('gGo').disabled=false;$('gStage').classList.add('on');$('gBar').hidden=false;
 $('gStage').scrollIntoView({behavior:'smooth',block:'nearest'})}
RS.videoIn($('gVin'),{key:'beat',facing:'user',useLabel:'Analyze video',hint:'Film from the front, the way the orchestra sees you, with your whole beat area in the picture and the camera still. 8 or more bars is enough.',
 onUse:f=>{loadVideo(f);if($('gMode').value==='motion'){v.addEventListener('loadeddata',()=>setTimeout(()=>{if(!running)$('gGo').click()},150),{once:true});note('Analyzing the video, following the movement…')}
  else note('One more step: pause the video below where the baton tip is clear and tap the tip, so the coach knows what to follow. Then press Analyze video. (Or set Tracking to Motion and press Analyze video.)')}});
// scrubbing the loaded video, to find a frame where the baton tip is clear
const bar=()=>{const d=v.duration||0;$('gSeek').max=d?d.toFixed(2):0;$('gSeek').value=v.currentTime||0;$('gTime').textContent=`${mm(v.currentTime)} / ${mm(d)}`;$('gPlay').textContent=v.paused?'▶':'❚❚';$('gPlay').setAttribute('aria-label',v.paused?'Play':'Pause')};
const mm=s=>isFinite(s)?`${Math.floor(s/60)}:${String(Math.floor(s%60)).padStart(2,'0')}`:'0:00';
v.addEventListener('timeupdate',()=>{if(!running)bar()});v.addEventListener('play',bar);v.addEventListener('pause',bar);
$('gPlay').onclick=()=>{if(running||!fileUrl)return;v.paused?v.play().catch(()=>{}):v.pause()};
$('gSeek').oninput=()=>{if(running)return;v.pause();v.currentTime=+$('gSeek').value;bar()};
$('gRate').onchange=()=>{v.playbackRate=+$('gRate').value};
$('gSnd').onchange=()=>{v.muted=!$('gSnd').checked};
$('gGo').onclick=async()=>{if(running){running=false;$('gGo').textContent=stream?'Start tracking':'Analyze video';if(stream)analyze();return}
 if($('gMode').value==='color'&&!pick){note('Tap the baton tip or your hand in the picture to choose the colour to track, or switch tracking to Motion.');return}
 samples=[];prev=null;running=true;note('');v.playbackRate=1;$('gRate').value='1';
 if(stream){$('gGo').textContent='Stop and analyze';next()}
 else{$('gGo').textContent='Stop';v.currentTime=0;v.onended=()=>{running=false;$('gGo').textContent='Analyze video';analyze()};await v.play().catch(()=>{});next()}};
function stopAll(){running=false;if(stream){stream.getTracks().forEach(t=>t.stop());stream=null}v.pause();if(fileUrl){URL.revokeObjectURL(fileUrl);fileUrl=''}samples=[];pick=null;lastPt=null;prev=null;$('gSw').style.background='';$('gPickT').textContent=''}
addEventListener('rs-view',()=>{if(RS.route!=='conduct-beat'&&stream)stopAll()});

$('gDemo').onclick=()=>{const p=pat(),bpm=+$('gBpm').value||72;srcW=200;srcH=150;
 const pts=path(p,8,30,bpm,{wrong:(b,k)=>p.n>2&&k===1&&(b===2||b===5),small:(b,k)=>k>0&&k<p.n-1&&b%2===1});
 samples=pts.map(q=>({t:q.t,x:srcW/2-q.x*55+(Math.random()-.5)*1.5,y:srcH*.72-q.y*55+(Math.random()-.5)*1.5}));$('gView').value='facing';$('gHand').value='right';analyze(true)};
drawIdeal();
}
