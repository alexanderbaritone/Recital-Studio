{
/* Piano fingering: find staves and noteheads on each page, ask Claude for a finger per note, print the numbers on the page, save as PDF. */
const $=id=>document.getElementById(id),esc=RS.esc;
const LIBPDF='vendor/pdf-lib.min.js';
let pages=[],busy=false;
const note=m=>{$('fgNote').textContent=m||'';$('fgNote').hidden=!m};
const prog=p=>{$('fgProg').classList.toggle('show',p!=null);$('fgProg').firstChild.style.width=(p||0)*100+'%'};

addEventListener('rs-score',()=>{const s=RS.score;$('fingBand').hidden=false;pages=[];$('fgOut').innerHTML='';$('fgTips').innerHTML='';$('fgSave').disabled=true;note('');
 $('fgPages').innerHTML=Array.from({length:Math.min(8,s.doc.numPages)},(_,i)=>`<option value="${i+1}">${i?'Pages 1–'+(i+1):'Page 1'}</option>`).join('');$('fgPages').value=Math.min(2,s.doc.numPages)});

/* ---------- detection ---------- */
function detect(img,W,H){
 const d=new Uint8Array(W*H),px=img.data;for(let i=0;i<W*H;i++){const j=i*4;d[i]=(px[j]*.3+px[j+1]*.59+px[j+2]*.11)<150?1:0}
 // staff-line rows: long horizontal runs
 const rows=[];for(let y=0;y<H;y++){let run=0,best=0,bx=0,s0=0;for(let x=0;x<W;x++){if(d[y*W+x]){if(!run)s0=x;run++;if(run>best){best=run;bx=s0}}else run=0}if(best>W*.1)rows.push({y,x0:bx,x1:bx+best})}
 const lines=[];for(const r of rows){const l=lines[lines.length-1];if(l&&r.y-l.y1<=1){l.y1=r.y;l.x0=Math.min(l.x0,r.x0);l.x1=Math.max(l.x1,r.x1)}else lines.push({y0:r.y,y1:r.y,x0:r.x0,x1:r.x1})}
 lines.forEach(l=>l.y=(l.y0+l.y1)/2);
 const staves=[];for(let i=0;i+4<lines.length;){const g=[1,2,3,4].map(k=>lines[i+k].y-lines[i+k-1].y),m=g.reduce((a,b)=>a+b)/4;
  if(m>4&&g.every(x=>Math.abs(x-m)<m*.25)){const L=lines.slice(i,i+5);staves.push({top:L[0].y,bot:L[4].y,s:m,x0:Math.min(...L.map(l=>l.x0)),x1:Math.max(...L.map(l=>l.x1)),L});i+=5}else i++}
 // remove staff lines
 const c=d.slice();for(const st of staves)for(const l of st.L)for(let x=st.x0;x<=st.x1;x++){const a=l.y0-1,b=l.y1+1;if(a<0||b>=H||d[a*W+x]&&d[b*W+x])continue;for(let y=l.y0;y<=l.y1;y++)c[y*W+x]=0}
 // systems: staves joined by a vertical line at the left edge, else by a small gap
 const joined=(a,b)=>{for(let x=Math.max(0,Math.min(a.x0,b.x0)-3);x<=Math.min(a.x0,b.x0)+4;x++){let n=0,t=0;for(let y=Math.round(a.bot);y<=Math.round(b.top);y++){t++;n+=d[y*W+x]}if(t&&n/t>.9)return true}return false};
 const sys=[];for(const st of staves){const g=sys[sys.length-1],p=g&&g[g.length-1];if(p&&(joined(p,st)||st.top-p.bot<6.5*p.s))g.push(st);else sys.push([st])}
 // integral image
 const I=new Int32Array((W+1)*(H+1));for(let y=1;y<=H;y++){let r=0;for(let x=1;x<=W;x++){r+=c[(y-1)*W+x-1];I[y*(W+1)+x]=I[(y-1)*(W+1)+x]+r}}
 const D=(cx,cy,w,h)=>{const x0=Math.max(0,Math.round(cx-w/2)),x1=Math.min(W,Math.round(cx+w/2)),y0=Math.max(0,Math.round(cy-h/2)),y1=Math.min(H,Math.round(cy+h/2));const a=(x1-x0)*(y1-y0);return a>0?(I[y1*(W+1)+x1]-I[y0*(W+1)+x1]-I[y1*(W+1)+x0]+I[y0*(W+1)+x0])/a:0};
 const out=[];
 for(const g of sys){if(g.length<2)continue;const rh=g[g.length-2],lh=g[g.length-1],cols={R:[],L:[]};
  for(const[hand,st,ya,yb]of[['R',rh,rh.top-3.2*rh.s,(rh.bot+lh.top)/2],['L',lh,(rh.bot+lh.top)/2,lh.bot+3.2*lh.s]]){
   const s=st.s,cand=[];
   for(let y=Math.round(ya);y<=yb;y+=1)for(let x=Math.round(st.x0+3*s);x<=st.x1-s*.4;x+=1){
    const core=D(x,y,.8*s,.55*s);let sc=0;
    if(core>.85){if(D(x-1.05*s,y,.8*s,.55*s)<.55&&D(x+1.05*s,y,.8*s,.55*s)<.55)sc=core}
    else if(core>.25&&core<.75){const inner=D(x,y,.32*s,.2*s),top=D(x,y-.36*s,.5*s,.14*s),bot=D(x,y+.36*s,.5*s,.14*s),lf=D(x-.5*s,y,.14*s,.36*s),rt=D(x+.5*s,y,.14*s,.36*s);
     if(inner<.12&&top>.35&&bot>.35&&lf>.3&&rt>.3&&D(x-1.15*s,y,.7*s,.5*s)<.35&&D(x+1.15*s,y,.7*s,.5*s)<.35&&D(x-.45*s,y-1.2*s,.2*s,.6*s)<.5)sc=.7}
    if(sc)cand.push({x,y,sc})}
   cand.sort((a,b)=>b.sc-a.sc);const heads=[];for(const p of cand)if(!heads.some(h=>Math.abs(h.x-p.x)<.7*s&&Math.abs(h.y-p.y)<.45*s))heads.push(p);
   heads.sort((a,b)=>a.x-b.x);for(const h of heads){const col=cols[hand][cols[hand].length-1];if(col&&h.x-col.x<.6*s){col.ys.push(h.y);col.x=(col.x*(col.ys.length-1)+h.x)/col.ys.length}else cols[hand].push({x:h.x,ys:[h.y]})}}
  out.push({rh,lh,cols})}
 return out}

/* ---------- crops with labels for Claude ---------- */
function crops(cv,systems){const res=[];let nR=0,nL=0;
 for(const sy of systems){const s=sy.rh.s,x0=Math.max(0,Math.min(sy.rh.x0,sy.lh.x0)-s),x1=Math.min(cv.width,Math.max(sy.rh.x1,sy.lh.x1)+s),y0=Math.max(0,sy.rh.top-4.5*s),y1=Math.min(cv.height,sy.lh.bot+5.5*s);
  const k=document.createElement('canvas');k.width=x1-x0;k.height=y1-y0;const g=k.getContext('2d');g.drawImage(cv,x0,y0,k.width,k.height,0,0,k.width,k.height);
  g.font=`700 ${Math.round(.95*s)}px Inter,Arial,sans-serif`;g.textAlign='center';g.textBaseline='middle';
  for(const hand of['R','L']){const st=hand==='R'?sy.rh:sy.lh;sy.cols[hand].forEach((c,i)=>{c.id=hand+(hand==='R'?++nR:++nL);
   const y=Math.max(st.bot,...c.ys)+(1.5+(i%2)*1.05)*s-y0,x=c.x-x0,w=g.measureText(c.id).width+4;
   g.fillStyle='#fff';g.fillRect(x-w/2,y-.55*s,w,1.1*s);g.fillStyle=hand==='R'?'#d0021b':'#0a3fd8';g.fillText(c.id,x,y)})}
  res.push(k)}
 return{canvases:res,nR,nL}}

/* ---------- the run ---------- */
$('fgGo').onclick=async()=>{if(busy||!RS.score)return;busy=true;$('fgGo').disabled=true;note('');$('fgTips').innerHTML='';pages=[];$('fgOut').innerHTML='';
 const S=RS.score,n=+$('fgPages').value,sample=await RS.sample;let tips=[],found=0;
 let maxImg=6;if(sample){try{const lim=await sample.limits();maxImg=!lim||!lim.images?0:typeof lim.images==='number'?lim.images:(lim.images.max||6)}catch(e){}}
 for(let p=1;p<=n;p++){prog((p-1)/n);
  const pg=await S.doc.getPage(p),v0=pg.getViewport({scale:1}),vp=pg.getViewport({scale:Math.min(4,1800/v0.width)}),cv=document.createElement('canvas');cv.width=Math.round(vp.width);cv.height=Math.round(vp.height);
  const g=cv.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,cv.width,cv.height);await pg.render({canvasContext:g,viewport:vp}).promise;
  const systems=detect(g.getImageData(0,0,cv.width,cv.height),cv.width,cv.height),pageObj={p,vp,cv,systems,url:'',tips:[]};pages.push(pageObj);
  const cols=systems.flatMap(s=>['R','L'].flatMap(h=>s.cols[h].map(c=>(c.hand=h,c.st=h==='R'?s.rh:s.lh,c))));found+=cols.length;pageObj.cols=cols;
  const {canvases,nR,nL}=crops(cv,systems);
  pageObj.url=URL.createObjectURL(await new Promise(r=>cv.toBlob(r,'image/png')));drawPage(pageObj);
  if(!sample||!maxImg||!cols.length)continue;
  for(let i=0;i<canvases.length;i+=maxImg){const part=canvases.slice(i,i+maxImg),blobs=await Promise.all(part.map(k=>new Promise(r=>k.toBlob(r,'image/png'))));
   const ids=systems.slice(i,i+maxImg).flatMap(s=>[...s.cols.R,...s.cols.L].map(c=>c.id));
   const prompt=`You are an expert piano teacher writing fingering for a ${$('fgLvl').value} pianist with ${$('fgHand').value} hands.
The ${blobs.length} attached image${blobs.length>1?'s are consecutive systems':' is one system'} of page ${p} of a piano score. Under every note or chord there is a small label, horizontally aligned with it: red labels R# below the right-hand (upper) staff, blue labels L# below the left-hand (lower) staff.
For each label give the finger (1 = thumb, 5 = little finger). For a chord give fingers from the top note down separated by "/", e.g. "5/3/1". If a label is not under a real notehead (clef, key or time signature, accidental, rest, dot, text), give "x".
${$('fgDen').value==='all'?'Give a finger for every note.':'Give fingers only where they matter: the first note of each passage, position shifts, thumb-unders, finger crossings and awkward spots; give "" elsewhere.'}
Read the clefs, key signature and accidentals. Use standard, comfortable fingering: scale and arpeggio fingerings, thumb-under and finger-over in runs, avoid the thumb on black keys in fast passages, keep the hand in one position where possible and plan shifts ahead. Fit the hand size.
Labels in these images: ${ids.join(', ')}.
Reply with JSON only: {"fingers":{"R1":"1","L1":"5/3/1"},"tips":["up to 3 short notes on the trickiest spots, naming the labels"]}`;
   try{const r=await sample(prompt,{images:blobs,modelTier:'complex'}),j=JSON.parse(r.text.slice(r.text.indexOf('{'),r.text.lastIndexOf('}')+1));
    for(const c of cols)if(j.fingers&&c.id in j.fingers){const f=String(j.fingers[c.id]).trim();if(f==='x'||f==='X')c.skip=true;else if(/^[1-5](\s*\/\s*[1-5])*$/.test(f))c.f=f.replace(/\s/g,'')}
    if(Array.isArray(j.tips))tips.push(...j.tips.slice(0,3).map(t=>`Page ${p}: ${t}`))}
   catch(e){note(e&&e.code==='rate_limited'?'Claude is busy; some systems were skipped. Try again in a minute.':e&&e.code==='not_granted'?'Claude access is off for this page, so add fingering by tapping the notes.':'Some systems could not be fingered. Tap the notes to add fingering by hand.')}
   prog((p-1+(i+maxImg)/Math.max(1,canvases.length))/n);drawPage(pageObj)}}
 prog(null);busy=false;$('fgGo').disabled=false;$('fgSave').disabled=!pages.length;
 if(!found)note('No piano staves were found. Fingering works on engraved piano scores (two staves joined at the left), not on handwritten or low-resolution scans.');
 else if(!sample)note('Claude is not available in this view, so automatic fingering is off. Tap any marked note to type a finger, then save the PDF.');
 $('fgTips').innerHTML=tips.map(t=>`<li>${esc(t)}</li>`).join('')};

/* ---------- drawing and editing ---------- */
function pos(c){const st=c.st,s=st.s,trad=$('fgPos').value==='trad',lines=c.f?c.f.split('/').length:1,lh=1.05*s;
 if(trad&&c.hand==='R')return[c.x,Math.min(st.top-.4*s,...c.ys)-1.1*s-(lines-1)*lh/2];
 return[c.x,Math.max(st.bot+.4*s,...c.ys)+1.1*s+(lines-1)*lh/2]}
function drawPage(P){let el=document.getElementById('fp'+P.p);
 if(!el){el=document.createElement('figure');el.className='fpage';el.id='fp'+P.p;el.innerHTML=`<div class="fimg"><img alt="Page ${P.p} with fingering"><div class="flayer"></div></div><figcaption>Page ${P.p}</figcaption>`;$('fgOut').append(el)}
 const img=el.querySelector('img');if(img.src!==P.url&&P.url)img.src=P.url;
 const W=P.cv.width,H=P.cv.height,edit=$('fgEdit').checked,s0=P.systems[0]?P.systems[0].rh.s:16;
 el.querySelector('.fimg').style.setProperty('--fs',(1.05*s0/W*100).toFixed(3));
 el.querySelector('.flayer').innerHTML=(P.cols||[]).map((c,i)=>{if(c.skip&&!edit)return'';const[x,y]=pos(c);const empty=!c.f;if(empty&&!edit)return'';
  return`<button type="button" class="fn ${empty?'e':''} ${c.skip?'sk':''}" data-p="${P.p}" data-i="${i}" style="left:${(x/W*100).toFixed(3)}%;top:${(y/H*100).toFixed(3)}%" aria-label="${c.hand==='R'?'Right':'Left'} hand note, finger ${c.f||'none'}">${empty?'':c.f.split('/').join('\n')}</button>`}).join('');
 const cnt=(P.cols||[]).filter(c=>c.f).length;el.querySelector('figcaption').textContent=`Page ${P.p} · ${cnt} fingered of ${(P.cols||[]).filter(c=>!c.skip).length} notes and chords found`}
const redraw=()=>pages.forEach(drawPage);
$('fgPos').onchange=redraw;$('fgEdit').onchange=redraw;
$('fgOut').onclick=e=>{const b=e.target.closest('.fn');if(!b)return;const P=pages.find(p=>p.p===+b.dataset.p),c=P.cols[+b.dataset.i];
 const inp=document.createElement('input');inp.type='text';inp.className='fin';inp.value=c.f||'';inp.style.left=b.style.left;inp.style.top=b.style.top;inp.setAttribute('aria-label','Finger, 1 to 5; chords like 5/3/1');inp.inputMode='numeric';
 b.replaceWith(inp);inp.focus();inp.select();let done=false;
 const fin=ok=>{if(done)return;done=true;if(ok){const v=inp.value.replace(/[\s,.-]+/g,'/').replace(/^\/|\/$/g,'');if(!v){c.f='';}else if(/^[1-5](\/[1-5])*$/.test(v)){c.f=v;c.skip=false}}drawPage(P)};
 inp.onkeydown=k=>{if(k.key==='Enter')fin(true);else if(k.key==='Escape')fin(false)};inp.onblur=()=>fin(true)};

/* ---------- save ---------- */
const load=src=>new Promise((ok,no)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=no;document.head.append(s)});
$('fgSave').onclick=async()=>{const btn=$('fgSave');btn.disabled=true;note('');
 try{if(!window.PDFLib)await load(LIBPDF);const{PDFDocument,StandardFonts,rgb}=window.PDFLib;
  const doc=await PDFDocument.load(RS.score.bytes.slice(0),{ignoreEncryption:true}),font=await doc.embedFont(StandardFonts.HelveticaBold);
  for(const P of pages){const page=doc.getPage(P.p-1),sc=P.vp.scale;
   for(const c of P.cols)if(c.f&&!c.skip){const parts=c.f.split('/'),[x,y]=pos(c),size=1.05*c.st.s/sc,lh=1.05*c.st.s;
    parts.forEach((f,k)=>{const yy=y+(k-(parts.length-1)/2)*lh,[px,py]=P.vp.convertToPdfPoint(x,yy),w=font.widthOfTextAtSize(f,size);
     page.drawText(f,{x:px-w/2,y:py-size*.36,size,font,color:rgb(.08,.2,.62)})})}}
  const bytes=await doc.save(),name=RS.score.name.replace(/\.pdf$/i,'')+' (fingered).pdf',dl=window.claude&&window.claude.use?await window.claude.use('downloads').catch(()=>null):null;
  if(dl){try{await dl.save({filename:name,data:new Blob([bytes],{type:'application/pdf'})})}catch(e){if(e&&e.code!=='declined')note(e&&e.code==='host_unavailable'?'This app cannot save files. Open the page in a browser to save the PDF.':'The PDF could not be saved here.')}}
  else{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([bytes],{type:'application/pdf'}));a.download=name;document.body.append(a);a.click();a.remove()}}
 catch(e){note('The fingered PDF could not be built. The original file may be protected.')}
 btn.disabled=false};
}
