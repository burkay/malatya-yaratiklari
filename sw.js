/* Service worker: lets the game start without a connection once it has been
   opened online (and makes it installable).

   Nothing in this file changes between releases. It learns what the game
   consists of by reading index.html: every local script, stylesheet and icon
   the page refers to (their ?v= included) is kept; files of an older release
   are dropped the first time a newer page is fetched.

   · the page itself: network first and past the HTTP cache, so a new release
     shows as soon as you are online; the kept copy is used when you are not,
     when the server answers with an error, or when it takes over 4 s
   · everything else of this origin: the kept copy first, else the network

   index.html does not register it on file:// or (without ?sw) on localhost. */
const CACHE="malatya-yaratiklari";
const abs=u=>new URL(u, self.registration.scope).href;

// local files a page refers to (src="…" / href="…"), as absolute URLs
function assetsOf(html){
  const out=new Set([abs("./"), abs("index.html")]), re=/(?:src|href)="([^"#]+)"/g;
  let m;
  while((m=re.exec(html))){ if(!/^([a-z]+:|\/\/)/i.test(m[1])) out.add(abs(m[1])); }
  return out;
}
// make the cache hold exactly what this page needs
async function sync(page){
  const want=assetsOf(await page.text()), cache=await caches.open(CACHE);
  await Promise.all([...want].map(async u=>{
    if(u===abs("./") || u===abs("index.html") || await cache.match(u)) return;
    try{ const r=await fetch(u,{cache:"no-cache"}); if(r.ok) await cache.put(u,r); }catch(e){}
  }));
  for(const req of await cache.keys()) if(!want.has(req.url)) await cache.delete(req);
}
async function keepPage(resp){
  const cache=await caches.open(CACHE);
  await cache.put(abs("index.html"), resp.clone());
  await sync(resp);
}

self.addEventListener("install", e=>{
  e.waitUntil((async ()=>{
    const r=await fetch(abs("index.html"),{cache:"no-cache"});
    if(r.ok) await keepPage(r);
    await self.skipWaiting();
  })());
});
self.addEventListener("activate", e=>e.waitUntil(self.clients.claim()));

self.addEventListener("fetch", e=>{
  const req=e.request, url=new URL(req.url);
  if(req.method!=="GET" || url.origin!==self.location.origin) return;
  if(req.mode==="navigate"){
    const net=fetch(req,{cache:"no-cache"});           // no-cache: ask the server, not the 10-minute HTTP cache
    e.waitUntil(net.then(r=>r.ok ? keepPage(r.clone()) : null).catch(()=>{}));
    e.respondWith((async ()=>{
      const kept=await caches.match(abs("index.html"));
      if(!kept) return net;                            // first visit: there is nothing to fall back on
      const r=await Promise.race([net.catch(()=>null), new Promise(res=>setTimeout(()=>res(null),4000))]);
      return r && r.ok ? r : kept;
    })());
    return;
  }
  e.respondWith((async ()=>{
    const hit=await caches.match(req);
    if(hit) return hit;
    const r=await fetch(req);
    if(r.ok && url.href.startsWith(self.registration.scope)){ const c=await caches.open(CACHE); c.put(req, r.clone()); }
    return r;
  })());
});
