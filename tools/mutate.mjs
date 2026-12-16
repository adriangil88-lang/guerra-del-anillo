// Mutación automática del motor: cambia UN operador/constante por mutante y exige que algún test/oráculo falle.
// Los mutantes que sobreviven = reglas que ningún oráculo vigila. Uso: node tools/mutate.mjs <fichero.js> <nMutantes> [semilla] [desde]
import fs from 'fs'; import path from 'path'; import { execFileSync, spawn } from 'child_process'; import { fileURLToPath } from 'url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const [file, NM = '40', SEED = '1', FROM = '0'] = process.argv.slice(2); const NMUT = +NM; const WORK = `/tmp/mut_${file.replace(/\W/g, '_')}`;
const src = fs.readFileSync(path.join(ROOT, 'src', file), 'utf8');
const OPS = [[/ >= /g, ' > '], [/ <= /g, ' < '], [/ > /g, ' >= '], [/ < /g, ' <= '], [/ === /g, ' !== '], [/ && /g, ' || '], [/ \+ 1\b/g, ' + 0'], [/ - 1\b/g, ' - 0'], [/\+\+/g, '--'], [/\bMath\.max\(/g, 'Math.min(']];
// candidatos: ocurrencias fuera de comentarios de línea y cadenas triviales
const cands = []; const lines = src.split('\n'); let off = 0;
lines.forEach((ln, i) => { const code = ln.replace(/\/\/.*$/, ''); if (/^\s*(import|export \{)/.test(ln) || /console\.|label:|text:|name:/.test(code)) { off += ln.length + 1; return; }
  for (const [re, rep] of OPS) { re.lastIndex = 0; let m; while ((m = re.exec(code))) cands.push({ line: i + 1, at: off + m.index, len: m[0].length, rep: typeof rep === 'string' ? rep : rep(m), from: m[0] }); }
  off += ln.length + 1; });
let x = (+SEED * 2654435761) >>> 0; const rnd = () => { x = (x + 0x9E3779B9) >>> 0; let t = x; t = Math.imul(t ^ (t >>> 16), 0x85ebca6b); t = Math.imul(t ^ (t >>> 13), 0xc2b2ae35); return ((t ^ (t >>> 16)) >>> 0) / 4294967296; };
for (let i = cands.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [cands[i], cands[j]] = [cands[j], cands[i]]; }
const pick = cands.slice(+FROM, +FROM + NMUT);
fs.rmSync(WORK, { recursive: true, force: true }); fs.mkdirSync(WORK, { recursive: true });
for (const d of ['src', 'tools', 'data']) fs.cpSync(path.join(ROOT, d), path.join(WORK, d), { recursive: true });
const BAT = [['tools/siegetest.mjs'], ['tools/oracle11.mjs', '4', '1200'], ['tools/cardtest.mjs'], ['tools/rulebooktest.mjs'], ['tools/enginetest.mjs'], ['tools/combattest.mjs'], ['tools/hunttest.mjs'], ['tools/fuzzhuman.mjs', '4', '3'], ['tools/oracle5.mjs', '3', '5'], ['tools/oracle3.mjs', '3', '5'], ['tools/oracle4.mjs', '3', '5'], ['tools/oracle2.mjs', '3', '5'], ['tools/oracle.mjs', '3', '5'], ['tools/oracle6.mjs', '2', '5'], ['tools/oracle7.mjs', '1', '5'], ['tools/oracle8.mjs', '2', '5'], ['tools/oracle9.mjs', '2', '5'], ['tools/oracle10.mjs', '2', '5']];
const run = (a) => { try { const out = execFileSync('node', a, { cwd: WORK, timeout: 90000, stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1 << 26 }).toString(); if (/FALLA|ERROR|✗|VIOLACIONES [1-9]/.test(out) && !/SIN VIOLACIONES/.test(out.split('\n').filter((l) => /✗/.test(l)).length ? '' : 'SIN VIOLACIONES')) return 'detectado'; if (/ ([1-9]\d*) fallos/.test(out)) return 'detectado'; return null; } catch (e) { return 'crash/timeout'; } };
let kill = 0; const surv = [];
for (const c of pick) { const mut = src.slice(0, c.at) + c.rep + src.slice(c.at + c.len); fs.writeFileSync(path.join(WORK, 'src', file), mut); let by = null;
  for (const b of BAT) { const r = run(b); if (r) { by = path.basename(b[0]) + ':' + r; break; } }
  if (by) { kill++; console.log(`✔ L${c.line} "${c.from.trim()}"→"${c.rep.trim()}"  ← ${by}`); } else { surv.push(c); console.log(`✘ SOBREVIVE L${c.line} "${c.from.trim()}"→"${c.rep.trim()}": ${lines[c.line - 1].trim().slice(0, 140)}`); } }
console.log(`\n${file}: ${kill}/${pick.length} mutantes detectados (${Math.round(100 * kill / pick.length)}%)`);
