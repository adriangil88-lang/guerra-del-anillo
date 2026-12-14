// Aprendizaje en el dispositivo: (1) tras cada partida ajusta pesos de evaluación y prioridades de acción
// según el resultado; (2) modela al rival (estilo militar / anillo) y adapta pesos; (3) dificultad adaptativa;
// (4) entrenamiento por autojuego. Todo se guarda en localStorage ('wotr_ai').
import { LEARN, DEFAULT_W, features, chooseAction, chooseAssign } from './ai.js';
import { legalActions, apply, actorOf } from './game.js';
import * as PL from './policy.js';

const KEY = 'wotr_ai';
const SC = { vp: 3, units: 15, step: 3, corr: 4, prog: 4, dist: 8, fig: 3, facHand: 3, settle: 1, leadership: 1, pressure: 1 };
const MIL = new Set(['attack', 'recruit', 'move', 'pol', 'wRecruit', 'wEnter', 'lordEnter', 'minion', 'enterFP', 'lEnter']);
const RING = new Set(['fmove', 'fhide', 'declare', 'ring', 'narya', 'vilya', 'balrogUse']);
const STORE = { easy: { W: {}, prior: {} }, medium: { W: {}, prior: {} }, hard: { W: {}, prior: {} } };
let LV = 'medium';
export const MEM = { games: 0, wins: 0, recent: [], opp: { mil: 0, ring: 0, n: 0 }, tally: {}, baseline: 0.5 };
let REC = null; // grabación de la partida en curso

function pull() { for (const k of Object.keys(LEARN.W)) delete LEARN.W[k]; for (const k of Object.keys(LEARN.prior)) delete LEARN.prior[k]; Object.assign(LEARN.W, STORE[LV].W); Object.assign(LEARN.prior, STORE[LV].prior); PL.load(STORE[LV].pol); }
function push() { STORE[LV].W = { ...LEARN.W }; STORE[LV].prior = { ...LEARN.prior }; STORE[LV].pol = PL.dump(); }
export function setLevel(lv) { if (!STORE[lv] || lv === LV) return; push(); LV = lv; pull(); applyOpp(); }
export function load() { try { const d = JSON.parse(localStorage.getItem(KEY) || 'null'); if (d) { if (d.S) for (const l in d.S) STORE[l] = { W: d.S[l].W || {}, prior: d.S[l].prior || {}, pol: d.S[l].pol || {} }; else STORE.medium = { W: d.W || {}, prior: d.prior || {} }; Object.assign(MEM, d.MEM || {}); } } catch (e) {} MEM.live ||= { mil: 0, ring: 0, n: 0 }; pull(); applyOpp(); }
export function save() { push(); try { localStorage.setItem(KEY, JSON.stringify({ S: STORE, MEM })); } catch (e) {} }
export function reset() { for (const l in STORE) STORE[l] = { W: {}, prior: {} }; pull(); for (const k of Object.keys(LEARN.mult)) delete LEARN.mult[k]; Object.assign(MEM, { games: 0, wins: 0, recent: [], opp: { mil: 0, ring: 0, n: 0 }, live: { mil: 0, ring: 0, n: 0 }, tally: {} }); save(); }
export const stats = () => ({ level: LV, games: MEM.games, wins: MEM.wins, recent: MEM.recent.slice(-10), oppMil: oppShare().m, oppRing: oppShare().r, nW: Object.keys(LEARN.W).length });
function oppShare() { const o = MEM.opp, l = MEM.live || { mil: 0, ring: 0, n: 0 }; const n = o.n + l.n * 3; return n ? { m: (o.mil + l.mil * 3) / n, r: (o.ring + l.ring * 3) / n, n } : { m: 0.5, r: 0.25, n: 0 }; }

// modelo del rival -> multiplicadores de pesos (acotados 0.7–1.5)
function applyOpp() { // mezcla histórico + partida en curso (x3): se actualiza en cada acción del rival
  const o = oppShare(); if (o.n < 6) { for (const k of Object.keys(LEARN.mult)) delete LEARN.mult[k]; return; }
  const cl = (x) => Math.max(0.65, Math.min(1.6, x));
  LEARN.mult.corr = cl(1 + (o.r - 0.25) * 2); LEARN.mult.dist = cl(1 + (o.r - 0.25) * 2); // rival corre con el Anillo: más presión de Caza
  LEARN.mult.units = cl(1 + (o.m - 0.5) * 1.6); LEARN.mult.step = cl(1 + (o.m - 0.5) * 1.6); // rival militarista: más defensa/unidades
}

// ---- grabación de una partida contra la IA ----
export function begin(aiSide) { PL.begin(); MEM.live = { mil: 0, ring: 0, n: 0 }; REC = { ai: aiSide, f: [], acts: {}, nAi: 0 }; }
export function noteAI(st, a) { if (!REC) return; REC.f.push(features(st, REC.ai)); REC.acts[a.t] = (REC.acts[a.t] || 0) + 1; REC.nAi++; }
export function noteOpp(a) { if (!a || !REC) return; const L = MEM.live ||= { mil: 0, ring: 0, n: 0 }; if (MIL.has(a.t)) L.mil++; else if (RING.has(a.t)) L.ring++; L.n++; applyOpp(); }
export function end(winnerSide) {
  if (!REC) return; const R = REC; REC = null; PL.end(winnerSide, R.ai); if (R.nAi < 10) return;
  const y = winnerSide === R.ai ? 1 : -1; const mean = {};
  for (const f of R.f) for (const k in f) mean[k] = (mean[k] || 0) + f[k] / R.f.length;
  const lr = 0.06;
  for (const k in mean) { const base = LEARN.W[k] ?? DEFAULT_W[k]; if (!base) continue; const nu = base * (1 + lr * y * Math.tanh(mean[k] / (SC[k] || 3)) * Math.sign(base)); LEARN.W[k] = Math.max(DEFAULT_W[k] * 0.4, Math.min(DEFAULT_W[k] * 2.5, nu)); }
  const tot = R.nAi; for (const t in R.acts) { const fr = R.acts[t] / tot; MEM.tally[t] = MEM.tally[t] ?? fr; const d = fr - MEM.tally[t]; MEM.tally[t] = 0.9 * MEM.tally[t] + 0.1 * fr; LEARN.prior[t] = Math.max(-2, Math.min(2, (LEARN.prior[t] || 0) + 0.8 * y * d)); }
  { const L = MEM.live; if (L) { MEM.opp.mil += L.mil; MEM.opp.ring += L.ring; MEM.opp.n += L.n; MEM.live = { mil: 0, ring: 0, n: 0 }; const cap = 600; if (MEM.opp.n > cap) { const f = cap / MEM.opp.n; MEM.opp.mil *= f; MEM.opp.ring *= f; MEM.opp.n = cap; } } }
  MEM.games++; if (y > 0) MEM.wins++; MEM.recent.push(y > 0 ? 0 : 1); if (MEM.recent.length > 20) MEM.recent.shift(); // 1 = victoria del humano
  applyOpp(); save();
}
// dificultad adaptativa según resultados recientes del humano
export function adaptiveLevel() { const r = MEM.recent.slice(-6); if (r.length < 2) return 'medium'; const h = r.reduce((a, b) => a + b, 0) / r.length; return h > 0.6 ? 'hard' : h < 0.25 ? 'easy' : 'medium'; }

// ---- entrenamiento por autojuego (por trozos, para no bloquear la interfaz) ----
export async function train(newMatch, mopts, games, onProg, stop = () => false, level = LV) {
  setLevel(level); let best = { ...DEFAULT_W, ...LEARN.W }, bestSc = -1;
  for (let it = 0; it < games && !stop(); it++) {
    const cand = {}; for (const k in best) cand[k] = best[k] * (1 + (Math.random() - 0.5) * 0.3); let sc = 0;
    for (const s0 of ['SH', 'FP']) {
      const st = newMatch({ ...mopts, seed: (Math.random() * 2 ** 32) >>> 0 }); let n = 0;
      while (!st.winner && n++ < 2500) {
        const s = actorOf(st); if (st.phase === 'assign') { apply(st, { t: 'assign', n: chooseAssign(st, 'medium') }); continue; }
        const a = chooseAction(st, s, level, s === s0 ? cand : best); if (!a) break; apply(st, a);
        if (n % 150 === 0) await new Promise((r) => setTimeout(r, 0));
      }
      if (st.winner?.side === s0) sc++;
    }
    if (sc >= 1 && sc >= bestSc) { best = cand; bestSc = sc; for (const k in cand) LEARN.W[k] = cand[k]; save(); }
    onProg?.(it + 1, games, bestSc); await new Promise((r) => setTimeout(r, 0));
  }
}
