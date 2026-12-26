/* Shared screens for Iron Ledger and Ruby Ledger: day list, set-by-set screen, sheets, weight, progress.
   Each app hands over an APP object (see `const APP` in index.html and ruby-ledger.html) that knows its own data. */
const UI=(function(){
'use strict';
const h=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const $id=i=>document.getElementById(i);
const num=x=>LG.fmt(x);
const clock=s=>Math.floor(s/60)+':'+String(Math.max(0,s)%60).padStart(2,'0');
const niceDate=d=>{const a=String(d).split('-').map(Number);return new Date(a[0],a[1]-1,a[2]).toLocaleDateString('en',{month:'short',day:'numeric'});};
const reps=s=>String(s==null?'':s).replace(/\s*[–-]\s*/g,' to ').replace(/\s*\/\s*(leg|side)/i,' each $1').replace(/\s*\/\s*arm/i,' each arm');
const setsTxt=(n,r)=>n+' × '+reps(r);
const chev='<svg class="cv" viewBox="0 0 12 8" aria-hidden="true"><path d="M1 1.5l5 5 5-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';

/* ---------- sheet ---------- */
let sheetDone=null;
function sheet(title,html,onClose){close();const d=document.createElement('div');d.id='lgSheet';d.className='lgs';d.setAttribute('role','dialog');d.setAttribute('aria-modal','true');d.setAttribute('aria-label',title);
  d.innerHTML=`<div class="lgs-in"><div class="lgs-h"><h2>${h(title)}</h2><button type="button" class="tx" data-x>Close</button></div><div class="lgs-b">${html}</div></div>`;
  d.onclick=e=>{if(e.target===d||e.target.closest('[data-x]'))close();};document.body.appendChild(d);document.body.classList.add('sheet-on');sheetDone=onClose||null;return d.querySelector('.lgs-b');}
function close(){const d=$id('lgSheet');if(d)d.remove();document.body.classList.remove('sheet-on');const f=sheetDone;sheetDone=null;if(f)f();}
function say(t){let e=$id('lgSay');if(!e){e=document.createElement('div');e.id='lgSay';e.setAttribute('role','status');document.body.appendChild(e);}e.textContent=t;e.className='on';clearTimeout(say.t);say.t=setTimeout(()=>{e.className='';},2600);}

/* ---------- the loaded bar ---------- */
const PL={lb:{45:['#1f5fbf','#fff',104],35:['#f2b90c','#17181a',88],25:['#2b8a50','#fff',72],10:['#f1f1f1','#17181a',58],5:['#9ca0a6','#17181a',48],2.5:['#9ca0a6','#17181a',38]},
 kg:{25:['#d3303c','#fff',104],20:['#1f5fbf','#fff',104],15:['#f2b90c','#17181a',90],10:['#2b8a50','#fff',74],5:['#f1f1f1','#17181a',56],2.5:['#d3303c','#fff',46],1.25:['#9ca0a6','#17181a',38]}};
function perSide(total,bar,have){let p=(total-bar)/2;const o=[];if(p<0)return null;have.slice().sort((a,b)=>b-a).forEach(k=>{while(p>=k-.001){o.push(k);p-=k;}});return {list:o,left:Math.round(p*200)/100};}
function rack(total){const u=APP.unit(),bar=APP.bar(),s=perSide(total,bar,APP.plates());if(!s)return '';
  let x=118;const n=s.list.length,big=n>7?17:25,sm=n>7?14:19;
  const g=s.list.map(k=>{const [f,t,H]=(PL[u][k]||['#9ca0a6','#17181a',Math.min(104,40+k)]),W=k>=(u==='lb'?25:10)?big:sm,o=`<rect x="${x}" y="${56-H/2}" width="${W}" height="${H}" rx="4" fill="${f}"/><text x="${x+W/2}" y="56" fill="${t}" font-size="${n>7?11:13}" font-weight="750" text-anchor="middle" dominant-baseline="central" transform="rotate(-90 ${x+W/2} 56)">${k}</text>`;x+=W+2;return o;}).join('');
  const cnt={};s.list.forEach(k=>cnt[k]=(cnt[k]||0)+1);const txt=Object.keys(cnt).map(Number).sort((a,b)=>b-a).map(k=>cnt[k]>1?cnt[k]+' × '+k:k).join(' + ')||'bar only';
  return `<div class="rack"><svg viewBox="0 0 356 112" aria-hidden="true"><rect x="0" y="52" width="106" height="8" fill="#b9bcc1"/><rect x="104" y="44" width="11" height="24" rx="2" fill="#d9dbde"/><rect x="115" y="48" width="${Math.max(225,x-115+30)}" height="16" rx="2" fill="#a7aaaf"/>${g}<rect x="${x+1}" y="42" width="13" height="28" rx="3" fill="#17181a" stroke="#8b8e93"/></svg><p>Each side: <b>${txt}</b>${s.left?` (${num(s.left*2)} ${u} short with your plates)`:''}</p></div>`;}

function sideTxt(w){const s=perSide(w,APP.bar(),APP.plates());if(!s)return '';if(!s.list.length)return 'bar only';const c={};s.list.forEach(k=>c[k]=(c[k]||0)+1);return 'each side '+Object.keys(c).map(Number).sort((a,b)=>b-a).map(k=>c[k]>1?c[k]+' × '+k:k).join(' + ');}
/* ---------- day list ---------- */
let pickOpen=false;
function pick(v){pickOpen=v==null?!pickOpen:v;document.body.classList.toggle('picking',pickOpen);const b=$id('dayBtn');if(b)b.setAttribute('aria-expanded',pickOpen);}
function dayHead(){const d=APP.day(),e=$id('dayHead');if(e)e.innerHTML=d.one?`<button type="button" id="dayBtn" onclick="ONEOFF.leave()">Back to my program</button>`:`<button type="button" id="dayBtn" aria-expanded="${pickOpen}" onclick="UI.pick()">${h(d.when)} ${chev}</button>`;}
function doneCount(it){return Math.min(it.sets,APP.rows(it.id).filter(r=>r&&r.done).length);}
function nextItem(from){const L=APP.items();if(!L.length)return null;const i=Math.max(0,L.findIndex(x=>x.id===from));for(let k=0;k<L.length;k++){const it=L[(i+k)%L.length];if(doneCount(it)<it.sets&&!(k===0&&from!=null))return it;}return null;}
function planOf(it){return APP.plan(it);}
function wTxt(it,p){const u=APP.unit(),rs=APP.rows(it.id).filter(r=>r&&r.done&&r.w);if(rs.length&&doneCount(it)>=it.sets)return num(Math.max(...rs.map(r=>+r.w)))+' '+u;const w=(p.w||[]).filter(x=>x!=null);if(!w.length)return '';const a=Math.max(...w);return a?num(a)+' '+u:'';}
function lastTxt(it){const l=APP.last(it);if(!l)return '';const f=l.rows.filter(r=>r&&r.done&&r.r!=null);if(!f.length)return '';const t=f.reduce((a,b)=>((b.w||0)>(a.w||0)?b:a));return `last ${t.w?num(t.w)+' × ':''}${t.r}${t.w?'':' reps'}`;}
function banner(){if(!APP.canEdit())return '';const b=APP.banner();if(!b)return '';return `<div class="bn"><p>${h(b.text)}</p><div>${b.acts.map((a,i)=>`<button type="button" class="b2" onclick="UI.bn(${i})">${h(a[0])}</button>`).join('')}</div></div>`;}
function bn(i){const b=APP.banner();if(b)b.acts[i][1]();}
/* The day in the order it is done: before = the warm-up, then the main sets. The app adds what follows them. */
function dayList(before){const L=APP.items(),d=APP.day();const tot=L.reduce((a,x)=>a+x.sets,0),dn=L.reduce((a,x)=>a+doneCount(x),0);const nx=nextItem(null),fin=APP.finished(),mine=APP.canEdit(),cut=APP.cut();
  const go=!mine?`<p class="dn">You are looking at ${h(APP.who())}'s log. Only ${h(APP.who())} can change it.</p>`:fin?`<button type="button" class="go alt" data-ui="summary">Session finished. See summary</button>`:nx?`<button type="button" class="go" data-open="${h(nx.id)}">${dn?'Carry on: '+h(nx.name):'Start with '+h(nx.name.replace(/\s*\(.*\)/,''))}</button>`:`<button type="button" class="go" data-ui="finish">Finish session</button>`;
  return `<h2 class="dt">${h(d.title)}</h2><p class="ds">${h(d.sub)}. ${tot} sets, about ${LG.minutes(L)} minutes</p>${mine?banner():''}${d.note?`<p class="dn">${h(d.note)}</p>`:''}${mine&&!fin&&!d.one?`<div class="pre"><button type="button" class="tx" data-ui="move">Move this session</button><button type="button" class="tx" data-ui="short">Short on time</button></div>`:''}
  <div id="part1">${before||''}</div><h3 class="part"><span>Main sets</span><span class="sub${dn>=tot&&tot?' ok':''}">${dn>=tot&&tot?'Done':dn+' of '+tot}</span></h3>${go}
  <div class="xl">${L.map(it=>{const c=doneCount(it),p=planOf(it),l=lastTxt(it),all=c>=it.sets;return `<button type="button" class="xr${all?' ok':''}" data-open="${h(it.id)}"><b>${h(it.name)}</b><span class="w">${wTxt(it,c?{w:[(APP.rows(it.id).filter(r=>r&&r.done).pop()||{}).w??p.w[0]]}:p)}</span><small>${all?`<i>Done</i>, `:c?c+' of '+it.sets+' done, ':''}${h(setsTxt(it.sets,it.asked))}${l?', '+l:''}${it.swapped?', swapped':''}</small></button>`;}).join('')}</div>
  ${cut.length?`<p class="dn">Shortened today: ${h(cut.map(x=>x.name).join(', '))} left out. ${mine?'<button type="button" class="tx" data-ui="uncut">Put back</button>':''}</p>`:''}`;}
/* ---- move a session to another day of the same week ---- */
function move(){const O=APP.moveTo();const b=sheet('Move this session',`<p>${h(APP.day().title)} is set for ${h(APP.weekday())}. Pick the day you will do it. This changes this week only.</p><div class="opts">${O.map(o=>`<button type="button" class="or" data-c="${o.cal}">${h(o.label)}${o.swap?` <small>trades places with ${h(o.swap)}</small>`:''}</button>`).join('')}</div>`);
  b.onclick=e=>{const t=e.target.closest('[data-c]');if(!t)return;APP.move(t.dataset.c);close();say('Moved to '+APP.weekday());APP.redraw();};}
/* ---- leave exercises out for today ---- */
function short(){const all=APP.items(true),off=new Set(APP.cut().map(x=>x.id)),full=LG.minutes(all),done=x=>APP.rows(x.id).some(r=>r&&r.done);
  const b=sheet('Short on time',`<div class="seg3" id="shM">${[30,45].filter(m=>m<full).map(m=>`<button type="button" data-m="${m}">${m} min</button>`).join('')}<button type="button" data-m="0">All of it</button></div><p id="shT"></p><div id="shL"></div><button type="button" class="go" id="shG">Use this today</button>`);
  const draw=()=>{b.querySelector('#shT').textContent=`About ${LG.minutes(all.filter(x=>!off.has(x.id)))} minutes. The heaviest lifts come first, so the last ones drop off.`;b.querySelector('#shL').innerHTML=all.map(x=>`<label class="sw"><span><b>${h(x.name)}</b><small>${h(setsTxt(x.sets,x.asked))}${done(x)?', started':''}</small></span><input type="checkbox" data-x="${h(x.id)}" ${off.has(x.id)?'':'checked'} ${done(x)?'disabled':''}></label>`).join('');};draw();
  b.querySelector('#shM').onclick=e=>{const t=e.target.closest('[data-m]');if(!t)return;off.clear();if(+t.dataset.m)LG.shorten(all,+t.dataset.m).forEach(i=>{const x=all.find(y=>y.id===i);if(!done(x))off.add(i);});draw();};
  b.querySelector('#shL').onchange=e=>{const i=e.target.dataset.x;if(!i)return;e.target.checked?off.delete(i):off.add(i);if(off.size>=all.length){off.delete(i);say('Keep at least one');}draw();};
  b.querySelector('#shG').onclick=()=>{APP.cut([...off]);close();APP.redraw();};}
const UIACT={summary:()=>summary(),finish:()=>finish(),move:()=>move(),short:()=>short(),uncut:()=>{APP.cut([]);APP.redraw();}};
document.addEventListener('click',e=>{const o=e.target.closest('[data-open]');if(o){open(o.dataset.open);return;}const u=e.target.closest('[data-ui]');if(u&&UIACT[u.dataset.ui])UIACT[u.dataset.ui]();});

/* ---------- set-by-set screen ---------- */
const S={id:null,edit:null,w:null,r:null,key:'',warn:false};let tk=0,rang=false;
const wide=()=>{try{return matchMedia('(min-width:1000px)').matches;}catch(e){return false;}};
function item(){return APP.items().find(x=>x.id===S.id)||null;}
function firstOpen(it){const R=APP.rows(it.id);for(let i=0;i<it.sets;i++)if(!(R[i]&&R[i].done))return i;return -1;}
function planned(it,i,p){const R=APP.rows(it.id),r=R[i]||{};let w=r.w!=null?r.w:null,n=r.r!=null?r.r:null;
  if(w==null){let pv=-1;for(let j=i-1;j>=0;j--)if(R[j]&&R[j].done&&R[j].w!=null){pv=j;break;}w=(pv>=0&&(p.w[pv]==null||p.w[pv]===p.w[i]))?+R[pv].w:p.w[i];}
  if(n==null)n=p.r[i];return {w:w==null?null:+w,r:n==null?null:+n};}
function load(){const it=item();if(!it)return;const i=S.edit!=null?S.edit:firstOpen(it),k=APP.where()+'|'+it.id+'|'+i;if(k!==S.key){S.key=k;S.warn=false;if(i>=0){const v=planned(it,i,planOf(it));S.w=v.w;S.r=v.r;}}}
function open(id){S.id=id;S.edit=null;S.key='';document.body.classList.add('sv');if(APP.canEdit())REST.awake();paint();const e=$id('sv');if(e)e.scrollTop=0;if(!(history.state&&history.state.sv))pushBack();}
function pushBack(){try{history.pushState({sv:1},'');}catch(e){}}
function shut(back){document.body.classList.remove('sv');if(back!==false){try{if(history.state&&history.state.sv)history.back();}catch(e){}}APP.redraw();}
try{addEventListener('popstate',()=>{if(document.body.classList.contains('sv')&&!wide()){close();document.body.classList.remove('sv');APP.redraw();}});}catch(e){}
function refresh(){ // called after the day list is drawn
  const lift=APP.day().lift&&APP.onTrain();document.body.classList.toggle('lift',!!lift);
  if(!lift){document.body.classList.remove('sv');const e=$id('sv');if(e)e.innerHTML='';return;}
  const L=APP.items();if(!L.length)return;
  if(!L.some(x=>x.id===S.id)||S.day!==APP.where()){const n=nextItem(null)||L[0];S.id=n.id;S.edit=null;S.key='';S.day=APP.where();if(!wide())document.body.classList.remove('sv');}
  if(document.body.classList.contains('sv')||wide())paint();}
function paint(){const e=$id('sv'),it=item();if(!e||!it)return;S.dirty=false;load();const L=APP.items(),R=APP.rows(it.id),p=planOf(it),u=APP.unit(),i=S.edit!=null?S.edit:firstOpen(it),all=i<0,left=REST.left(),ring=REST.ringing(),rest=left>0||ring;
  const last=APP.last(it),lr=n=>{const r=last&&last.rows[n];return r&&(r.w!=null||r.r!=null)?`${r.w?num(r.w)+' × ':''}${r.r!=null?r.r:'–'}`:'–';};
  const step=LG.stepFor(it.name,u,S.w||0,APP.step(it.name));S.step=step;const show=all?null:S.w;
  const mine=APP.canEdit();const effort=(()=>{let j=-1;R.forEach((r,n)=>{if(r&&r.done)j=n;});if(j<0||S.edit!=null)return '';const v=R[j].rpe||0;return `<div class="eff"><span>How hard was set ${j+1}?</span><div>${[6,7,8,9,10].map(x=>`<button type="button" data-a="rpe" data-v="${x}" data-i="${j}" aria-pressed="${v===x}">${x}</button>`).join('')}</div><small>${v?({6:'Easy',7:'3 reps left',8:'2 reps left',9:'1 rep left',10:'Nothing left'})[v]:'10 means nothing left'}</small></div>`;})();
  const nx=nextItem(it.id),dn=L.every(x=>doneCount(x)>=x.sets);
  const rows=Array.from({length:it.sets},(_,n)=>{const r=R[n]||{},cur=n===i;const pl=planned(it,n,p);const t=r.done?`${r.w?num(r.w)+' × ':''}${r.r!=null?r.r:'–'}`:r.missed?'Missed':cur?`${S.w?num(S.w)+' × ':''}${S.r!=null?S.r:'–'}`:`${pl.w?num(pl.w)+' × ':''}${pl.r!=null?pl.r:'–'}`;
    return `<button type="button" class="lr${cur?' cur':r.done?'':' wait'}" data-a="row" data-i="${n}" aria-label="Set ${n+1}, ${t}${r.done?', done, tap to change':''}"><span>${n+1}</span><span>${lr(n)}</span><span>${t}${r.note?' *':''}</span><span class="st">${r.done?'Done':cur?'Now':r.missed?'Skip':''}</span></button>`;}).join('');
  const restBar=rest?`<div class="rbar${ring?' ring':''}"><span>${ring?'Rest is over':'Rest'} <b id="svT">${clock(left)}</b></span><button type="button" data-a="add">+15</button><button type="button" data-a="skip">${ring?'OK':'Skip'}</button></div>`:'';
  const go=!mine?'':S.edit!=null?`<div class="two"><button type="button" class="go" data-a="saveEdit">Save set ${i+1}</button><button type="button" class="b2" data-a="undo">${R[i]&&R[i].done?'Not done':'Cancel'}</button></div>`
    :!all?(rest?'':`<button type="button" class="go" data-a="done">Done, set ${i+1}</button>`)
    :dn?`<button type="button" class="go" data-a="finish">Finish session</button>`:nx?`<button type="button" class="go" data-a="next">Next: ${h(nx.name.replace(/\s*\(.*\)/,''))}</button>`:'';
  const tools=[APP.info(it)?['how','How to']:0,mine&&APP.swaps(it).length?['swap','Swap']:0,mine&&APP.form(it)?['form','Check form']:0,mine?['pin','Note']:0,['hist','History']].filter(Boolean);
  const why=p.why||it.effort||'',pin=APP.pin(it.name),begun=R.some(r=>r&&r.done),wu=begun||S.edit!=null?[]:APP.warm(it,p),wuL=wu.filter((x,n)=>!APP.warmed(it,n)).length;
  e.innerHTML=`<div class="sv-top"><b>${h(APP.day().title)}</b><button type="button" class="tx" data-a="list">Exercises</button></div>
  <div class="segs" aria-hidden="true">${L.map(x=>`<i class="${x.id===it.id?'c':''}"><u style="width:${100*doneCount(x)/x.sets}%"></u></i>`).join('')}</div>
  <div class="sv-b"><h2 class="nm">${h(it.name)}</h2><p class="sub">${h(setsTxt(it.sets,it.asked))}${it.main&&it.effort?'. '+h(it.effort.charAt(0).toUpperCase()+it.effort.slice(1)):''}${it.ss?'. Superset '+h(it.ss):''}</p>${pin?`<button type="button" class="pin" data-a="pin">${h(pin)}</button>`:''}
  ${wu.length&&wuL?`<div class="wu"><h3>Warm-up sets</h3>${wu.map((x,n)=>`<button type="button" class="wur" data-a="warm" data-i="${n}" aria-pressed="${APP.warmed(it,n)}"><i></i><b>${num(x.w)} ${u} × ${x.r}</b><small>${it.plates?sideTxt(x.w):''}</small></button>`).join('')}</div>`:''}
  ${it.plates&&show?rack(show):''}
  ${all?`<p class="alld">All ${it.sets} sets done.</p>`:`<div class="big"><button type="button" data-a="wd" aria-label="${num(step)} ${u} less">−${num(step)}</button><label><input id="svW" type="text" inputmode="decimal" autocomplete="off" value="${S.w!=null?num(S.w):''}" placeholder="0" aria-label="Weight in ${u}"><span>${u}</span></label><button type="button" data-a="wu" aria-label="${num(step)} ${u} more">+${num(step)}</button></div>
  <div class="big sm"><button type="button" data-a="rd" aria-label="One rep less">−1</button><label><input id="svR" type="text" inputmode="numeric" autocomplete="off" value="${S.r!=null?S.r:''}" placeholder="0" aria-label="Reps"><span>reps</span></label><button type="button" data-a="ru" aria-label="One rep more">+1</button></div>`}
  ${why?`<p class="why" id="svWhy">${h(why)}</p>`:''}
  ${S.edit!=null?`<div class="ed"><button type="button" class="b2" data-a="miss" aria-pressed="${!!(R[i]&&R[i].missed)}">${R[i]&&R[i].missed?'Marked as missed':'I missed this set'}</button><input id="svN" type="text" placeholder="Note, e.g. left knee" value="${h((R[i]&&R[i].note)||'')}" aria-label="Note for set ${i+1}"></div>`:''}
  <div class="log"><div class="hd"><span>Set</span><span>${last?h(last.label):'Last time'}</span><span>Today</span><span></span></div>${rows}</div>${effort}</div>
  <div class="links">${tools.map(t=>`<button type="button" data-a="${t[0]}">${t[1]}</button>`).join('')}</div><div class="foot">${restBar}${go}</div>`;
  clearInterval(tk);if(rest){rang=ring;tk=setInterval(()=>{const l=REST.left(),g=REST.ringing();if(g!==rang||(!g&&l<=0)){clearInterval(tk);paint();return;}const t=$id('svT');if(t)t.textContent=clock(l);},250);}}
function read(){const a=$id('svW'),b=$id('svR');const f=(e,max)=>{if(!e)return undefined;const v=e.value.trim().replace(',','.');if(v==='')return null;const x=Number(v);return x>=0&&x<=max?x:undefined;};const w=f(a,2000),r=f(b,200);if(w!==undefined)S.w=w;if(r!==undefined)S.r=r==null?null:Math.round(r);}
function act(e){const b=e.target.closest('[data-a]');if(!b)return;const a=b.dataset.a,it=item();if(!it)return;const i=S.edit!=null?S.edit:firstOpen(it);
  if(!APP.canEdit()&&!['list','next','how','hist'].includes(a)){say('Only '+APP.who()+' can change this log');return;}
  if(a!=='rpe')read();
  if(a==='wd'||a==='wu'){const s=S.step;let w=S.w==null?0:S.w;w=a==='wu'?w+s:Math.max(0,w-s);S.w=w===0&&S.w==null?null:LG.tidy(w);paint();}
  else if(a==='rd'||a==='ru'){S.r=Math.max(0,(S.r||0)+(a==='ru'?1:-1));paint();}
  else if(a==='done'){if(i<0)return;if(S.w==null&&!it.free&&!S.warn){S.warn=true;const y=$id('svWhy');say('Type the weight, or tap Done again for none');const q=$id('svW');if(q)q.focus();return;}
    APP.mark(it,i,{w:S.w,r:S.r,done:true,missed:false});S.key='';REST.start(it.rest);APP.redraw();}
  else if(a==='row'){const n=+b.dataset.i,r=APP.rows(it.id)[n];if(r&&(r.done||r.missed)){S.edit=n;S.key='';}else S.edit=null;S.key='';paint();}
  else if(a==='saveEdit'){const nt=$id('svN'),was=APP.rows(it.id)[i]||{};APP.mark(it,i,{w:S.w,r:S.r,done:!was.missed,note:nt?nt.value.trim():was.note||''});S.edit=null;S.key='';APP.redraw();}
  else if(a==='undo'){const was=APP.rows(it.id)[i];if(was&&was.done)APP.mark(it,i,{done:false});S.edit=null;S.key='';APP.redraw();}
  else if(a==='miss'){const was=APP.rows(it.id)[i]||{};APP.mark(it,i,{missed:!was.missed,done:!!was.missed});APP.redraw();}
  else if(a==='rpe'){const n=+b.dataset.i,v=+b.dataset.v,was=APP.rows(it.id)[n]||{};APP.mark(it,n,{rpe:was.rpe===v?0:v});paint();}
  else if(a==='add'){REST.add(15);paint();}else if(a==='skip'){REST.stop();paint();}
  else if(a==='list'){shut();}
  else if(a==='next'){const n=nextItem(it.id);if(n){REST.ringing()&&REST.stop();S.id=n.id;S.edit=null;S.key='';paint();const v=document.querySelector('#sv .sv-b');if(v)v.scrollTop=0;}}
  else if(a==='finish')finish();
  else if(a==='warm'){APP.warmed(it,+b.dataset.i,!APP.warmed(it,+b.dataset.i));paint();}
  else if(a==='pin')pinSheet(it);else if(a==='how')how(it);else if(a==='swap')swap(it);else if(a==='form'){APP.openForm(it);}else if(a==='hist')hist(it.name);}
/* A typed number redraws the screen only once the finger is up, or the tap on Done would be lost. */
function later(){S.dirty=true;setTimeout(()=>{if(S.dirty&&!S.ptr)paint();},60);}
function typed(e){if(e.target.id==='svW'||e.target.id==='svR'){read();later();}else if(e.target.id==='svN'){const it=item();APP.mark(it,S.edit,{note:e.target.value.trim()});}}
/* a note that stays with the exercise, every week and every round */
function pinSheet(it){const b=sheet('Note for '+it.name,`<label class="fl">Shows every time you do this exercise<textarea id="pnT" rows="3" maxlength="200" placeholder="Seat on 4, narrow grip">${h(APP.pin(it.name))}</textarea></label><button type="button" class="go" id="pnS">Save</button>`);b.querySelector('#pnS').onclick=()=>{APP.pin(it.name,b.querySelector('#pnT').value.trim());close();paint();};}
function how(it){const f=APP.info(it);if(!f)return;sheet(it.name,`${f.clip||''}<p><b>Works:</b> ${h(f.m)}</p><ol class="cues">${f.c.map(x=>`<li>${h(x)}</li>`).join('')}</ol>`);}
function swap(it){const o=APP.swaps(it);const b=sheet('Swap for today',`<p>Machine taken? This changes today only. Each exercise keeps its own weights.</p><div class="opts">${(it.swapped?[it.base]:[]).concat(o).filter(x=>x!==it.name).map(x=>`<button type="button" class="or" data-n="${h(x)}">${h(x)}${x===it.base?' <small>from the plan</small>':''}</button>`).join('')}</div>`);
  b.onclick=e=>{const t=e.target.closest('[data-n]');if(!t)return;const n=t.dataset.n;if(APP.rows(it.id).some(r=>r&&r.done)&&!b.dataset.ok){b.dataset.ok='1';say('You already logged sets here. Tap again to swap the rest');return;}APP.swap(it.id,n===it.base?'':n);close();S.key='';APP.redraw();};}

/* ---------- finish ---------- */
function finish(){const L=APP.items(),left=L.reduce((a,x)=>a+x.sets-doneCount(x),0),some=L.some(x=>doneCount(x));if(!some){say('Log a set first');return;}
  if(left&&!finish.ok){const b=sheet('Finish now?',`<p>${left} ${left===1?'set is':'sets are'} not logged. The day still counts as done, and those weights stay put next time.</p><div class="two"><button type="button" class="go" id="fy">Finish</button><button type="button" class="b2" data-x>Keep going</button></div>`);b.querySelector('#fy').onclick=()=>{finish.ok=true;close();finish();finish.ok=false;};return;}
  APP.finish();REST.stop();REST.sleep();shut();summary();}
function summary(){const s=APP.stats(),u=APP.unit(),r=APP.rate();const b=sheet(APP.day().title+(APP.finished()?', finished':''),`<div class="recs"><div><span>Time</span><b>${s.time||'–'}</b></div><div><span>Sets</span><b>${s.sets} of ${s.total}</b></div><div><span>Total lifted</span><b>${s.vol.toLocaleString('en-US')} ${u}</b></div><div><span>Records</span><b>${s.records.length?s.records.length:'None today'}</b></div></div>
  ${s.records.length?`<ul class="pl">${s.records.map(x=>`<li>${h(x)}</li>`).join('')}</ul>`:''}
  ${s.raised.map((x,i)=>`<div class="bn"><p>${h(x.text)}</p><div><button type="button" class="b2" data-un="${i}">Undo</button></div></div>`).join('')}
  ${APP.after&&APP.after().length?`<p class="nxt"><b>Still to do:</b> ${h(APP.after().join(', then '))}.</p>`:''}
  <p class="q">How did it feel?</p><div class="seg3">${['Easy','Right','Hard'].map(x=>`<button type="button" data-r="${x}" aria-pressed="${r===x}">${x}</button>`).join('')}</div>
  <label class="fl">Note<textarea id="sumN" rows="2" placeholder="Sleep, energy, aches">${h(APP.note())}</textarea></label>
  <div class="two"><button type="button" class="go" data-x>Done</button><button type="button" class="b2" data-s="1">Share</button></div>${APP.finished()?`<button type="button" class="tx" data-o="1">Reopen this session</button>`:''}<p id="shareMsg"></p>`);
  b.querySelector('#sumN').onchange=e=>APP.note(e.target.value.trim());
  b.addEventListener('click',e=>{const t=e.target.closest('button');if(!t)return;if(t.dataset.r){APP.rate(APP.rate()===t.dataset.r?'':t.dataset.r);b.querySelectorAll('[data-r]').forEach(x=>x.setAttribute('aria-pressed',APP.rate()===x.dataset.r));}
    else if(t.dataset.s)APP.share();else if(t.dataset.un!=null){s.raised[+t.dataset.un].undo();summary();}else if(t.dataset.o){APP.reopen();close();APP.redraw();}});}

/* ---------- history of one exercise ---------- */
function line(pts,unit,goal){ // pts:[{v,l}]
  if(pts.length<2)return '';const n=pts.length,vs=pts.map(p=>p.v).concat(goal?[goal]:[]),lo=Math.min(...vs),hi=Math.max(...vs),X=i=>34+i*282/(n-1),Y=v=>150-(v-lo)/((hi-lo)||1)*108;
  const lab=new Set([0,n-1]);if(n>2){const m=pts.reduce((a,p,i)=>p.v>pts[a].v?i:a,0);if(X(m)-X(0)>78&&X(n-1)-X(m)>78)lab.add(m);}
  return `<svg class="ch" viewBox="0 0 350 206" role="img" aria-label="${pts.map(p=>p.l+' '+num(p.v)).join(', ')} ${unit}"><line x1="12" x2="338" y1="180" y2="180" stroke="var(--line)"/>${goal?`<line x1="12" x2="338" y1="${Y(goal)}" y2="${Y(goal)}" stroke="var(--ink-faint)" stroke-dasharray="5 5"/><text x="338" y="${Y(goal)-6}" text-anchor="end">Goal ${num(goal)}</text>`:''}<polyline fill="none" stroke="var(--accent)" stroke-width="3" stroke-linejoin="round" points="${pts.map((p,i)=>X(i).toFixed(1)+','+Y(p.v).toFixed(1)).join(' ')}"/>${pts.map((p,i)=>`<circle cx="${X(i).toFixed(1)}" cy="${Y(p.v).toFixed(1)}" r="${n>14?2.5:4.5}" fill="var(--accent)"/>${lab.has(i)?`<text class="v" x="${X(i).toFixed(1)}" y="${(Y(p.v)+(n>1&&(i<n-1?pts[i+1].v>p.v:pts[i-1].v>p.v)&&(i===0||i===n-1)?23:-12)).toFixed(1)}" text-anchor="${i===0?'start':i===n-1?'end':'middle'}" dx="${i===0?-8:i===n-1?8:0}">${num(p.v)}</text><text x="${X(i).toFixed(1)}" y="199" text-anchor="${i===0?'start':i===n-1?'end':'middle'}" dx="${i===0?-14:i===n-1?14:0}">${h(p.l)}</text>`:''}`).join('')}</svg>`;}
function liftHtml(name){const L=APP.hist(name).slice().reverse(),u=APP.unit();if(!L.length)return `<p>Nothing logged for ${h(name)} yet. Your weights show here after the first session.</p>`;
  const lab=s=>s.t?niceDate(LG.localDate(s.t)):(s.cycle>1||APP.round()>1?'R'+s.cycle+' ':'')+'Wk '+s.week;
  const pts=L.map(s=>{const b=LG.bestOf([s]);return b?{v:Math.round(b.e*(u==='kg'?2:1))/(u==='kg'?2:1),l:lab(s)}:null;}).filter(Boolean);const d=pts.length>1?LG.tidy(pts[pts.length-1].v-pts[0].v):0,b=LG.bestOf(L);
  const vol=Math.max(0,...L.map(s=>s.rows.reduce((a,r)=>a+(r&&r.done&&r.w&&r.r?r.w*r.r:0),0)));
  return `${pts.length>1?`<p class="lead">${d>0?'Up '+num(d)+' '+u:d<0?'Down '+num(-d)+' '+u:'Level'} since ${h(pts[0].l)}</p><p>Estimated one-rep max, from your best set each session.</p>${line(pts,u)}`:''}
  <div class="recs">${b?`<div><span>Best set</span><b>${num(b.row.w)} ${u} × ${b.row.r}</b></div><div><span>Estimated max</span><b>${num(Math.round(b.e))} ${u}</b></div>`:''}${vol?`<div><span>Most in one session</span><b>${Math.round(vol).toLocaleString('en-US')} ${u}</b></div>`:''}</div>
  <h3>Past sessions</h3><div class="past">${L.slice().reverse().slice(0,12).map(s=>`<div><span>${h(lab(s))}</span><span>${s.rows.filter(r=>r&&r.done).map(r=>`${r.w?num(r.w)+' × ':''}${r.r!=null?r.r:'–'}`).join(', ')}</span></div>`).join('')}</div>`;}
function stepRow(name){const u=APP.unit(),own=APP.step(name),cur=own||LG.stepFor(name,u,1e3),o=u==='kg'?[.5,1,1.25,2,2.5,5,10]:[1,2.5,5,10,15,20];if(!o.includes(cur))o.push(cur);return `<label class="fl inl">Goes up by<select id="stp">${o.sort((a,b)=>a-b).map(x=>`<option value="${x}"${x===cur?' selected':''}>${num(x)} ${u}</option>`).join('')}</select></label>`;}
function hist(name){const b=sheet(name,liftHtml(name)+stepRow(name));const s=b.querySelector('#stp');if(s)s.onchange=()=>{APP.step(name,+s.value);S.key='';if($id('sv').innerHTML)paint();say(name+' now goes up by '+s.value+' '+APP.unit());};}

/* ---------- weight ---------- */
let wAll=false;
function weight(el){const W=APP.weight,u=APP.unit(),L=W.list(),last=L[L.length-1],goal=W.goal(),t=LG.localDate(),today=L.find(x=>x.d===t);
  const base=L.length>1?L[Math.max(0,L.length-9)]:null,d=base?LG.tidy(last.v-base.v):0,to=goal&&last?LG.tidy(goal-last.v):null;
  if(!APP.canEdit()&&!APP.canSeeBody()){el.innerHTML='<h2 class="dt">Weight</h2><p>Body weight is private to each person.</p>';return;}
  const mine=APP.canEdit();el.innerHTML=`<h2 class="dt">Weight</h2>${mine?'':`<p class="dn">You are looking at ${h(APP.who())}'s log. Only ${h(APP.who())} can change it.</p>`}<form class="we" id="wf"${mine?'':' hidden'}><label for="wIn">${today?'Change today\'s weight':'Today\'s weight'}</label><div><input id="wIn" type="text" inputmode="decimal" autocomplete="off" placeholder="${last?num(last.v):'0'}"><span>${u}</span><button class="go" type="submit">Log</button></div></form>
  ${last?`<p class="lead">${num(last.v)} ${u}${base?`, ${d>0?'up '+num(d):d<0?'down '+num(-d):'level'} since ${niceDate(base.d)}`:''}</p>`:'<p>Log a weight and the chart starts here.</p>'}
  ${to!=null?`<p>${Math.abs(to)<.5?'You are at your goal of '+num(goal)+' '+u+'.':num(Math.abs(to))+' '+u+' '+(to>0?'below':'above')+' your goal of '+num(goal)+' '+u+'.'}</p>`:''}
  ${line(L.slice(-30).map(x=>({v:x.v,l:niceDate(x.d)})),u,goal&&last&&Math.abs(goal-last.v)<last.v*.12?goal:0)}
  <label class="fl inl"${mine?'':' hidden'}>Goal weight<span class="unit"><input id="wG" type="text" inputmode="decimal" autocomplete="off" value="${goal!=null?num(goal):''}"> ${u}</span></label>
  ${mine?'<p>Weigh in two or three mornings a week. One day means little, so watch the line.</p>':''}
  ${L.length?`<h3>All entries</h3><div class="past">${L.slice().reverse().slice(0,wAll?999:6).map(x=>`<div><span>${niceDate(x.d)}</span><span><b>${num(x.v)} ${u}</b>${mine?` <button type="button" class="tx" data-del="${x.d}">Remove</button>`:''}</span></div>`).join('')}</div>${L.length>6?`<button type="button" class="tx" id="wAll">${wAll?'Show fewer':'Show all '+L.length}</button>`:''}`:''}${PHOTOS.html()}`;PHOTOS.wire(el);
  $id('wf').onsubmit=e=>{e.preventDefault();const v=Number($id('wIn').value.replace(',','.')),r=u==='kg'?[30,250]:[66,550];if(!(v>=r[0]&&v<=r[1])){say('Enter a weight between '+r[0]+' and '+r[1]+' '+u);return;}W.log(t,LG.tidy(v));say('Logged '+num(v)+' '+u);weight(el);};
  $id('wG').onchange=e=>{const x=e.target.value.trim().replace(',','.'),v=x===''?null:Number(x);if(v!==null&&!(v>=30&&v<=550)){say('Check that number');return;}W.goal(v);weight(el);};
  const a=$id('wAll');if(a)a.onclick=()=>{wAll=!wAll;weight(el);};
  el.onclick=e=>{const b=e.target.closest('[data-del]');if(!b)return;if(!b.dataset.ok){b.dataset.ok='1';b.textContent='Tap again to remove';return;}W.del(b.dataset.del);weight(el);};}

/* ---------- progress ---------- */
let tab='lifts',lift='';
function progress(el){const N=APP.histNames();if(!N.includes(lift))lift=N[0]||'';
  const body=tab==='lifts'?(N.length?`<label class="fl"><span class="vh">Exercise</span><select id="pl">${N.map(n=>`<option${n===lift?' selected':''}>${h(n)}</option>`).join('')}</select></label>${liftHtml(lift)}`:'<p>Finish a session and your lifts show here.</p>'):tab==='days'?RECAP.html(true)+dayHist():tab==='musc'?muscles():APP.program();
  el.innerHTML=`<h2 class="dt">Progress</h2><div class="seg3 four">${[['lifts','Lifts'],['days','Sessions'],['musc','Muscles'],['plan','Program']].map(t=>`<button type="button" data-t="${t[0]}" aria-pressed="${tab===t[0]}">${t[1]}</button>`).join('')}</div>${body}`;
  el.querySelectorAll('[data-t]').forEach(b=>b.onclick=()=>{tab=b.dataset.t;progress(el);});const s=$id('pl');if(s)s.onchange=()=>{lift=s.value;progress(el);};if(tab==='plan'&&APP.programWire)APP.programWire(el);
  if(tab==='days'&&ACCOUNT.inn()&&!progress.rc){progress.rc=true;RECAP.load().then(()=>{if(tab==='days'&&el.offsetParent)progress(el);});}}
const half=x=>x%1?Math.floor(x)+'½':String(x);
function muscles(){const w=APP.muscles();if(!w.now.length)return '<p>Nothing planned this week.</p>';const mx=Math.max(1,...w.now.map(x=>Math.max(x.planned,x.done)));
  return `<p class="lead">Hard sets, week ${w.week}</p><p>Working sets you finished, against what the week plans. A muscle that helps counts as half a set. Warm-ups do not count.</p>${w.now.map(x=>{const b=w.before.find(y=>y.name===x.name);return `<div class="ms"><b>${x.name}</b><span>${half(x.done)} of ${half(x.planned)}</span><i class="fb"><em style="width:${x.planned/mx*100}%"></em><u style="width:${x.done/mx*100}%"></u></i>${b&&b.done?`<small>${half(b.done)} last week</small>`:''}</div>`;}).join('')}`;}
function dayHist(){const L=APP.dayHistory(),u=APP.unit();const mv=APP.moves();if(!L.length&&!mv)return '<p>Finished sessions list here, newest first.</p>';let c=null;
  return mv+`<div class="past wd">${L.map(s=>{const g=s.group!==c?`<h3>${h(c=s.group)}</h3>`:'';return g+`<div><span><b>${h(s.title)}</b><small>${h(s.sub)}</small></span><span>${s.vol?Math.round(s.vol).toLocaleString('en-US')+' '+u:''}</span></div>`;}).join('')}</div>`;}

/* ---------- setup: long cards fold into rows ---------- */
const openRows=new Set();
function fold(host){[...host.querySelectorAll(':scope>.card')].forEach(c=>{const t=c.querySelector('h3');if(!t)return;const n=t.textContent.trim(),d=document.createElement('details');d.className='row';d.open=openRows.has(n);d.innerHTML=`<summary>${h(n)} ${chev}</summary>`;t.remove();const b=document.createElement('div');b.className='rb';while(c.firstChild)b.appendChild(c.firstChild);d.appendChild(b);d.ontoggle=()=>{d.open?openRows.add(n):openRows.delete(n);};c.replaceWith(d);});}
/* a row that opens: used for warm-up, cool-down and the like on the day page. A part with every item ticked reads Done. */
const full=t=>{const m=/^(\d+) of (\d+)$/.exec(t);return !!m&&m[1]===m[2]&&+m[2]>0;};
function subTxt(t){return full(t)||t==='done'?'Done':t;}
function row(k,title,sub,html){return `<details class="row" data-k="${h(k)}"${openRows.has(k)?' open':''}><summary>${h(title)}${sub?`<span class="sub${subTxt(sub)==='Done'?' ok':''}">${h(subTxt(sub))}</span>`:''}${chev}</summary><div class="rb">${html}</div></details>`;}
document.addEventListener('toggle',e=>{const k=e.target.dataset&&e.target.dataset.k;if(k)e.target.open?openRows.add(k):openRows.delete(k);},true);
function boot(){REST.boot();if(!$id('sv')){const a=document.createElement('aside');a.id='sv';a.setAttribute('aria-label','Current exercise');document.body.appendChild(a);}const s=$id('sv');s.onclick=act;s.onchange=typed;s.addEventListener('pointerdown',()=>{S.ptr=true;});['pointerup','pointercancel'].forEach(k=>addEventListener(k,()=>{setTimeout(()=>{S.ptr=false;if(S.dirty)paint();},60);}));s.onkeydown=e=>{if(e.key==='Enter'&&e.target.tagName==='INPUT')e.target.blur();};
  try{matchMedia('(min-width:1000px)').addEventListener('change',()=>refresh());}catch(e){}
  addEventListener('keydown',e=>{if(e.key==='Escape'){if($id('lgSheet'))close();else if(document.body.classList.contains('sv')&&!wide())shut();}});}
function nowName(){const it=item();return it?it.name:'';}
return {boot,nowName,row,subTxt,h,num,niceDate,reps,setsTxt,sheet,close,say,pick,dayHead,dayList,bn,banner,open,shut,refresh,paint,finish,summary,hist,weight,progress,fold,line,chev,rack,perSide,state:S};
})();
