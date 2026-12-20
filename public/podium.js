{
/* Conductor tab: segment switching and the symphonic score library with a tempo planner. */
const $=id=>document.getElementById(id),esc=RS.esc,W=window.PODIUM;
let seg='lib',cur=W[4].id;
let mine={};try{mine=JSON.parse(localStorage.getItem('rs-podium')||'{}')}catch(e){}
const save=()=>{try{localStorage.setItem('rs-podium',JSON.stringify(mine))}catch(e){}};
function setSeg(s){seg=s;for(const b of document.querySelectorAll('#cSeg button'))b.classList.toggle('on',b.dataset.s===s);$('cLib').hidden=s!=='lib';$('cMark').hidden=s!=='mark';$('cBeat').hidden=s!=='beat';if(s==='beat')dispatchEvent(new Event('resize'))}
addEventListener('rs-view',e=>{if(e.detail==='conductor')setSeg({library:'lib',markup:'mark',beat:'beat'}[RS.tool]||'lib')});
$('cSeg').onclick=e=>{const b=e.target.closest('button');if(b)setSeg(b.dataset.s)};

function list(){const q=$('wq').value.trim().toLowerCase();
 const ws=W.filter(w=>!q||(w.c+' '+w.w+' '+w.mv.map(m=>m.m+' '+m.me).join(' ')).toLowerCase().includes(q));
 $('wlist').innerHTML=ws.length?ws.map(w=>`<button type="button" class="wbtn ${w.id===cur?'on':''}" data-id="${w.id}"><b>${esc(w.w)}</b><span>${esc(w.c)} · ${w.y} · about ${w.dur} min</span></button>`).join(''):'<p class="empty">No works match.</p>'}
$('wq').oninput=list;
$('wlist').onclick=e=>{const b=e.target.closest('[data-id]');if(!b)return;cur=b.dataset.id;list();detail();if(matchMedia('(max-width:760px)').matches)$('wdet').scrollIntoView({behavior:'smooth'})};

const beatsOf=met=>met[2]===3?met[0]/3:met[2]===2?met[0]/2:met[0];
function meterFor(mv){const n=beatsOf(mv.met);if(n===1)return'3/4 in 1';if(n===2)return mv.met[1]===8||mv.met[2]===3?'6/8 in 2':mv.met[1]===2?'2/2':'2/4';if(n===3)return mv.met[2]===3?'9/8 in 3':'3/4';if(n===4)return mv.met[2]===3?'12/8 in 4':'4/4';if(n===5)return/2\+3/.test(mv.b)?'5/4 (2+3)':'5/4 (3+2)';if(n===6)return'6/8 in 6';return'4/4'}

function detail(){const w=W.find(x=>x.id===cur);if(!w)return;
 $('wdet').innerHTML=`<h2>${esc(w.w)}</h2><p class="trby">${esc(w.c)} · ${w.y} · about ${w.dur} minutes</p><p class="worch">${esc(w.o)}</p>
 <div class="row" style="margin:12px 0 22px"><a class="pill" href="https://imslp.org/index.php?search=${encodeURIComponent(w.w.replace(/[",]/g,'')+' '+w.c)}" target="_blank" rel="noopener">Find the full score on IMSLP</a><button type="button" class="pill acc" id="wMark">Mark up a PDF of this score</button></div>
 ${w.mv.map((m,i)=>{const k=w.id+':'+i,val=mine[k]||(m.mm&&m.r?m.r[1]:m.r?Math.round((m.r[0]+m.r[1])/2):null),lo=m.r?Math.round(m.r[0]*.8):0,hi=m.r?Math.round(m.r[1]*1.15):0;
  return`<article class="mv"><div class="mvh"><span class="mvn">${esc(m.t)}</span><div><h3>${esc(m.m)}</h3><p class="mvm"><span>${esc(m.me)}</span><span>${esc(m.k)}</span><span>Beat ${esc(m.b)}</span></p></div></div>
  <p>${esc(m.n)}</p>
  ${m.mm?`<p class="mvmm">Composer's metronome mark: <b>${esc(m.mm)}</b></p>`:''}
  ${m.r?`<div class="tp"><label class="field"><span>Your tempo (${esc(m.u)}) · common range about ${m.r[0]}–${m.r[1]}</span><input type="range" min="${lo}" max="${hi}" value="${val}" data-k="${k}" data-i="${i}"></label><output id="tv${i}">${val}</output></div>`:'<p class="small">Several tempos in this movement: plan each section with the score markup or the metronome.</p>'}
  <div class="row"><button type="button" class="pill" data-met="${i}">Play in metronome</button><button type="button" class="pill" data-beat="${i}">Practise the beat (${esc(meterFor(m))})</button></div></article>`}).join('')}
 <p class="small">Ranges are approximate, from common performance practice. Composer's marks are shown only where the composer left one.</p>`;
 $('wMark').onclick=()=>{RS.markWork&&RS.markWork(w.c+' '+w.w);setSeg('mark');$('cMark').scrollIntoView({behavior:'smooth'})}}
$('wdet').oninput=e=>{const r=e.target.closest('input[type=range]');if(!r)return;mine[r.dataset.k]=+r.value;$('tv'+r.dataset.i).textContent=r.value;save()};
$('wdet').onclick=e=>{const w=W.find(x=>x.id===cur);const m=e.target.closest('[data-met]'),b=e.target.closest('[data-beat]');
 if(m){const mv=w.mv[+m.dataset.met],k=w.id+':'+m.dataset.met,v=mine[k]||(mv.r?(mv.mm?mv.r[1]:Math.round((mv.r[0]+mv.r[1])/2)):null);RS.setMeterUnit(mv.met[0],mv.met[1],mv.met[2]);if(v)RS.setTempo(v);RS.go('metronome')}
 if(b){const mv=w.mv[+b.dataset.beat];RS.beatMeter&&RS.beatMeter(meterFor(mv));const k=w.id+':'+b.dataset.beat,v=mine[k]||(mv.r?Math.round((mv.r[0]+mv.r[1])/2):0);if(v)$('gBpm').value=v;setSeg('beat');$('cBeat').scrollIntoView({behavior:'smooth'})}};
list();detail();setSeg('lib');
}
