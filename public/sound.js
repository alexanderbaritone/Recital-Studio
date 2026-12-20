{
/* The speaker button on every page: volume for all of the app's playback, a test chord, and what to check when nothing is heard. */
const $=id=>document.getElementById(id),M=window.MUS;
const open=(on,msg)=>{$('sndP').hidden=!on;$('sndB').setAttribute('aria-expanded',on);if(msg!=null){$('sndS').textContent=msg}};
$('sndB').onclick=()=>open($('sndP').hidden);
$('sndX').onclick=()=>open(false);
$('sndV').value=Math.round(M.vol*100);$('sndVv').textContent=Math.round(M.vol*100)+'%';
$('sndV').oninput=()=>{M.setVol($('sndV').value/100);$('sndVv').textContent=$('sndV').value+'%'};
$('sndT').onclick=async()=>{$('sndS').textContent='Playing a C major chord…';const ok=await M.test();
 $('sndS').textContent=ok?'If you heard four rising notes, sound works. If not, go through the list below.':'Your browser is still holding the sound back. Tap Play a test chord once more; if nothing changes, open the page in Safari or Chrome.'};
addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('sndP').hidden){open(false);$('sndB').focus()}});
addEventListener('rs-sound-blocked',()=>open(true,'Sound didn\'t start. Tap Play a test chord, then try again.'));
}
