/* One-off workouts, used by both apps: a session outside the round, for a week that went wrong.
   While one is open the APP object answers for it, so the day list and the set-by-set screen work as they always do.
   Its sets are stored under `extra`, never in the round's logs. */
const ONEOFF=(function(){
'use strict';
const h=UI.h,K=()=>'ledger-oneoff-'+APP.record();let open={},B=null;
const all=()=>Object.values(APP.extra()).filter(x=>x&&!x.del&&x.ex).sort((a,b)=>(b.at||0)-(a.at||0));
function id(){const k=K();if(open[k]===undefined){try{open[k]=localStorage.getItem(k)||'';}catch(e){open[k]='';}}return open[k];}
function cur(){const x=id()&&APP.extra()[id()];return x&&!x.del&&x.ex?x:null;}
const on=()=>!!(B&&cur());
function go(v){const k=K();open[k]=v||'';try{v?localStorage.setItem(k,v):localStorage.removeItem(k);}catch(e){}REST.stop();UI.pick(false);APP.redraw();try{scrollTo(0,0);}catch(e){}}
function touch(c){c.u=Date.now();APP.saveExtra();}
const it2=e=>({id:e.id,base:e.name,name:e.name,raw:e.name,sets:e.sets,asked:e.reps,rest:e.rest,main:'',max:'',effort:'',plates:APP.barbell(e.name),swapped:false,ss:'',free:LG.handsOff(e.name)||/lunge|step-up|calf|crunch|leg raise|back extension/i.test(e.name)});
const warm={};
/* what APP says while a one-off is open */
const mine={
  day:()=>({when:'One-off workout',title:cur().title,sub:cur().why||'Outside your program',lift:true,note:'',one:true}),
  where:()=>'one|'+APP.record()+'|'+cur().id,items:()=>cur().ex.map(it2),rows:i=>cur().logs[i]||[],
  mark(it,i,p){if(!APP.canEdit())return false;const c=cur(),a=c.logs[it.id]||(c.logs[it.id]=[]),r=a[i]||(a[i]={});if(p.done&&!r.done)r.t=Date.now();Object.assign(r,p);r.u=Date.now();r.n=it.raw;APP.saveExtra();return true;},
  at:()=>({key:'one-off',cycle:1e6,ix:1e12}),warmed(it,i,v){const k=cur().id+it.id+i;if(v===undefined)return !!warm[k];warm[k]=v;},
  swaps:()=>[],form:()=>false,cut:()=>[],banner:()=>null,after:()=>[],finished:()=>!!cur().fin,
  finish(){const c=cur();c.fin=Date.now();touch(c);APP.redraw();},reopen(){const c=cur();c.fin=0;touch(c);},
  rate(v){const c=cur();if(v===undefined)return c.rating||'';c.rating=v;touch(c);},note(v){const c=cur();if(v===undefined)return c.note||'';c.note=LG.tx(v,400);touch(c);},
  stats(){const c=cur(),R=Object.values(c.logs).flat().filter(r=>r&&r.done),T=R.map(r=>r.t).filter(Boolean),m=T.length?Math.round((Math.max(...T)-Math.min(...T))/6e4):0;return {time:T.length>1?(m>=60?Math.floor(m/60)+'h '+String(m%60).padStart(2,'0')+'m':m+' min'):'',sets:R.length,total:c.ex.reduce((a,e)=>a+e.sets,0),vol:Math.round(R.reduce((a,r)=>a+(r.w&&r.r?r.w*r.r:0),0)),records:APP.records(),raised:[]};},
  async share(){const c=cur(),u=APP.unit(),t=c.title+'\n'+c.ex.map(e=>{const R=(c.logs[e.id]||[]).filter(r=>r&&r.done);return R.length?e.name+': '+R.map(r=>(r.w?LG.fmt(r.w)+' '+u+' × ':'')+(r.r||0)).join(', '):'';}).filter(Boolean).join('\n');try{if(navigator.share){await navigator.share({text:t});return;}await navigator.clipboard.writeText(t);UI.say('Copied');}catch(e){}}
};
function hook(){B=Object.assign({},APP);Object.keys(mine).forEach(k=>{APP[k]=function(){return (on()?mine:B)[k].apply(on()?mine:APP,arguments);};});
  const H=B.dayHistory;APP.dayHistory=function(){return H.call(APP).concat(all().filter(x=>Object.values(x.logs).some(L=>L.some(r=>r&&r.done))).map(x=>{const R=Object.values(x.logs).flat().filter(r=>r&&r.done);return {group:'One-off workouts',title:x.title,sub:[UI.niceDate(LG.localDate(x.at)),R.length+' sets',x.rating?'felt '+x.rating.toLowerCase():'',x.note||''].filter(Boolean).join(', '),vol:R.reduce((a,r)=>a+(r.w&&r.r?r.w*r.r:0),0)};}));};}
/* the day page while a one-off is open */
function html(){const c=cur();return UI.dayList()+(APP.canEdit()?`<div class="fa tight"><button type="button" class="b2" onclick="ONEOFF.edit()">Edit exercises</button><button type="button" class="b2" onclick="ONEOFF.drop(this)">Delete it</button></div>`:'')+`<p class="dn">Your round is where you left it. Sets here are kept separately, under Progress.</p>`;}
/* the way in, at the foot of every program day */
function link(){if(!APP.canEdit())return '';const c=all().find(x=>!x.fin);return `<div class="oo">${c?`<button type="button" class="b2 wide" onclick="ONEOFF.go('${h(c.id)}')">Carry on: ${h(c.title)}</button>`:''}<button type="button" class="b2 wide" onclick="ONEOFF.form()">One-off workout</button></div>`;}
function drop(b){if(!b.dataset.ok){b.dataset.ok='1';b.textContent='Tap again to delete';return;}const c=cur();APP.extra()[c.id]={id:c.id,del:true,u:Date.now()};APP.saveExtra();go('');UI.say('Deleted');}
const KIT=[['gym','Full gym'],['db','Dumbbells and a bench'],['home','Bands and bodyweight']];
function form(){const W=APP.weekDays(),done=W.filter(d=>d.done),miss=W.filter(d=>!d.done),ai=AI.on(),names=L=>L.map(d=>h(d.focus)).join(', '),st={kit:'gym',mins:60};
  const b=UI.sheet('One-off workout',`<p>${done.length?'Done this week: '+names(done)+'. ':'Nothing logged this week yet. '}${miss.length?'Not done yet: '+names(miss)+'.':'Every day is done.'}</p>
  ${ai?`<label class="fl">What do you want from it?<textarea id="ooT" rows="3" maxlength="300" placeholder="I only did legs this week. I have one session left, so hit everything else."></textarea></label><p class="fsn">Goes to ${AI.who()}'s AI: what you type here, your kit and time, the days you finished and the exercises you missed. Your name, weights, food and photos do not. Leave out anything private.</p>
  <h3>What you have</h3><div class="opts" id="ooK">${KIT.map(k=>`<button type="button" class="or" data-v="${k[0]}" aria-pressed="${k[0]==='gym'}">${k[1]}</button>`).join('')}</div>`:''}
  <h3>Time</h3><div class="seg3" id="ooM">${[30,45,60].map(m=>`<button type="button" data-v="${m}" aria-pressed="${m===60}">${m} min</button>`).join('')}</div><p class="er" id="ooE" role="alert"></p>
  ${ai?'<button type="button" class="go" id="ooG">Write it</button>':''}${miss.length?`<button type="button" class="${ai?'b2 wide':'go'}"${ai?' style="margin-top:10px"':''} id="ooB">Build it from the days I missed</button><p class="fsn">This one is made on your phone. Nothing is sent.</p>`:ai?'':'<p>There is nothing to catch up on this week.</p>'}`);
  const one=(i,f)=>{const e=b.querySelector(i);if(e)e.onclick=x=>{const t=x.target.closest('[data-v]');if(!t)return;e.querySelectorAll('[data-v]').forEach(y=>y.setAttribute('aria-pressed',y===t));f(t.dataset.v);};};one('#ooK',v=>st.kit=v);one('#ooM',v=>st.mins=+v);const er=b.querySelector('#ooE');
  const B1=b.querySelector('#ooB');if(B1)B1.onclick=()=>review({title:'Catch-up',why:'The main work from '+miss.map(d=>d.focus).join(', '),ex:LG.catchUp(W,st.mins)});
  const G=b.querySelector('#ooG');if(G)G.onclick=async function(){const t=b.querySelector('#ooT').value.trim();if(!t&&!miss.length){er.textContent='Type what you want from it.';return;}er.textContent='';this.disabled=true;this.textContent='Writing it';
    try{const j=await AI.ask('/oneoff',{want:t,kit:st.kit,minutes:st.mins,done:done.map(d=>d.focus),missed:miss.map(d=>({focus:d.focus,ex:d.ex.map(e=>e.name)}))});const p=LG.cleanPlan({name:j.title,why:j.why,days:{a:{title:j.title,ex:j.ex}}},['a']);if(!p)throw new Error('The answer did not make a full workout. Try again.');if(b.isConnected)review({title:p.days.a.title,why:p.why,ex:p.days.a.ex});}
    catch(e){er.textContent=e.message;this.disabled=false;this.textContent='Write it';}};}
/* Shown and editable before it is kept. c = an existing one being changed. */
function review(p,c){p.ex=p.ex.map(e=>Object.assign({},e));const has=e=>c&&(c.logs[e.id]||[]).some(r=>r&&r.done);
  const body=()=>`<label class="fl">Name<input id="oxN" type="text" maxlength="40" value="${h(p.title)}"></label>${p.why&&!c?`<p>${h(p.why)}</p>`:''}<p class="fsn">About ${LG.minutes(p.ex)} minutes</p>${p.ex.map((e,i)=>`<div class="rve"><input data-f="name" data-i="${i}" type="text" maxlength="60" value="${h(e.name)}" aria-label="Exercise"><div><input data-f="sets" data-i="${i}" type="text" inputmode="numeric" value="${h(e.sets)}" aria-label="Sets"><span>sets of</span><input data-f="reps" data-i="${i}" type="text" value="${h(e.reps)}" aria-label="Reps">${has(e)?'<small>started</small>':`<button type="button" class="tx" data-rm="${i}">Remove</button>`}</div></div>`).join('')}<button type="button" class="tx" data-ad="1">Add an exercise</button><p class="er" id="oxE" role="alert"></p><button type="button" class="go" id="oxG">${c?'Save':'Start it'}</button>`;
  const b=UI.sheet(c?'Edit exercises':'Your one-off workout',body());
  const read=()=>{b.querySelectorAll('[data-f]').forEach(i=>{p.ex[+i.dataset.i][i.dataset.f]=i.value.trim();});p.title=b.querySelector('#oxN').value.trim()||p.title;};
  b.onclick=e=>{const t=e.target.closest('button');if(!t)return;if(t.dataset.rm!=null){read();p.ex.splice(+t.dataset.rm,1);b.innerHTML=body();}else if(t.dataset.ad){read();if(p.ex.length<10)p.ex.push({name:'',sets:3,reps:'8–12',rest:90});b.innerHTML=body();}
    else if(t.id==='oxG'){read();const q=LG.cleanPlan({name:p.title,why:p.why,days:{a:{title:p.title,ex:p.ex}}},['a']);if(!q||q.days.a.ex.length!==p.ex.length){b.querySelector('#oxE').textContent='Each exercise needs a name, 1 to 6 sets and reps like 8 or 8–10. Keep at least one.';return;}
      const now=Date.now();q.days.a.ex.forEach((x,i)=>{x.id=LG.idOk(p.ex[i].id)&&c?p.ex[i].id:'o'+now.toString(36)+i;});
      if(c){Object.assign(c,{title:q.days.a.title,ex:q.days.a.ex});touch(c);UI.close();APP.redraw();return;}
      const n={id:'x'+now.toString(36),at:now,title:q.days.a.title,why:q.why,ex:q.days.a.ex,logs:{},fin:0,rating:'',note:'',u:now};APP.extra()[n.id]=n;APP.saveExtra();UI.close();go(n.id);}};}
function edit(){const c=cur();if(c)review({title:c.title,why:c.why,ex:c.ex},c);}
return {hook,on,cur,all,go,html,link,form,edit,drop,review,leave:()=>go('')};
})();
