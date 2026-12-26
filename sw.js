/* Keeps the app on the phone so it opens with no signal. Only this app's own files are kept:
   the database, sign-in, AI and photos never pass through here. */
const V='ledger-6',CORE=['index.html','ruby-ledger.html','app/config.js','app/core.js','app/foods.js','app/ui.js','app/rest.js','app/video.js','app/account.js','app/plans.js','app/oneoff.js','app/food.js','app/ledger.css','app/archivo.woff2','app/iron.webmanifest','app/ruby.webmanifest','app/icon-192.png','app/ruby-192.png','app/iron-tab-32.png','app/iron-tab-48.png','app/ruby-tab-32.png','app/ruby-tab-48.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(CORE.map(u=>new Request(u,{cache:'reload'})))).then(()=>self.skipWaiting()));});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith('ledger-')&&n!==V).map(n=>caches.delete(n)))).then(()=>self.clients.claim()));});
self.addEventListener('fetch',e=>{const q=e.request,u=new URL(q.url),base=new URL('./',self.location).pathname;
  if(q.method!=='GET'||u.origin!==self.location.origin||!u.pathname.startsWith(base))return;
  let path=u.pathname.slice(base.length)||'index.html';if(!CORE.includes(path)&&!path.startsWith('fc/'))return;const key=new URL(path,self.location).href;
  if(path.startsWith('fc/')){e.respondWith(caches.open(V).then(c=>c.match(key).then(h=>h||fetch(q).then(r=>{if(r.ok)c.put(key,r.clone());return r;}))));return;}
  /* newest first, and the kept copy when there is no signal or it takes more than 3 seconds */
  e.respondWith((async()=>{const c=await caches.open(V),kept=await c.match(key),net=fetch(q,{cache:'no-cache'}).then(r=>{if(r.ok)c.put(key,r.clone());return r;});
    if(!kept)return net;net.catch(()=>{});return Promise.race([net.then(r=>r.ok?r:kept).catch(()=>kept),new Promise(r=>setTimeout(()=>r(kept),3000))]);})());});
self.addEventListener('push',e=>{e.waitUntil(self.registration.showNotification('Rest is over',{body:'Time for your next set',tag:'rest',renotify:true,requireInteraction:true,vibrate:[500,180,500],icon:'app/icon-192.png'}));});
self.addEventListener('notificationclick',e=>{e.notification.close();const to=(e.notification.data&&e.notification.data.url)||'./index.html';
  e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(l=>{const w=l.find(c=>c.url.startsWith(new URL('./',self.location).href));return w?w.focus():self.clients.openWindow(new URL(to,self.location).origin===self.location.origin?to:'./index.html');}));});
