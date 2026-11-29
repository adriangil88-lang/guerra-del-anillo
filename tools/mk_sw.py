#!/usr/bin/env python3
"""Genera app/files.json y sw.js (modo sin conexión robusto). USAR SIEMPRE ESTE SCRIPT tras cada build.

  python3 tools/mk_sw.py          # sube V (wotr-vN -> N+1)
  python3 tools/mk_sw.py --keep   # regenera sin cambiar V

- app/files.json: TODOS los archivos de app/ (antes faltaban 75 modelos 3D).
- sw.js: base de la app (html/js/css/json) con instalación ATÓMICA: si falla una descarga no se instala y se
  conserva la versión anterior. Los recursos pesados (cards, models, tiles, units, board.jpg) van a la caché
  persistente `wotr-data`, que no se borra al actualizar; los descarga y verifica app/offline.js."""
import os, re, sys, json
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); os.chdir(root)
files = sorted(os.path.relpath(os.path.join(d, f), 'app').replace(os.sep, '/') for d, _, fs in os.walk('app') for f in fs if f != 'files.json')
json.dump(files, open('app/files.json', 'w'), ensure_ascii=False, separators=(',', ':'))
ASSET = ('cards', 'models', 'tiles', 'units')
core = [f for f in files if f.split('/')[0] not in ASSET and f != 'board.jpg']
old = open('sw.js', encoding='utf-8').read() if os.path.exists('sw.js') else ''
m = re.search(r"const V\s*=\s*'([^']*?)(\d+)'", old)
prefix, num = (m.group(1), m.group(2)) if m else ('wotr-v', '0')
V = prefix + (num if '--keep' in sys.argv else str(int(num) + 1))
base = ['', 'index.html', 'app/', 'app/index.html', 'app/files.json'] + ['app/' + f for f in core if f != 'index.html']
TEMPLATE = r'''// Service worker único (alcance: raíz del repositorio). GENERADO por tools/mk_sw.py (no editar a mano).
//  - V: archivos base; instalación ATÓMICA (si falla una descarga no se instala y se conserva la versión anterior).
//  - DATA: recursos pesados (cards, models, tiles, units, board.jpg) en caché persistente: no se borra al actualizar;
//    solo se eliminan los que ya no figuran en app/files.json. Los descarga y verifica app/offline.js.
const V='@V@',DATA='wotr-data',B=new URL('./',self.location).href;
const BASE=@BASE@;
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
'''
open('sw.js', 'w', encoding='utf-8').write(TEMPLATE.replace('@V@', V).replace('@BASE@', json.dumps(base)))
print('sw.js %s: %d archivos base, files.json %d archivos' % (V, len(base), len(files)))
