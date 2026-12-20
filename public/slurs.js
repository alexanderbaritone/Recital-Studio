{
/* Brass: lip slurs written out and played, and a chart of the harmonic series for every valve combination or slide position
   with each note's tuning tendency. */
const $=id=>document.getElementById(id),M=window.MUS,N=window.INST,esc=RS.esc;
const fam=()=>'brass';
const VALVES=['0','2','1','1-2','2-3','1-3','1-2-3'],COMBO=[0,0,0,5,10,20,30];
const PAT=[['2-3-4-3-2',[2,3,4,3,2]],['3-4-5-4-3',[3,4,5,4,3]],['4-5-6-5-4',[4,5,6,5,4]],['2-3-4-5-6-5-4-3-2',[2,3,4,5,6,5,4,3,2]],['Octaves 2-4-2',[2,4,2]],['4-6-8-6-4',[4,6,8,6,4]],['3-4-5-6-8-6-5-4-3',[3,4,5,6,8,6,5,4,3]],['6-8-10-8-6 (horn)',[6,8,10,8,6]],['8-9-10-12-10-9-8 (horn)',[8,9,10,12,10,9,8]]];
let st={pat:0,combo:0,all:true,unit:2,bpm:72,count:true};try{Object.assign(st,JSON.parse(localStorage.getItem('rs-slur')||'{}'))}catch(e){}
const keep=()=>{try{localStorage.setItem('rs-slur',JSON.stringify(st))}catch(e){}};
const id=()=>N.get('brass'),I=()=>N.LIST[id()];
const label=c=>I().slide?`Position ${c+1}`:c===0?'Open (0)':`Valves ${VALVES[c]}`;
// concert pitch of partial n on combination c, and its tendency in cents
const partial=(n,c)=>{const exact=I().f+12*Math.log2(n)-c,m=Math.round(exact);return{m,cents:(exact-m)*100+(I().slide?0:COMBO[c])}};
let ex=null;
function make(){const P=PAT[st.pat][1],combos=st.all?[0,1,2,3,4,5,6]:[st.combo],u=st.unit,bars=[];let cur=[],pos=0;
 const flush=()=>{if(pos%16){let r=16-pos%16;for(const v of[8,4,2,1])while(r>=v){cur.push({rest:true,len:v});r-=v}}if(cur.length)bars.push(cur);cur=[];pos=0};
 for(const c of combos){P.forEach((n,i)=>{const p=partial(n,c),w=N.written(id(),p.m),last=i===P.length-1;let len=u;
   if(last){const room=16-pos%16;len=[8,6,4,3,2,1].find(v=>v<=Math.min(8,room)&&v>=u)||u}
   cur.push({len,keys:[N.vkey(w)],midi:p.m,name:N.name(w),n,c,slur:i===0?'start':last?'end':'',lab:i===0?(I().slide?String(c+1):VALVES[c]):''});pos+=len;if(pos%16===0){bars.push(cur);cur=[]}});
  flush()}
 // a slur never crosses a bar line in the drawing: each bar's notes get their own slur
 for(const b of bars){const ns=b.filter(x=>!x.rest);ns.forEach((x,i)=>x.slur=ns.length<2?'':i===0?'start':i===ns.length-1?'end':'')}
 ex={bars};draw();info()}
function draw(){if(!ex)return;const box=$('slPaper');
 if(!M.VF){box.innerHTML='<p class="sswait">Loading the notation…</p>';M.loadVF().then(draw).catch(()=>{box.innerHTML='<p class="sswait">The music notation could not load. Check your connection and reload the page.</p>'});return}
 M.engrave(box,{key:'C',ts:'4/4',clefs:[I().clef],bars:ex.bars.map(b=>[b]),label:`Lip slurs for ${I().n}: ${PAT[st.pat][0]}`})}
function info(){const P=PAT[st.pat][1];$('slInfo').innerHTML=`<span><b>${esc(I().n)}</b></span><span>Partials ${P.join('–')}</span><span>${st.all?(I().slide?'All seven positions':'All seven valve combinations'):label(st.combo)}</span><span>${N.transNote(id())}</span>`}
function btns(){const p=M.playing();$('slPlay').textContent=p==='sl'?'Stop':'Play what is written';$('slPlay').classList.toggle('on',p==='sl')}
function play(){if(M.playing()==='sl'){M.stop();return}if(!ex)return;const s=60/st.bpm/4,ci=st.count?M.countIn('4/4',st.bpm):{clicks:[],dur:0},ev=[];let at=ci.dur;
 for(const x of ex.bars.flat()){if(!x.rest)ev.push({m:x.midi,at,dur:x.len*s,sn:x.sn,vol:.2});at+=x.len*s}
 M.play('sl',ev,{clicks:ci.clicks,kind:'brass',onEnd:()=>setTimeout(btns)});btns()}
// harmonic series chart
function chart(){const n=I().max,parts=Array.from({length:n-1},(_,i)=>i+2);
 $('slChart').innerHTML=`<thead><tr><th>${I().slide?'Position':'Valves'}</th>${parts.map(p=>`<th class="n">${p}</th>`).join('')}</tr></thead><tbody>`+
  [0,1,2,3,4,5,6].map(c=>`<tr><th scope="row">${I().slide?c+1:VALVES[c]}</th>${parts.map(p=>{const q=partial(p,c),w=N.written(id(),q.m);if(q.m<I().lo-2||q.m>I().hi+2)return'<td></td>';const ct=Math.round(q.cents),cls=Math.abs(ct)<=8?'ok':Math.abs(ct)<=20?'mid':'bad';
   return`<td class="n"><button type="button" class="hs ${cls}" data-m="${q.m}" title="Partial ${p}: concert ${N.name(q.m)}, ${ct>0?'+':''}${ct} cents">${esc(N.name(w))}<small>${ct>0?'+':''}${ct}</small></button></td>`}).join('')}</tr>`).join('')+'</tbody>'}
$('slChart').onclick=e=>{const b=e.target.closest('[data-m]');if(!b)return;M.play('hs',[{m:+b.dataset.m,at:0,dur:1.2,vol:.2}],{kind:'brass'})};
// controls
const upd=N.bind($('slIns'),fam,()=>{fill();make();chart()});
function fill(){const mx=I().max;$('slPat').innerHTML=PAT.map(([t,p],i)=>Math.max(...p)<=mx?`<option value="${i}">${t}</option>`:'').join('');if(Math.max(...PAT[st.pat][1])>mx)st.pat=0;$('slPat').value=st.pat;
 $('slCombo').innerHTML=`<option value="all">${I().slide?'All seven positions':'All seven valve combinations'}</option>`+[0,1,2,3,4,5,6].map(c=>`<option value="${c}">${label(c)}</option>`).join('');$('slCombo').value=st.all?'all':st.combo;
 $('slUnit').value=st.unit;$('slBpm').value=st.bpm;$('slCi').checked=st.count;$('slChartT').textContent=I().slide?'Harmonic series in every slide position':'Harmonic series on every valve combination'}
$('slPat').onchange=()=>{st.pat=+$('slPat').value;keep();M.stop();make()};
$('slCombo').onchange=()=>{const v=$('slCombo').value;st.all=v==='all';if(!st.all)st.combo=+v;keep();M.stop();make()};
$('slUnit').onchange=()=>{st.unit=+$('slUnit').value;keep();M.stop();make()};
$('slBpm').onchange=()=>{st.bpm=Math.min(200,Math.max(30,+$('slBpm').value||72));$('slBpm').value=st.bpm;keep()};
$('slCi').onchange=()=>{st.count=$('slCi').checked;keep()};
$('slPlay').onclick=play;
const ro=new ResizeObserver(()=>{if(ex&&M.VF&&!$('v-slurs').hidden){const w=$('slPaper').clientWidth;if(Math.abs(w-(ro.w||0))>4){ro.w=w;M.stop();draw()}}});ro.observe($('slPaper'));
addEventListener('rs-view',e=>{if(e.detail!=='slurs')return;upd();fill();make();chart();btns()});
}
