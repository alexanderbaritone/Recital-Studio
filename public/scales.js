{
/* Strings and winds: scales against a drone. Any of the 24 keys, written for the instrument (transposed, right clef),
   with bowings or articulations, played back over a tonic drone, plus the cents each degree needs to sound pure. */
const $=id=>document.getElementById(id),M=window.MUS,N=window.INST,esc=RS.esc;
const fam=()=>RS.sec==='winds'?'winds':'strings';
const FORMS={maj:'Major',nat:'Natural minor',harm:'Harmonic minor',mel:'Melodic minor'};
const STEPS={maj:[0,2,4,5,7,9,11],nat:[0,2,3,5,7,8,10],harm:[0,2,3,5,7,8,11],mel:[0,2,3,5,7,9,11]};
const PAT={strings:{sep:['Separate bows',[4],0],s2:['Two notes slurred',[4],2],s4:['Four notes slurred',[4],4],dl:['Dotted: long-short',[6,2],0],ds:['Dotted: short-long',[2,6],0],rep:['Each note four times (sixteenths)',[1,1,1,1],0]},
 winds:{sep:['Tongued',[4],0],s2:['Slurred in twos',[4],2],s4:['Slurred in fours',[4],4],t2:['Slur two, tongue two',[4],-2],dl:['Dotted: long-short',[6,2],0],rep:['Each note four times (sixteenths)',[1,1,1,1],0]}};
// cents from equal temperament for a pure interval above the tonic, by semitones
const JUST={0:[0,'unison'],1:[11.7,'minor 2nd'],2:[3.9,'major 2nd'],3:[15.6,'minor 3rd'],4:[-13.7,'major 3rd'],5:[-2,'perfect 4th'],6:[-9.8,'augmented 4th'],7:[2,'perfect 5th'],8:[13.7,'minor 6th'],9:[-15.6,'major 6th'],10:[-3.9,'minor 7th'],11:[-11.7,'major 7th']};
let st={key:'G',form:'harm',oct:2,reg:'low',pat:'s2',bpm:72,drone:true,fifth:true,count:true};try{Object.assign(st,JSON.parse(localStorage.getItem('rs-sc')||'{}'))}catch(e){}
const keep=()=>{try{localStorage.setItem('rs-sc',JSON.stringify(st))}catch(e){}};
const id=()=>N.get(fam()),I=()=>N.LIST[id()];
let ex=null,drone=null;
// the written key for a transposing instrument, as one of the 24 key names
function writtenKey(k){const K=M.keyInfo(k),tr=I().tr,pc=((K.pc-tr)%12+12)%12;return(K.minor?M.MIN:M.MAJ).find(x=>M.keyInfo(x).pc===pc)}
function make(){const K=M.keyInfo(st.key),minor=K.minor,form=minor?(st.form==='maj'?'harm':st.form):'maj',steps=STEPS[form],L=I();
 // lowest tonic in range, or an octave up
 let t=K.pc;while(t<L.lo)t+=12;let maxOct=0;while(t+12*(maxOct+1)<=L.hi)maxOct++;let oct=Math.max(1,Math.min(st.oct,maxOct||1));if(st.reg==='high'&&t+12*(oct+1)<=L.hi)t+=12;
 const wk=writtenKey(st.key),WK=M.keyInfo(wk),wt=t-L.tr;
 // degrees up and down; melodic minor comes down as natural minor
 const up=[],down=[];for(let o=0;o<oct;o++)for(let d=0;d<7;d++)up.push(o*7+d);up.push(oct*7);for(let i=up.length-2;i>=0;i--)down.push(up[i]);
 const notes=[...up.map(d=>({d,dir:1})),...down.map(d=>({d,dir:-1}))].map(({d,dir})=>{const r=M.mod7(d),o=Math.floor(d/7),useForm=form==='mel'&&dir<0?'nat':form,semi=STEPS[useForm][r]+12*o;
  // spell in the written key: degree d with the alteration this form needs against the key's own (harmonic for minor) scale
  const alt=STEPS[useForm][r]-WK.iv[r],p=M.spell(WK,wt,d,alt);return{midi:t+semi,keys:[p.key],name:p.name,semi:STEPS[useForm][r],r}});
 const P=PAT[fam()][st.pat]||PAT[fam()].sep,cell=P[1],slur=P[2],bars=[];let cur=[],pos=0;
 notes.forEach((n,i)=>{const last=i===notes.length-1;for(const [j,len] of cell.entries()){let l=len;if(last&&j===cell.length-1){const room=16-pos%16;l=[8,6,4].find(v=>v<=room)||len}
   const it={...n,len:l};if(st.pat==='rep'&&j>0)it.copy=true;cur.push(it);pos+=l;if(pos%16===0){bars.push(cur);cur=[]}if(last)break}});
 if(cur.length){let r=16-pos%16;for(const v of[8,4,2,1])while(r>=v){cur.push({rest:true,len:v});r-=v}bars.push(cur)}
 // slurs and bow marks, within each bar
 for(const b of bars){const ns=b.filter(x=>!x.rest);let g=Math.abs(slur);
  if(slur>0)for(let i=0;i<ns.length;i+=g){const grp=ns.slice(i,i+g);if(grp.length>1){grp[0].slur='start';grp[grp.length-1].slur='end'}}
  if(slur<0)for(let i=0;i<ns.length;i+=4){const grp=ns.slice(i,i+2);if(grp.length>1){grp[0].slur='start';grp[1].slur='end'}}}
 if(fam()==='strings'){let down=true,k=0;const flat=bars.flat().filter(x=>!x.rest);flat.forEach((x,i)=>{const startOfGroup=slur>0?(k%slur===0):true;if(startOfGroup){x.art=down?'am':'a|';down=!down}k++})}
 ex={bars,K,form,wk,t,oct,steps,notes};draw();info();table()}
function draw(){if(!ex)return;const box=$('scPaper');
 if(!M.VF){box.innerHTML='<p class="sswait">Loading the notation…</p>';M.loadVF().then(draw).catch(()=>{box.innerHTML='<p class="sswait">The music notation could not load. Check your connection and reload the page.</p>'});return}
 M.engrave(box,{key:ex.wk,ts:'4/4',clefs:[I().clef],bars:ex.bars.map(b=>[b]),label:`${M.NICE(st.key)} scale for ${I().n}`})}
function info(){const L=I();$('scInfo').innerHTML=`<span><b>${M.NICE(st.key)}</b> ${ex.K.minor?'('+FORMS[ex.form].toLowerCase()+')':''}</span><span>${L.n}${L.tr?`, written in ${M.NICE(ex.wk)}`:''}</span><span>${ex.oct} octave${ex.oct>1?'s':''} from ${N.name(N.written(id(),ex.t))}</span>`}
function table(){const seen=new Map();for(const n of ex.notes){const s=((n.semi%12)+12)%12;if(!seen.has(s))seen.set(s,n)}
 $('scJust').innerHTML='<thead><tr><th>Degree</th><th>Note</th><th>Interval above the tonic</th><th class="n">Pure against the drone</th></tr></thead><tbody>'+[...seen.entries()].sort((a,b)=>a[0]-b[0]).map(([s,n],i)=>{const [c,nm]=JUST[s];
  return`<tr><td>${n.r+1}</td><td>${esc(M.pname(n.name))}</td><td>${nm}</td><td class="n">${c>0?'+':''}${c.toFixed(0)} ¢</td></tr>`}).join('')+'</tbody>'}
function btns(){const p=M.playing();$('scPlay').textContent=p==='sc2'?'Stop':'Play what is written';$('scPlay').classList.toggle('on',p==='sc2')}
function stopDrone(){if(drone){drone.stop();drone=null}}
function play(){if(M.playing()==='sc2'){M.stop();return}if(!ex)return;const s=60/st.bpm/4,ci=st.count?M.countIn('4/4',st.bpm):{clicks:[],dur:0},ev=[];let at=ci.dur;
 for(const x of ex.bars.flat()){if(!x.rest)ev.push({m:x.midi,at,dur:x.len*s*(x.slur==='start'||x.slur==='mid'?1.03:.92),sn:x.sn,vol:.18});at+=x.len*s}
 stopDrone();if(st.drone){let d=ex.K.pc;while(d<I().lo-12)d+=12;while(d+12<ex.t)d+=12;if(d>=ex.t)d-=12;drone=M.drone(st.fifth?[d,d+7]:[d],{kind:'organ',vol:.08})}
 M.play('sc2',ev,{clicks:ci.clicks,kind:I().snd,onEnd:()=>{stopDrone();setTimeout(btns)}});btns()}
function fill(){$('scKey').innerHTML=M.keyOptions().replace('<option value="random">Random key</option>','');$('scKey').value=st.key;
 const minor=st.key.endsWith('m');$('scFormF').hidden=!minor;$('scForm').innerHTML=['nat','harm','mel'].map(k=>`<option value="${k}">${FORMS[k]}</option>`).join('');if(minor&&st.form==='maj')st.form='harm';$('scForm').value=minor?st.form:'harm';
 $('scPat').innerHTML=Object.entries(PAT[fam()]).map(([k,[l]])=>`<option value="${k}">${l}</option>`).join('');if(!PAT[fam()][st.pat])st.pat='sep';$('scPat').value=st.pat;
 $('scOct').value=st.oct;$('scReg').value=st.reg;$('scBpm').value=st.bpm;$('scDrone').checked=st.drone;$('scFifth').checked=st.fifth;$('scCi').checked=st.count;$('scPatL').textContent=fam()==='strings'?'Bowing':'Articulation'}
const upd=N.bind($('scIns'),fam,()=>{M.stop();stopDrone();fill();make()});
for(const [i,k,num] of [['scKey','key'],['scForm','form'],['scOct','oct',1],['scReg','reg'],['scPat','pat']])$(i).onchange=()=>{st[k]=num?+$(i).value:$(i).value;keep();M.stop();stopDrone();fill();make()};
$('scBpm').onchange=()=>{st.bpm=Math.min(200,Math.max(30,+$('scBpm').value||72));$('scBpm').value=st.bpm;keep()};
for(const [i,k] of [['scDrone','drone'],['scFifth','fifth'],['scCi','count']])$(i).onchange=()=>{st[k]=$(i).checked;keep()};
$('scPlay').onclick=play;$('scRand').onclick=()=>{st.key=M.pick([...M.MAJ,...M.MIN]);keep();M.stop();stopDrone();fill();make()};
const ro=new ResizeObserver(()=>{if(ex&&M.VF&&!$('v-scales').hidden){const w=$('scPaper').clientWidth;if(Math.abs(w-(ro.w||0))>4){ro.w=w;M.stop();draw()}}});ro.observe($('scPaper'));
addEventListener('rs-view',e=>{if(e.detail!=='scales'){stopDrone();return}upd();fill();make();btns()});
}
