{
/* Practice by month: a bar per day (minutes, app time plus time logged away from the app), the daily goal as a
   dashed line, a summary, where the time went by section, and the same numbers as a table. */
const $=id=>document.getElementById(id);
const SECN={voice:'Voice',piano:'Piano',conduct:'Conducting',strings:'Strings',brass:'Brass',winds:'Woodwinds',other:'Other tools'};
const dk=(y,m,d)=>`${y}-${String(m+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
const fmtM=m=>{m=Math.round(m);if(m<60)return m+' min';const h=Math.floor(m/60),r=m%60;return r?`${h} h ${r} min`:`${h} h`};
let ym=null,act=-1,table=false;
const now=()=>{const d=new Date();return{y:d.getFullYear(),m:d.getMonth()}};
function data(){const L=RS.practiceLog?RS.practiceLog():{days:{},goal:10,today:''},{y,m}=ym,n=new Date(y,m+1,0).getDate(),rows=[];
 for(let d=1;d<=n;d++){const k=dk(y,m,d),D=L.days[k]||{},app=(D.s||0)/60,away=D.m||0,tot=app+away,date=new Date(y,m,d,12);
  rows.push({d,k,date,app,away,tot,ok:!!(D.ok||tot>=L.goal),fut:k>L.today,today:k===L.today,x:D.x||{}})}
 return{rows,goal:L.goal,L}}
function nice(max){const steps=[5,10,15,20,30,45,60,90,120,180,240];const t=max/4;for(const s of steps)if(s>=t)return s;return Math.ceil(t/60)*60}
function draw(){if($('v-streak').hidden)return;if(!ym)ym=now();const {rows,goal,L}=data(),{y,m}=ym,cur=now();
 $('stMonth').textContent=new Date(y,m,1).toLocaleDateString(undefined,{month:'long',year:'numeric'});
 const first=Object.keys(L.days).sort()[0];$('stPrev').disabled=!first||dk(y,m,1)<=first.slice(0,8)+'01';$('stNext').disabled=y>cur.y||(y===cur.y&&m>=cur.m);
 // summary
 const past=rows.filter(r=>!r.fut),prac=past.filter(r=>r.tot>=1),total=past.reduce((a,r)=>a+r.tot,0),okd=past.filter(r=>r.ok).length,top=prac.reduce((a,r)=>r.tot>(a?a.tot:0)?r:a,null);
 $('stTot').textContent=fmtM(total);$('stDays').textContent=`${prac.length} of ${past.length}`;$('stOk').textContent=okd;$('stAvg').textContent=prac.length?fmtM(total/prac.length):'–';
 $('stTop').textContent=top?`${fmtM(top.tot)}`:'–';$('stTopD').textContent=top?top.date.toLocaleDateString(undefined,{weekday:'short',day:'numeric',month:'short'}):'';
 $('stEmpty').hidden=total>0;
 // chart
 const box=$('stChart'),W=Math.max(300,box.clientWidth),H=W<520?220:260,L0=40,R=10,T=14,B=28,pw=W-L0-R,ph=H-T-B,n=rows.length,step=pw/n,bw=Math.max(3,step-2);
 const mx=Math.max(goal*1.15,...rows.map(r=>r.tot)),st=nice(mx),top2=Math.ceil(mx/st)*st,Y=v=>T+ph-v/top2*ph;
 let g='';for(let v=0;v<=top2+1e-9;v+=st){const yy=Y(v);g+=`<line class="sgrid" x1="${L0}" x2="${W-R}" y1="${yy}" y2="${yy}"/><text class="sax" x="${L0-6}" y="${yy}" text-anchor="end" dominant-baseline="middle">${v>=60&&v%60===0?v/60+' h':v}</text>`}
 const lab=W<520?[1,8,15,22,29]:[1,5,10,15,20,25,30];let xs='';
 const td=rows.findIndex(r=>r.today);rows.forEach((r,i)=>{if(r.today||(lab.includes(r.d)&&(td<0||Math.abs(i-td)*step>22)))xs+=`<text class="sax${r.today?' now':''}" x="${L0+i*step+step/2}" y="${H-B+16}" text-anchor="middle">${r.d}</text>`});
 let bars='';rows.forEach((r,i)=>{const x=L0+i*step+(step-bw)/2,h=Math.max(0,Y(0)-Y(r.tot));if(r.tot>0){const rr=Math.min(4,bw/2,h),yy=Y(r.tot);
   bars+=`<path class="sbar${i===act?' on':''}" d="M${x},${Y(0)}V${yy+rr}Q${x},${yy} ${x+rr},${yy}H${x+bw-rr}Q${x+bw},${yy} ${x+bw},${yy+rr}V${Y(0)}Z"/>`}
  bars+=`<rect class="shit" data-i="${i}" x="${L0+i*step}" y="${T}" width="${step}" height="${ph+B}"/>`});
 const gy=Y(goal);const gl=`<line class="sgoal" x1="${L0}" x2="${W-R}" y1="${gy}" y2="${gy}"/><text class="sgl" x="${W-R}" y="${gy-6}" text-anchor="end">Goal ${fmtM(goal)}</text>`;
 box.innerHTML=`<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" tabindex="0" aria-label="Minutes practised each day in ${$('stMonth').textContent}. Use the arrow keys to read each day.">${g}<line class="sbase" x1="${L0}" x2="${W-R}" y1="${Y(0)}" y2="${Y(0)}"/>${bars}${gl}${xs}</svg><div class="stip" id="stTip" hidden></div>`;
 if(act>=0)tip(act);
 // where the time went
 const by={};let away=0,unk=0;for(const r of past){away+=r.away;let k=0;for(const [s,v] of Object.entries(r.x)){by[s]=(by[s]||0)+v/60;k+=v/60}unk+=Math.max(0,r.app-k)}
 const items=Object.entries(by).map(([s,v])=>[SECN[s]||s,v]);if(away>=1)items.push(['Away from the app',away]);if(unk>=1)items.push(['Before sections were recorded',unk]);
 items.sort((a,b)=>b[1]-a[1]);const big=Math.max(1,...items.map(x=>x[1]));
 const wl=$('stWhere');wl.innerHTML='';for(const [name,v] of items.filter(x=>x[1]>=.5)){const row=document.createElement('div');row.className='swr';
  const a=document.createElement('span');a.textContent=name;const b=document.createElement('i');const f=document.createElement('b');f.style.width=(v/big*100)+'%';b.append(f);const c=document.createElement('span');c.className='n';c.textContent=fmtM(v);row.append(a,b,c);wl.append(row)}
 $('stWhereH').hidden=!wl.children.length;
 // table
 $('stTblW').hidden=!table;$('stTbl').textContent=table?'Show as a chart':'Show as a table';$('stChart').hidden=table;
 if(table){$('stTb').innerHTML='';for(const r of rows){if(r.fut)continue;const tr=document.createElement('tr');
  for(const [v,cls] of [[r.date.toLocaleDateString(undefined,{weekday:'short',day:'numeric',month:'short'}),''],[fmtM(r.tot),'n'],[r.app>=.5?fmtM(r.app):'–','n'],[r.away?fmtM(r.away):'–','n'],[r.ok?'Reached':'–','']]){const td=document.createElement('td');td.textContent=v;if(cls)td.className=cls;tr.append(td)}
  if(r.today)tr.className='cur';$('stTb').append(tr)}}}
function tip(i){const {rows}=data(),r=rows[i],t=$('stTip'),svg=$('stChart').querySelector('svg');if(!r||!t||!svg){return}
 svg.querySelectorAll('.sbar').forEach(b=>b.classList.remove('on'));const hit=svg.querySelector(`.shit[data-i="${i}"]`);
 const bars=[...svg.querySelectorAll('.sbar')];// highlight the painted bar under this hit area
 const x=+hit.getAttribute('x'),w=+hit.getAttribute('width');bars.forEach(b=>{const bx=+b.getAttribute('d').slice(1).split(',')[0];if(bx>=x&&bx<x+w)b.classList.add('on')});
 t.textContent='';const v=document.createElement('b');v.textContent=r.fut?'–':fmtM(r.tot);const d=document.createElement('span');
 d.textContent=r.date.toLocaleDateString(undefined,{weekday:'long',day:'numeric',month:'long'})+(r.fut?'':r.ok?' · goal reached':r.tot?'':' · no practice');t.append(v,d);
 if(r.away>=1&&r.app>=.5){const e=document.createElement('small');e.textContent=`${fmtM(r.app)} in the app, ${fmtM(r.away)} away`;t.append(e)}
 else if(r.away>=1){const e=document.createElement('small');e.textContent='Logged away from the app';t.append(e)}
 t.hidden=false;const box=$('stChart'),bw=box.clientWidth,cx=x+w/2;t.style.left=Math.max(4,Math.min(bw-t.offsetWidth-4,cx-t.offsetWidth/2))+'px';t.style.top='0px'}
$('stChart').addEventListener('pointermove',e=>{const h=e.target.closest('.shit');if(!h)return;const i=+h.dataset.i;if(i!==act){act=i;tip(i)}});
$('stChart').addEventListener('pointerleave',()=>{act=-1;const t=$('stTip');if(t)t.hidden=true;$('stChart').querySelectorAll('.sbar.on').forEach(b=>b.classList.remove('on'))});
$('stChart').addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;e.preventDefault();const n=data().rows.length;
 act=e.key==='Home'?0:e.key==='End'?n-1:act<0?(e.key==='ArrowLeft'?n-1:0):Math.max(0,Math.min(n-1,act+(e.key==='ArrowLeft'?-1:1)));tip(act)});
$('stChart').addEventListener('focusin',()=>{if(act<0){const {rows}=data();act=Math.max(0,rows.findIndex(r=>r.today));if(act<0)act=0;tip(act)}});
$('stChart').addEventListener('focusout',()=>{act=-1;const t=$('stTip');if(t)t.hidden=true;$('stChart').querySelectorAll('.sbar.on').forEach(b=>b.classList.remove('on'))});
$('stPrev').onclick=()=>{let {y,m}=ym;m--;if(m<0){m=11;y--}ym={y,m};act=-1;draw()};
$('stNext').onclick=()=>{let {y,m}=ym;m++;if(m>11){m=0;y++}ym={y,m};act=-1;draw()};
$('stTbl').onclick=()=>{table=!table;draw()};
new ResizeObserver(()=>{if(!$('v-streak').hidden&&!table)draw()}).observe($('stChart'));
addEventListener('rs-view',e=>{if(e.detail==='streak')draw()});
let pend=0;addEventListener('rs-practice',()=>{if(pend||$('v-streak').hidden)return;pend=setTimeout(()=>{pend=0;draw()},400)});
}
