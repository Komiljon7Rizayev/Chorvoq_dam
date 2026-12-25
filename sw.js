/* Gives the page app/* the files of one item of the UzSpace portal, with the token of the person who signed in. No data is stored in this repository. */
const PORTAL="https://gis.uzspace.uz/uzspace",ITEM="543a53ad872342af949dd681941f3330",BASE=PORTAL+"/sharing/rest/content/items/"+ITEM+"/resources/app/",ROOT=new URL("app/",self.registration.scope).href,C="files";
const TY={html:"text/html; charset=utf-8",js:"text/javascript; charset=utf-8",json:"application/json",geojson:"application/json",bin:"application/octet-stream",png:"image/png",jpg:"image/jpeg",webp:"image/webp"},TXT=/\.(bin|js|html|geojson)$/;
let S=null,LIST=null,how=0;
const db=()=>new Promise((ok,no)=>{const r=indexedDB.open("kirish",1);r.onupgradeneeded=()=>r.result.createObjectStore("s");r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error);});
const put=async v=>{const d=await db();await new Promise(ok=>{const t=d.transaction("s","readwrite");v?t.objectStore("s").put(v,"s"):t.objectStore("s").clear();t.oncomplete=ok;t.onerror=ok;});d.close();S=v;};
const get=async()=>{ if(!S){const d=await db();S=await new Promise(ok=>{const r=d.transaction("s").objectStore("s").get("s");r.onsuccess=()=>ok(r.result||null);r.onerror=()=>ok(null);});d.close();} return S&&S.exp>Date.now()+3e4?S:null; };
const out=async()=>{ LIST=null; await put(null); await caches.delete(C); };
/* the token goes in a header; where that is refused, in the body of the request */
async function load(p,s){ const u=BASE+(TXT.test(p)?p+".txt":p).split("/").map(encodeURIComponent).join("/"); let r;
  for(let k=0;k<3;k++){ try{ r=how?await fetch(u,{method:"POST",body:new URLSearchParams({token:s.token}),credentials:"omit",cache:"no-store"}):await fetch(u,{headers:{"X-Esri-Authorization":"Bearer "+s.token},credentials:"omit",cache:"no-store"}); }catch(e){ r=null; }
    if(r&&r.ok){ const b=await r.arrayBuffer(); if(b.byteLength<600){ const t=new TextDecoder().decode(b); if(/^\s*\{\s*"error"\s*:/.test(t)){ const c=JSON.parse(t).error.code; if(c===498||c===499||c===401)throw Error("old"); if(c===403)throw Error("access"); throw Error("net"); } } return b; }
    if(!how&&(!r||r.status===401||r.status===403||r.status===498)){ how=1; k--; continue; } if(!r||!r.ok)how=0;
    if(r&&(r.status===498||r.status===499||r.status===401))throw Error("old"); if(r&&r.status===403)throw Error("access"); if(r&&r.status===404)throw Error("none"); await new Promise(ok=>setTimeout(ok,600*(k+1))); }
  throw Error("net"); }
const list=async s=>LIST||(LIST=JSON.parse(new TextDecoder().decode(await load("files.json",s))));
const answer=(b,p)=>new Response(b,{headers:{"Content-Type":TY[p.split(".").pop()]||"application/octet-stream","Cache-Control":"no-store"}});
async function file(p,nav){ const back=w=>nav?Response.redirect(self.registration.scope+"?why="+w,302):new Response("",{status:w==="none"?404:503}); const s=await get(); if(!s)return back("old");
  try{ if(nav)LIST=null; const L=await list(s),h=L[p]; if(!h)return back("none"); const c=await caches.open(C),k=self.registration.scope+"__/"+h,x=await c.match(k); if(x)return answer(await x.arrayBuffer(),p);      // known content: from this computer
    const b=await load(p,s); if(S)c.put(k,new Response(b)).catch(()=>{}); if(nav)c.keys().then(K=>{const ok=new Set(Object.values(L)); K.forEach(q=>{if(!ok.has(q.url.split("/__/")[1]))c.delete(q);});}); return answer(b,p); }
  catch(e){ if(e.message==="old"||e.message==="access")await out(); return back(e.message); } }
self.addEventListener("install",()=>self.skipWaiting()); self.addEventListener("activate",e=>e.waitUntil(self.clients.claim()));
self.addEventListener("message",e=>e.waitUntil((async()=>{ const m=e.data||{},say=v=>e.ports[0]&&e.ports[0].postMessage(v); if(!e.source||!e.source.url.startsWith(self.registration.scope))return;
  if(m.t==="out"){ await out(); say({ok:true}); } else { if(m.t==="in"){ await out(); await put({token:String(m.token),exp:+m.exp||Date.now()+288e5}); } const s=await get(); if(!s)return say({ok:false,why:"old"}); try{ LIST=null; await list(s); say({ok:true}); }catch(x){ if(x.message==="old"||x.message==="access")await out(); say({ok:false,why:x.message}); } } })()));
self.addEventListener("fetch",e=>{ const u=e.request.url.split(/[?#]/)[0]; if(!u.startsWith(ROOT)||e.request.method!=="GET")return; let p=decodeURIComponent(u.slice(ROOT.length))||"index.html"; e.respondWith(file(p,e.request.mode==="navigate")); });
