// Oráculo 7 (independiente, de otra familia): RAMIFICACIÓN EXHAUSTIVA + PUREZA + DETERMINISMO + GUARDAR/CARGAR.
// En estados muestreados de partidas reales: (a) legalActions no modifica el estado; (b) JSON clonar/restaurar es transparente;
// (c) aplicar la MISMA acción a dos clones da estados idénticos (determinismo); (d) TODA acción legal (no solo las que elige la IA)
// se aplica sin excepción y deja un estado consistente (no negativos/NaN, ≤10 unidades por región, mano, dados, Comunidad).
// Uso: node tools/oracle7.mjs <partidas> [semilla0]   (MODE=plain|altEvents|lome|wome, EVERY=n muestrear cada n acciones)
import { newMatch, legalActions, apply, actorOf } from '../src/game.js';
import { chooseAction, chooseAssign } from '../src/ai.js';
const N = +process.argv[2] || 6, S0 = +process.argv[3] || 1, EVERY = +process.env.EVERY || 25, MODE = process.env.MODE || 'plain';
const FPN = new Set(['E', 'D', 'N', 'R', 'G']); const sd = (n) => (FPN.has(n) ? 'FP' : 'SH');
const viol = new Map(); const V = (id, m) => { const e = viol.get(id) || { n: 0, ex: [] }; e.n++; if (e.ex.length < 4) e.ex.push(m); viol.set(id, e); };
const clone = (st) => JSON.parse(JSON.stringify(st));
const H = (st) => JSON.stringify(st);
let branches = 0, states = 0;
function check(st, tag) {
  for (const [r, m] of Object.entries(st.units)) { let tot = { FP: 0, SH: 0 }; for (const [n, q] of Object.entries(m)) { if (!(q.r >= 0 && q.e >= 0)) V('RAM-INV unidades negativas/NaN', `${tag} ${r} ${n}`); tot[sd(n)] += (q.r || 0) + (q.e || 0); } if (tot.FP > 10 || tot.SH > 10) { if (!st.battle && !st.pick) V('RAM-INV >10 unidades por bando', `${tag} ${r} ${JSON.stringify(tot)}`); } }
  for (const [n, q] of Object.entries(st.reserves)) if (!(q.r >= 0 && q.e >= 0 && (q.l || 0) >= 0 && (q.z || 0) >= 0)) V('RAM-INV reservas', `${tag} ${n}`);
  const f = st.fellowship; if (!(f.corruption >= 0) || !(f.progress >= 0)) V('RAM-INV Comunidad', `${tag} c${f.corruption} p${f.progress}`);
  for (const s of ['FP', 'SH']) { if (st.cards[s].hand.some((c) => !c || c.d === undefined || c.i === undefined)) V('RAM-INV mano con huecos', `${tag} ${s}`); if (st.dice[s].some((d) => !d || !d.f)) V('RAM-INV dado vacío', `${tag} ${s}`); }
  const dup = new Set(); for (const s of ['FP', 'SH']) for (const c of st.cards[s].hand) { const k = s + c.d + c.i; if (dup.has(k)) V('RAM-INV carta duplicada en mano', `${tag} ${k}`); dup.add(k); }
  if (st.huntBox.FP < 0 || st.huntBox.SH < 0) V('RAM-INV caja de caza negativa', tag);
}
for (let g = 0; g < N; g++) {
  const seed = S0 + g; let x = (seed * 7919 + 13) >>> 0;
  Math.random = () => { x = (x + 0x9E3779B9) >>> 0; let t = x; t = Math.imul(t ^ (t >>> 16), 0x85ebca6b); t = Math.imul(t ^ (t >>> 13), 0xc2b2ae35); return ((t ^ (t >>> 16)) >>> 0) / 4294967296; };
  const opt = { seed, humans: [] }; if (MODE === 'altEvents') opt.altEvents = true; if (MODE === 'lome') opt.lome = true; if (MODE === 'wome') opt.wome = true;
  const st = newMatch(opt); const lvl = ['easy', 'medium', 'hard'][g % 3]; let n = 0;
  while (!st.winner && n++ < 2500) {
    const who = actorOf(st); let a, la = null;
    if (st.phase === 'assign') a = { t: 'assign', n: chooseAssign(st, lvl) };
    else { const h0 = H(st); la = legalActions(st, who); if (H(st) !== h0) { V('PUR-1 legalActions modifica el estado', `g${g} #${n} ${who}`); } if (!la.length) { if (st.phase === 'community') a = { t: 'endCommunity' }; else break; } else a = chooseAction(st, who, la, lvl) || la[0]; }
    if (la && la.length && n % EVERY === 0) {
      states++; const base = H(st);
      // (b)+(c) clonar/restaurar y determinismo con la acción elegida
      const c1 = clone(st), c2 = clone(st); const xs = x; const tag = `g${g} #${n} t${st.turn} ${who}`;
      try { x = xs; apply(c1, a); x = xs; apply(c2, a); x = xs; if (H(c1) !== H(c2)) V('DET-1 misma acción en dos clones da estados distintos', `${tag} ${a.t}`); } catch (e) { V('RAM-EXC', `${tag} ${a.t} ${e.message}`); }
      // (d) ramificación exhaustiva (máx 40 acciones por estado, muestreo uniforme)
      const sel = la.length <= 40 ? la : la.filter((_, i) => i % Math.ceil(la.length / 40) === 0);
      for (const b of sel) { branches++; const c = clone(st); try { apply(c, b); } catch (e) { V('RAM-EXC excepción al aplicar una acción legal', `${tag} ${JSON.stringify(b).slice(0, 140)} → ${String(e.message).slice(0, 120)}`); continue; } check(c, `${tag} ${b.t}`); }
      if (H(st) !== base) V('PUR-2 ramificar modificó el estado original', tag);
    }
    try { apply(st, a); } catch (e) { V('EXC', `g${g} #${n} ${a.t} ${e.message}`); break; }
  }
}
console.log(`estados muestreados ${states}, ramas ${branches}`);
if (!viol.size) console.log('SIN VIOLACIONES'); else for (const [k, e] of viol) console.log(`${k}: ${e.n}\n   ${e.ex.join('\n   ')}`);
