{
const $=id=>document.getElementById(id),esc=RS.esc,{W,T}=window.REP,INS=window.REP.INS||{};
const KIND={piano:'p',strings:'s',brass:'b',winds:'w'},TEACH={v:'voice teacher and vocal coach',p:'piano teacher',s:'string teacher',b:'brass teacher',w:'woodwind teacher'};
const LANG={it:'Italian',de:'German',fr:'French',en:'English',es:'Spanish'};
const VOICE={S:'Soprano',M:'Mezzo',A:'Contralto',CT:'Countertenor',T:'Tenor',Bar:'Baritone',B:'Bass',any:'Any voice'};
const LEVEL=['','Beginner','Early intermediate','Intermediate','Advanced','Professional'];
const REGIONS=['Italy','Germany & Austria','France','Britain & Ireland','Spain','Russia','Poland','Czech lands','Hungary','Scandinavia','Armenia','Americas'];
let kind='',region='',favOnly=false,limit=40,open=-1;
let fav=new Set();try{fav=new Set(JSON.parse(localStorage.getItem('rs-fav')||'[]'))}catch(e){}
const saveFav=()=>{try{localStorage.setItem('rs-fav',JSON.stringify([...fav]))}catch(e){}};
const key=w=>w.c+'|'+w.t;
W.forEach((w,i)=>w.i=i);

const fillC=k=>{const used=new Set(W.filter(w=>!k||w.k===k).flatMap(w=>w.g)),cur=$('fc').value;
 $('fc').innerHTML='<option value="">Any challenge</option>'+Object.entries(T).filter(([c])=>used.has(c)).sort((a,b)=>a[1][0].localeCompare(b[1][0])).map(([c,v])=>`<option value="${c}">${esc(v[0])}</option>`).join('');
 $('fc').value=used.has(cur)?cur:''};
fillC('');

const norm=s=>s.normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase();
W.forEach(w=>w.s=norm([w.t,w.c,w.f,w.n,w.r,w.e,LANG[w.l]||'',w.k==='v'?'voice song aria':w.k==='p'?'piano':(INS[w.ins]?.[0]||'')+(w.g.includes('au')?' orchestral excerpt audition':' solo'),w.g.map(g=>T[g]?.[0]).join(' ')].join(' ')));

function filtered(ignoreRegion){
 const ins=$('fi').value,q=norm($('q').value.trim()).split(/\s+/).filter(Boolean),l=$('fl').value,v=$('fv').value,e=$('fe').value,d=+$('fd').value,c=$('fc').value;
 return W.filter(w=>(!kind||w.k===kind)&&(!ins||w.ins===ins)&&(!l||w.l===l)&&(!v||(w.k==='v'&&(w.v==='any'||w.v.split(',').includes(v)||w.v.includes('any'))))&&(!e||w.e===e)&&(!$('fa').checked||(RS.accompFor&&RS.accompFor(w)))&&(!d||w.d===d)&&(!c||w.g.includes(c))&&(ignoreRegion||!region||w.r===region)&&(!favOnly||fav.has(key(w)))&&q.every(t=>w.s.includes(t)))}

const dots=d=>`<span class="dots" title="Difficulty ${d} of 5">${[1,2,3,4,5].map(i=>`<i class="${i<=d?'f':''}"></i>`).join('')}</span>`;
function row(w){const isO=open===w.i,voices=w.v?w.v.split(',').map(x=>VOICE[x]||x).join(', '):'';
 return`<div class="item"><button type="button" class="ihead" data-i="${w.i}" aria-expanded="${isO}">
  <div><div class="it">${esc(w.t)}</div><div class="ic">${esc(w.c)}${w.f?' · '+esc(w.f):''} · ${esc(w.r)}, ${esc(w.e)}</div>
   <div class="tags">${w.k==='v'?`<span class="tag l">${LANG[w.l]}</span><span class="tag">${esc(voices)}</span>`:w.k==='p'?'<span class="tag l">Piano</span>':`<span class="tag l">${esc(INS[w.ins]?.[0]||'')}</span>`}${w.g.filter(g=>g!=='au').slice(0,3).map(g=>`<span class="tag">${esc(T[g][0])}</span>`).join('')}</div></div>
  <div>${dots(w.d)}<span class="dlabel">${LEVEL[w.d]}</span></div></button>
  <div class="detail" ${isO?'':'hidden'}>${isO?detail(w):''}</div></div>`}

function detail(w){
 return`<div><h4>Technical challenges</h4><ul class="chal">${w.g.map(g=>`<li><b>${esc(T[g][0])}</b><span>${esc(T[g][1])}</span></li>`).join('')}</ul>
  <div class="ai" id="ai${w.i}"></div></div>
 <div><dl class="meta"><dt>Composer</dt><dd>${esc(w.c)} (${esc(w.y)})</dd><dt>From</dt><dd>${esc(w.f||'–')}</dd>${INS[w.ins]?`<dt>Instrument</dt><dd>${esc(INS[w.ins][0])}${w.g.includes('au')?' (orchestral excerpt)':''}</dd>`:''}<dt>Region</dt><dd>${esc(w.r)}</dd><dt>Era</dt><dd>${esc(w.e)}</dd>
  ${w.k==='v'?`<dt>Language</dt><dd>${LANG[w.l]}</dd><dt>Voice</dt><dd>${esc(w.v.split(',').map(x=>VOICE[x]||x).join(', '))}</dd><dt>Piano part</dt><dd>${w.pp?LEVEL[w.pp]+' ('+w.pp+'/5)':'–'}</dd>`:''}
  <dt>Difficulty</dt><dd>${w.d}/5 · ${LEVEL[w.d]}</dd>${w.m?`<dt>Marking</dt><dd>${esc(w.m)}</dd>`:''}</dl>
  <p style="margin:0 0 14px">${esc(w.n)}</p>
  <div class="row"><button type="button" class="pill ${fav.has(key(w))?'on':''}" data-fav="${w.i}">${fav.has(key(w))?'♥ In my list':'♡ Add to my list'}</button>
  ${w.m&&RS.markBpm&&RS.markBpm(w.m)?`<button type="button" class="pill" data-met="${w.i}">Metronome at ${RS.markBpm(w.m)}</button>`:''}
  ${RS.openListening?`<button type="button" class="pill" data-ls="${w.i}">Listen</button>`:''}
  ${RS.accompFor&&RS.accompFor(w)?`<button type="button" class="pill acc" data-acm="${w.i}">Sing with the piano</button>`:''}
  ${w.k==='v'?`<button type="button" class="pill" data-tr="${w.i}">IPA and translation</button>`:''}
  <button type="button" class="pill acc" data-ask="${w.i}" ${RS.hasSample?'':'hidden'}>Ask Claude for a full breakdown</button></div></div>`}

function render(){
 const all=filtered(true),list=filtered(false);
 const order=$('fs').value;list.sort((a,b)=>order==='d'?a.d-b.d||a.c.localeCompare(b.c):order==='-d'?b.d-a.d||a.c.localeCompare(b.c):order==='c'?a.c.localeCompare(b.c)||a.t.localeCompare(b.t):a.t.localeCompare(b.t));
 const cnt={};for(const w of all)cnt[w.r]=(cnt[w.r]||0)+1;
 $('regions').innerHTML=`<button type="button" class="pill ${region?'':'on'}" data-r="">${'sbw'.includes(kind)?'All regions':'All Europe'} <b>${all.length}</b></button>`+REGIONS.filter(r=>cnt[r]).map(r=>`<button type="button" class="pill ${region===r?'on':''}" data-r="${esc(r)}">${esc(r)} <b>${cnt[r]}</b></button>`).join('');
 $('rcount').textContent=list.length?`${list.length} ${list.length===1?'piece':'pieces'}${favOnly?' in your list':''}`:'No pieces match';
 $('rlist').innerHTML=list.length?list.slice(0,limit).map(row).join(''):'<p class="empty">Try fewer filters, or a different spelling.</p>';
 $('rmore').hidden=list.length<=limit;$('rmore').textContent=`Show more (${list.length-limit} left)`;
 $('fav').classList.toggle('on',favOnly)}

let tmr=0;$('q').oninput=()=>{clearTimeout(tmr);tmr=setTimeout(()=>{limit=40;render()},120)};
for(const id of['fl','fv','fa','fi','fe','fd','fc','fs'])$(id).onchange=()=>{limit=40;if(id==='fl'||id==='fv'||id==='fa'){if(id==='fa'&&!$(id).checked){render();return}if($(id).value&&kind!=='v')setKind('v')}render()};
const setKind=k=>{kind=k;for(const b of document.querySelectorAll('#v-repertoire .seg button'))b.classList.toggle('on',b.dataset.k===k);if(k==='p'){$('fl').value='';$('fv').value=''}};
document.querySelector('#v-repertoire .seg').onclick=e=>{const b=e.target.closest('button');if(!b)return;setKind(b.dataset.k);limit=40;render()};
$('regions').onclick=e=>{const b=e.target.closest('[data-r]');if(!b)return;region=b.dataset.r;limit=40;render()};
$('fav').onclick=()=>{favOnly=!favOnly;render()};
$('rmore').onclick=()=>{limit+=40;render()};
$('rlist').onclick=e=>{
 const h=e.target.closest('.ihead');if(h){const i=+h.dataset.i;open=open===i?-1:i;render();return}
 const f=e.target.closest('[data-fav]');if(f){const w=W[+f.dataset.fav];fav.has(key(w))?fav.delete(key(w)):fav.add(key(w));saveFav();render();return}
 const m=e.target.closest('[data-met]');if(m){const w=W[+m.dataset.met];RS.setTempo&&RS.setTempo(RS.markBpm(w.m));RS.go('metronome');return}
 const ls=e.target.closest('[data-ls]');if(ls){RS.openListening(W[+ls.dataset.ls]);return}
 const am=e.target.closest('[data-acm]');if(am){const s=RS.accompFor(W[+am.dataset.acm]);if(s&&RS.openAccomp)RS.openAccomp(s);return}
 const tr=e.target.closest('[data-tr]');if(tr){RS.openTranslation&&RS.openTranslation(W[+tr.dataset.tr]);return}
 const a=e.target.closest('[data-ask]');if(a)ask(W[+a.dataset.ask],a)};

async function ask(w,btn){
 const box=$('ai'+w.i),sample=await RS.sample;if(!sample)return;btn.disabled=true;box.innerHTML='<p>Asking Claude…</p>';
 const prompt=`You are an expert ${TEACH[w.k]} for classical musicians. Give a practical technical breakdown of "${w.t}" by ${w.c}${w.f?' ('+w.f+')':''}${w.k==='v'?' for '+w.v.split(',').map(x=>VOICE[x]||x).join('/')+' in '+LANG[w.l]:w.k==='p'?' for solo piano':' for '+(INS[w.ins]?.[0]||'the instrument')+(w.g.includes('au')?', as an orchestral audition excerpt':'')}.
Only mention bar numbers if you are certain; otherwise describe the place ("the cadenza", "second verse", "the coda").
Reply with JSON only: {"overview":"2 sentences","challenges":[{"name":"short","where":"where in the piece","why":"what makes it hard","practice":"a concrete exercise"}],"plan":["4 to 6 practice steps in order"],"listen":"one sentence on what to listen for in recordings"}`;
 try{let r;try{r=await sample.json(prompt)}catch(e){if(e&&e.code)throw e;const t=await sample(prompt);r=JSON.parse(t.text.replace(/^[^{]*/,'').replace(/[^}]*$/,''))}
  box.innerHTML=`<h4>Claude's breakdown</h4><p>${esc(r.overview)}</p><ul class="chal">${(r.challenges||[]).map(c=>`<li><b>${esc(c.name)}${c.where?' · '+esc(c.where):''}</b><span>${esc(c.why)} <br><strong>Practice:</strong> ${esc(c.practice)}</span></li>`).join('')}</ul>
  ${r.plan?.length?`<h4 style="margin-top:14px">Practice plan</h4><ol class="plan">${r.plan.map(p=>`<li>${esc(p)}</li>`).join('')}</ol>`:''}${r.listen?`<p class="small">${esc(r.listen)}</p>`:''}`}
 catch(e){box.innerHTML=`<p class="err">${e&&e.code==='rate_limited'?'Claude is busy. Try again in a minute.':'Could not get a breakdown right now.'}</p>`;btn.disabled=false}}

const LEAD={s:['String repertoire','Concertos, sonatas, pieces and orchestral audition excerpts for violin, viola, cello and double bass, each graded 1–5 with its main technical challenges and how to practise them.'],
 b:['Brass repertoire','Concertos, solo pieces and orchestral audition excerpts for trumpet, horn, trombone, euphonium and tuba, each graded 1–5 with its challenges.'],
 w:['Woodwind repertoire','Concertos, sonatas and orchestral audition excerpts for flute, oboe, clarinet, bassoon and saxophone, each graded 1–5 with its challenges.'],v:['Vocal repertoire','Arias and songs in Italian, German, French, English and Spanish from across Europe, each graded 1–5 with its main technical challenges and how to practise them.'],p:['Piano repertoire','Piano works from across Europe, each graded 1–5 with its main technical challenges and how to practise them.']};
addEventListener('rs-view',e=>{if(e.detail!=='repertoire')return;const k=KIND[RS.sec]||'v';
 if(kind!==k){setKind(k);open=-1;limit=40;fillC(k);const used=new Set(W.filter(w=>w.k===k).map(w=>w.ins));
  $('fi').innerHTML='<option value="">Any instrument</option>'+Object.entries(INS).filter(([c,[,kk]])=>kk===k&&used.has(c)).map(([c,[n]])=>`<option value="${c}">${esc(n)}</option>`).join('');$('fi').value=''}
 $('fiF').hidden=!'sbw'.includes(k);
 document.querySelector('#v-repertoire h1').textContent=LEAD[k][0];document.querySelector('#v-repertoire .lead').textContent=LEAD[k][1];
 $('q').placeholder=k==='v'?'Search title, composer, opera, language, challenge…':k==='p'?'Search title, composer, challenge…':'Search title, composer, instrument, "excerpt", challenge…';
 for(const id of['fl','fv','fa'])$(id).closest('.field').hidden=k!=='v';if(k!=='v')$('fa').checked=false;render()});
RS.sample.then(s=>{RS.hasSample=!!s;if(s&&open>=0)render()});
render();
}
