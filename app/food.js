/* Food tab, used by both apps. The log lives in this phone's own storage under its own key and is never part of the
   shared training record. Once sign-in is on, a copy also goes to food/<profile>: that person changes it, and Garney and Shane can
   look at each other's. Age, height and sex behind the targets go to the person's own private branch instead. */
const FOOD=(function(){
'use strict';
const h=UI.h,$id=i=>document.getElementById(i),n0=x=>Math.round(+x||0).toLocaleString('en-US');
const KEY=()=>'ledger-food-v1-'+APP.user();
const MEALS=['Breakfast','Lunch','Dinner','Snacks'];
const LIB=FOODS.map(f=>({id:f[0],n:f[1],k:f[2],p:f[3],c:f[4],f:f[5],s:f[6],por:f[7],w:f[8]||''}));
const mem={};let day=null,q='',D=null,DK='';
const blank=()=>({v:1,days:{},mine:{},meals:{},target:null});
function get(){const k=KEY();if(D&&DK===k)return D;let v=null;try{const s=localStorage.getItem(k);if(s)v=JSON.parse(s);}catch(e){try{const s=localStorage.getItem(k);if(s)localStorage.setItem(k+'-unread',s);}catch(_){}}
  D=Object.assign(blank(),v||mem[k]||{});DK=k;return D;}
function put(){const k=KEY();later();mem[k]=D;try{localStorage.setItem(k,JSON.stringify(D));if(!put.asked&&navigator.storage&&navigator.storage.persist){put.asked=true;navigator.storage.persist().catch(()=>{});}return true;}catch(e){UI.say('This phone is not letting the app save food');return false;}}
const uid=()=>'f'+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const today=()=>LG.localDate();
function cur(){if(!day||day>today())day=today();return day;}
/* V = somebody else's log, only being looked at: kept in memory, never saved on this phone and never editable */
const PAIR={garney:'Shane',shane:'Garney'};let V=null;const src=()=>V&&V.d?V.d:get();
const items=d=>(src().days[d||cur()]||[]).filter(x=>!x.del);
function guess(){const H=new Date().getHours();return H<11?0:H<15?1:H<21&&H>=17?2:3;}
function mineList(){return Object.values(get().mine).filter(x=>!x.del).map(x=>Object.assign({mine:1,w:''},x));}
function find(id){return LIB.find(x=>x.id===id)||get().mine[id]||null;}
function add(list,d){const day0=d||cur(),o=get();if(!o.days[day0])o.days[day0]=[];list.forEach(x=>o.days[day0].push(Object.assign({id:uid(),at:Date.now()},x)));put();}
function totals(d){return LG.foodSum(items(d));}
function recent(){const o=get(),seen=new Map();Object.keys(o.days).sort().reverse().slice(0,21).forEach(d=>items(d).slice().reverse().forEach(i=>{if(i.fid&&!seen.has(i.fid)&&find(i.fid))seen.set(i.fid,i);}));return [...seen.values()].slice(0,8);}
const dayName=d=>d===today()?'Today':d===LG.shiftDate(today(),-1)?'Yesterday':(()=>{const a=d.split('-').map(Number);return new Date(a[0],a[1]-1,a[2]).toLocaleDateString('en',{weekday:'short',month:'short',day:'numeric'});})();

function bar(v,t){const w=t?Math.min(100,v/t*100):0;return `<i class="fb"><u style="width:${w}%"></u></i>`;}
const looking=()=>ACCOUNT.inn()&&!APP.canEdit();
async function view(el){const who=APP.record();if(!V||V.who!==who){V={who,d:null};day=null;}
  const paint=()=>{if(V&&V.who===who&&looking()&&el.isConnected)draw(el);};if(V.d)paint();else el.innerHTML='<h2 class="dt">Food</h2><p>Opening the food log</p>';
  try{const r=await ACCOUNT.get('food/'+who);if(!V||V.who!==who)return;V.d=r?mergeIn(r,blank()):blank();paint();}
  catch(e){if(V&&V.who===who&&!V.d&&looking())el.innerHTML=`<h2 class="dt">Food</h2><p>${e.message==='locked'?'This food log is private.':'The food log could not be opened. Check your signal and try again.'}</p>`;}}
function render(el){if(looking()){view(el);return;}if(V){V=null;day=null;}draw(el);}
function draw(el){const ro=!!V,d=cur(),o=src(),T=o.target,t=totals(d),L=items(d);
  const left=T?T.kcal-t.k:0;
  el.innerHTML=`<div class="fd"><button type="button" class="ar" data-a="prev" aria-label="Day before">‹</button><h2 class="dt">${dayName(d)}</h2><button type="button" class="ar" data-a="nxt" aria-label="Day after" ${d===today()?'disabled':''}>›</button></div>
  <div class="ft"><p class="fk"><b>${n0(t.k)}</b> ${T?`of ${n0(T.kcal)} calories`:'calories'}</p>${T?bar(t.k,T.kcal)+`<p>${left>=0?n0(left)+' to go':n0(-left)+' over'}</p>`:''}
  <div class="mc">${[['p','Protein'],['c','Carbs'],['f','Fat']].map(m=>`<div><span>${m[1]}</span><b>${n0(t[m[0]])}${T?` <small>of ${T[m[0]]} g</small>`:' <small>g</small>'}</b>${T?bar(t[m[0]],T[m[0]]):''}</div>`).join('')}</div>
  ${T||ro?'':'<button type="button" class="b2 wide" data-a="target">Set your targets</button>'}</div>
  ${ro?`<p class="dn">You are looking at ${h(APP.who())}'s food. Only ${h(APP.who())} can change it.</p>`:`  <div class="fs"><label for="fq" class="vh">Search food</label><input id="fq" type="search" autocomplete="off" placeholder="Search food, e.g. rice and peas" value="${h(q)}"><div id="fr"></div></div>
  <div class="fa"><button type="button" class="b2" data-a="quick">Type numbers</button><button type="button" class="b2" data-a="own">Add my own food</button></div>${AI.on()?'<button type="button" class="b2 wide" data-a="snap">Take a photo of my plate</button><p class="fsn">The photo goes to '+AI.who()+'\'s AI to be read. This app does not keep it, and your name is not sent.</p><input type="file" id="fcam" accept="image/*" capture="environment" hidden>':''}`}
  ${L.length?MEALS.map((m,i)=>{const I=L.filter(x=>(x.m||0)===i);if(!I.length)return '';return `<section class="ml"><h3>${m}<span>${n0(LG.foodSum(I).k)}</span></h3>${I.map(x=>`<${ro?'div':'button type="button"'} class="fi" ${ro?'':`data-e="${x.id}"`}><b>${h(x.n)}</b><span>${n0(x.k)}</span><small>${h(x.q||'')}${x.q?', ':''}${n0(x.p)} g protein</small></${ro?'div':'button'}>`).join('')}${I.length>1&&!ro?`<button type="button" class="tx" data-sm="${i}">Save as a meal</button>`:''}</section>`;}).join(''):`<p class="em">Nothing logged ${d===today()?'yet today':'this day'}.${!ro&&items(LG.shiftDate(d,-1)).length?' <button type="button" class="tx" data-a="copy">Copy the day before</button>':''}</p>`}
  ${week(d,T)}
  ${T?`<h3>Targets</h3><p>${T.own?(ro?'Own numbers':'Your own numbers'):({lose:'Lose fat slowly',hold:'Stay about the same',build:'Build muscle'})[T.goal]}: ${n0(T.kcal)} calories, ${T.p} g protein, ${T.c} g carbs, ${T.f} g fat.</p>${ro?'':'<button type="button" class="b2" data-a="target">Change targets</button>'}`:''}
  ${ro?'':`${mayUp()?`<h3>Who can see this</h3><p>${PAIR[APP.record()]?`You and ${PAIR[APP.record()]}. Only you can change it.`:'Only you. Nobody else can open it in the app.'}</p>`:'<h3>On this phone until you sign in</h3><p>Sign in under Setup and your food saves to your account, including what is already here.</p>'}<div class="fa"><button type="button" class="b2" data-a="save">Save a copy</button><button type="button" class="b2" data-a="load">Load a copy</button></div>
  <button type="button" class="tx" data-a="src">Where the food numbers come from</button>`}`;if(ro){el.onclick=e=>{const b=e.target.closest('button');if(!b)return;day=b.dataset.a==='prev'?LG.shiftDate(d,-1):d<today()?LG.shiftDate(d,1):d;draw(el);};return;}
  results();
  const i=$id('fq');i.oninput=()=>{q=i.value;results();};
  el.onclick=e=>{const b=e.target.closest('button');if(!b)return;const a=b.dataset.a;
    if(b.dataset.f){portionSheet(find(b.dataset.f));}
    else if(b.dataset.g){const M=get().meals[b.dataset.g];if(M){add(M.items.map(x=>Object.assign({},x,{m:guess()})));q='';UI.say(M.n+' added');render(el);}}
    else if(b.dataset.e){const x=items().find(y=>y.id===b.dataset.e);if(x)editSheet(x);}
    else if(b.dataset.sm!=null)saveMeal(+b.dataset.sm);
    else if(a==='prev'){day=LG.shiftDate(d,-1);render(el);}else if(a==='nxt'){if(d<today())day=LG.shiftDate(d,1);render(el);}
    else if(a==='copy'){add(items(LG.shiftDate(d,-1)).map(x=>{const y=Object.assign({},x);delete y.id;delete y.at;return y;}),d);render(el);}
    else if(a==='quick')quick();else if(a==='own')own();else if(a==='target')target();else if(a==='save')exportFile();else if(a==='load')importFile();else if(a==='src')sources();else if(a==='meals')mealsSheet();else if(a==='snap')$id('fcam').click();};const cam=$id('fcam');if(cam)cam.onchange=()=>{if(cam.files[0])snap(cam.files[0]);cam.value='';};}
const redraw=()=>{const e=$id('foodContent');if(e)render(e);if(APP.onTrain())APP.redraw();};
function results(){const e=$id('fr');if(!e)return;const M=Object.entries(get().meals).filter(x=>!x[1].del);
  if(!q.trim()){const R=recent();e.innerHTML=(M.length?`<p class="sh">Your meals <button type="button" class="tx" data-a="meals">Edit</button></p>`+M.map(([id,m])=>`<button type="button" class="fi" data-g="${id}"><b>${h(m.n)}</b><span>${n0(LG.foodSum(m.items).k)}</span><small>${m.items.length} foods, one tap adds them all</small></button>`).join(''):'')+(R.length?`<p class="sh">Eaten lately</p>`+R.map(i=>{const f=find(i.fid);return `<button type="button" class="fi" data-f="${h(i.fid)}"><b>${h(f.n)}</b><span>${n0(i.k)}</span><small>${h(i.q)}</small></button>`;}).join(''):'');return;}
  const L=LG.searchFoods(mineList().concat(LIB),q).slice(0,12),mm=M.filter(x=>x[1].n.toLowerCase().includes(q.trim().toLowerCase()));
  e.innerHTML=mm.map(([id,m])=>`<button type="button" class="fi" data-g="${id}"><b>${h(m.n)}</b><span>${n0(LG.foodSum(m.items).k)}</span><small>Your meal, ${m.items.length} foods</small></button>`).join('')+(L.length?L.map(f=>{const p=f.por&&f.por[0]||['100 g',100],v=LG.portion(f,p[1]);return `<button type="button" class="fi" data-f="${h(f.id)}"><b>${h(f.n)}</b><span>${n0(v.k)}</span><small>${h(p[0])}, ${n0(v.p)} g protein${f.mine?', yours':f.s==='E'?', estimate':''}</small></button>`;}).join(''):mm.length?'':`<p class="em">No match for "${h(q.trim())}". Use Add my own food with the numbers on the label.</p>`);}
const mealSel=(v)=>`<div class="seg3 four" id="ms">${MEALS.map((m,i)=>`<button type="button" data-m="${i}" aria-pressed="${i===v}">${m}</button>`).join('')}</div>`;
function wireMeal(b,st){b.querySelector('#ms').onclick=e=>{const t=e.target.closest('[data-m]');if(!t)return;st.m=+t.dataset.m;b.querySelectorAll('[data-m]').forEach(x=>x.setAttribute('aria-pressed',+x.dataset.m===st.m));};}
function macros(v){return `<div class="recs"><div><span>Calories</span><b>${n0(v.k)}</b></div><div><span>Protein</span><b>${UI.num(v.p)} g</b></div><div><span>Carbs</span><b>${UI.num(v.c)} g</b></div><div><span>Fat</span><b>${UI.num(v.f)} g</b></div></div>`;}
function portionSheet(f,ex){if(!f)return;const P=(f.por||[]).concat([['Grams',1]]);
  const st={m:ex?ex.m||0:guess(),pi:ex&&ex.pi!=null?Math.min(ex.pi,P.length-1):0,qn:ex&&ex.qn?ex.qn:1};if(!f.por||!f.por.length){st.pi=0;if(!ex)st.qn=100;}
  const g=()=>P[st.pi][1]*st.qn,isG=()=>P[st.pi][0]==='Grams';
  const b=UI.sheet(f.n,`<div class="chips" id="pc">${P.map((p,i)=>`<button type="button" data-p="${i}" aria-pressed="${i===st.pi}">${h(p[0])}${p[0]==='Grams'?'':` <small>${p[1]} g</small>`}</button>`).join('')}</div>
   <div class="big sm"><button type="button" id="qd" aria-label="Less">−</button><label><input id="qi" type="text" inputmode="decimal" autocomplete="off" aria-label="How many"><span id="qu"></span></label><button type="button" id="qp" aria-label="More">+</button></div><div id="mv"></div>${mealSel(st.m)}
   <p class="fsn">${h(f.s?FOOD_SRC[f.s]:'Your own food')}${f.s==='E'?'. Your cook may use more or less oil and sugar.':''}</p><div class="${ex?'two':''}"><button type="button" class="go" id="pa">${ex?'Save':'Add'}</button>${ex?'<button type="button" class="b2" id="pd">Delete</button>':''}</div>`);
  const show=(skip)=>{if(!skip)b.querySelector('#qi').value=UI.num(st.qn);b.querySelector('#qu').textContent=isG()?'grams':'× '+P[st.pi][0].replace(/^1 /,'').toLowerCase()+` (${n0(g())} g)`;b.querySelector('#mv').innerHTML=macros(LG.portion(f,g()));};
  const rd=()=>{const v=Number(b.querySelector('#qi').value.replace(',','.'));if(v>0&&v*P[st.pi][1]<=5000)st.qn=v;};
  b.querySelector('#pc').onclick=e=>{const t=e.target.closest('[data-p]');if(!t)return;const was=g();st.pi=+t.dataset.p;st.qn=isG()?Math.round(was):1;b.querySelectorAll('[data-p]').forEach(x=>x.setAttribute('aria-pressed',+x.dataset.p===st.pi));show();};
  const inc=k=>{rd();const s=isG()?10:.5;st.qn=Math.max(s,LG.tidy(st.qn+k*s));show();};b.querySelector('#qd').onclick=()=>inc(-1);b.querySelector('#qp').onclick=()=>inc(1);b.querySelector('#qi').oninput=()=>{rd();show(true);};wireMeal(b,st);show();
  b.querySelector('#pa').onclick=()=>{rd();const v=LG.portion(f,g()),lab=isG()?n0(st.qn)+' g':(st.qn===1?P[st.pi][0]:UI.num(st.qn)+' × '+P[st.pi][0].replace(/^1 /,''));const x={fid:f.id,n:f.n,q:lab,g:Math.round(g()),pi:st.pi,qn:st.qn,k:v.k,p:v.p,c:v.c,f:v.f,m:st.m};
    if(ex)Object.assign(ex,x,{u:Date.now()});else{add([x]);q='';}put();UI.close();UI.say((ex?'Saved ':'Added ')+f.n);redraw();};
  if(ex)b.querySelector('#pd').onclick=()=>del(ex);}
function del(x){const o=get(),d=cur();o.days[d]=(o.days[d]||[]).map(y=>y.id===x.id?{id:x.id,del:1,u:Date.now()}:y);put();UI.close();UI.say(x.n+' removed');redraw();}
function editSheet(x){const f=x.fid&&find(x.fid);if(f)return portionSheet(f,x);quick(x);}
const fld=(id,l,v,u)=>`<label class="fl inl">${l}<span class="unit"><input id="${id}" type="text" inputmode="decimal" autocomplete="off" value="${v==null?'':UI.num(v)}"> ${u||''}</span></label>`;
const val=(b,id,max)=>{const s=b.querySelector('#'+id).value.trim().replace(',','.');if(s==='')return null;const v=Number(s);return v>=0&&v<=(max||5000)?v:NaN;};
function quick(ex){const st={m:ex?ex.m||0:guess()};const b=UI.sheet(ex?ex.n:'Type numbers',`<label class="fl">What was it<input id="qn" type="text" value="${ex?h(ex.n):''}" placeholder="Lunch at work"></label>${fld('qk','Calories',ex&&ex.k)}${fld('qpr','Protein',ex&&ex.p,'g')}${fld('qc','Carbs',ex&&ex.c,'g')}${fld('qf','Fat',ex&&ex.f,'g')}<p class="er" id="qe" role="alert"></p>${mealSel(st.m)}<div class="${ex?'two':''}"><button type="button" class="go" id="qa">${ex?'Save':'Add'}</button>${ex?'<button type="button" class="b2" id="qx">Delete</button>':''}</div>`);wireMeal(b,st);
  b.querySelector('#qa').onclick=()=>{let k=val(b,'qk'),p=val(b,'qpr',500),c=val(b,'qc',900),f=val(b,'qf',400);if([k,p,c,f].some(x=>x!==null&&isNaN(x))){b.querySelector('#qe').textContent='Check the numbers.';return;}
    if(k==null&&(p||c||f))k=Math.round((p||0)*4+(c||0)*4+(f||0)*9);if(k==null){b.querySelector('#qe').textContent='Enter the calories, or the protein, carbs and fat.';return;}
    const x={n:b.querySelector('#qn').value.trim()||'Quick entry',q:'',k:Math.round(k),p:p||0,c:c||0,f:f||0,m:st.m};if(ex){Object.assign(ex,x,{u:Date.now()});put();}else add([x]);UI.close();UI.say((ex?'Saved ':'Added ')+x.n);redraw();};
  if(ex)b.querySelector('#qx').onclick=()=>del(ex);}
function own(){const b=UI.sheet('Add my own food',`<p>Copy one serving from the label.</p><label class="fl">Name<input id="on" type="text" value="${h(q.trim())}"></label><label class="fl">Serving, e.g. 1 pack<input id="os" type="text" placeholder="1 serving"></label>${fld('og','Serving weight',null,'g')}${fld('ok','Calories',null)}${fld('op','Protein',null,'g')}${fld('oc','Carbs',null,'g')}${fld('of','Fat',null,'g')}<p class="er" id="oe" role="alert"></p><button type="button" class="go" id="oa">Save and add</button>`);
  b.querySelector('#oa').onclick=()=>{const er=t=>{b.querySelector('#oe').textContent=t;},n=b.querySelector('#on').value.trim(),g=val(b,'og',5000)||100,k=val(b,'ok'),p=val(b,'op',500),c=val(b,'oc',900),f=val(b,'of',400);if(!n)return er('Give it a name.');if(k==null||[k,p,c,f].some(x=>x!==null&&isNaN(x)))return er('Enter the calories, and check the other numbers.');
    const id='my-'+uid(),x=100/g;get().mine[id]={id,n,k:k*x,p:(p||0)*x,c:(c||0)*x,f:(f||0)*x,por:[[b.querySelector('#os').value.trim()||'1 serving',g]]};put();q='';portionSheet(get().mine[id]);};}
function saveMeal(m){const I=items().filter(x=>(x.m||0)===m);const b=UI.sheet('Save as a meal',`<label class="fl">Name<input id="mn" type="text" placeholder="Usual breakfast"></label><p>${I.map(x=>h(x.n)).join(', ')}</p><button type="button" class="go" id="ma">Save meal</button>`);b.querySelector('#ma').onclick=()=>{const n=b.querySelector('#mn').value.trim()||MEALS[m];get().meals['m'+uid()]={n,items:I.map(x=>{const y=Object.assign({},x);delete y.id;delete y.at;delete y.m;return y;})};put();UI.close();UI.say(n+' saved');redraw();};}
function mealsSheet(){const o=get();const b=UI.sheet('Your meals',Object.entries(o.meals).filter(x=>!x[1].del).map(([id,m])=>`<div class="lrow"><span><b>${h(m.n)}</b><small>${m.items.map(x=>h(x.n)).join(', ')}</small></span><button type="button" class="tx" data-d="${id}">Remove</button></div>`).join('')||'<p>No saved meals.</p>');b.onclick=e=>{const t=e.target.closest('[data-d]');if(!t)return;o.meals[t.dataset.d]={n:o.meals[t.dataset.d].n,items:[],del:1,u:Date.now()};put();mealsSheet();redraw();};}
function week(d,T){const D7=Array.from({length:7},(_,i)=>LG.shiftDate(d,i-6)),V=D7.map(x=>totals(x)),n=V.filter(v=>v.k>0);if(n.length<2)return '';const av=k=>n.reduce((a,v)=>a+v[k],0)/n.length,mx=Math.max(T?T.kcal*1.15:0,...V.map(v=>v.k));
  return `<h3>Last 7 days</h3><div class="wk7" role="img" aria-label="${D7.map((x,i)=>dayName(x)+' '+n0(V[i].k)).join(', ')}">${T?`<em style="bottom:${(T.kcal/mx*100).toFixed(1)}%"></em>`:''}${V.map((v,i)=>`<div><u style="height:${(v.k/mx*100).toFixed(1)}%"></u></div>`).join('')}</div><div class="wk7l">${D7.map(x=>{const a=x.split('-').map(Number);return `<span>${new Date(a[0],a[1]-1,a[2]).toLocaleDateString('en',{weekday:'narrow'})}</span>`;}).join('')}</div><p>Average on the ${n.length} days logged: ${n0(av('k'))} calories${T?`, against ${n0(T.kcal)}`:''}. Protein ${n0(av('p'))} g${T?`, against ${T.p} g`:''}.</p>`;}

/* ---------- targets ---------- */
function target(){const o=get(),T=o.target||{},a=T.about||{},u=APP.unit(),W=APP.weight.list(),lw=W.length?W[W.length-1].v:null,gw=APP.weight.goal(),kg=lw==null?null:(u==='kg'?lw:lw*.45359237);
  const st={goal:T.goal||'',sex:a.sex||'',act:a.act||'',own:!!T.own};const ft=a.cm?Math.floor(a.cm/2.54/12):'',inch=a.cm?Math.round(a.cm/2.54-ft*12):'';
  const hint=lw!=null&&gw!=null?(Math.abs(gw-lw)<lw*.015?`You weigh ${UI.num(lw)} ${u} and your goal is ${UI.num(gw)} ${u}, so staying about the same fits.`:gw>lw?`Your goal weight is ${UI.num(LG.tidy(gw-lw))} ${u} above today, so building fits.`:`Your goal weight is ${UI.num(LG.tidy(lw-gw))} ${u} below today, so losing slowly fits.`):'';
  const pickr=(id,L,v)=>`<div class="opts" id="${id}">${L.map(x=>`<button type="button" class="or" data-v="${x[0]}" aria-pressed="${x[0]===String(v)}">${x[1]}</button>`).join('')}</div>`;
  const b=UI.sheet('Your targets',`<div class="seg3 two2" id="tw"><button type="button" data-v="0" aria-pressed="${!st.own}">Work it out</button><button type="button" data-v="1" aria-pressed="${st.own}">Type my own</button></div>
  <div id="t0"><h3>Goal</h3>${hint?`<p>${h(hint)}</p>`:''}${pickr('tg',[['lose','Lose fat slowly'],['hold','Stay about the same'],['build','Build muscle']],st.goal)}
  <h3>About you</h3>${lw!=null?`<p>Weight: ${UI.num(lw)} ${u}, from your weight log.</p>`:fld('tkg','Weight',null,u)}${fld('ta','Age',a.age)}
  <label class="fl inl">Height<span class="unit"><input id="tf" type="text" inputmode="numeric" value="${ft}" aria-label="Feet"> ft <input id="ti" type="text" inputmode="numeric" value="${inch}" aria-label="Inches"> in</span></label>
  <div class="seg3 two2" id="ts"><button type="button" data-v="m" aria-pressed="${st.sex==='m'}">Male</button><button type="button" data-v="f" aria-pressed="${st.sex==='f'}">Female</button></div>
  <h3>A normal week</h3>${pickr('tc',LG.ACTIVITY,st.act)}<p class="fsn">Pregnant, breastfeeding, or managing a health condition? Get your numbers from your doctor and type them in instead.</p></div>
  <div id="t1">${fld('ok2','Calories',T.kcal)}${fld('op2','Protein',T.p,'g')}${fld('oc2','Carbs',T.c,'g')}${fld('of2','Fat',T.f,'g')}</div>
  <div id="tr"></div><p class="er" id="te" role="alert"></p><button type="button" class="go" id="tgo">${st.own?'Save':'Show my numbers'}</button>`);
  const vis=()=>{b.querySelector('#t0').hidden=st.own;b.querySelector('#t1').hidden=!st.own;b.querySelector('#tgo').textContent=st.own?'Save':'Show my numbers';b.querySelector('#tr').innerHTML='';res=null;};let res=null;
  const seg=(id,f)=>{b.querySelector(id).onclick=e=>{const t=e.target.closest('[data-v]');if(!t)return;b.querySelectorAll(id+' [data-v]').forEach(x=>x.setAttribute('aria-pressed',x===t));f(t.dataset.v);if(res){res=null;b.querySelector('#tr').innerHTML='';b.querySelector('#tgo').textContent='Show my numbers';}};};
  seg('#tw',v=>{st.own=v==='1';vis();});seg('#tg',v=>st.goal=v);seg('#ts',v=>st.sex=v);seg('#tc',v=>st.act=v);vis();
  b.querySelectorAll('#t0 input').forEach(i=>i.addEventListener('input',()=>{if(res){res=null;b.querySelector('#tr').innerHTML='';b.querySelector('#tgo').textContent='Show my numbers';}}));
  b.querySelector('#tgo').onclick=()=>{const er=b.querySelector('#te');er.textContent='';
    if(st.own){const v={kcal:val(b,'ok2',99999),p:val(b,'op2'),c:val(b,'oc2'),f:val(b,'of2')};const m=LG.checkOwn(v);if(m){er.textContent=m;return;}o.target={kcal:Math.round(v.kcal),p:Math.round(v.p),c:Math.round(v.c),f:Math.round(v.f),own:true,on:today(),u:Date.now()};put();UI.close();UI.say('Targets saved');redraw();return;}
    if(res){o.target=res;put();UI.close();UI.say('Targets saved');redraw();return;}
    const cm=((val(b,'tf',8)||0)*12+(val(b,'ti',11.9)||0))*2.54,kg2=kg!=null?kg:(()=>{const v=val(b,'tkg',600);return v?(u==='kg'?v:v*.45359237):0;})(),ab={sex:st.sex,age:val(b,'ta',120),cm,act:st.act};
    const r=LG.foodTargets(Object.assign({kg:kg2,goal:st.goal,goalKg:gw==null?null:(u==='kg'?gw:gw*.45359237)},ab));if(r.err){er.textContent=r.err;return;}
    res={kcal:r.kcal,p:r.p,c:r.c,f:r.f,goal:r.goal,on:today(),u:Date.now(),about:ab};b.querySelector('#tr').innerHTML=`<h3>Your numbers</h3>${macros({k:r.kcal,p:r.p,c:r.c,f:r.f})}<p>You burn about ${n0(r.keep)} a day at this activity. ${r.goal==='lose'?`This is ${n0(r.keep-r.kcal)} under that, a slow and steady pace.`:r.goal==='build'?`This is ${n0(r.kcal-r.keep)} over that, enough to build on.`:'This matches it.'} ${r.note} It is an estimate, so check it against your weight line after two or three weeks.</p>`;b.querySelector('#tgo').textContent='Use these';b.querySelector('#tr').scrollIntoView({block:'nearest'});};}

/* ---------- photo of a plate: the AI suggests, the person corrects, then it is saved ---------- */
async function snap(file){const b=UI.sheet('Photo of my plate','<div class="phi big" id="snV"></div><p id="snM">Working out what is on the plate</p>');let s;
  try{s=await shrink(file);const i=new Image();i.src=s;i.alt='Your plate';b.querySelector('#snV').appendChild(i);const j=await AI.ask('/food',{image:s.split(',')[1]});const L=LG.cleanFood(j);if(!b.isConnected)return;if(!L.length){b.querySelector('#snM').textContent='It could not make out any food. Try a closer, brighter photo, or search instead.';return;}check(b,L);}
  catch(e){if(b.isConnected)b.querySelector('#snM').textContent=e.message;}}
function shrink(file){return new Promise((res,rej)=>{const u=URL.createObjectURL(file),i=new Image();i.onload=()=>{const k=Math.min(1,900/Math.max(i.naturalWidth,i.naturalHeight)),c=document.createElement('canvas');c.width=Math.max(1,Math.round(i.naturalWidth*k));c.height=Math.max(1,Math.round(i.naturalHeight*k));c.getContext('2d').drawImage(i,0,0,c.width,c.height);URL.revokeObjectURL(u);res(c.toDataURL('image/jpeg',.7));};i.onerror=()=>{URL.revokeObjectURL(u);rej(new Error('That file is not a picture this phone can read.'));};i.src=u;});}
function check(b,L){const st={m:guess()},per=L.map(x=>({k:x.k/x.g,p:x.p/x.g,c:x.c/x.g,f:x.f/x.g})),now=()=>L.map((x,i)=>({n:x.n,g:x.g,k:per[i].k*x.g,p:per[i].p*x.g,c:per[i].c*x.g,f:per[i].f*x.g}));
  const draw=()=>{const t=LG.foodSum(now());b.innerHTML=`<p>Check the amounts. A photo cannot show oil, sugar or what is underneath, and big plates are often guessed too small.</p>${L.map((x,i)=>`<div class="sn"><input type="text" list="snL" data-n="${i}" value="${h(x.n)}" aria-label="Food"><div><input type="text" inputmode="numeric" data-g="${i}" value="${x.g}" aria-label="Grams"><span data-kc="${i}">g, ${n0(per[i].k*x.g)} calories${x.sure==='low'?', not sure':''}</span><button type="button" class="tx" data-r="${i}">Remove</button></div></div>`).join('')}<div id="snT">${macros(t)}</div><datalist id="snL">${LIB.map(f=>`<option value="${h(f.n)}">`).join('')}</datalist>${mealSel(st.m)}<button type="button" class="go" id="snA">Add ${L.length===1?'it':'all '+L.length}</button>`;wireMeal(b,st);
    b.querySelectorAll('[data-n]').forEach(e=>e.onchange=()=>{const i=+e.dataset.n;L[i].n=e.value.trim()||L[i].n;/* a corrected name that is in the food list brings that food's own numbers */const f=LIB.find(x=>x.n.toLowerCase()===L[i].n.toLowerCase());if(f){per[i]={k:f.k/100,p:f.p/100,c:f.c/100,f:f.f/100};L[i].sure='high';draw();}});b.querySelectorAll('[data-g]').forEach(e=>{/* numbers change in place, so the next tap is never lost to a redraw */e.oninput=()=>{const i=+e.dataset.g,v=Number(e.value);if(!(v>0&&v<=3000))return;L[i].g=Math.round(v);b.querySelector(`[data-kc="${i}"]`).textContent=`g, ${n0(per[i].k*L[i].g)} calories`;b.querySelector('#snT').innerHTML=macros(LG.foodSum(now()));};});b.querySelectorAll('[data-r]').forEach(e=>e.onclick=()=>{const i=+e.dataset.r;L.splice(i,1);per.splice(i,1);if(!L.length){UI.close();return;}draw();});
    b.querySelector('#snA').onclick=()=>{add(now().map(x=>({n:x.n,q:n0(x.g)+' g, from a photo',k:Math.round(x.k),p:LG.tidy(x.p),c:LG.tidy(x.c),f:LG.tidy(x.f),m:st.m})));UI.close();UI.say('Added from your photo');redraw();};};draw();}

/* ---------- copies and sources ---------- */
function exportFile(){const s=JSON.stringify({app:'ledger-food',user:APP.user(),saved:today(),data:get()}),a=document.createElement('a');a.href=URL.createObjectURL(new Blob([s],{type:'application/json'}));a.download=`food-${APP.user()}-${today()}.json`;document.body.appendChild(a);a.click();a.remove();UI.say('Copy saved');}
/* Joins another copy of this log: every entry from both, and where both have it the later edit wins. */
function okItem(i){return !!(i&&typeof i==='object'&&/^[\w-]{1,40}$/.test(i.id||'')&&(i.del||isFinite(i.k)));}
function tidyItem(i){if(i.del)return {id:i.id,del:1,u:LG.nz(i.u)||0};const o=Object.assign({},i,{n:LG.tx(i.n,80),q:LG.tx(i.q,40),k:LG.nz(i.k)||0,p:LG.nz(i.p)||0,c:LG.nz(i.c)||0,f:LG.nz(i.f)||0,m:Math.min(3,Math.max(0,LG.nz(i.m)|0))});if(o.fid!=null)o.fid=LG.idOk(o.fid);return o;}
const newer=(a,b)=>((b&&b.u)||0)>((a&&a.u)||0)?b:a;
function mergeIn(x,into){const o=into||get();let n=0;if(!x||typeof x!=='object')return into?o:0;Object.keys(x.days||{}).forEach(d=>{if(!LG.isDate(d))return;const mine=o.days[d]||[],by=new Map(mine.map(i=>[i.id,i]));LG.toList(x.days[d]).forEach(i=>{if(!okItem(i))return;const c=tidyItem(i),h0=by.get(c.id);if(!h0){by.set(c.id,c);if(!c.del)n++;}else by.set(c.id,newer(h0,c));});if(by.size)o.days[d]=[...by.values()];});
  Object.keys(x.mine||{}).forEach(k=>{const f=x.mine[k];if(!/^[\w-]{1,40}$/.test(k)||!f||!isFinite(f.k)||o.mine[k])return;o.mine[k]={id:k,n:LG.tx(f.n,80),k:+f.k,p:LG.nz(f.p)||0,c:LG.nz(f.c)||0,f:LG.nz(f.f)||0,por:LG.toList(f.por).filter(p=>p&&isFinite(p[1])).map(p=>[LG.tx(p[0],40),+p[1]])};});
  Object.keys(x.meals||{}).forEach(k=>{const m=x.meals[k];if(!/^[\w-]{1,40}$/.test(k)||!m)return;const c={n:LG.tx(m.n,60),items:LG.toList(m.items).filter(i=>i&&isFinite(i.k)).map(tidyItem),u:LG.nz(m.u)||0};if(m.del)c.del=1;o.meals[k]=o.meals[k]?newer(o.meals[k],c):c;});
  if(x.target&&!LG.checkOwn(x.target)){const t=x.target;const c={kcal:+t.kcal,p:+t.p,c:+t.c,f:+t.f,on:LG.isDate(t.on)?t.on:today(),u:LG.nz(t.u)||0};if(t.own)c.own=true;if(['lose','hold','build'].includes(t.goal))c.goal=t.goal;if(t.about&&typeof t.about==='object')c.about={sex:t.about.sex==='f'?'f':'m',age:LG.nz(t.about.age),cm:LG.nz(t.about.cm),act:LG.tx(t.about.act,6)};const was=o.target;o.target=was?newer(was,c):c;if(!o.target.about&&was&&was.about)o.target.about=was.about;}
  if(into)return o;put();return n;}
/* ---- the copy in the database, only when signed in as this profile ---- */
let st=null,busy=false;
const mayUp=()=>ACCOUNT.safe()&&ACCOUNT.own()===APP.record();
function later(){clearTimeout(st);if(typeof ACCOUNT!=='undefined'&&mayUp())st=setTimeout(sync,1500);}
async function sync(){if(!mayUp()||busy)return false;busy=true;try{const me=ACCOUNT.own(),r=await ACCOUNT.get('food/'+me),ab=await ACCOUNT.get(ACCOUNT.priv('about'));if(!mayUp()||ACCOUNT.own()!==me)return false;if(r)mergeIn(r);const T=get().target;if(T&&!T.about&&ab&&typeof ab==='object')T.about={sex:ab.sex==='f'?'f':'m',age:LG.nz(ab.age),cm:LG.nz(ab.cm),act:LG.tx(ab.act,6)};
  put();clearTimeout(st);const out=JSON.parse(JSON.stringify(get()));if(out.target)delete out.target.about;await ACCOUNT.put('food/'+me,out);if(T&&T.about)await ACCOUNT.put(ACCOUNT.priv('about'),T.about);return true;}catch(e){return false;}finally{busy=false;}}
function importFile(){const i=document.createElement('input');i.type='file';i.accept='application/json,.json';i.onchange=()=>{const f=i.files[0];if(!f)return;const r=new FileReader();r.onload=()=>{try{const j=JSON.parse(r.result);if(j.app!=='ledger-food'||!j.data)throw 0;if(j.user!==APP.user()){UI.say('That copy belongs to another profile');return;}UI.say(mergeIn(j.data)+' entries added');redraw();}catch(e){UI.say('That is not a food copy from this app');}};r.readAsText(f);};i.click();}
function sources(){UI.sheet('Where the numbers come from',`<p>Every food in the list comes from one of these. Home cooking varies, so treat a plate as a good estimate.</p>${Object.keys(FOOD_SRC).map(k=>{const L=LIB.filter(f=>f.s===k);return `<h3>${h(FOOD_SRC[k])}</h3><p>${k==='U'?L.length+' everyday foods':h(L.map(f=>f.n).join(', '))}</p>`;}).join('')}`);}
function proteinLine(){if(looking())return '';const T=get().target,t=totals(today());return T?`${n0(t.p)} of ${T.p} g protein today`:t.k?`${n0(t.p)} g protein today`:'';}
return {render,totals,proteinLine,get,LIB,sync,_merge:mergeIn,_add:add,_del:del,_reset(){D=null;day=null;q='';V=null;}};
})();
