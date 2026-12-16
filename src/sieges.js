// Sieges of Middle-earth (Ares, v1.0 2026.08.10) — opción sieges:true. Reglas literales en rules/07_sieges.md
import { REG, side, roll, FP, SH } from './engine1.js';
import { sideUnits, other, politicalAdvance, captureIfEnemy } from './engine2.js';

export const POOL = { T: 6, C: 6 }, MAXARMY = 3, MAXDESP = 5;
export const HF_FACES = ['hit', 'hit', 'hitmiss', 'moral', 'sac', 'shield']; // SIN FUENTE: distribución del dado de Hazaña heroica no publicada (provisional)
export const on = (st) => !!st.sg?.on;
export function init(st) { st.sg = { on: true, eng: {}, desp: {}, ftok: 0, ptok: 0 }; }
export const eng = (st, r) => st.sg?.eng?.[r] || { T: 0, C: 0 };
export const towers = (st, r) => eng(st, r).T;
export const cata = (st, r) => eng(st, r).C;
export const count = (st, r) => towers(st, r) + cata(st, r);
export const despair = (st, r) => st.sg?.desp?.[r] || 0;
export const onBoard = (st, k) => Object.values(st.sg.eng).reduce((a, e) => a + e[k], 0);
export const isSiegeFP = (st, r) => !!st.besieged?.[r] && st.besieged[r].def === FP;
// regiones donde la Sombra puede colocar un Ingenio de tipo k (con retirada de otro asedio si no quedan figuras)
export function placeTargets(st, k) {
  if (!on(st)) return [];
  const out = [];
  for (const r of Object.keys(st.besieged || {})) {
    if (!isSiegeFP(st, r) || sideUnits(st, r, SH) === 0 || count(st, r) >= MAXARMY) continue;
    if (onBoard(st, k) < POOL[k]) out.push({ region: r, kind: k });
    else for (const q of Object.keys(st.sg.eng)) if (q !== r && eng(st, q)[k] > 0) out.push({ region: r, kind: k, from: q });
  }
  return out;
}
export function place(st, r, k, from = null) {
  if (from) { st.sg.eng[from][k]--; if (count(st, from) === 0) delete st.sg.eng[from]; }
  const e = (st.sg.eng[r] = st.sg.eng[r] || { T: 0, C: 0 }); e[k]++;
}
export function addDespair(st, r, n = 1) { if (!on(st) || !isSiegeFP(st, r)) return 0; const d = despair(st, r), nd = Math.min(MAXDESP, d + n); st.sg.desp[r] = nd; return nd - d; }
export function removeDespair(st, r, n = 1) { const d = Math.max(0, despair(st, r) - n); if (d) st.sg.desp[r] = d; else delete st.sg.desp[r]; }
// fin de un asedio: Ingenios y Desesperación se retiran
export function sweep(st) {
  if (!on(st)) return;
  for (const r of Object.keys(st.sg.eng)) if (!isSiegeFP(st, r) || sideUnits(st, r, SH) === 0) delete st.sg.eng[r];
  for (const r of Object.keys(st.sg.desp)) if (!isSiegeFP(st, r)) delete st.sg.desp[r];
}
// Final de batalla de asedio: la Sombra pone tantas fichas como Catapultas (máx. 5)
export function endSiegeBattle(st, r) { const c = cata(st, r); return c ? addDespair(st, r, c) : 0; }
// Acciones de ataque de catapulta con un dado estándar (Sombra)
export function catapultTargets(st) { return on(st) ? Object.keys(st.sg.eng).filter((r) => isSiegeFP(st, r) && cata(st, r) > 0 && despair(st, r) > 0 && sideUnits(st, r, FP) > 0) : []; }
// Ataque de catapulta (no es batalla; sin repeticiones de Líder). Una pasada; la repetición es otra llamada sin dado.
export function catapultAttack(st, r, applyHits) {
  st.sg.eng[r].C--; if (count(st, r) === 0) delete st.sg.eng[r];
  const n = despair(st, r), dice = []; let hits = 0;
  for (let i = 0; i < n; i++) { const d = roll(st); dice.push(d); if (d >= 5) hits++; }
  removeDespair(st, r, hits);
  applyHits(st, r, FP, hits);
  return { dice, hits };
}
export const canRepeat = (st, r) => !!st.sg?.eng?.[r] && cata(st, r) > 0 && despair(st, r) > 0 && sideUnits(st, r, FP) > 0;
