/* Saved programs and AI-written workouts. The built-in program and every logged set stay where they are;
   a saved program only changes which exercises a training day shows, and one tap goes back. */
const AI=(function(){
'use strict';
const on=()=>!!(window.LEDGER&&LEDGER.ai)&&ACCOUNT.inn();
async function ask(path,body){let r,j;const t=new AbortController(),q=setTimeout(()=>t.abort(),60000);try{r=await fetch(LEDGER.ai+path,{method:'POST',signal:t.signal,headers:Object.assign({'Content-Type':'application/json'},await ACCOUNT.head()),body:JSON.stringify(body)});j=await r.json();}catch(e){throw new Error('No answer. Check your connection and try again.');}finally{clearTimeout(q);}
  if(!r.ok)throw new Error(r.status===429?'That is the limit for today. It opens again tomorrow.':r.status===401?'Sign in again, then retry.':'It could not do that just now. Try again in a minute.');return j;}
const who=()=>(window.LEDGER&&LEDGER.aiBy)||'Cloudflare';
return {on,ask,who};
})();
const PLANS=(function(){
'use strict';
const h=UI.h,GOALS=[['strength','Get stronger'],['muscle','Build muscle'],['fitness','General fitness']],KIT=[['gym','Full gym'],['db','Dumbbells and a bench'],['home','Bands and bodyweight']],AVOID=['Overhead pressing','Deep squats','Deadlifts','Lunges','Pull-ups','Floor work'];
const all=()=>Object.values(APP.plans()).filter(p=>p&&p.days&&!p.del).sort((a,b)=>(b.made||0)-(a.made||0));
const cur=()=>{const p=APP.plans()[APP.planOn()];return p&&!p.del?p:null;};
function card(){const c=cur(),L=all();return `<div class="card"><h3>Program</h3>
  <button type="button" class="or" data-use="" aria-pressed="${!c}">${h(APP.programName())} <small>built in</small></button>
  ${L.map(p=>`<div class="prow"><button type="button" class="or" data-use="${h(p.id)}" aria-pressed="${!!c&&c.id===p.id}">${h(p.name)} <small>saved ${UI.niceDate(LG.localDate(p.made))}</small></button><button type="button" class="tx" data-see="${h(p.id)}">Edit</button></div>`).join('')}
  <p>Switching keeps every program and everything you have logged.</p>${AI.on()?'<button type="button" class="b2 wide" data-new="1">Write me a new workout</button>':''}</div>`;}
function wire(host){host.querySelectorAll('[data-use]').forEach(b=>b.onclick=()=>{use(b.dataset.use);});host.querySelectorAll('[data-see]').forEach(b=>b.onclick=()=>review(JSON.parse(JSON.stringify(APP.plans()[b.dataset.see])),true));const n=host.querySelector('[data-new]');if(n)n.onclick=form;}
function use(id){APP.planOn(id);UI.close();UI.say(id?APP.plans()[id].name+' is on':APP.programName()+' is back on');APP.redraw();APP.setup();}
function seg(id,L,v){return `<div class="opts" id="${id}">${L.map(x=>`<button type="button" class="or" data-v="${x[0]}" aria-pressed="${x[0]===v}">${x[1]}</button>`).join('')}</div>`;}
function form(){const D=APP.trainDays(),st={goal:'',kit:'gym',mins:60,avoid:new Set(),level:'some'};
  const b=UI.sheet('Write me a new workout',`<p>For your ${D.length} training days: ${D.map(d=>h(d.label)).join(', ')}. You see it and edit it before anything changes.</p><h3>Goal</h3>${seg('wG',GOALS,'')}<h3>What you have</h3>${seg('wK',KIT,'gym')}
  <h3>Time for each session</h3><div class="seg3" id="wM">${[30,45,60].map(m=>`<button type="button" data-v="${m}" aria-pressed="${m===60}">${m} min</button>`).join('')}</div>
  <h3>Training so far</h3><div class="seg3" id="wL">${[['new','New'],['some','A year or so'],['long','Years']].map(m=>`<button type="button" data-v="${m[0]}" aria-pressed="${m[0]==='some'}">${m[1]}</button>`).join('')}</div>
  <h3>Leave out</h3><div class="chips" id="wA">${AVOID.map(a=>`<button type="button" data-v="${a}" aria-pressed="false">${a}</button>`).join('')}</div>
  <p class="fsn">Only these answers go to ${AI.who()}'s AI. Your name, weight, food and logs do not.</p><p class="er" id="wE" role="alert"></p><button type="button" class="go" id="wS">Write it</button>`);
  const one=(id,f)=>{b.querySelector(id).onclick=e=>{const t=e.target.closest('[data-v]');if(!t)return;b.querySelectorAll(id+' [data-v]').forEach(x=>x.setAttribute('aria-pressed',x===t));f(t.dataset.v);};};one('#wG',v=>st.goal=v);one('#wK',v=>st.kit=v);one('#wM',v=>st.mins=+v);one('#wL',v=>st.level=v);
  b.querySelector('#wA').onclick=e=>{const t=e.target.closest('[data-v]');if(!t)return;const v=t.dataset.v;st.avoid.has(v)?st.avoid.delete(v):st.avoid.add(v);t.setAttribute('aria-pressed',st.avoid.has(v));};
  b.querySelector('#wS').onclick=async function(){const er=b.querySelector('#wE');if(!st.goal){er.textContent='Pick a goal.';return;}er.textContent='';this.disabled=true;this.textContent='Writing it';
    try{const j=await AI.ask('/workout',{goal:st.goal,kit:st.kit,minutes:st.mins,level:st.level,avoid:[...st.avoid],days:D.map(d=>({id:d.id,focus:d.focus}))});const p=LG.cleanPlan(j,D.map(d=>d.id));if(!p)throw new Error('The answer did not make a full workout. Try again.');p.id='w'+Date.now().toString(36);p.made=Date.now();p.src='ai';if(document.getElementById('lgSheet'))review(p,false);}
    catch(e){er.textContent=e.message;this.disabled=false;this.textContent='Write it';}};}
/* Everything is editable here, and nothing is stored until the person presses a button. */
function review(p,old){const D=APP.trainDays();
  const html=()=>`<label class="fl">Name<input id="rvN" type="text" maxlength="60" value="${h(p.name)}"></label>${p.why&&!old?`<p>${h(p.why)}</p>`:''}${D.map(d=>{const x=p.days[d.id];if(!x)return '';return `<h3>${h(d.label)}: ${h(x.title)}</h3><p class="fsn">About ${LG.minutes(x.ex)} minutes</p>${x.ex.map((e,i)=>`<div class="rve"><input data-f="name" data-d="${d.id}" data-i="${i}" type="text" maxlength="60" value="${h(e.name)}" aria-label="Exercise"><div><input data-f="sets" data-d="${d.id}" data-i="${i}" type="text" inputmode="numeric" value="${e.sets}" aria-label="Sets"><span>sets of</span><input data-f="reps" data-d="${d.id}" data-i="${i}" type="text" value="${h(e.reps)}" aria-label="Reps"><button type="button" class="tx" data-rm="${d.id}|${i}">Remove</button></div></div>`).join('')}<button type="button" class="tx" data-ad="${d.id}">Add an exercise</button>`;}).join('')}
   <p class="er" id="rvE" role="alert"></p><button type="button" class="go" id="rvU">Use this program</button><div class="fa"><button type="button" class="b2" id="rvS">Save for later</button><button type="button" class="b2" id="rvX">${old?'Delete it':'Throw it away'}</button></div><p class="fsn">Your current program and its history stay saved either way.</p>`;
  const b=UI.sheet(old?'Edit program':'Your new workout',html());
  const read=()=>{b.querySelectorAll('[data-f]').forEach(i=>{const e=p.days[i.dataset.d]&&p.days[i.dataset.d].ex[+i.dataset.i];if(!e)return;const v=i.value.trim();if(i.dataset.f==='sets')e.sets=v;else e[i.dataset.f]=v;});p.name=b.querySelector('#rvN').value.trim()||p.name;};
  const save=()=>{read();const q=LG.cleanPlan(p,D.map(d=>d.id).filter(d=>p.days[d])),n=o=>Object.values(o.days).reduce((a,x)=>a+x.ex.length,0);if(!q||n(q)!==n(p)){b.querySelector('#rvE').textContent='Each exercise needs a name, 1 to 6 sets and reps like 8 or 8–10. Each day needs at least one.';return null;}
    /* an edited exercise keeps its id, so sets already logged stay attached to it */
    Object.keys(q.days).forEach(d=>q.days[d].ex.forEach((e,i)=>{const o=p.days[d].ex[i];e.id=o.id&&old?LG.idOk(o.id):e.id;if(old&&!o.id)e.id='q'+Date.now().toString(36)+i;}));q.id=p.id;q.made=p.made;q.src=p.src;q.u=Date.now();APP.savePlan(q);return q;};
  b.onclick=e=>{const t=e.target.closest('button');if(!t)return;if(t.dataset.rm){read();const [d,i]=t.dataset.rm.split('|');p.days[d].ex.splice(+i,1);b.innerHTML=html();}else if(t.dataset.ad){read();p.days[t.dataset.ad].ex.push({name:'',sets:3,reps:'8–12',rest:90});b.innerHTML=html();}
    else if(t.id==='rvU'){const q=save();if(q)use(q.id);}else if(t.id==='rvS'){if(save()){UI.close();UI.say('Saved. Your current program is unchanged');APP.setup();}}
    else if(t.id==='rvX'){if(old){if(!t.dataset.ok){t.dataset.ok='1';t.textContent='Tap again to delete';return;}if(APP.planOn()===p.id)APP.planOn('');APP.savePlan({id:p.id,del:true,u:Date.now()});}UI.close();APP.redraw();APP.setup();}};}
return {card,wire,cur,all,review,use,form};
})();
