// Service worker único (alcance: raíz del repositorio). GENERADO por tools/mk_sw.py (no editar a mano).
//  - V: archivos base; instalación ATÓMICA (si falla una descarga no se instala y se conserva la versión anterior).
//  - DATA: recursos pesados (cards, models, tiles, units, board.jpg) en caché persistente: no se borra al actualizar;
//    solo se eliminan los que ya no figuran en app/files.json. Los descarga y verifica app/offline.js.
const V='wotr-v25',DATA='wotr-data',B=new URL('./',self.location).href;
const BASE=["", "index.html", "app/", "app/index.html", "app/files.json", "app/app.js", "app/gl3d.js", "app/icon-192.png", "app/icon-512.png", "app/manifest.webmanifest", "app/offline.js", "app/regmask.png", "app/rulebook.js", "app/rulesb.js", "app/rulesbook.json", "app/src/ai.js", "app/src/ai_policy.js", "app/src/ai_weights.js", "app/src/ai_weights_lv.js", "app/src/ai_weights_wome.js", "app/src/altcards.js", "app/src/altcombat.js", "app/src/cards.js", "app/src/cardtext.js", "app/src/characters.js", "app/src/combatcards.js", "app/src/data.js", "app/src/engine1.js", "app/src/engine2.js", "app/src/engine3.js", "app/src/engine4.js", "app/src/game.js", "app/src/gollum.js", "app/src/hook.js", "app/src/kome.js", "app/src/learn.js", "app/src/lome.js", "app/src/lome_events.js", "app/src/lords.js", "app/src/net.js", "app/src/policy.js", "app/src/rivendell.js", "app/src/sieges.js", "app/src/toicards.js", "app/src/wome.js", "app/src/wome_act.js", "app/src/wome_ctb.js", "app/src/wome_data.js", "app/src/wome_dual.js", "app/src/wome_fx.js", "app/style.css", "app/sw.js", "app/tokens/corr.jpg", "app/tokens/eye_narya.jpg", "app/tokens/eye_nenya.jpg", "app/tokens/eye_vilya.jpg", "app/tokens/pol_D_act.jpg", "app/tokens/pol_D_pas.jpg", "app/tokens/pol_E_act.jpg", "app/tokens/pol_E_pas.jpg", "app/tokens/pol_G_act.jpg", "app/tokens/pol_G_pas.jpg", "app/tokens/pol_H_act.jpg", "app/tokens/pol_H_pas.jpg", "app/tokens/pol_I_act.jpg", "app/tokens/pol_I_pas.jpg", "app/tokens/pol_N_act.jpg", "app/tokens/pol_N_pas.jpg", "app/tokens/pol_R_act.jpg", "app/tokens/pol_R_pas.jpg", "app/tokens/pol_S_act.jpg", "app/tokens/pol_S_pas.jpg", "app/tokens/prog_hid.jpg", "app/tokens/prog_rev.jpg", "app/tokens/ring_narya.jpg", "app/tokens/ring_nenya.jpg", "app/tokens/ring_vilya.jpg"];
const ASSET=/\/app\/(cards|models|tiles|units)\/|\/app\/board\.jpg$/;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function getOk(u){let last;for(let i=0;i<4;i++){try{const r=await fetch(u,{cache:'reload'});if(r.ok)return r;last=new Error(u+' '+r.status)}catch(e){last=e}await sleep(400*(i+1))}throw last}
self.addEventListener('install',e=>{e.waitUntil((async()=>{const c=await caches.open(V);const q=BASE.map(f=>B+f);
  const w=async()=>{while(q.length){const u=q.shift();await c.put(u,await getOk(u))}};
  await Promise.all([w(),w(),w(),w()]);
  await self.skipWaiting()})())});
async function prune(){try{const r=await (await caches.open(V)).match(B+'app/files.json');if(!r)return;const ok=new Set((await r.json()).map(f=>B+'app/'+f));const d=await caches.open(DATA);
  for(const q of await d.keys())if(!ok.has(q.url))await d.delete(q)}catch(_){}}
self.addEventListener('activate',e=>{e.waitUntil((async()=>{
  for(const k of await caches.keys())if(k!==V&&k!==DATA)await caches.delete(k);
  await prune();await self.clients.claim()})())});
self.addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET')return;const u=new URL(r.url);if(u.origin!==location.origin||!r.url.startsWith(B))return;
  e.respondWith((async()=>{const hit=await caches.match(r,{ignoreSearch:true});if(hit)return hit;
    try{const res=await fetch(r);if(res.status===200){const into=ASSET.test(u.pathname)?DATA:V;const cp=res.clone();caches.open(into).then(c=>c.put(r,cp)).catch(()=>{})}return res}
    catch(_){if(r.mode==='navigate'){for(const f of ['app/','app/index.html','index.html']){const h=await caches.match(B+f);if(h)return h}}
      return new Response('',{status:504,statusText:'Sin conexion'})}})())});
