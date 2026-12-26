/* Rest timer and its alert, used by both apps.
   Three ways to be told that rest is over, because phones silence a web page once the screen locks:
   1. The screen stays on while you train (wake lock), so the page is awake to ring.
   2. "Ring with the screen locked": the countdown is one long sound file, silent until the alarm at its end.
      A phone keeps playing sound with the screen off, so the alarm still comes. It pauses other music.
   3. A push message from a small server at the right second (LEDGER.push, off until that server exists). */
const REST=(function(){
'use strict';
const RATE=8000,LEAD=480,TAIL=14; // the alarm sits 480 s into the file, so any rest up to 8 minutes fits
let end=0,total=0,iv=null,ring=false,ringIv=null,ctx=null,el=null,url='',wake=null,wakeOn=false,idle=null,tag=0;
const get=(k,d)=>{try{const v=localStorage.getItem('ledger-'+k);return v==null?d:v==='1';}catch(e){return get[k]==null?d:get[k];}};
const set=(k,v)=>{get[k]=v;try{localStorage.setItem('ledger-'+k,v?'1':'0');}catch(e){}};
/* ---- sound ---- */
function chirp(t){return t%1.4<.8&&((t%1.4)%.2)<.16;}
function wav(lead,tail){const n=(lead+tail)*RATE,b=new ArrayBuffer(44+n),v=new DataView(b),s=(o,t)=>{for(let i=0;i<t.length;i++)v.setUint8(o+i,t.charCodeAt(i));};
  s(0,'RIFF');v.setUint32(4,36+n,true);s(8,'WAVEfmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,RATE,true);v.setUint32(28,RATE,true);v.setUint16(32,1,true);v.setUint16(34,8,true);s(36,'data');v.setUint32(40,n,true);
  const a=new Uint8Array(b,44);a.fill(128);for(let i=lead*RATE;i<n;i++){const t=(i-lead*RATE)/RATE;if(chirp(t)){const f=Math.floor((t%1.4)/.2)%2?784:988;a[i]=128+(Math.sin(2*Math.PI*f*t)>0?92:-92);}}
  return b;}
function track(){if(!el){url=URL.createObjectURL(new Blob([wav(LEAD,TAIL)],{type:'audio/wav'}));el=new Audio(url);el.preload='auto';el.setAttribute('playsinline','');}return el;}
function arm(){try{if(!ctx)ctx=new (window.AudioContext||window.webkitAudioContext)();if(ctx.state==='suspended')ctx.resume();}catch(e){}}
function beep(){try{if(!ctx)return;if(ctx.state==='suspended')ctx.resume();const t=ctx.currentTime;[0,.2,.4,.6].forEach((o,i)=>{const q=ctx.createOscillator(),g=ctx.createGain();q.type='square';q.frequency.value=i%2?784:988;q.connect(g);g.connect(ctx.destination);g.gain.setValueAtTime(.0001,t+o);g.gain.exponentialRampToValueAtTime(.4,t+o+.02);g.gain.exponentialRampToValueAtTime(.0001,t+o+.16);q.start(t+o);q.stop(t+o+.18);});}catch(e){}}
function buzz(){try{navigator.vibrate&&navigator.vibrate([500,180,500,180,500]);}catch(e){}}
function place(sec){const a=track();try{a.currentTime=Math.max(0,LEAD-Math.min(LEAD,sec));}catch(e){}}
function info(sec){try{const m=navigator.mediaSession;if(!m)return;m.metadata=new MediaMetadata({title:'Rest',artist:APP.day().title+' day',album:document.title});m.setPositionState&&m.setPositionState({duration:Math.max(1,sec+TAIL),position:0,playbackRate:1});m.setActionHandler('pause',()=>stop());m.setActionHandler('stop',()=>stop());}catch(e){}}
function locked(){return get('ring-locked',false);}
/* ---- notification while the page is still running behind another app or a locked Android screen ---- */
async function note(){try{if(!get('notify',false)||!('Notification' in window)||Notification.permission!=='granted'||document.visibilityState==='visible'||!navigator.serviceWorker)return;const r=await navigator.serviceWorker.ready;r.showNotification('Rest is over',{body:next(),tag:'rest',renotify:true,requireInteraction:true,vibrate:[500,180,500],icon:'app/icon-192.png',data:{url:location.pathname}});}catch(e){}}
function next(){try{return 'Next set: '+UI.nowName();}catch(e){return 'Time for your next set';}}
async function clear(){try{if(!navigator.serviceWorker)return;const r=await navigator.serviceWorker.getRegistration();if(r)(await r.getNotifications({tag:'rest'})).forEach(n=>n.close());}catch(e){}}
/* ---- push from the server, when it is switched on ---- */
async function push(sec){if(!(window.LEDGER&&LEDGER.push&&get('push',false)))return;try{const r=await navigator.serviceWorker.ready,s=await r.pushManager.getSubscription();if(!s)return;const my=++tag;await fetch(LEDGER.push+'/rest',{method:'POST',headers:Object.assign({'Content-Type':'application/json'},await ACCOUNT.head()),body:JSON.stringify({sub:s.toJSON(),in:sec,id:my})});}catch(e){}}
async function pushOff(){if(!(window.LEDGER&&LEDGER.push&&get('push',false)))return;tag++;try{await fetch(LEDGER.push+'/rest',{method:'DELETE',headers:await ACCOUNT.head()});}catch(e){}}
/* one tap on the notification switch also signs this phone up for the server's push */
async function link(yes){if(!(window.LEDGER&&LEDGER.push&&LEDGER.vapid&&navigator.serviceWorker&&window.PushManager))return;try{const r=await navigator.serviceWorker.ready;let s=await r.pushManager.getSubscription();
  if(!yes){set('push',false);if(s)await s.unsubscribe();return;}
  if(!s){const b=atob(LEDGER.vapid.replace(/-/g,'+').replace(/_/g,'/'));s=await r.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:Uint8Array.from(b,c=>c.charCodeAt(0))});}set('push',!!s);}catch(e){set('push',false);}}
/* ---- the timer ---- */
const left=()=>ring||!end?0:Math.max(0,Math.ceil((end-Date.now())/1000));
function start(sec){arm();quiet();ring=false;total=sec;end=Date.now()+sec*1000;if(locked()){const a=track();a.volume=1;place(sec);const p=a.play();if(p&&p.catch)p.catch(()=>{});info(sec);}clearInterval(iv);iv=setInterval(tick,250);push(sec);awake();draw();}
function add(s){if(ring){if(s<=0){stop();return;}start(s);return;}if(!end)return;end=Math.max(Date.now()+1000,end+s*1000);total=Math.max(1,total+s);const l=left();if(locked()&&el)place(l);info(l);push(l);draw();}
function quiet(){clearInterval(ringIv);ringIv=null;if(el){try{el.pause();}catch(e){}}try{navigator.vibrate&&navigator.vibrate(0);}catch(e){}}
function stop(){const was=end&&!ring;clearInterval(iv);quiet();end=0;ring=false;if(was)pushOff();clear();try{if(navigator.mediaSession)navigator.mediaSession.metadata=null;}catch(e){}draw();}
function tick(){if(ring||!end)return;if(Date.now()>=end){clearInterval(iv);ring=true;const late=Date.now()-end;end=0;buzz();const own=locked()&&el&&!el.paused&&el.currentTime>=LEAD-1;if(!own||late>TAIL*1000)beep();ringIv=setInterval(()=>{buzz();if(!(locked()&&el&&!el.paused&&!el.ended))beep();},1400);note();draw();return;}draw();}
const clock=s=>Math.floor(s/60)+':'+String(s%60).padStart(2,'0');
function draw(){const b=document.getElementById('restBar');if(!b)return;const on=!!end||ring;b.classList.toggle('on',on);b.classList.toggle('ringing',ring);if(!on)return;const t=b.querySelector('.t');if(t)t.textContent=clock(left());b.querySelector('.lbl').textContent=ring?'Rest is over':'Rest';}
/* ---- keep the screen on while training ---- */
async function awake(){wakeOn=true;clearTimeout(idle);idle=setTimeout(sleep,40*60000);if(!get('stay-on',true)||wake||!navigator.wakeLock||document.visibilityState!=='visible')return;try{const w=await navigator.wakeLock.request('screen');if(!wakeOn){w.release().catch(()=>{});return;}wake=w;w.addEventListener('release',()=>{if(wake===w)wake=null;});}catch(e){}}
function sleep(){wakeOn=false;clearTimeout(idle);if(wake){const w=wake;wake=null;try{w.release();}catch(e){}}}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'){if(wakeOn)awake();clear();if(end)tick();}});
function boot(){if(document.getElementById('restBar'))return;const d=document.createElement('div');d.className='timer';d.id='restBar';d.innerHTML='<div class="trow"><div><div class="lbl">Rest</div><div class="t">0:00</div></div><div class="tb"><button type="button" data-r="-15">−15</button><button type="button" data-r="15">+15</button><button type="button" data-r="x">Done</button></div></div>';d.onclick=e=>{const b=e.target.closest('[data-r]');if(!b)return;b.dataset.r==='x'?stop():add(+b.dataset.r);};document.body.appendChild(d);}
/* ---- settings card ---- */
function card(){const sup=!!navigator.wakeLock,nf='Notification' in window;return `<div class="card"><h3>Rest alert</h3>
  <label class="sw"><span><b>Keep the screen on while I train</b><small>${sup?'Music keeps playing. The alert rings at the end of each rest.':'This browser does not allow it. On an iPhone it needs iOS 18.4 or later.'}</small></span><input type="checkbox" data-s="stay-on" ${get('stay-on',true)?'checked':''} ${sup?'':'disabled'}></label>
  <label class="sw"><span><b>Ring with the screen locked</b><small>For when you lock the phone between sets. Your music pauses during each rest.</small></span><input type="checkbox" data-s="ring-locked" ${locked()?'checked':''}></label>
  ${nf?`<label class="sw"><span><b>Show a notification too</b><small>Shows the alert over other apps.</small></span><input type="checkbox" data-s="notify" ${Notification.permission==='granted'&&get('notify',false)?'checked':''}></label>`:''}
  <button type="button" class="b2" data-test="1">Try it: 10 seconds</button><p class="note" id="restMsg"></p></div>`;}
async function wire(host){host.querySelectorAll('[data-s]').forEach(i=>i.onchange=async()=>{const k=i.dataset.s;if(k==='notify'&&i.checked){let p='denied';try{p=await Notification.requestPermission();}catch(e){}if(p!=='granted'){i.checked=false;const m=host.querySelector('#restMsg');if(m)m.textContent='Notifications are blocked for this app in your phone settings.';}}set(k,i.checked);if(k==='notify')await link(i.checked);if(k==='stay-on'&&!i.checked)sleep();});
  const t=host.querySelector('[data-test]');if(t)t.onclick=()=>{start(10);const m=host.querySelector('#restMsg');if(m)m.textContent=locked()?'Lock the phone now. It should ring in 10 seconds.':'Rings in 10 seconds with the screen on.';};}
return {start,add,stop,left,ringing:()=>ring,awake,sleep,boot,card,wire,get,set,wav,_el:()=>el,LEAD,RATE,total:()=>total};
})();
