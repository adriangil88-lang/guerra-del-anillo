// Informe de cobertura V8 a nivel de bloque: node tools/coverage.mjs <dir>  → líneas del motor con bloques jamás ejecutados
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const dir = process.argv[2] || '/tmp/cov'; const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../src');
const files = {}; // file → Uint8Array contador por carácter (0=nunca, 1=ejecutado)
for (const f of fs.readdirSync(dir)) { const j = JSON.parse(fs.readFileSync(path.join(dir, f))); for (const r of j.result) {
  if (!r.url.startsWith('file://' + SRC)) continue; const p = r.url.slice(7); const src = fs.readFileSync(p, 'utf8');
  const cur = (files[p] ||= { src, hit: new Uint8Array(src.length), seen: new Uint8Array(src.length) });
  const h = new Uint8Array(src.length).fill(0); const seen = new Uint8Array(src.length);
  for (const fn of r.functions) for (const b of fn.ranges) { for (let i = b.startOffset; i < Math.min(b.endOffset, src.length); i++) { h[i] = b.count > 0 ? 1 : 0; } }
  for (let i = 0; i < src.length; i++) if (h[i]) cur.hit[i] = 1; } }
const out = []; let tot = 0, miss = 0;
for (const [p, o] of Object.entries(files)) { const lines = o.src.split('\n'); let off = 0; const nm = [];
  lines.forEach((ln, k) => { const s = off, e = off + ln.length; off = e + 1; if (!ln.trim() || /^\s*(\/\/|\}|import|export \{)/.test(ln)) return; tot++;
    let n = 0; for (let i = s; i < e; i++) if (!o.hit[i] && ln[i - s].trim()) n++; if (n > 0) { miss++; nm.push([k + 1, n, ln.trim().slice(0, 150)]); } });
  out.push([path.basename(p), nm]); }
console.log(`Líneas con código no ejecutado: ${miss}/${tot}`);
for (const [f, nm] of out) { console.log(`\n== ${f}: ${nm.length} líneas con partes no ejecutadas`); if (process.env.V) for (const [k, n, t] of nm) console.log(`  ${k}: (${n}) ${t}`); }
