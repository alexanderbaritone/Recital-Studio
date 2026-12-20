{
/* Instruments for the strings, brass and winds sections: range (concert MIDI), transposition (concert minus written),
   clef, open strings, brass fundamentals, sound. Also the chosen instrument per section and note-name helpers. */
const I=window.INST={};
I.LIST={
 vn:{n:'Violin',fam:'strings',clef:'treble',tr:0,lo:55,hi:100,open:[55,62,69,76],snd:'strings'},
 va:{n:'Viola',fam:'strings',clef:'alto',tr:0,lo:48,hi:88,open:[48,55,62,69],snd:'strings'},
 vc:{n:'Cello',fam:'strings',clef:'bass',tr:0,lo:36,hi:81,open:[36,43,50,57],snd:'strings'},
 db:{n:'Double bass',fam:'strings',clef:'bass',tr:-12,lo:28,hi:67,open:[28,33,38,43],snd:'strings'},
 tpt:{n:'Trumpet in B♭',fam:'brass',clef:'treble',tr:-2,lo:52,hi:82,f:46,max:8,snd:'brass',tune:[58,70]},
 hn:{n:'Horn in F',fam:'brass',clef:'treble',tr:-7,lo:35,hi:77,f:29,max:12,snd:'brass',tune:[57,65]},
 tbn:{n:'Trombone',fam:'brass',clef:'bass',tr:0,lo:40,hi:72,f:34,max:8,slide:1,snd:'brass',tune:[46,58]},
 eup:{n:'Euphonium',fam:'brass',clef:'bass',tr:0,lo:40,hi:72,f:34,max:8,snd:'brass',tune:[46,58]},
 tba:{n:'Tuba in B♭ (BB♭)',fam:'brass',clef:'bass',tr:0,lo:28,hi:60,f:22,max:8,snd:'brass',tune:[34,46]},
 tbc:{n:'Tuba in C (CC)',fam:'brass',clef:'bass',tr:0,lo:28,hi:62,f:24,max:8,snd:'brass',tune:[34,46]},
 tbf:{n:'Tuba in F',fam:'brass',clef:'bass',tr:0,lo:31,hi:65,f:29,max:8,snd:'brass',tune:[46,58]},
 fl:{n:'Flute',fam:'winds',clef:'treble',tr:0,lo:60,hi:96,snd:'flute',tune:[69,70]},
 pc:{n:'Piccolo',fam:'winds',clef:'treble',tr:12,lo:74,hi:108,snd:'flute',tune:[81,82]},
 ob:{n:'Oboe',fam:'winds',clef:'treble',tr:0,lo:58,hi:91,snd:'reed',tune:[69,70]},
 cl:{n:'Clarinet in B♭',fam:'winds',clef:'treble',tr:-2,lo:50,hi:91,snd:'reed',tune:[69,70]},
 cla:{n:'Clarinet in A',fam:'winds',clef:'treble',tr:-3,lo:49,hi:90,snd:'reed',tune:[69,70]},
 bcl:{n:'Bass clarinet in B♭',fam:'winds',clef:'treble',tr:-14,lo:36,hi:77,snd:'reed',tune:[57,58]},
 bn:{n:'Bassoon',fam:'winds',clef:'bass',tr:0,lo:34,hi:75,snd:'reed',tune:[57,58]},
 ssx:{n:'Soprano saxophone in B♭',fam:'winds',clef:'treble',tr:-2,lo:56,hi:87,snd:'reed',tune:[69,70]},
 asx:{n:'Alto saxophone in E♭',fam:'winds',clef:'treble',tr:-9,lo:49,hi:80,snd:'reed',tune:[69,70]},
 tsx:{n:'Tenor saxophone in B♭',fam:'winds',clef:'treble',tr:-14,lo:44,hi:75,snd:'reed',tune:[57,58]},
 bsx:{n:'Baritone saxophone in E♭',fam:'winds',clef:'treble',tr:-21,lo:36,hi:68,snd:'reed',tune:[45,46]}};
I.FAM={strings:['vn','va','vc','db'],brass:['tpt','hn','tbn','eup','tba','tbc','tbf'],winds:['fl','pc','ob','cl','cla','bcl','bn','ssx','asx','tsx','bsx']};
const S=['C','C♯','D','E♭','E','F','F♯','G','A♭','A','B♭','B'],K=['c','c#','d','eb','e','f','f#','g','ab','a','bb','b'];
I.name=m=>S[((m%12)+12)%12]+(Math.floor(m/12)-1);
I.pc=m=>S[((m%12)+12)%12];
I.vkey=m=>K[((m%12)+12)%12]+'/'+(Math.floor(m/12)-1);
I.written=(id,m)=>m-I.LIST[id].tr;
I.concert=(id,w)=>w+I.LIST[id].tr;
// chosen instrument for each section, shared by all its tools
const cur={};try{Object.assign(cur,JSON.parse(localStorage.getItem('rs-inst')||'{}'))}catch(e){}
I.get=fam=>cur[fam]&&I.FAM[fam].includes(cur[fam])?cur[fam]:I.FAM[fam][0];
I.set=(fam,id)=>{cur[fam]=id;try{localStorage.setItem('rs-inst',JSON.stringify(cur))}catch(e){}dispatchEvent(new CustomEvent('rs-inst',{detail:fam}))};
I.options=fam=>I.FAM[fam].map(id=>`<option value="${id}">${I.LIST[id].n}</option>`).join('');
// bind a <select> to the section's instrument
I.bind=(sel,fam,onChange)=>{const upd=()=>{sel.innerHTML=I.options(fam());sel.value=I.get(fam())};sel.onchange=()=>{I.set(fam(),sel.value)};
 addEventListener('rs-inst',e=>{if(e.detail===fam()){sel.value=I.get(fam());onChange&&onChange()}});return upd};
I.transNote=id=>{const t=I.LIST[id].tr;if(!t)return'Concert pitch';const iv={'-2':'a major 2nd lower','-3':'a minor 3rd lower','-7':'a perfect 5th lower','-9':'a major 6th lower','-12':'an octave lower','-14':'a major 9th lower','-21':'an octave and a major 6th lower','12':'an octave higher'}[t];return`Sounds ${iv} than written`};
}
