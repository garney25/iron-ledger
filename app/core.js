/* Shared logic for Iron Ledger and Ruby Ledger. No screen code here, so every rule can be tested on its own (tests/). */
(function(root,make){const L=make();if(typeof module==='object'&&module.exports)module.exports=L;else root.LG=L;})(typeof self!=='undefined'?self:this,function(){
'use strict';
/* ---------- dates: always the phone's own day, never UTC ---------- */
const p2=n=>String(n).padStart(2,'0');
function localDate(d){d=d==null?new Date():new Date(d);return d.getFullYear()+'-'+p2(d.getMonth()+1)+'-'+p2(d.getDate());}
function shiftDate(s,n){const a=s.split('-').map(Number);return localDate(new Date(a[0],a[1]-1,a[2]+n,12));}
function weekStart(t){const d=new Date(t);d.setHours(0,0,0,0);d.setDate(d.getDate()-d.getDay());return d.getTime();}

/* ---------- merging two copies of the same log ---------- */
function rowScore(r){return ((r&&r.done)?2:0)+((r&&r.w!=null)?1:0)+((r&&r.r!=null)?1:0);}
/* u = when the row was last edited. When both copies know that, the later edit wins; otherwise the fuller row wins, and if they are equally full, the edited one. With no edit time on either, a wins: callers pass the cloud's copy first. */
function mergeRows(a,b){
  const len=Math.max(a?a.length:0,b?b.length:0),out=[];
  for(let i=0;i<len;i++){const x=a&&a[i],y=b&&b[i];
    if(!x){out[i]=y;continue;}if(!y){out[i]=x;continue;}
    if(x.u&&y.u){out[i]=y.u>x.u?y:x;continue;}
    const d=rowScore(y)-rowScore(x);out[i]=d>0||(!d&&y.u&&!x.u)?y:x;}
  return out;
}
function mergeLogs(a,b){const o={};new Set([...Object.keys(a||{}),...Object.keys(b||{})]).forEach(k=>{o[k]=mergeRows(a&&a[k],b&&b[k]);});return o;}
/* ---------- every finished round is kept, not just the last one ---------- */
const ROUND_MAPS=['sessions','swaps','done','notes','cores','runs','checks','custom','program'];
function mergeRound(a,b){if(!a)return b;if(!b)return a;const o=Object.assign({},a,b);o.logs=mergeLogs(b.logs,a.logs);
  ROUND_MAPS.forEach(k=>{if(a[k]||b[k])o[k]=Object.assign({},a[k],b[k]);});return o;}
function mergeRounds(a,b){const o={};new Set([...Object.keys(a||{}),...Object.keys(b||{})]).forEach(k=>{o[k]=mergeRound(a&&a[k],b&&b[k]);});return o;}
function has(o){return !!(o&&typeof o==='object'&&Object.keys(o).length);}
/* A record from before this change holds only `prev`. Copy it into rounds; never remove anything. */
function keepPrev(u){if(!u)return u;if(!u.rounds)u.rounds={};if(u.prev&&(has(u.prev.logs)||has(u.prev.sessions))){const k='c'+(u.prev.cycle||1);u.rounds[k]=mergeRound(Object.assign({},u.prev),u.rounds[k]);}return u;}
function snapshot(u,extra){const r={cycle:u.cycle||1,logs:u.logs||{}};ROUND_MAPS.forEach(k=>{if(has(u[k]))r[k]=u[k];});return Object.assign(r,extra||{});}
/* Two copies on different rounds: the older side's sets belong to its own round, so they are filed there. */
function foldRounds(l,r){let m=mergeRounds((keepPrev(Object.assign({},l))).rounds,(keepPrev(Object.assign({},r))).rounds);
  const lc=l.cycle||1,rc=r.cycle||1;if(lc!==rc){const lo=lc<rc?l:r;if(has(lo.logs)||has(lo.sessions)){const k='c'+(lo.cycle||1);m[k]=mergeRound(snapshot(lo),m[k]);}}
  return m;}

/* ---------- reps and steps ---------- */
/* '8–10 / leg' -> one {lo,hi} per set; '10, 8, 6, 6' -> each set its own target; '40m heavy' -> null */
function parseReps(s,n){
  s=String(s==null?'':s).split('/')[0].trim();if(!s||/\d\s*(m|s|sec|min)\b/i.test(s))return null;
  const one=t=>{const m=t.match(/(\d+)\s*(?:–|-|to)\s*(\d+)/);if(m)return {lo:+m[1],hi:+m[2]};const k=t.match(/\d+/);return k?{lo:+k[0],hi:+k[0]}:null;};
  const parts=s.split(',').map(t=>t.trim()).filter(Boolean).map(one);if(!parts.length||parts.some(p=>!p))return null;
  const out=[];for(let i=0;i<n;i++)out.push(parts[Math.min(i,parts.length-1)]);return out;
}
const STEP={lb:{big:10,bar:5,db:5,iso:5,tiny:2.5},kg:{big:5,bar:2.5,db:2.5,iso:2.5,tiny:1}};
function liftKind(name){const n=String(name||'').toLowerCase();
  if(/lateral raise|rear.?delt|reverse pec|face pull|y raise|band/.test(n))return 'tiny';
  if(/dumbbell|\bdb\b|goblet|hammer curl|arnold/.test(n))return 'db';
  if(/leg press|hack squat|deadlift|back squat|box squat|high-bar|hip thrust|trap bar|kas glute|glute bridge/.test(n)&&!/single|b-stance/.test(n))return 'big';
  if(/barbell|bench press|overhead press|front squat|bent-over|sumo squat/.test(n))return 'bar';
  return 'iso';}
function stepFor(name,unit,w,own){const S=STEP[unit]||STEP.lb;if(own>0)return own;let k=liftKind(name);if(k==='big'&&w&&w<(unit==='kg'?45:100))k='bar';return S[k];}
/* Lifts where the box is not simply "more is harder": helped pull-ups, bands, holds. The app never moves these by itself. */
function handsOff(name){return /pull.?up|chin.?up|assist|band|plank|hanging|dead hang|carry|ab wheel/i.test(String(name||''))&&!/pulldown/i.test(String(name||''));}
function est1(w,r){return (w>0&&r>0)?w*(1+r/30):0;}
function tidy(x){return Math.round(x*100)/100;}
function downTo(x,g){return tidy(Math.floor((x+1e-9)/g)*g);}
function same(a,b){return Math.abs(a-b)<1e-6;}
const fmt=x=>String(tidy(x));

/* ---------- the next weight ----------
   o: name, asked ('8–10'), sets, unit, step, easy (easy week), hist: newest first [{rows,asked,planned,easy}]
   gives {w:[per set], r:[per set], why, move: 'up'|'same'|'down'|'easy'|'new'|'convert'|'none'} */
function nextWeights(o){
  const n=o.sets,T=parseReps(o.asked,n),unit=o.unit,aim=T?T.map(t=>t.lo):Array(n).fill(null);
  const good=h=>(h.rows||[]).filter(r=>r&&r.done&&r.r!=null);
  const all=(o.hist||[]).filter(h=>good(h).length),H=all.filter(h=>!h.easy);
  if(!all.length)return {w:Array(n).fill(null),r:aim,why:'First time here. Pick a weight that leaves about 2 reps in the tank.',move:'new'};
  const last=H[0]||all[0],L=good(last);
  const wAt=i=>{const r=last.rows[i];if(r&&r.done&&r.w!=null)return +r.w;for(let j=Math.min(i,last.rows.length-1);j>=0;j--){const q=last.rows[j];if(q&&q.done&&q.w!=null)return +q.w;}const f=L.find(q=>q.w!=null);return f?+f.w:null;};
  const W=Array.from({length:n},(_,i)=>wAt(i));const top=Math.max(0,...W.map(x=>x||0));
  const rAt=i=>{const r=last.rows[i];if(r&&r.done&&r.r!=null)return +r.r;return +L[L.length-1].r;};
  const step=stepFor(o.name,unit,top,o.step);
  const more=T?T.map((t,i)=>Math.max(t.lo,Math.min(t.hi,rAt(i)+1))):aim;
  if(!T)return {w:W,r:Array(n).fill(null),why:'Same as last time.',move:'none',step};
  if(!top)return {w:Array(n).fill(null),r:more,why:'No added weight last time. Try for one more rep on each set.',move:'none',step};
  if(handsOff(o.name))return {w:W,r:more,why:'Same as last time. Change the weight yourself when you want to.',move:'none',step};
  if(o.easy)return {w:W.map(w=>w==null?null:Math.max(step,downTo(w*.9,step))),r:aim,why:'Easy week, about 10% lighter on purpose.',move:'easy',step};
  /* different rep target from last time: work it out from what was actually lifted */
  const A=last.asked!=null?parseReps(last.asked,n):null;
  const far=i=>{const t=T[i];if(A)return Math.abs(A[i].hi-t.hi)>2||Math.abs(A[i].lo-t.lo)>2;const r=rAt(i);return r<t.lo-3||r>t.hi+3;};
  if(T.some((_,i)=>far(i))&&(A||T.every((_,i)=>far(i)))){
    let e=0,b=null;L.forEach(r=>{const v=est1(+r.w,Math.min(+r.r,20));if(v>e){e=v;b=r;}});
    if(e)return {w:T.map(t=>Math.max(step,downTo(e/(1+t.lo/30)*.95,step))),r:aim,why:`New rep target. Worked out from your ${fmt(b.w)} ${unit} × ${b.r}.`,move:'convert',step};
  }
  const planned=last.planned||n,full=L.length>=Math.min(planned,A?planned:n);
  const chk=(A||T),hit=(t,i)=>rAt(i)>=t.hi,under=(rows,tt)=>rows.some((r,i)=>r&&r.done&&r.r!=null&&tt[Math.min(i,tt.length-1)]&&r.r<tt[Math.min(i,tt.length-1)].lo)||rows.some(r=>r&&r.missed);
  if(under(last.rows,chk)){
    const pr=H[1],pt=pr?Math.max(0,...good(pr).map(r=>+r.w||0)):0;
    if(pr&&same(pt,top)&&under(pr.rows,(pr.asked!=null&&parseReps(pr.asked,n))||T))
      return {w:W.map(w=>w==null?null:Math.max(step,Math.min(w-step,downTo(w*.9,step)))),r:aim,why:'Short on reps two sessions running, so this drops about 10% to build back up.',move:'down',step};
    return {w:W,r:aim,why:`Same weight again. Get ${T[0].lo===T[n-1].lo?T[0].lo:'every rep'} on each set before it goes up.`,move:'same',step};
  }
  if(!full)return {w:W,r:more,why:'You stopped early last time, so the weight stays put.',move:'same',step};
  if(T.every(hit))return {w:W.map(w=>w==null?null:tidy(w+step)),r:aim,why:`You got every rep last time, so this goes up ${fmt(step)} ${unit}.`,move:'up',step};
  return {w:W,r:more,why:`Same weight as last time. Add a rep where you can, up to ${T[0].hi}.`,move:'same',step};
}
/* Main lifts follow the plan's percentages of the person's max. Missed reps last time hold the weight. */
function mainWeights(o){ // rows:[{pct,reps}], max, round, unit, last:{rows,asked}|null
  const w=o.rows.map(r=>o.max?tidy(Math.round(o.max*r.pct/100/o.round)*o.round):null),r=o.rows.map(x=>{const m=String(x.reps).match(/\d+/);return m?+m[0]:null;});
  if(!o.max)return null;
  if(o.last){const d=(o.last.rows||[]).filter(x=>x&&x.done&&x.r!=null&&x.w!=null),t=parseReps(o.last.asked,Math.max(1,o.last.rows.length));
    const miss=(o.last.rows||[]).some((x,i)=>x&&((x.missed)||(x.done&&x.r!=null&&t&&t[i]&&x.r<t[i].lo)));
    if(miss&&d.length){const lt=Math.max(...d.map(x=>+x.w));if(w.some(x=>x>lt))return {w:w.map(x=>Math.min(x,lt)),r,why:`You came up short on reps last time, so stay at ${fmt(lt)} ${o.unit} today.`,move:'same'};}}
  return {w,r,why:o.why||'',move:'plan'};
}
/* After a main lift: a better estimated max raises the saved max, one small step at most. */
function raiseMax(max,rows,lower,unit){
  if(!(max>0))return null;let e=0;(rows||[]).forEach(r=>{if(r&&r.done&&r.r>=1&&r.r<=10)e=Math.max(e,est1(+r.w,+r.r));});
  const g=unit==='kg'?2.5:5,cap=lower?g*2:g;const to=Math.min(max+cap,downTo(e,g));return to>max?to:null;}

/* ---------- history by exercise name, across every round ---------- */
function nameKey(s){return String(s||'').toLowerCase().replace(/\(.*?\)/g,'').replace(/\s+/g,' ').trim();}
function slug(s){return nameKey(s).replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||'x';}
/* blocks: [{cycle,logs,swaps,nameOf(week,day,id),askedOf,plannedOf,easyWeek(week)}]; dayIx(day) gives order in the week */
function sessions(blocks,dayIx){const out=[];
  (blocks||[]).forEach(b=>{Object.keys(b.logs||{}).forEach(k=>{const m=k.match(/^w(\d+)-([A-Za-z]+)-(.+)$/);if(!m)return;const rows=b.logs[k]||[];
    const list=Array.isArray(rows)?rows:Object.values(rows);if(!list.some(r=>r&&(r.done||r.missed)))return;
    const wk=+m[1],day=m[2],id=m[3],st=list.find(r=>r&&r.n),sw=b.swaps&&b.swaps[k];
    const base=b.nameOf(wk,day,id),name=(st&&st.n)||sw||base;let t=0;list.forEach(r=>{if(r&&r.done&&r.t&&(!t||r.t<t))t=r.t;});
    out.push({cycle:b.cycle,week:wk,day,id,key:k,name:name||null,rows:list,asked:b.askedOf?b.askedOf(wk,day,id):null,planned:b.plannedOf?b.plannedOf(wk,day,id):null,easy:!!(b.easyWeek&&b.easyWeek(wk)),t,ix:b.cycle*10000+wk*10+(dayIx?dayIx(day):0)});});});
  return out.sort((a,b)=>(a.t&&b.t)?a.t-b.t:a.ix-b.ix);}
/* Earlier sessions of this exercise, newest first. at: {key,cycle,ix,t} is the session on screen. */
function before(list,name,at){const k=nameKey(name);
  return list.filter(s=>s.name&&nameKey(s.name)===k&&!(at&&s.key===at.key&&s.cycle===at.cycle)&&(!at||((s.t&&at.t)?s.t<at.t:s.ix<at.ix))).reverse();}
function bestOf(list){let e=0,row=null,s0=null;list.forEach(s=>s.rows.forEach(r=>{if(r&&r.done&&r.w&&r.r){const v=est1(+r.w,+r.r);if(v>e){e=v;row=r;s0=s;}}}));return e?{e,row,s:s0}:null;}

/* ---------- which week to open on ----------
   weeks: count; done:[bool per week]; lastT:[last set time per week, 0 if none]; left:[sessions left per week]; adv: week chosen with "Go to week N" */
function place(o){
  let lw=0;for(let i=0;i<o.weeks;i++)if(o.lastT[i])lw=i+1;
  if(o.adv&&o.adv>lw&&o.adv<=o.weeks)return {week:o.adv};
  if(!lw)return {week:1};
  const newWeek=weekStart(o.now)>weekStart(o.lastT[lw-1]);
  if(o.done[lw-1]){if(lw===o.weeks)return {week:lw,roundDone:true};return {week:newWeek?lw+1:lw,complete:true};}
  if(newWeek&&lw<o.weeks)return {week:lw,ask:lw+1,left:o.left[lw-1]};
  if(newWeek)return {week:lw,roundAsk:true,left:o.left[lw-1]};
  return {week:lw};
}

/* ---------- warm-up sets ----------
   Climb to the first working weight. Barbell lifts start with the empty bar; everything else gets two lighter sets. */
function warmups(w,o){ // o:{bar,round,barbell}
  if(!(w>0))return [];const out=[],seen={};const put=(x,r)=>{x=tidy(Math.round(x/o.round)*o.round);if(o.barbell&&x<o.bar)x=o.bar;if(x<=0||x>=w*.95||seen[x])return;seen[x]=1;out.push({w:x,r});};
  if(o.barbell){put(o.bar,8);put(w*.4,5);put(w*.6,3);put(w*.8,2);}else{put(w*.5,8);put(w*.75,4);}
  return out;}

/* ---------- hard sets per muscle ---------- */
const MUSCLES=[['Quads',/quad/],['Hamstrings',/hamstring/],['Glutes',/glute/],['Inner thighs',/adductor|inner thigh/],['Calves',/calves|calf|soleus/],['Chest',/chest|pec/],['Back',/lat\b|lats|back|trap/],['Shoulders',/shoulder|delt/],['Biceps',/bicep|brachialis/],['Triceps',/tricep/],['Abs',/\babs?\b|core|oblique/]];
/* 'Quads · glutes · adductors' -> first named muscle counts 1, the rest count half */
function musclesOf(m){const o={};String(m||'').toLowerCase().split(/[·,]/).forEach((part,i)=>{const g=MUSCLES.find(x=>x[1].test(part));if(g&&!o[g[0]])o[g[0]]=i===0?1:.5;});return o;}
/* list:[{m,done,planned}] */
function muscleSets(list){const o={};list.forEach(x=>{const g=musclesOf(x.m);Object.keys(g).forEach(k=>{if(!o[k])o[k]={done:0,planned:0};o[k].done+=x.done*g[k];o[k].planned+=x.planned*g[k];});});
  return MUSCLES.map(x=>x[0]).filter(k=>o[k]&&(o[k].planned||o[k].done)).map(k=>({name:k,done:o[k].done,planned:o[k].planned}));}

/* ---------- moving a session: two days of the same week trade places ----------
   mv: {mon:'tue',tue:'mon'}  key = program day, value = the weekday it is done on */
function calOf(mv,id){return (mv&&mv[id])||id;}
function atCal(mv,cal,ids){const k=ids.find(id=>calOf(mv,id)===cal);return k||cal;}
function moveDay(mv,id,to,ids){const m={};ids.forEach(d=>{m[d]=calOf(mv,d);});const from=m[id],other=ids.find(d=>m[d]===to);if(from===to||!other)return clean0(m);m[id]=to;m[other]=from;return clean0(m);
  function clean0(x){const o={};ids.forEach(d=>{if(x[d]!==d)o[d]=x[d];});return o;}}

/* ---------- how long a session takes ---------- */
function minutes(items){let s=0;items.forEach(x=>{s+=x.sets*(45+(x.rest||90))+60;if(x.main)s+=240;});return Math.max(5,Math.round(s/60/5)*5);}
/* Drops exercises from the end until it fits. The first lift always stays. */
function shorten(items,mins){const keep=items.slice();while(keep.length>1&&minutes(keep)>mins)keep.pop();return items.filter(x=>!keep.includes(x)).map(x=>x.id);}

/* ---------- data read from the cloud is checked before the app uses it ----------
   Numbers become numbers, ids keep only plain characters, text is cut to a sane length. */
const nz=v=>{if(v==null||v==='')return null;const x=Number(v);return isFinite(x)?x:null;};
const idOk=v=>String(v==null?'':v).replace(/[^\w-]/g,'').slice(0,40);
const tx=(v,n)=>v==null?'':String(v).slice(0,n||120);
const isDate=d=>/^\d{4}-\d\d-\d\d$/.test(d);
function cleanRow(r){if(!r||typeof r!=='object')return r==null?r:null;const o=Object.assign({},r);['w','r','rpe','t','u'].forEach(k=>{if(k in o)o[k]=nz(o[k]);});['done','missed'].forEach(k=>{if(k in o)o[k]=o[k]===true;});if(o.note!=null)o.note=tx(o.note,300);if(o.n!=null)o.n=tx(o.n,80);return o;}
function toList(v){return Array.isArray(v)?v:(v&&typeof v==='object')?Object.keys(v).filter(k=>/^\d+$/.test(k)).reduce((a,k)=>{a[+k]=v[k];return a;},[]):[];}
function cleanLogs(l){const o={};Object.keys(l||{}).forEach(k=>{o[k]=toList(l[k]).map(cleanRow);});return o;}
function cleanRounds(R){const o={};Object.keys(R||{}).forEach(k=>{const r=R[k];if(!r||typeof r!=='object')return;o[k]=Object.assign({},r,{cycle:nz(r.cycle)||1,logs:cleanLogs(r.logs)});});return o;}
function cleanEx(e){if(!e||typeof e!=='object')return null;const o=Object.assign({},e);o.id=idOk(e.id);if(!o.id)return null;['n','name'].forEach(k=>{if(k in o)o[k]=tx(o[k],80);});['r','reps'].forEach(k=>{if(k in o)o[k]=tx(o[k],30);});['s','sets','rest'].forEach(k=>{if(k in o){const v=nz(o[k]);o[k]=v==null?v:Math.min(k==='rest'?900:20,Math.max(0,v));}});return o;}

/* ---------- plans written by the AI: checked before anyone sees them ---------- */
function cleanPlan(p,days){
  if(!p||typeof p!=='object'||!p.days||typeof p.days!=='object')return null;const out={name:tx(p.name,60)||'New workout',why:tx(p.why,300),days:{}};let n=0;
  days.forEach(d=>{const x=p.days[d];if(!x||!Array.isArray(x.ex))return;const ex=x.ex.slice(0,10).map(e=>{const name=tx(e&&e.name,60).trim(),sets=Math.round(nz(e&&e.sets)||0),reps=tx(e&&e.reps,20).trim();if(!name||!(sets>=1&&sets<=6)||!/^\d{1,2}(\s*(–|-|to)\s*\d{1,2})?(\s*\/\s*(leg|side|arm))?$/.test(reps))return null;const rest=Math.min(300,Math.max(30,Math.round(nz(e.rest)||90)));return {id:'p'+(n++).toString(36),name,sets,reps:reps.replace(/\s*(-|to)\s*/,'–'),rest};}).filter(Boolean);if(ex.length)out.days[d]={title:tx(x.title,40)||'Workout',ex};});
  return Object.keys(out.days).length===days.length?out:null;}
function cleanFood(j){ // what the AI says is on the plate; the person edits it before anything is saved
  if(!j||!Array.isArray(j.items))return [];return j.items.slice(0,12).map(i=>{const n=tx(i&&i.name,60).trim(),g=nz(i&&i.grams),k=nz(i&&i.kcal),p=nz(i&&i.protein),c=nz(i&&i.carbs),f=nz(i&&i.fat);if(!n||!(g>0&&g<=3000)||!(k>=0&&k<=4000)||[p,c,f].some(x=>x==null||x<0||x>500))return null;return {n,g:Math.round(g),k:Math.round(k),p:tidy(p),c:tidy(c),f:tidy(f),sure:i.sure==='high'||i.sure==='low'?i.sure:'medium'};}).filter(Boolean);}

/* Remembers that this phone holds changes the account does not have yet, so they go up as soon as there is signal again. */
function unsent(who,v){const k='ledger-unsent-'+who;try{if(v===undefined)return !!localStorage.getItem(k);if(v)localStorage.setItem(k,'1');else localStorage.removeItem(k);}catch(e){}return !!v;}

/* ---------- one-off workouts: outside the round, so nothing in the round's own logs is touched ----------
   extra: {id:{id,at,title,why,ex:[{id,name,sets,reps,rest}],logs:{exId:[rows]},fin,rating,note,u}}. A deleted one stays as {id,del,u}. */
function cleanExtra(X){const o={};Object.keys(X&&typeof X==='object'?X:{}).forEach(k=>{const x=X[k],id=idOk(k);if(!x||typeof x!=='object'||id!==k)return;if(x.del){o[k]={id,del:true,u:nz(x.u)||0};return;}
  const src=toList(x.ex).filter(Boolean),c=cleanPlan({name:x.title,why:x.why,days:{a:{title:x.title,ex:src}}},['a']);if(!c||c.days.a.ex.length!==Math.min(10,src.length))return;c.days.a.ex.forEach((e,i)=>{e.id=idOk(src[i].id)||e.id;});
  o[k]={id,at:nz(x.at)||0,title:c.days.a.title,why:c.why,ex:c.days.a.ex,logs:cleanLogs(x.logs),fin:nz(x.fin)||0,rating:['Easy','Right','Hard'].includes(x.rating)?x.rating:'',note:tx(x.note,400),u:nz(x.u)||0};});return o;}
/* l = this phone, r = the cloud. The later edit decides the plan and the finish; every set from both sides is kept. */
function mergeExtra(l,r){const o={};new Set([...Object.keys(l||{}),...Object.keys(r||{})]).forEach(k=>{const a=l&&l[k],b=r&&r[k];if(!a||!b){o[k]=a||b;return;}const n=(a.u||0)>(b.u||0)?a:b;o[k]=n.del?n:Object.assign({},n,{logs:mergeLogs(b.logs,a.logs)});});return o;}
/* One session from the days not done yet: the first exercise of every missed day, then the second of each, until the time is used.
   days: [{focus,done,ex:[{name,sets,reps,rest}]}] */
function catchUp(days,mins){const miss=(days||[]).filter(d=>d&&!d.done&&d.ex&&d.ex.length),out=[],seen={},most=Math.max(0,...miss.map(d=>d.ex.length));
  for(let i=0;i<most;i++)for(const d of miss){const e=d.ex[i],k=e&&nameKey(e.name);if(!k||seen[k]||out.length>=10)continue;const r=String(e.reps||'').trim(),x={name:tx(e.name,60),sets:Math.min(3,Math.max(2,nz(e.sets)||3)),reps:/^\d{1,2}(\s*(–|-|to)\s*\d{1,2})?(\s*\/\s*(leg|side|arm))?$/.test(r)?r:(r.match(/^\d{1,2}(?=,)/)||['8–12'])[0],rest:Math.min(180,Math.max(45,nz(e.rest)||90))};
    if(i>0&&minutes(out.concat(x))>mins)continue;seen[k]=1;out.push(x);}
  return out;}

/* ---------- Sunday recap: counts only, never weight, food or photos ---------- */
function recapOf(o){ // {name,done,planned,sets,vol,volBefore,records[]}
  const ch=o.volBefore>0&&o.vol>0?Math.round((o.vol/o.volBefore-1)*100):null;return {name:tx(o.name,30),done:o.done|0,planned:o.planned|0,sets:o.sets|0,change:ch,records:(o.records||[]).slice(0,3).map(x=>tx(x,80)),at:Date.now()};}

/* ---------- food ---------- */
const FOOD_MIN={f:1500,m:1800},KCAL_MIN=1500,KCAL_MAX=5000;
const ACTIVITY=[['1.2','Mostly sitting, little training'],['1.375','Training 1 to 3 days a week'],['1.55','Training 3 to 5 days a week'],['1.725','Training 6 to 7 days, or a physical job']];
const r10=x=>Math.round(x/10)*10,r5=x=>Math.round(x/5)*5;
function split(kcal,kg){let p=Math.min(kg*2.2,kcal*.35/4),f=kcal*.275/9,c=(kcal-p*4-f*9)/4;if(c<130){p=Math.max(kg*1.6,p-(130-c));p=Math.min(p,kcal*.35/4);c=Math.max(0,(kcal-p*4-f*9)/4);}return {p:r5(p),c:r5(c),f:r5(f)};}
function foodTargets(o){ // sex 'f'|'m', age, cm, kg, act, goal 'lose'|'hold'|'build', goalKg
  if(!(o.age>=18))return {err:'These targets are worked out for adults, 18 and over.'};
  if(!(o.age<=90)||!(o.cm>=120&&o.cm<=230)||!(o.kg>=35&&o.kg<=250))return {err:'Check your age, height and weight.'};
  if(o.sex!=='f'&&o.sex!=='m')return {err:'Pick female or male. The formula needs it.'};
  const act=+o.act;if(!(act>=1.2&&act<=1.8))return {err:'Pick how active you are.'};
  if(!['lose','hold','build'].includes(o.goal))return {err:'Pick a goal.'};
  const rest=10*o.kg+6.25*o.cm-5*o.age+(o.sex==='m'?5:-161),keep=rest*act,m2=(o.cm/100)**2,bmi=o.kg/m2;let goal=o.goal,note='';
  if(goal==='lose'&&(bmi<18.5||o.kg*.95/m2<18.5||(o.goalKg&&o.goalKg/m2<18.5)))return {err:'The app does not set a weight-loss target at this height and weight. Hold or build are both open.'};
  let kcal=keep;
  if(goal==='lose'){const floor=Math.max(rest,FOOD_MIN[o.sex]);kcal=keep-Math.min(500,keep*.15);if(kcal<floor){kcal=Math.min(keep,floor);note='Kept at a safe minimum.';}}
  if(goal==='build')kcal=keep*1.07;
  kcal=Math.min(KCAL_MAX,Math.max(KCAL_MIN,r10(kcal)));
  return Object.assign({kcal,keep:r10(keep),rest:r10(rest),goal,note},split(kcal,o.kg));
}
function checkOwn(o){const k=+o.kcal;if(!(k>=KCAL_MIN))return `The app does not set targets under ${KCAL_MIN.toLocaleString('en-US')} calories. A doctor or dietitian can help with anything lower.`;if(k>KCAL_MAX)return `Enter ${KCAL_MAX.toLocaleString('en-US')} calories or fewer.`;
  const p=+o.p,c=+o.c,f=+o.f;if([p,c,f].some(x=>!(x>=0)))return 'Enter protein, carbs and fat in grams.';if(f*9<k*.15)return 'Fat looks low for that total. Aim for at least '+r5(k*.2/9)+' g.';if(Math.abs(p*4+c*4+f*9-k)>k*.15)return `Those grams add up to about ${r10(p*4+c*4+f*9)} calories, not ${k}. Check the numbers.`;return '';}
function foodSum(items){const t={k:0,p:0,c:0,f:0};(items||[]).forEach(i=>{t.k+=+i.k||0;t.p+=+i.p||0;t.c+=+i.c||0;t.f+=+i.f||0;});return {k:Math.round(t.k),p:Math.round(t.p),c:Math.round(t.c),f:Math.round(t.f)};}
function portion(per,g){const x=g/100;const r=v=>Math.round(v*x*10)/10;return {k:Math.round(per.k*x),p:r(per.p),c:r(per.c),f:r(per.f)};}
function searchFoods(list,q){const words=String(q||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').split(/[^a-z0-9]+/).filter(Boolean);if(!words.length)return [];
  const out=[];list.forEach(f=>{const n=f.n.toLowerCase(),w=f.w||'';let s=0;for(const q1 of words){const at=n.split(/[^a-z0-9]+/).findIndex(x=>x.startsWith(q1));if(at===0)s+=6;else if(at>0)s+=4;else if(n.includes(q1))s+=2;else if(w.split(' ').some(x=>x.startsWith(q1)))s+=3;else return;}out.push([s+(f.mine?1:0)-n.length/200,f]);});
  return out.sort((a,b)=>b[0]-a[0]).map(x=>x[1]);}
return {localDate,shiftDate,weekStart,mergeRows,mergeLogs,mergeRounds,mergeRound,keepPrev,snapshot,foldRounds,has,parseReps,liftKind,stepFor,handsOff,est1,nextWeights,mainWeights,raiseMax,nameKey,slug,sessions,before,bestOf,place,ACTIVITY,KCAL_MIN,KCAL_MAX,foodTargets,checkOwn,foodSum,portion,searchFoods,downTo,tidy,fmt,warmups,musclesOf,muscleSets,calOf,atCal,moveDay,minutes,shorten,nz,idOk,tx,isDate,cleanRow,cleanLogs,cleanRounds,cleanEx,toList,cleanPlan,cleanFood,cleanExtra,mergeExtra,catchUp,unsent,recapOf};
});
