{
/* Accounts: before anything else, people sign up (email, username, password) or continue with Google, then turn on
   two-step verification with an authenticator app. Later visits sign in with the password and a 6-digit code.
   The server is /api/auth/* (src/auth.ts). Practice data stays in this browser; the account guards the app and
   the AI features. Offline, someone who has signed in on this device before can keep using the app.
   window.RSAuth: ready (a promise, resolved once signed in), user, require(), openAccount(). */
const $=id=>document.getElementById(id),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const CACHE='rs-auth';
const cached=()=>{try{return JSON.parse(localStorage.getItem(CACHE)||'null')}catch(e){return null}};
const remember=u=>{try{u?localStorage.setItem(CACHE,JSON.stringify({username:u.username,email:u.email,google:u.google})):localStorage.removeItem(CACHE)}catch(e){}};
let resolveReady;const ready=new Promise(r=>resolveReady=r);
// require(): resolves with the user once signed in now, asking to sign in again if the session has ended
async function requireAuth(){const r=await api('me');if(r.ok&&r.state==='ok'){RSAuth.user=r.user;remember(r.user);return r.user}
 if(r.status===404&&r.code!=='signed_out')return null;
 const next=new Promise(res=>addEventListener('rs-auth',e=>res(e.detail),{once:true}));await check(true);return next}
const RSAuth=window.RSAuth={ready,user:null,require:requireAuth,openAccount};
let cfg={google:false},box=null,view='',data={},lastFocus=null,startMsg='';

async function api(path,body){let r;
 try{r=await fetch('api/auth/'+path,body?{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body),credentials:'same-origin'}:{cache:'no-store',credentials:'same-origin'})}
 catch(e){return{ok:false,status:0,code:'offline',error:'No connection. Check your internet and try again.'}}
 const j=await r.json().catch(()=>({}));
 // the server answers "signed out" as an ordinary reply; the rest of this file treats it like a 401
 if(j.state==='signed_out')return{ok:false,status:401,code:'signed_out',error:'Not signed in.'};
 return{ok:r.ok,status:r.status,...j}}

/* ---------- look ---------- */
const css=`.au{position:fixed;inset:0;z-index:110;overflow:auto;background:radial-gradient(120% 90% at 50% 0%,var(--vel2),var(--vel));color:var(--cream);overscroll-behavior:contain}
.au .auw{max-width:440px;margin:0 auto;min-height:100%;display:flex;flex-direction:column;justify-content:center;padding:max(env(safe-area-inset-top),24px) 22px max(env(safe-area-inset-bottom),24px)}
.au .aulogo{display:flex;align-items:center;gap:10px;font:700 20px 'Playfair Display',Georgia,serif;margin-bottom:18px}.au .aulogo img{width:40px;height:40px;border-radius:10px}
.au h1{font:700 clamp(28px,7.5vw,36px)/1.15 'Playfair Display',Georgia,serif;margin:0 0 6px}.au h1:focus{outline:none}
.au .ausub{color:var(--soft);margin:0 0 20px}.au form{display:grid;gap:14px}
.au label{display:grid;gap:6px;font-size:14px;color:var(--soft)}
.au input{font:16px Inter,sans-serif;min-height:48px;padding:0 14px;border-radius:12px;border:1.5px solid #ffffff40;background:#00000030;color:var(--cream);color-scheme:dark;width:100%;box-sizing:border-box}
.au input.code{font:600 24px/1 ui-monospace,Menlo,monospace;letter-spacing:.3em;text-align:center}
.au .pw{position:relative}.au .pw input{padding-right:74px}.au .pw button{position:absolute;right:6px;top:50%;transform:translateY(-50%);min-height:36px;padding:0 10px;border:0;border-radius:8px;background:#ffffff1a;color:var(--cream);font:600 13px Inter,sans-serif;cursor:pointer}
.au .hint{font-size:13px;color:var(--soft);margin:-6px 0 0}
.au .aubtn{min-height:52px;border-radius:999px;border:0;background:var(--mint);color:#0b2b26;font:700 16px Inter,sans-serif;cursor:pointer;width:100%}.au .aubtn:disabled{opacity:.5;cursor:default}
.au .augoogle{display:flex;align-items:center;justify-content:center;gap:12px;min-height:52px;border-radius:999px;background:#fff;color:#1f1f1f;font:600 16px Inter,sans-serif;text-decoration:none;border:1px solid #dadce0}
.au .augoogle svg{width:20px;height:20px}
.au .auor{display:flex;align-items:center;gap:12px;color:var(--soft);font-size:13px;margin:16px 0}.au .auor::before,.au .auor::after{content:'';flex:1;height:1px;background:#ffffff33}
.au .aulinks{display:flex;flex-wrap:wrap;gap:6px 16px;justify-content:center;margin-top:18px;font-size:15px}
.au .aulink{background:none;border:0;padding:8px 2px;color:var(--cream);font:500 15px Inter,sans-serif;text-decoration:underline;cursor:pointer;min-height:44px}
.au .auerr{min-height:1.4em;margin:0;color:#ffd0da;font-size:14px}.au .auerr:not(:empty){padding:10px 12px;border-radius:10px;background:#00000040;color:#ffe3ea}
.au .aubox{background:#00000030;border-radius:14px;padding:16px;display:grid;gap:10px}
.au .aubox h2{font:600 16px Inter,sans-serif;margin:0}.au .aubox p{margin:0;color:var(--soft);font-size:14px}
.au .auqr{background:#fff;border-radius:12px;padding:10px;width:184px;height:184px;margin:4px auto 0}.au .auqr svg{width:100%;height:100%;display:block}
.au .ausecret{font:600 15px ui-monospace,Menlo,monospace;letter-spacing:.06em;word-break:break-all;color:var(--cream);background:#00000040;border-radius:8px;padding:10px}
.au .aupill{min-height:44px;padding:0 16px;border-radius:999px;border:1.5px solid #ffffff55;background:transparent;color:var(--cream);font:600 15px Inter,sans-serif;cursor:pointer;text-decoration:none;display:inline-flex;align-items:center;justify-content:center}
.au .aurow{display:flex;flex-wrap:wrap;gap:8px}
.au .aucodes{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:0;padding:0;list-style:none;font:600 17px ui-monospace,Menlo,monospace}.au .aucodes li{background:#00000040;border-radius:8px;padding:10px;text-align:center}
.au .autick{display:flex;gap:10px;align-items:flex-start;color:var(--cream);font-size:15px}.au .autick input{width:22px;height:22px;min-height:0;margin:1px 0 0;accent-color:var(--mint)}
.au .aufine{font-size:13px;color:var(--soft);text-align:center;margin-top:18px}.au .aufine a{color:var(--soft)}
.au :is(input,button,a):focus-visible{outline:3px solid var(--mint);outline-offset:2px}
dialog.acct .acctl{list-style:none;margin:0 0 12px;padding:0;display:grid;gap:8px}dialog.acct .acctl li{display:flex;justify-content:space-between;gap:12px;padding:10px 0;border-bottom:1px solid var(--line)}
dialog.acct .acctl span{color:var(--mute)}dialog.acct form{display:grid;gap:10px;margin:10px 0}dialog.acct .err{color:#c0392b;min-height:1.2em;margin:0}
dialog.acct .aucodes{display:grid;grid-template-columns:1fr 1fr;gap:6px;list-style:none;padding:0;font:600 15px ui-monospace,Menlo,monospace}`;
const st=document.createElement('style');st.textContent=css;document.head.append(st);

const G='<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>';
const googleBtn=()=>cfg.google?`<a class="augoogle" href="api/auth/google">${G}Continue with Google</a><div class="auor">or</div>`:'';
const pwField=(name,label,ac,hint)=>`<label>${label}<span class="pw"><input name="${name}" type="password" autocomplete="${ac}" required minlength="${ac==='new-password'?10:1}" maxlength="200"><button type="button" data-show aria-label="Show password">Show</button></span></label>${hint?`<p class="hint">${hint}</p>`:''}`;
const fine='<p class="aufine">By continuing you agree to how this app handles your data: <a href="privacy.html" target="_blank" rel="noopener">Privacy</a></p>';

/* ---------- screens ---------- */
const SCREENS={
 signup:()=>`<h1 id="auH" tabindex="-1">Create your account</h1><p class="ausub">Sign up to start practising with Recital Studio.</p>${googleBtn()}
  <form data-f="signup" novalidate><label>Email<input name="email" type="email" autocomplete="email" required maxlength="254" inputmode="email"></label>
  <label>Username<input name="username" autocomplete="username" required minlength="3" maxlength="24" autocapitalize="off" spellcheck="false" pattern="[A-Za-z0-9][A-Za-z0-9_.\\-]{2,23}"></label>
  <p class="hint">3 to 24 letters or numbers; dots, dashes and underscores are fine too.</p>
  ${pwField('password','Password','new-password','At least 10 characters. A short sentence is easy to remember and hard to guess.')}
  <p class="auerr" role="alert" id="auErr"></p><button class="aubtn">Create account</button></form>
  <div class="aulinks"><span>Already have an account?</span><button type="button" class="aulink" data-go="signin">Sign in</button></div>${fine}`,
 signin:()=>`<h1 id="auH" tabindex="-1">Welcome back</h1><p class="ausub">Sign in to Recital Studio.</p>${googleBtn()}
  <form data-f="signin" novalidate><label>Email or username<input name="login" autocomplete="username" required maxlength="254" autocapitalize="off" spellcheck="false" value="${esc((cached()||{}).username||'')}"></label>
  ${pwField('password','Password','current-password')}<p class="auerr" role="alert" id="auErr"></p><button class="aubtn">Sign in</button></form>
  <div class="aulinks"><button type="button" class="aulink" data-go="reset">Forgot password?</button><button type="button" class="aulink" data-go="signup">Create an account</button></div>`,
 reset:()=>`<h1 id="auH" tabindex="-1">Reset your password</h1><p class="ausub">Prove it's you with your second step: the 6-digit code from your authenticator app, or one of your recovery codes.</p>
  <form data-f="reset" novalidate><label>Email or username<input name="login" autocomplete="username" required autocapitalize="off" spellcheck="false"></label>
  <label>Authenticator or recovery code<input name="code" autocomplete="one-time-code" required maxlength="12" autocapitalize="off" spellcheck="false"></label>
  ${pwField('password','New password','new-password','At least 10 characters.')}<p class="auerr" role="alert" id="auErr"></p><button class="aubtn">Set new password</button></form>
  <div class="aulinks"><button type="button" class="aulink" data-go="signin">Back to sign in</button></div>
  <p class="aufine">Signed up with Google? You don't have a password here: use Continue with Google.</p>`,
 username:()=>`<h1 id="auH" tabindex="-1">Choose a username</h1><p class="ausub">Signed in with Google as ${esc(data.email||'')}. Pick the name you'll be known by in Recital Studio.</p>
  <form data-f="username" novalidate><label>Username<input name="username" autocomplete="username" required minlength="3" maxlength="24" autocapitalize="off" spellcheck="false"></label>
  <p class="hint">3 to 24 letters or numbers; dots, dashes and underscores are fine too.</p><p class="auerr" role="alert" id="auErr"></p><button class="aubtn">Continue</button></form>
  <div class="aulinks"><button type="button" class="aulink" data-act="out">Use a different account</button></div>`,
 setup2fa:()=>`<h1 id="auH" tabindex="-1">Turn on two-step verification</h1>
  <p class="ausub">Each time you sign in, you'll also enter a 6-digit code from an authenticator app, such as Google Authenticator, Microsoft Authenticator, 1Password or Authy. Your account stays safe even if someone learns your password.</p>
  <div class="aubox"><h2>1. Add Recital Studio to your authenticator app</h2>
   ${data.uri?`<p>On this phone: <a class="aupill" href="${esc(data.uri)}">Open in authenticator app</a></p><p>On another device: scan this code with the app.</p><div class="auqr" id="auQr" role="img" aria-label="QR code for your authenticator app"></div>
   <p>Or type this setup key into the app:</p><div class="ausecret" id="auSecret">${esc((data.secret||'').replace(/(.{4})/g,'$1 ').trim())}</div><div class="aurow"><button type="button" class="aupill" data-act="copykey">Copy key</button></div>`:'<p>Getting your setup key…</p>'}</div>
  <form data-f="enable" novalidate style="margin-top:16px"><label>2. Enter the 6-digit code the app shows<input name="code" class="code" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6" required></label>
  <p class="auerr" role="alert" id="auErr"></p><button class="aubtn">Turn on two-step verification</button></form>
  <div class="aulinks"><button type="button" class="aulink" data-act="out">Sign out</button></div>`,
 codes:()=>`<h1 id="auH" tabindex="-1">Save your recovery codes</h1>
  <p class="ausub">If you lose your phone, each of these codes signs you in once instead of the authenticator. Keep them somewhere safe, like a password manager. You won't see them again.</p>
  <ul class="aucodes" aria-label="Recovery codes">${(data.codes||[]).map(c=>`<li>${esc(c)}</li>`).join('')}</ul>
  <div class="aurow" style="margin:14px 0"><button type="button" class="aupill" data-act="copycodes">Copy</button><button type="button" class="aupill" data-act="savecodes">Download</button></div>
  <label class="autick"><input type="checkbox" id="auSaved"> I've saved my recovery codes</label><p class="auerr" role="status" id="auErr"></p>
  <button type="button" class="aubtn" data-act="done" disabled id="auDone" style="margin-top:12px">Continue</button>`,
 '2fa':()=>`<h1 id="auH" tabindex="-1">Two-step verification</h1><p class="ausub">${data.recovery?'Enter one of your recovery codes. Each works once.':'Enter the 6-digit code from your authenticator app.'}</p>
  <form data-f="verify" novalidate><label>${data.recovery?'Recovery code':'Code'}<input name="code" ${data.recovery?'autocapitalize="off" spellcheck="false" maxlength="12" placeholder="xxxx-xxxx"':'class="code" inputmode="numeric" pattern="[0-9]{6}" maxlength="6"'} autocomplete="one-time-code" required></label>
  <p class="auerr" role="alert" id="auErr"></p><button class="aubtn">Verify</button></form>
  <div class="aulinks"><button type="button" class="aulink" data-act="togglerec">${data.recovery?'Use my authenticator app':'Use a recovery code'}</button><button type="button" class="aulink" data-act="out">Sign out</button></div>`,
 offline:()=>`<h1 id="auH" tabindex="-1">You're offline</h1><p class="ausub">Connect to the internet to sign in or create your account. After that, Recital Studio also works offline.</p><button type="button" class="aubtn" data-act="retry">Try again</button>`};

function show(v,msg){view=v;lastFocus=lastFocus||document.activeElement;
 if(!box){box=document.createElement('div');box.className='au';box.setAttribute('role','dialog');box.setAttribute('aria-modal','true');box.setAttribute('aria-labelledby','auH');document.body.append(box);
  box.addEventListener('submit',onSubmit);box.addEventListener('click',onClick);box.addEventListener('change',e=>{if(e.target.id==='auSaved')$('auDone').disabled=!e.target.checked});
  box.addEventListener('keydown',trap)}
 document.documentElement.style.overflow='hidden';
 for(const el of document.body.children)if(el!==box&&el.tagName!=='SCRIPT'&&el.tagName!=='STYLE'){if(!el.inert)el.dataset.auInert='1';el.inert=true}
 box.innerHTML=`<div class="auw"><div class="aulogo"><img src="icons/icon.svg" alt="">Recital Studio</div>${SCREENS[v]()}</div>`;box.scrollTop=0;
 if(msg)$('auErr').textContent=msg;const h=$('auH');if(h)h.focus({preventScroll:true});
 if(v==='setup2fa'&&data.uri)qr()}
function hide(){if(!box)return;box.remove();box=null;document.documentElement.style.overflow='';
 for(const el of document.querySelectorAll('[data-au-inert]')){el.inert=false;delete el.dataset.auInert}
 if(lastFocus&&lastFocus.focus&&document.contains(lastFocus))lastFocus.focus();lastFocus=null}
function trap(e){if(e.key!=='Tab')return;const f=[...box.querySelectorAll('button:not(:disabled),input,a[href]')].filter(x=>x.offsetParent);if(!f.length)return;
 const a=f[0],z=f[f.length-1];if(e.shiftKey&&document.activeElement===a){e.preventDefault();z.focus()}else if(!e.shiftKey&&document.activeElement===z){e.preventDefault();a.focus()}}
let qrLib=null;
function qr(){const draw=()=>{const el=$('auQr');if(!el||!window.qrcode)return;const q=qrcode(0,'M');q.addData(data.uri);q.make();el.innerHTML=q.createSvgTag({cellSize:4,margin:0,scalable:true})};
 if(window.qrcode)return draw();if(!qrLib){qrLib=new Promise((ok,no)=>{const s=document.createElement('script');s.src='vendor/qrcode.js';s.onload=ok;s.onerror=no;document.head.append(s)})}qrLib.then(draw,()=>{})}

/* ---------- moving between steps ---------- */
async function step(state,user){if(user){data.email=user.email}
 if(state==='ok'){const me=user||(await api('me')).user;RSAuth.user=me;remember(me);hide();resolveReady(me);dispatchEvent(new CustomEvent('rs-auth',{detail:me}));return}
 if(state==='setup2fa'){data.uri='';data.secret='';show('setup2fa');const r=await api('2fa/setup',{});if(r.ok){data.uri=r.uri;data.secret=r.secret;show('setup2fa')}else show('setup2fa',r.error);return}
 if(state==='2fa'){data.recovery=false;show('2fa');return}
 if(state==='username'){show('username');return}
 show('signin')}

async function check(force){const r=await api('me');
 if(r.ok){if(r.state==='ok'){if(!force||!box){RSAuth.user=r.user;remember(r.user);if(box)hide();resolveReady(r.user);dispatchEvent(new CustomEvent('rs-auth',{detail:r.user}));return ready}}return step(r.state,r.user).then(()=>ready)}
 if(r.status===0){const c=cached();if(c&&!force){RSAuth.user=c;resolveReady(c);dispatchEvent(new CustomEvent('rs-auth',{detail:c}));return ready}show('offline');return ready}
 if(r.status===404&&r.code!=='signed_out'){resolveReady(null);return ready}// a host without the server: no accounts
 remember(null);let had=false;try{had=!!localStorage.getItem('rs-had-account')}catch(e){}const msg=startMsg;startMsg='';show(msg||cached()||had?'signin':'signup',msg);return ready}

const ERR={cancelled:'Google sign-in was cancelled.',expired:'That sign-in link expired. Try again.',google:'Google sign-in didn\'t work. Try again.',
 unverified:'Your Google account\'s email isn\'t verified.',exists:'There\'s already an account with this email. Sign in with your username and password.'};

async function onSubmit(e){e.preventDefault();const f=e.target,v=n=>(f.elements[n]?f.elements[n].value:'').trim(),out=$('auErr'),btn=f.querySelector('.aubtn');out.textContent='';
 const bad=[...f.elements].find(x=>x.willValidate&&!x.checkValidity());
 if(bad){out.textContent=bad.name==='email'?'Enter a valid email address.':bad.name==='username'?'Usernames are 3 to 24 letters or numbers (dots, dashes and underscores are fine).':bad.name==='password'?'Use at least 10 characters for your password.':bad.name==='code'&&f.dataset.f!=='reset'&&!data.recovery?'Enter the 6 digits from your authenticator app.':'Fill in every field.';bad.focus();return}
 btn.disabled=true;const was=btn.textContent;btn.textContent='One moment…';let r;
 try{const k=f.dataset.f;
  if(k==='signup')r=await api('signup',{email:v('email'),username:v('username'),password:f.elements.password.value});
  else if(k==='signin')r=await api('login',{login:v('login'),password:f.elements.password.value});
  else if(k==='reset')r=await api('reset',{login:v('login'),code:v('code'),password:f.elements.password.value});
  else if(k==='username')r=await api('username',{username:v('username')});
  else if(k==='enable'){r=await api('2fa/enable',{code:v('code')});if(r.ok){try{localStorage.setItem('rs-had-account','1')}catch(x){}data.codes=r.codes;show('codes');return}}
  else if(k==='verify')r=await api('2fa/verify',{code:v('code')});
  if(!r.ok){btn.disabled=false;btn.textContent=was;out.textContent=r.error||'Something went wrong. Try again.';const c=f.elements.code;if(c){c.value='';c.focus()}
   if(r.code==='slow'&&f.dataset.f==='verify')setTimeout(()=>show('signin',r.error),1500);return}
  if(k!=='signup')try{localStorage.setItem('rs-had-account','1')}catch(x){}
  if(k==='verify'&&r.recoveryLeft!==undefined&&data.recovery&&r.recoveryLeft<3)alert(`You have ${r.recoveryLeft} recovery ${r.recoveryLeft===1?'code':'codes'} left. Make new ones under More → Account.`);
  await step(r.state)}
 finally{if(btn&&document.contains(btn)&&btn.textContent==='One moment…'){btn.disabled=false;btn.textContent=was}}}

function saveText(name,text){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type:'text/plain'}));a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),4000)}
const codesText=()=>`Recital Studio recovery codes${RSAuth.user?' for '+RSAuth.user.username:''}\nEach code signs you in once if you can't use your authenticator app.\n\n${(data.codes||[]).join('\n')}\n`;
async function onClick(e){const b=e.target.closest('button');if(!b)return;
 if(b.hasAttribute('data-show')){const i=b.previousElementSibling,on=i.type==='password';i.type=on?'text':'password';b.textContent=on?'Hide':'Show';b.setAttribute('aria-label',on?'Hide password':'Show password');return}
 if(b.dataset.go){show(b.dataset.go);return}
 const a=b.dataset.act;
 if(a==='out'){await api('logout',{});remember(null);data={};show('signin');return}
 if(a==='retry'){check(true);return}
 if(a==='togglerec'){data.recovery=!data.recovery;show('2fa');return}
 if(a==='copykey'){try{await navigator.clipboard.writeText(data.secret);b.textContent='Copied'}catch(x){b.textContent='Select and copy the key above'}return}
 if(a==='copycodes'){try{await navigator.clipboard.writeText((data.codes||[]).join('\n'));$('auErr').textContent='Copied.'}catch(x){$('auErr').textContent='Copying isn\'t allowed here. Use Download.'}return}
 if(a==='savecodes'){saveText('Recital Studio recovery codes.txt',codesText());$('auErr').textContent='Downloaded.';return}
 if(a==='done'){data.codes=null;step('ok')}}

/* ---------- the account sheet (More → Account) ---------- */
function openAccount(){const u=RSAuth.user;if(!u){check(true);return}
 let d=$('acctD');if(!d){d=document.createElement('dialog');d.id='acctD';d.className='sheet acct';d.setAttribute('aria-labelledby','acctH');document.body.append(d);
  d.addEventListener('click',async e=>{if(e.target===d){d.close();return}const b=e.target.closest('button');if(!b)return;const a=b.dataset.a;
   if(a==='close')d.close();
   else if(a==='out'||a==='outall'){await api(a==='out'?'logout':'logout-all',{});remember(null);RSAuth.user=null;d.close();location.reload()}
   else if(a==='rec'||a==='del')paintAcct(a)});
  d.addEventListener('submit',async e=>{e.preventDefault();const f=e.target,err=f.querySelector('.err'),code=f.elements.code.value.trim();err.textContent='';
   if(f.dataset.k==='del'&&f.elements.confirm.value.trim().toLowerCase()!=='delete'){err.textContent='Type DELETE to confirm.';return}
   const r=await api(f.dataset.k==='rec'?'recovery':'delete',{code});if(!r.ok){err.textContent=r.error||'That didn\'t work.';return}
   if(f.dataset.k==='del'){remember(null);try{localStorage.removeItem('rs-had-account')}catch(x){}d.close();location.reload();return}
   data.codes=r.codes;paintAcct('codes')})}
 paintAcct('');d.showModal()}
function paintAcct(mode){const d=$('acctD'),u=RSAuth.user||{};
 d.innerHTML=`<div class="sheetgrab" aria-hidden="true"></div><h2 id="acctH">Account</h2>
 <ul class="acctl"><li><b>Username</b><span>${esc(u.username)}</span></li><li><b>Email</b><span>${esc(u.email)}</span></li><li><b>Sign-in</b><span>${u.google?'Google':'Password'}</span></li><li><b>Two-step verification</b><span>On</span></li></ul>
 ${mode==='rec'||mode==='del'?`<form data-k="${mode}"><p>${mode==='rec'?'New recovery codes replace your old ones.':'This deletes your account and signs you out everywhere. Your practice data on this device stays until you clear it.'} Enter a code from your authenticator app to continue.</p>
  <label class="field"><span>Authenticator code</span><input name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="12" required></label>
  ${mode==='del'?'<label class="field"><span>Type DELETE to confirm</span><input name="confirm" autocomplete="off" required></label>':''}<p class="err" role="alert"></p>
  <div class="row"><button type="button" class="pill" data-a="back">Cancel</button><button class="pill acc">${mode==='rec'?'Make new codes':'Delete my account'}</button></div></form>`:''}
 ${mode==='codes'?`<p>Your new recovery codes. Save them now; each works once.</p><ul class="aucodes">${(data.codes||[]).map(c=>`<li>${esc(c)}</li>`).join('')}</ul>`:''}
 ${!mode||mode==='codes'?`<div class="row"><button type="button" class="pill" data-a="rec">New recovery codes</button><button type="button" class="pill" data-a="out">Sign out</button><button type="button" class="pill" data-a="outall">Sign out everywhere</button><button type="button" class="pill" data-a="del">Delete account</button></div>`:''}
 <button type="button" class="pill sheetx" data-a="close">Close</button>`;
 const back=d.querySelector('[data-a=back]');if(back)back.onclick=()=>paintAcct('');const i=d.querySelector('input');if(i)i.focus()}
document.addEventListener('click',e=>{const b=e.target.closest('[data-account]');if(!b)return;const dl=b.closest('dialog');if(dl&&dl.open)dl.close();openAccount()});
addEventListener('rs-auth',e=>{const s=$('acctS');if(s&&e.detail)s.textContent='Signed in as '+e.detail.username});

/* ---------- start ---------- */
(async()=>{const m=/^#signin-error=(\w+)/.exec(location.hash);if(m){history.replaceState(null,'',location.pathname+location.search);startMsg=ERR[m[1]]||'Sign-in didn\'t work. Try again.'}
 const c=await api('config');if(c.ok)cfg=c;
 check(false)})();
}
