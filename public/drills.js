{
/* Metronome presets for strings, brass and winds: each one sets the meter, tempo, subdivision and trainer, with a short how-to. */
const $=id=>document.getElementById(id),esc=RS.esc;
// [name, meter n, d, bpm, subdivision, trainer [step, bars, max] or null, how]
const D={
 strings:[
  ['Long bows',4,4,50,1,null,'One bow per bar, down then up. Keep the contact point, weight and speed even, and make the bow change land on the click.'],
  ['Détaché',4,4,72,4,[4,4,120],'Four even notes per click, one per bow. The bow stays on the string; aim for no gaps and no accents.'],
  ['Spiccato',4,4,88,4,[4,4,138],'Same sixteenths, now off the string near the balance point. Start where it bounces easily and let the trainer push the speed.'],
  ['Vibrato rhythms',4,4,60,2,[4,2,96],'Pulse the vibrato in eighths, then triplets (change the subdivision), then sixteenths, on one finger at a time.'],
  ['Shifting',3,4,60,2,null,'Shift on beat 3: slide on the old finger, arrive on beat 1, check the new note against a drone in the tuner.'],
  ['Jig, 6/8',6,8,66,1,[3,4,108],'Two dotted-quarter beats per bar, with the eighths audible. Good for Baroque gigues and Bach dances.']],
 brass:[
  ['Long tones',4,4,60,1,null,'Breathe in for a bar, play for four bars, rest for one. Use the breathing tool for the full cycle with a tone to match.'],
  ['Lip slurs',4,4,72,2,[4,4,120],'Two notes per click on one valve combination or slide position. Keep the air moving through the change.'],
  ['Single tonguing',4,4,96,4,[4,4,144],'Four "tu" per click. Keep the tongue light and the air steady; stop when the notes start to clip.'],
  ['Double tonguing',4,4,96,4,[4,4,152],'"tu-ku tu-ku": practise the "ku" alone first, then even it out with the "tu".'],
  ['Triple tonguing',4,4,80,3,[4,4,132],'"tu-tu-ku" or "tu-ku-tu" on each beat. The articulation trainer shows the syllables in time.'],
  ['March, 2/2',2,2,112,2,null,'Alla breve with the off-beats audible: think two big beats, not four small ones.']],
 winds:[
  ['Long tones',4,4,60,1,null,'Breathe in for a bar, play four bars with a steady tone, rest one. Add a crescendo and diminuendo when the tone is steady.'],
  ['Finger technique',4,4,72,4,[4,4,132],'Scales or a passage in sixteenths, slurred, so that you hear only the fingers. Raise the speed only while the notes stay clean.'],
  ['Single tonguing',4,4,96,4,[4,4,144],'Four even notes per click, tongued, with a steady air stream and the same tone on every note.'],
  ['Double tonguing',4,4,100,4,[4,4,152],'"tu-ku" on flute (on reeds, "da-ga" if you use it). Match the "ku" to the "tu" before raising the speed.'],
  ['Siciliana, 12/8',12,8,48,1,null,'Four dotted-quarter beats per bar, lilting. For Bach sonatas and slow Baroque movements.'],
  ['Odd meter, 7/8',7,8,160,1,null,'2+2+3 grouping. Count the eighths at first, then feel three uneven beats.']]};
function set(x){const [,n,d,b,sub,tr]=x;
 if(n===7&&d===8)RS.setMeter(7,8,'2+2+3');else RS.setMeter(n,d);
 RS.setTempo(b);const s=$('mSub');s.value=sub;s.dispatchEvent(new Event('change'));
 $('tOn').checked=!!tr;if(tr){$('tStep').value=tr[0];$('tBars').value=tr[1];$('tMax').value=tr[2]}
 $('mDrillHow').innerHTML=`<b>${esc(x[0])}</b> ${esc(x[6])}`;
 document.querySelectorAll('#mDrills button').forEach(b=>b.classList.toggle('on',b.dataset.k===x[0]))}
addEventListener('rs-view',e=>{if(e.detail!=='metronome')return;const list=D[RS.sec];$('mDrillBand').hidden=!list;if(!list)return;
 $('mDrillT').textContent={strings:'String drills',brass:'Brass drills',winds:'Woodwind drills'}[RS.sec];
 $('mDrills').innerHTML=list.map(x=>`<button type="button" data-k="${esc(x[0])}">${esc(x[0])}<small>${x[1]}/${x[2]} · ${x[3]}${x[5]?' → '+x[5][2]:''}</small></button>`).join('');
 $('mDrillHow').textContent='Pick a drill to set the meter, tempo, subdivision and trainer; then press Start.'});
$('mDrills').onclick=e=>{const b=e.target.closest('button');if(!b)return;const x=(D[RS.sec]||[]).find(x=>x[0]===b.dataset.k);if(x)set(x)};
}
