/* Sign-in, private storage, progress photos and the Sunday recap. Everything here stays hidden until LEDGER.auth is set.
   Sign-in is email and password through Firebase's own web address, because pop-up sign-ins are unreliable in an app opened from an iPhone home screen. */
const ACCOUNT=(function(){
'use strict';
const h=UI.h,K='ledger-auth',ID='https://identitytoolkit.googleapis.com/v1/accounts:',TK='https://securetoken.googleapis.com/v1/token?key=';
let me=null,tok='',till=0,mem=null,busy=null;
const on=()=>!!(window.LEDGER&&LEDGER.auth&&LEDGER.auth.apiKey);
function saved(){if(me)return me;try{const s=JSON.parse(localStorage.getItem(K)||'null');if(s&&s.rt)me=s;}catch(e){}return me;}
function keep(){try{me?localStorage.setItem(K,JSON.stringify(me)):localStorage.removeItem(K);}catch(e){}}
const WORDS={EMAIL_NOT_FOUND:'That email and password do not match.',INVALID_PASSWORD:'That email and password do not match.',INVALID_LOGIN_CREDENTIALS:'That email and password do not match.',EMAIL_EXISTS:'That email already has an account. Sign in instead.',WEAK_PASSWORD:'Use at least 10 characters.',PASSWORD_DOES_NOT_MEET_REQUIREMENTS:'Use at least 10 characters.',INVALID_EMAIL:'Check the email address.',TOO_MANY_ATTEMPTS_TRY_LATER:'Too many tries. Wait a few minutes.',USER_DISABLED:'This account is switched off.'};
async function call(what,body){let r,j;try{r=await fetch(ID+what+'?key='+encodeURIComponent(LEDGER.auth.apiKey),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});j=await r.json();}catch(e){throw new Error('No connection. Try again when you have signal.');}
  if(!r.ok){const c=String(j&&j.error&&j.error.message||'').split(' ')[0];throw new Error(WORDS[c]||'Sign-in did not work. Try again.');}return j;}
function take(j,email){me={uid:j.localId,email:j.email||email,rt:j.refreshToken,own:'',see:[]};tok=j.idToken;till=Date.now()+(+j.expiresIn||3600)*1000;keep();}
async function token(){if(!on()||!saved())return '';if(tok&&Date.now()<till-60000)return tok;if(busy)return busy;
  busy=(async()=>{try{const r=await fetch(TK+encodeURIComponent(LEDGER.auth.apiKey),{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:'grant_type=refresh_token&refresh_token='+encodeURIComponent(me.rt)});const j=await r.json();
    if(!r.ok){if(r.status===400||r.status===403){tok='';me=null;mem=null;keep();}return '';}tok=j.id_token;till=Date.now()+(+j.expires_in||3600)*1000;if(j.refresh_token&&j.refresh_token!==me.rt){me.rt=j.refresh_token;keep();}return tok;}catch(e){return '';}finally{busy=null;}})();return busy;}
async function head(){const t=await token();return t?{Authorization:'Bearer '+t}:{};}
/* every database address goes through here, so the sign-in token is added in one place */
async function url(path){const b=String(LEDGER.db).replace(/\/+$/,'')+'/iron-ledger/'+path+'.json';if(!on())return b;const t=await token();return t?b+'?auth='+encodeURIComponent(t):b;}
async function req(path,o){const u=await url(path);return fetch(u,Object.assign({cache:'no-store'},o));}
async function get(path){const r=await req(path);if(!r.ok)throw new Error(r.status===401?'locked':'fail');return r.json();}
async function put(path,v){const r=await req(path,{method:v==null?'DELETE':'PUT',headers:{'Content-Type':'application/json'},body:v==null?undefined:JSON.stringify(v)});if(!r.ok)throw new Error(r.status===401?'locked':'fail');return true;}
async function whoami(){if(!on()||!saved())return null;if(mem)return mem;try{const m=await get('members/'+me.uid);if(m&&m.own){mem={own:String(m.own),see:Object.keys(m.see||{}).filter(k=>m.see[k]===true)};me.own=mem.own;me.see=mem.see;keep();}return mem;}catch(e){return me.own?{own:me.own,see:me.see||[]}:null;}}
const inn=()=>!!(on()&&saved());
const own=()=>inn()?(me.own||''):'';
/* LEDGER.lock goes on once every person's account is linked. shut() means this phone has to sign in before it may sync. */
const free=()=>!on()||(!LEDGER.lock&&!own());
const shut=()=>!!(on()&&LEDGER.lock&&!inn());
/* Photos, food and the recap wait for LEDGER.lock. */
const safe=()=>!!(inn()&&LEDGER.lock);
/* Who may change a log. */
function canEdit(p){return free()||!inn()?true:own()===p;}
function canSee(p){return free()||!inn()?true:own()===p||(me.see||[]).includes(p);}
async function signIn(e,p){take(await call('signInWithPassword',{email:e,password:p,returnSecureToken:true}),e);mem=null;await whoami();}
async function create(e,p){if(String(p).length<10)throw new Error('Use at least 10 characters.');take(await call('signUp',{email:e,password:p,returnSecureToken:true}),e);mem=null;await whoami();}
async function reset(e){await call('sendOobCode',{requestType:'PASSWORD_RESET',email:e});}
function out(){me=null;mem=null;tok='';keep();PHOTOS.forget();}
/* ---- the card in Setup ---- */
function card(){if(!on())return '';if(!inn())return `<div class="card"><h3>Sign in</h3><p>Sign in once on each phone. Garney and Shane can look at each other\u2019s training and food, but each changes only their own.</p>
  <form id="acF"><label class="fl">Email<input id="acE" type="email" autocomplete="username" autocapitalize="none"></label><label class="fl">Password<input id="acP" type="password" autocomplete="current-password"></label><p class="er" id="acR" role="alert"></p><div class="two"><button class="go" type="submit">Sign in</button><button class="b2" type="button" id="acN">New account</button></div><button type="button" class="tx" id="acL">Forgot password</button></form></div>`;
  return `<div class="card"><h3>Sign in</h3><p>Signed in as ${h(me.email)}.</p>${own()?`<p>Your log is ${h(nice(own()))}.</p>`:`<p>Your account is made. It still has to be linked to your log, and you can keep training while you wait. If you are asked for your ID, it is:</p><p><code class="uid">${h(me.uid)}</code></p><button type="button" class="b2" id="acI">Copy the ID</button>`}
  ${own()&&LEDGER.lock?`<label class="sw"><span><b>Share my week in the Sunday recap</b><small>Sessions, sets and records. Never weight, food or photos.</small></span><input type="checkbox" id="acS" ${RECAP.sharing()?'checked':''}></label>`:''}<button type="button" class="b2" id="acO">Sign out</button></div>`;}
const nice=p=>({garney:'Garney',shane:'Shane','ruby-ledger-v2':'Ruby'})[p]||p;
function wire(host,done){const q=i=>host.querySelector(i),er=t=>{const e=q('#acR');if(e)e.textContent=t;};
  const f=q('#acF');if(f){const go=async fn=>{const e=q('#acE').value.trim(),p=q('#acP').value;if(!e||!p){er('Enter your email and password.');return;}er('');try{await fn(e,p);UI.say('Signed in');done&&done();}catch(x){er(x.message);}};f.onsubmit=e=>{e.preventDefault();go(signIn);};q('#acN').onclick=()=>go(create);q('#acL').onclick=async()=>{const e=q('#acE').value.trim();if(!e){er('Type your email first.');return;}try{await reset(e);er('');UI.say('Check your email for the reset link');}catch(x){er(x.message);}};}
  const o=q('#acO');if(o)o.onclick=()=>{out();UI.say('Signed out');done&&done();};const c=q('#acI');if(c)c.onclick=()=>{try{navigator.clipboard.writeText(me.uid);UI.say('Copied');}catch(e){}};const s=q('#acS');if(s)s.onchange=()=>{RECAP.share(s.checked);};}
return {on,inn,own,shut,safe,canEdit,canSee,url,head,get,put,whoami,signIn,create,reset,out,card,wire,nice,uid:()=>inn()?me.uid:'',priv:p=>'private/'+me.uid+'/'+p};
})();

/* ================= PROGRESS PHOTOS: only the signed-in owner can read them. Never sent to any AI. ================= */
const PHOTOS=(function(){
'use strict';
const h=UI.h;let list=null,cache={},A='',B='',host=null,err='';const POSE=['Front','Side','Back'];
const ready=()=>ACCOUNT.safe()&&ACCOUNT.own()===APP.record();
function forget(){list=null;cache={};A=B='';}
async function load(){try{const j=await ACCOUNT.get(ACCOUNT.priv('photoList'));list=Object.keys(j||{}).filter(k=>/^p[a-z0-9]{6,20}$/.test(k)&&j[k]&&LG.isDate(j[k].d)).map(k=>({id:k,d:j[k].d,pose:POSE.includes(j[k].pose)?j[k].pose:'Front'})).sort((a,b)=>a.d<b.d?-1:a.d>b.d?1:a.id<b.id?-1:1);err='';}catch(e){list=list||[];err='Photos need a connection.';}}
async function img(id){if(cache[id])return cache[id];const s=await ACCOUNT.get(ACCOUNT.priv('photos/'+id));if(typeof s!=='string'||!/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(s))return '';return cache[id]=s;}
/* drawing onto a canvas drops the location and camera details a phone hides inside a picture */
function shrink(file,max){return new Promise((res,rej)=>{const u=URL.createObjectURL(file),i=new Image();i.onload=()=>{const k=Math.min(1,max/Math.max(i.naturalWidth,i.naturalHeight)),c=document.createElement('canvas');c.width=Math.max(1,Math.round(i.naturalWidth*k));c.height=Math.max(1,Math.round(i.naturalHeight*k));c.getContext('2d').drawImage(i,0,0,c.width,c.height);URL.revokeObjectURL(u);res(c.toDataURL('image/jpeg',.74));};i.onerror=()=>{URL.revokeObjectURL(u);rej(new Error('That file is not a picture this phone can read.'));};i.src=u;});}
async function add(file,d,pose){const s=await shrink(file,1100),id='p'+Date.now().toString(36)+Math.random().toString(36).slice(2,5);await ACCOUNT.put(ACCOUNT.priv('photos/'+id),s);await ACCOUNT.put(ACCOUNT.priv('photoList/'+id),{d,pose});cache[id]=s;await load();return id;}
async function del(id){await ACCOUNT.put(ACCOUNT.priv('photos/'+id),null);await ACCOUNT.put(ACCOUNT.priv('photoList/'+id),null);delete cache[id];if(A===id)A='';if(B===id)B='';await load();}
function html(){if(!ACCOUNT.on()||!LEDGER.lock)return '';if(!ACCOUNT.inn())return `<section id="ph"><h3>Progress photos</h3><p>Sign in under Setup and your photos open only for you.</p></section>`;if(!ready())return `<section id="ph"><h3>Progress photos</h3><p>Photos are private to each person.</p></section>`;return `<section id="ph"><h3>Progress photos</h3><div id="phB"><p>Loading</p></div></section>`;}
async function wire(el){host=el;if(!ready()||!el.querySelector('#phB'))return;if(!list)await load();paint();}
function paint(){const b=host&&host.querySelector('#phB');if(!b)return;const L=list||[];if(L.length){if(!L.some(x=>x.id===B))B=L[L.length-1].id;const p=L.find(x=>x.id===B).pose;if(!L.some(x=>x.id===A)||A===B){const same=L.filter(x=>x.pose===p&&x.id!==B);A=(same[0]||{}).id||'';}}
  const sel=(k,v)=>`<select data-k="${k}" aria-label="${k==='A'?'Earlier photo':'Later photo'}">${L.map(x=>`<option value="${x.id}"${x.id===v?' selected':''}>${UI.niceDate(x.d)}, ${x.pose.toLowerCase()}</option>`).join('')}</select>`;
  b.innerHTML=`${err?`<p class="er">${h(err)}</p>`:''}${L.length?`<div class="phs${A?'':' one'}">${A?`<figure><div class="phi" data-id="${A}"></div>${sel('A',A)}</figure>`:''}<figure><div class="phi" data-id="${B}"></div>${sel('B',B)}</figure></div><button type="button" class="tx" data-pdel="1">Delete the ${UI.niceDate(L.find(x=>x.id===B).d)} photo</button>`:'<p>Same spot, same light, every two to four weeks shows the most.</p>'}
  <button type="button" class="b2 wide" data-add="1">Add a photo</button><input type="file" id="phF" accept="image/*" hidden>
  <p class="fsn">Only your sign-in opens these in the app, and they never go to any AI. They are kept in the ledger's Firebase database. Garney runs that database, so the owner's account could reach them there.</p>`;
  b.querySelectorAll('.phi').forEach(async d=>{try{const s=await img(d.dataset.id);if(s){const i=new Image();i.src=s;i.alt='Progress photo';d.replaceChildren(i);}else d.textContent='Could not open this photo';}catch(e){d.textContent='Needs a connection';}});
  b.querySelectorAll('select').forEach(s=>s.onchange=()=>{if(s.dataset.k==='A')A=s.value;else B=s.value;if(A===B)A='';paint();});
  const f=b.querySelector('#phF');b.querySelector('[data-add]').onclick=()=>f.click();f.onchange=()=>{if(f.files[0])sheet(f.files[0]);f.value='';};
  const x=b.querySelector('[data-pdel]');if(x)x.onclick=async()=>{if(!x.dataset.ok){x.dataset.ok='1';x.textContent='Tap again to delete it for good';return;}try{await del(B);UI.say('Photo deleted');}catch(e){UI.say('Could not delete it. Check your connection');}paint();};}
function sheet(file){const st={pose:'Front'};const b=UI.sheet('Add a photo',`<div class="phi big" id="phV"></div><label class="fl">Date<input id="phD" type="date" value="${LG.localDate()}" max="${LG.localDate()}"></label><div class="seg3" id="phP">${POSE.map(p=>`<button type="button" data-p="${p}" aria-pressed="${p==='Front'}">${p}</button>`).join('')}</div><p class="er" id="phE" role="alert"></p><button type="button" class="go" id="phG">Save photo</button>`);
  const u=URL.createObjectURL(file),i=new Image();i.alt='The photo you picked';i.onload=()=>URL.revokeObjectURL(u);i.src=u;b.querySelector('#phV').appendChild(i);
  b.querySelector('#phP').onclick=e=>{const t=e.target.closest('[data-p]');if(!t)return;st.pose=t.dataset.p;b.querySelectorAll('[data-p]').forEach(x=>x.setAttribute('aria-pressed',x===t));};
  b.querySelector('#phG').onclick=async function(){const d=b.querySelector('#phD').value;if(!LG.isDate(d)||d>LG.localDate()){b.querySelector('#phE').textContent='Pick a date up to today.';return;}this.disabled=true;this.textContent='Saving';try{B=await add(file,d,st.pose);UI.close();UI.say('Photo saved');paint();}catch(e){this.disabled=false;this.textContent='Save photo';b.querySelector('#phE').textContent=e.message==='fail'||e.message==='locked'?'Could not save it. Check your connection.':e.message;}};}
return {html,wire,forget,ready,_add:add,_del:del,_load:load,_list:()=>list};
})();

/* ================= SUNDAY RECAP: the week that just ended, for the people who chose to share ================= */
const RECAP=(function(){
'use strict';
const h=UI.h,P=['garney','shane','ruby-ledger-v2'];let got=null,wk='',shut='';
const lastWeek=()=>LG.shiftDate(LG.localDate(LG.weekStart(Date.now())),-7);
const sharing=()=>REST.get('recap',false);
async function share(v){REST.set('recap',v);got=null;if(v)await post();else{try{await ACCOUNT.put('recap/'+lastWeek()+'/'+ACCOUNT.own(),null);}catch(e){}}}
async function post(){if(!ACCOUNT.safe()||!ACCOUNT.own()||!sharing()||ACCOUNT.own()!==APP.record())return;const w=lastWeek(),r=APP.weekStats(w);if(!r)return;try{await ACCOUNT.put('recap/'+w+'/'+ACCOUNT.own(),LG.recapOf(Object.assign({name:ACCOUNT.nice(ACCOUNT.own())},r)));}catch(e){}}
async function load(){if(!ACCOUNT.safe()||!ACCOUNT.own())return;const w=lastWeek();if(got&&wk===w)return;await post();try{got=await ACCOUNT.get('recap/'+w)||{};wk=w;}catch(e){got=null;}}
function line(r){const a=[`${LG.nz(r.done)||0} of ${LG.nz(r.planned)||0} sessions`,`${LG.nz(r.sets)||0} sets`];const c=LG.nz(r.change);if(c!=null)a.push(c===0?'same total weight as the week before':`${Math.abs(c)}% ${c>0?'more':'less'} total weight than the week before`);return a.join(', ')+'.';}
/* shown on Sunday, or any time from Progress */
function html(always){if(!ACCOUNT.safe()||!ACCOUNT.own()||!got)return '';if(!always&&(new Date().getDay()!==0||shut===wk))return '';const e=LG.shiftDate(wk,6);
  return `<section class="rc"><h3>Sunday recap, ${UI.niceDate(wk)} to ${UI.niceDate(e)}</h3>${P.map(p=>{const r=got[p],n=ACCOUNT.nice(p);if(!r)return `<div class="lrow"><span><b>${n}</b><small>Not shared this week</small></span></div>`;const R=Array.isArray(r.records)?r.records.slice(0,3):[];return `<div class="lrow"><span><b>${n}</b><small>${h(line(r))}${R.length?' Records: '+h(R.map(x=>LG.tx(x,80)).join('; '))+'.':''}</small></span></div>`;}).join('')}${sharing()?'':`<button type="button" class="b2" onclick="RECAP.join()">Share my week too</button>`}${always?'':`<button type="button" class="tx" onclick="RECAP.hide()">Hide until next Sunday</button>`}</section>`;}
async function join(){await share(true);await load();APP.redraw();}
function hide(){shut=wk;APP.redraw();}
return {load,html,share,sharing,join,hide,lastWeek,_reset(){got=null;}};
})();
