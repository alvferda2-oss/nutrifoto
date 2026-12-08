const CACHE = 'nutrifoto-pwa-v33';
const SHELL = ['./','./index.html','./manifest.webmanifest','./icon-192.png','./icon-512.png'];

function openShareDB(){
  return new Promise((resolve,reject)=>{
    const req=indexedDB.open('nutrifoto-share-inbox',1);
    req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains('shared'))req.result.createObjectStore('shared')};
    req.onsuccess=()=>resolve(req.result);
    req.onerror=()=>reject(req.error);
  });
}
async function storeSharedImage(file){
  const db=await openShareDB();
  await new Promise((resolve,reject)=>{
    const tx=db.transaction('shared','readwrite');
    tx.objectStore('shared').put({blob:file,name:file.name||'huawei-entrenamiento.jpg',type:file.type||'image/jpeg',savedAt:Date.now()},'latest');
    tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);
  });
  db.close();
}

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const req=event.request, url=new URL(req.url);
  if(url.origin!==self.location.origin)return;
  if(req.method==='POST' && url.pathname.endsWith('/share-target/')){
    event.respondWith((async()=>{
      try{
        const form=await req.formData();
        const file=form.get('shared_image');
        if(file && typeof file==='object' && file.size>0) await storeSharedImage(file);
        return Response.redirect(new URL('./?shared=1',self.registration.scope).href,303);
      }catch(err){
        return Response.redirect(new URL('./?share_error=1',self.registration.scope).href,303);
      }
    })());
    return;
  }
  if(req.method!=='GET')return;
  const isPage=req.mode==='navigate'||url.pathname.endsWith('/index.html')||url.pathname.endsWith('/nutrifoto/');
  if(isPage){
    event.respondWith(fetch(req,{cache:'no-store'}).then(resp=>{
      if(resp&&resp.ok){const copy=resp.clone();caches.open(CACHE).then(c=>c.put(req,copy));}
      return resp;
    }).catch(()=>caches.match(req).then(cached=>cached||caches.match('./index.html'))));
    return;
  }
  event.respondWith(caches.match(req).then(cached=>cached||fetch(req).then(resp=>{
    if(resp&&resp.ok){const copy=resp.clone();caches.open(CACHE).then(c=>c.put(req,copy));}
    return resp;
  }).catch(()=>caches.match('./index.html'))));
});
