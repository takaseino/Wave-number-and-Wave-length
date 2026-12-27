'use strict';
const ROOT = new URL('./', self.registration.scope).href;
const PREFIX = 'wavenumber-pwa-' + ROOT + '-';
const CACHE = PREFIX + 'v3';
const INDEX = new URL('index.html', ROOT).href;
const ASSETS = [ROOT, INDEX, ...['manifest.webmanifest','icon-192.png','icon-512.png','apple-touch-icon.png'].map(path=>new URL(path,ROOT).href)];
self.addEventListener('install', event=>{
  event.waitUntil((async()=>{
    const cache=await caches.open(CACHE);
    const responses=await Promise.all(ASSETS.map(async url=>{
      const response=await fetch(url,{cache:'reload',credentials:'same-origin'});
      if(!response.ok||response.redirected||!response.url.startsWith(ROOT))throw new Error('Asset unavailable');
      if((url===ROOT||url===INDEX)&&!(await response.clone().text()).includes('id="reverse-title"'))throw new Error('App page unavailable');
      return [url,response];
    }));
    await Promise.all(responses.map(([url,response])=>cache.put(url,response)));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    await Promise.all((await caches.keys()).filter(key=>key.startsWith(PREFIX)&&key!==CACHE).map(key=>caches.delete(key)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch',event=>{
  if(event.request.method!=='GET')return;
  const url=new URL(event.request.url);
  if(url.origin!==self.location.origin)return;
  const path=url.origin+url.pathname;
  if(event.request.mode==='navigate'&&(path===ROOT||path===INDEX)){
    event.respondWith((async()=>{
      const cache=await caches.open(CACHE);
      try{
        const response=await fetch(event.request);
        if(response.ok&&!response.redirected&&(await response.clone().text()).includes('id="reverse-title"')){
          await cache.put(path,response.clone());return response;
        }
        return (await cache.match(path))||response;
      }catch{return (await cache.match(path))||(await cache.match(ROOT))||Response.error();}
    })());
  }else if(ASSETS.includes(path)){
    event.respondWith((async()=> (await caches.open(CACHE)).match(path).then(hit=>hit||fetch(event.request)))());
  }
});
