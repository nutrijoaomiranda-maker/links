/* Sempre busca a versão nova; usa a guardada só quando está sem internet */
const C='ilha-v1';
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin)return;
  const fixo=/\/(lib|fonts)\//.test(u.pathname);
  e.respondWith((async()=>{const c=await caches.open(C);if(fixo){const g=await c.match(e.request);if(g)return g}
    try{const r=await fetch(e.request.mode==='navigate'?e.request:new Request(e.request,{cache:'no-cache'}));if(r.ok&&r.status===200)c.put(e.request,r.clone());return r}catch(x){const g=await c.match(e.request,{ignoreSearch:true});if(g)return g;throw x}})())});
