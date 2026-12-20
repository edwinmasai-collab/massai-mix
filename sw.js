// MASSAI MIX - service worker (offline + safe updates). Edwin Brown Massai, Copyright (c) 2026.
// Data (faili, picha, mipangilio) ziko kwenye IndexedDB - service worker hii haizigusi kamwe.
const BASE_VER="2.8.1";const BASE="massai-mix-base-"+BASE_VER;const META="massai-mix-meta";
const SHELL=["./","./index.html","./version.json","./manifest.webmanifest","./sw.js","./js/core.js","./js/engine.js","./js/skins.js","./js/skins2.js","./js/groove.js","./js/video.js","./js/subs.js","./js/ui.js","./assets/icon-192.png","./assets/icon-512.png","./assets/icon-64.png","./assets/fonts/anton.woff2","./assets/fonts/orbitron-latin-700-normal.woff2","./assets/fonts/orbitron-latin-900-normal.woff2","./assets/fonts/rajdhani-latin-500-normal.woff2","./assets/fonts/rajdhani-latin-700-normal.woff2","./assets/intro.mp4"];
const verN=v=>String(v||0).split(".").map(Number).reduce((a,x,i)=>a+(x||0)*Math.pow(1000,3-i),0);
const abs=p=>new URL(p,self.registration.scope).href;
async function getMeta(k){const c=await caches.open(META);const r=await c.match(abs("__"+k+"__"));return r?r.text():null}
async function setMeta(k,v){const c=await caches.open(META);if(v==null)return c.delete(abs("__"+k+"__"));return c.put(abs("__"+k+"__"),new Response(String(v)))}
async function current(){return (await getMeta("current"))||BASE}
self.addEventListener("install",e=>{e.waitUntil(caches.open(BASE).then(c=>c.addAll(SHELL.map(u=>new Request(u,{cache:"reload"})))).catch(()=>{}));self.skipWaiting()});
self.addEventListener("activate",e=>{e.waitUntil((async()=>{
 // a newer program installed by hand replaces older downloaded updates
 const cv=await getMeta("curver");if(!cv||verN(cv)<=verN(BASE_VER)){await setMeta("current",null);await setMeta("curver",null)}
 const keep=[BASE,META,await getMeta("current"),await getMeta("prev")].filter(Boolean);
 for(const k of await caches.keys())if(k.startsWith("massai-mix")&&!keep.includes(k))await caches.delete(k);await self.clients.claim()})())});
async function lookup(req){for(const n of [await current(),BASE]){const c=await caches.open(n);const r=await c.match(req,{ignoreSearch:true});if(r)return r}return null}
self.addEventListener("fetch",e=>{const u=new URL(e.request.url);if(u.origin!==location.origin||e.request.method!=="GET")return;
 e.respondWith((async()=>{const r=await lookup(e.request);if(r)return r;const n=await fetch(e.request);
  if(n.ok&&!u.pathname.endsWith(".mp4")&&!u.pathname.includes("/demos/")&&(await current())===BASE){const c=n.clone();caches.open(BASE).then(x=>x.put(e.request,c))}return n})())});
self.addEventListener("message",e=>{const m=e.data||{},port=e.ports[0];const say=x=>{try{port&&port.postMessage(x)}catch(_){}}
 if(m.type==="update")e.waitUntil((async()=>{const name="massai-mix-u"+m.ver+"-"+Date.now();const nc=await caches.open(name);
  try{const files=m.files||[];let i=0;
   for(const f of files){i++;say({t:"p",f:f.p,i,n:files.length});let resp=null;
    if(m.local&&m.local[f.p]&&m.local[f.p]===f.h){const old=await lookup(abs(f.p));if(old)resp=old.clone();          // unchanged: reuse the copy we already have
     else{try{const r=await fetch(abs(f.p),{cache:"no-store"});if(r.ok&&r.status===200)resp=r}catch(_){}}}             // ...or the copy inside the program itself (PC/EXE)
    for(let k=0;!resp&&k<4;k++){try{const r=await fetch(m.base+f.p+"?v="+encodeURIComponent(m.ver)+(k?"&r="+k:""),{cache:"no-store",mode:"cors"});if(r.ok)resp=r;else if(k===3)throw new Error(f.p+" ("+r.status+")")}catch(err){if(k===3)throw new Error(f.p+" - "+(err.message||err));await new Promise(z=>setTimeout(z,1500*(k+1)))}}
    const body=await resp.blob();if(f.s&&body.size!==f.s)throw new Error(f.p+": size");
    const hd=new Headers({"Content-Type":resp.headers.get("Content-Type")||""});await nc.put(abs(f.p),new Response(body,{headers:hd}));
    if(f.p==="index.html")await nc.put(abs("./"),new Response(body,{headers:hd}))}
   const prev=await current();await setMeta("prev",prev);await setMeta("prevver",await getMeta("curver")||BASE_VER);await setMeta("current",name);await setMeta("curver",m.ver);
   for(const k of await caches.keys())if(k.startsWith("massai-mix-u")&&k!==name&&k!==prev)await caches.delete(k);say({t:"ok"})}
  catch(err){await caches.delete(name);say({t:"err",e:String(err&&err.message||err)})}})());
 if(m.type==="rollback")e.waitUntil((async()=>{const p=await getMeta("prev");if(!p||!(await caches.has(p)))return say({t:"no"});const c=await current();
  await setMeta("current",p===BASE?null:p);await setMeta("curver",p===BASE?null:await getMeta("prevver"));await setMeta("prev",c);say({t:"ok"})})());});
