{
/* Translations: original text, a direct (word-for-word) translation and a poetic translation, line by line. */
const $=id=>document.getElementById(id),esc=RS.esc,{W}=window.REP;
const LANG={it:'Italian',de:'German',fr:'French',en:'English',es:'Spanish'};
/* Song texts still under copyright: the page translates them only from text the singer pastes from their own score. */
const CP=new Set(['C|Poulenc','Les chemins de l\'amour|Poulenc','Canción de cuna para dormir a un negrito|Montsalvatge','No puede ser|Sorozábal','Amor, vida de mi vida|Moreno Torroba','Sea Fever|Ireland','Glück, das mir verblieb|Korngold','O mio babbino caro|Puccini','Chanson à boire|Ravel']);
const songs=W.filter(w=>w.k==='v');
const label=w=>`${w.t} — ${w.c}`;
$('trList').innerHTML=songs.map(w=>`<option value="${esc(label(w))}"></option>`).join('');
let cur=null,mode='side',job=0;
const msg=(m,warn)=>{$('trMsg').textContent=m||'';$('trMsg').hidden=!m;$('trMsg').classList.toggle('warn',!!warn)};
const findSong=v=>songs.find(w=>label(w)===v.trim())||songs.find(w=>w.t.toLowerCase()===v.trim().toLowerCase());
const cacheKey=(src,target)=>'rs-tr2:'+src+'|'+target;
const getCache=k=>{try{return JSON.parse(localStorage.getItem(k)||'null')}catch(e){return null}};
const setCache=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};

function refreshSong(){const w=findSong($('trSong').value);
 $('trCp').hidden=!(w&&CP.has(w.t+'|'+w.c));
 $('trTextL').textContent=w?(CP.has(w.t+'|'+w.c)?'Original text (required: paste it from your score)':'Original text (optional: paste your edition\'s text to use it exactly)'):'Original text to translate'}
$('trSong').oninput=refreshSong;

RS.openTranslation=w=>{$('trSong').value=label(w);$('trText').value='';refreshSong();RS.go('translate');run()};
RS.translateScore=()=>{const s=RS.score;if(!s)return;$('trSong').value='';$('trText').value='';refreshSong();RS.go('translate');run({score:s})};
$('trGo').onclick=()=>run();

async function run(opt={}){
 const me=++job,target=$('trTo').value,w=opt.score?null:findSong($('trSong').value),text=$('trText').value.trim();msg('');
 if(!opt.score&&!w&&!text){msg('Choose a song from the library or paste a text to translate.',true);return}
 if(w&&CP.has(w.t+'|'+w.c)&&!text){msg('The words of this song are still under copyright, so paste them from your score into the box above and press Translate.',true);$('trText').focus();return}
 const src=opt.score?'pdf:'+opt.score.name+':'+(opt.score.texts||[]).join('').length:w?(w.t+'|'+w.c+(text?'|'+text:'')):'text:'+text;
 const ck=cacheKey(src,target),hit=getCache(ck);if(hit){show(hit,w,target);return}
 const sample=await RS.sample;if(!sample){msg(RS.aiOff(),true);return}
 $('trOut').hidden=false;$('trBody').innerHTML='';$('trHead').innerHTML=`<h2>${esc(w?w.t:opt.score?opt.score.name.replace(/\.pdf$/i,''):'Your text')}</h2><p class="lede" id="trLive">Writing the IPA and translations…</p>`;$('trGo').disabled=true;
 const fmt=`For every line, give:
1. "i" (IPA): a transcription of the line as it is SUNG, in the International Phonetic Alphabet, following standard lyric-diction conventions for classical singers, word by word in square brackets, e.g. [ˈka.ro ˈmi.o ˈbɛn]. Mark stress with ˈ, long vowels with ː and syllable breaks with dots. Join words that are sung together (elisions, synalepha, liaisons) with ‿. Conventions:
 - Italian: lyric Italian (Colorni); open and closed e and o ([ɛ e ɔ o]) as in standard Italian; doubled consonants written double ([ˈbɛl.la]); single r between vowels flipped [ɾ], other r rolled [r]; [z] for single s between vowels; synalepha with ‿.
 - German: stage German as taught to singers (Siebs, Odom); glottal onset [ʔ] before initial vowels; [ç] and [x]; final devoicing; long and short vowels ([iː ɪ eː ɛ ɛː yː ʏ øː œ uː ʊ oː ɔ aː a]); r flipped or rolled; -er endings as [ər]; unstressed e as [ə].
 - French: lyric French (Grubb); sung schwas [ə] where the music sets them; nasal vowels [ɑ̃ ɔ̃ ɛ̃ œ̃]; [ɥ]; liaisons that singers make joined with ‿; r flipped [ɾ] or rolled [r].
 - English: sung English as taught for art song and oratorio: non-rhotic, with a flipped [ɾ] only where it helps legato, pure vowels, and diphthongs written out ([eɪ aɪ ɔɪ oʊ aʊ]).
 - Spanish: Castilian [θ] for Spanish composers, seseo [s] for Latin American ones; [β ð ɣ] between vowels; [ɾ] and [r].
 - Latin: Italianate church Latin unless the composer is German or French.
2. "d" (direct): a literal word-for-word ${target} translation that keeps the original word order where possible, so a singer knows exactly what each word means.
3. "p" (poetic): a natural, poetic ${target} translation that keeps the imagery, tone and line structure and reads well as verse.
Keep one entry per original line. Use an entry with all fields empty to mark a stanza break. Do not translate repeated words twice unless the score repeats them as text.
Reply with JSON only: {"title":"","poet":"author of the text, or traditional/anonymous","language":"","context":"1–2 sentences: who sings it and the dramatic or poetic situation","caution":"anything uncertain about the text, else empty","lines":[{"o":"original line","i":"[IPA of the line]","d":"direct","p":"poetic"}],"diction":["up to 5 short diction notes for this text: which conventions you used, choices singers disagree on, traps such as double consonants, open or closed vowels, liaisons, glottal onsets"],"notes":["up to 4 short notes on idioms, archaic words or double meanings"]}`;
 let prompt,images;
 if(opt.score){const raw=(opt.score.texts||[]).join('\n').slice(0,6000),letters=(raw.match(/\p{L}/gu)||[]).length;
  prompt=`You are a vocal coach and literary translator for classical singers. Below is text extracted from a PDF score${opt.score.title?` ("${opt.score.title}")`:''}. Sung syllables are split by hyphens and mixed with titles, tempo and expression marks, composer names and page numbers.
${letters>40?`Extracted text: """${raw}"""`:'The PDF has no text layer, so read the lyrics from the attached page images.'}
Reconstruct the sung lyrics as lines of verse: join the syllables, drop everything that is not sung, and put each verse line on its own line. If there are no sung words, return an empty "lines" array and say so in "caution".
${fmt}`;
  if(letters<=40&&opt.score.blobs){let max=4;try{const lim=await sample.limits();max=!lim||!lim.images?0:typeof lim.images==='number'?Math.min(4,lim.images):4}catch(e){}images=opt.score.blobs.slice(0,max)}}
 else prompt=`You are a vocal coach and literary translator for classical singers. ${w?`The piece is "${w.t}" by ${w.c}${w.f?`, from ${w.f}`:''}, sung in ${LANG[w.l]}.`:'Translate the song text below.'}
${text?`Use exactly this original text: """${text.slice(0,6000)}"""`:'Write out the complete original sung text as printed in standard editions: every stanza of a song, the whole aria (not a preceding recitative unless it belongs to the number). If you are unsure of any words, say so in "caution".'}
${fmt}`;
 try{const r=await sample(prompt.replace('You are a vocal coach and literary translator','You are a vocal coach, lyric-diction teacher and literary translator'),{images:images&&images.length?images:undefined,modelTier:'complex',onText:({text})=>{const el=$('trLive');if(el&&me===job)el.textContent=`Writing the IPA and translations… ${text.length} characters`}});
  if(me!==job)return;const j=JSON.parse(r.text.slice(r.text.indexOf('{'),r.text.lastIndexOf('}')+1));
  if(!Array.isArray(j.lines))throw new Error('shape');j.target=target;setCache(ck,j);show(j,w,target)}
 catch(e){if(me!==job)return;$('trOut').hidden=true;msg(e&&e.code==='rate_limited'?'Claude is busy. Try again in a minute.':e&&e.code==='not_granted'?'Claude access is turned off for this page.':'The translation did not come back in a readable form. Please try again.',true)}
 finally{if(me===job)$('trGo').disabled=false}}

function show(j,w,target){cur={j,w,target};$('trOut').hidden=false;
 $('trHead').innerHTML=`<h2>${esc(j.title||(w&&w.t)||'Translation')}</h2>
  <p class="trby">${esc([w&&w.c?'Music: '+w.c:'',j.poet?'Text: '+j.poet:'',j.language?j.language+' → '+target:''].filter(Boolean).join(' · '))}</p>
  ${j.context?`<p class="lede">${esc(j.context)}</p>`:''}${j.caution?`<p class="trwarn">${esc(j.caution)}</p>`:''}`;
 render();
 $('trNotes').innerHTML=((j.diction||[]).length?`<h4>Diction notes</h4><ul>${j.diction.map(n=>`<li>${esc(n)}</li>`).join('')}</ul>`:'')+((j.notes||[]).length?`<h4>Notes on the text</h4><ul>${j.notes.map(n=>`<li>${esc(n)}</li>`).join('')}</ul>`:'')}
const gap=l=>!l.o&&!l.d&&!l.p&&!l.i;
function render(){if(!cur)return;const L=cur.j.lines||[],t=cur.target,ipa=$('trIpa').checked,hasI=L.some(l=>l.i);
 for(const b of document.querySelectorAll('#trMode button'))b.classList.toggle('on',b.dataset.m===mode);
 if(!L.length){$('trBody').innerHTML='<p class="empty">No sung text was found.</p>';return}
 const I=l=>ipa&&l.i?`<div class="ipa" lang="und-fonipa">${esc(l.i)}</div>`:'';
 $('trBody').innerHTML=(!hasI?'<p class="trwarn">This text was saved before IPA was added. Press Translate again to add the IPA.</p>':'')+(mode==='ipa'
  ?`<div class="tripa">${L.map(l=>gap(l)?'<div class="gap"></div>':`<div class="tril"><div class="o">${esc(l.o)}</div>${l.i?`<div class="ipa" lang="und-fonipa">${esc(l.i)}</div>`:''}</div>`).join('')}</div>`
  :mode==='side'
  ?`<div class="scroll"><table class="trt"><thead><tr><th>Original${ipa&&hasI?' and IPA':''}</th><th>Word for word</th><th>Poetic (${esc(t)})</th></tr></thead><tbody>${L.map(l=>gap(l)?'<tr class="gap"><td colspan="3"></td></tr>':`<tr><td><div class="o">${esc(l.o)}</div>${I(l)}</td><td class="d">${esc(l.d)}</td><td>${esc(l.p)}</td></tr>`).join('')}</tbody></table></div>`
  :`<div class="trlines">${L.map(l=>gap(l)?'<div class="gap"></div>':`<div class="trl"><div class="o">${esc(l.o)}</div>${I(l)}<div class="d">${esc(l.d)}</div><div class="p">${esc(l.p)}</div></div>`).join('')}</div>`)}
$('trIpa').onchange=()=>{try{localStorage.setItem('rs-ipa',$('trIpa').checked?'1':'0')}catch(e){}render()};
try{if(localStorage.getItem('rs-ipa')==='0')$('trIpa').checked=false}catch(e){}
$('trMode').onclick=e=>{const b=e.target.closest('button');if(b){mode=b.dataset.m;render()}};
if(matchMedia('(max-width:600px)').matches)mode='lines';

const asText=()=>{const{j,w,target}=cur,L=j.lines||[];const head=[(j.title||(w&&w.t)||'Translation'),[w&&w.c,j.poet].filter(Boolean).join(' / '),''].join('\n');
 const part=(k,name)=>name+'\n'+L.map(l=>l[k]||'').join('\n');const both='ORIGINAL WITH IPA\n'+L.map(l=>gap(l)?'':(l.o||'')+(l.i?'\n'+l.i:'')).join('\n');
 return head+[both,part('d','WORD FOR WORD ('+target+')'),part('p','POETIC ('+target+')')].join('\n\n')+((j.diction||[]).length?'\n\nDICTION NOTES\n'+j.diction.map(n=>'- '+n).join('\n'):'')+((j.notes||[]).length?'\n\nNOTES\n'+j.notes.map(n=>'- '+n).join('\n'):'')+'\n'};
$('trCopy').onclick=async()=>{if(!cur)return;try{await navigator.clipboard.writeText(asText());$('trCopy').textContent='Copied'}catch(e){$('trCopy').textContent='Copy failed'}setTimeout(()=>$('trCopy').textContent='Copy all',1600)};
$('trSave').onclick=async()=>{if(!cur)return;const name=(cur.j.title||'translation').replace(/[\\/:*?"<>|]/g,'')+' – translation.txt';
 const dl=window.claude&&window.claude.use?await window.claude.use('downloads').catch(()=>null):null;
 if(dl){try{await dl.save({filename:name,data:asText()})}catch(e){if(e&&e.code!=='declined')msg('The file could not be saved here; use Copy all instead.',true)}}
 else{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([asText()],{type:'text/plain'}));a.download=name;document.body.append(a);a.click();a.remove()}};
$('trEdit').onclick=()=>{if(!cur)return;$('trText').value=(cur.j.lines||[]).map(l=>l.o||'').join('\n').replace(/\n{3,}/g,'\n\n');if(cur.w)$('trSong').value=label(cur.w);refreshSong();$('trText').focus();scrollTo({top:0,behavior:'smooth'})};
refreshSong();
}
