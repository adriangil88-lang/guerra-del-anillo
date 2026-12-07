// Política aprendida para las decisiones opcionales de la IA (sin heurística fija).
// Cada decisión = (clave, contexto discretizado, opciones con etiqueta). Puntuación = prior heurístico (sólo arranque en frío)
// + valor aprendido T[clave|contexto][etiqueta]. Se elige por muestreo softmax (temperatura según nivel) y, al acabar la partida,
// se actualiza con REINFORCE: las decisiones tomadas por el bando ganador suben, las del perdedor bajan.
import TRAINED from './ai_policy.js';
export const POL = { T: {}, rec: null, sim: 0, lr: 0.08, n: 0 };
const TAU = { easy: 1.6, medium: 0.55, hard: 0.18 };
const tab = (k) => (POL.T[k] ||= { ...(TRAINED[k] || {}) });
export const bucket = (a, b) => { const r = (a + 0.5) / (b + 0.5); return Math.max(0, Math.min(8, Math.round(Math.log2(r) * 2) + 4)); }; // razón de fuerzas en escala logarítmica
export function choose(st, sd, key, ctx, labels, priors, rnd = Math.random) {
  const n = labels.length; if (n <= 1) return 0;
  const lv = st?.aiLv?.[sd] || 'medium', k = lv + ':' + key + '|' + ctx, t = tab(k); const sc = labels.map((l, i) => (priors?.[i] || 0) + (t[l] || 0));
  if (POL.sim > 0) { let b = 0; for (let i = 1; i < n; i++) if (sc[i] > sc[b]) b = i; return b; }
  const tau = TAU[lv] || 0.55, mx = Math.max(...sc), ex = sc.map((v) => Math.exp((v - mx) / tau)), z = ex.reduce((a, b) => a + b, 0);
  let u = rnd() * z, i = 0; for (; i < n - 1; i++) { u -= ex[i]; if (u <= 0) break; }
  if (POL.rec) POL.rec.push({ k, l: labels[i], labs: labels, p: ex.map((x) => x / z), sd });
  return i;
}
export const sim = (f) => { POL.sim++; try { return f(); } finally { POL.sim--; } };
export function begin() { POL.rec = []; }
// y(sd) = +1 / -1 según gane o pierda el bando que tomó la decisión. selfSide: si se indica, sólo cuenta ese bando (partida contra humano)
export function end(winner, onlySide) {
  const R = POL.rec; POL.rec = null; if (!R) return 0; let m = 0;
  for (const r of R) { if (onlySide && r.sd !== onlySide) continue; const y = r.sd === winner ? 1 : -1, t = tab(r.k);
    r.labs.forEach((l, j) => { const g = ((l === r.l ? 1 : 0) - r.p[j]) * y * POL.lr; t[l] = Math.max(-3, Math.min(3, (t[l] || 0) + g)); }); m++; }
  POL.n += m; return m;
}
export const dump = () => { const o = {}; for (const k in POL.T) { const e = {}; for (const l in POL.T[k]) if (Math.abs(POL.T[k][l]) > 0.02) e[l] = +POL.T[k][l].toFixed(3); if (Object.keys(e).length) o[k] = e; } return o; };
export const load = (d) => { POL.T = {}; for (const k in d || {}) POL.T[k] = { ...d[k] }; };
