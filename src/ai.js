// IA: evaluación lineal con pesos aprendibles (self-play), 3 niveles
import { FP, SH, REG, NATIONS, side } from './engine1.js';
import { legalActions, apply, actorOf } from './game.js';
import { clone } from './engine1.js';
import * as M from './engine2.js';
import TRAINED from './ai_weights.js';
import TRAINED_WOME from './ai_weights_wome.js';
import TRAINED_LV from './ai_weights_lv.js';
import * as PL from './policy.js';

export const LEARN = { W: {}, prior: {}, mult: {} }; // aprendizaje en el dispositivo (learn.js lo rellena)
export const DEFAULT_W = { dist: 1.5, vp: 6, units: 0.6, step: 1.2, corr: 2.2, prog: 0.5, settle: 1.5, leadership: 0.3, pressure: 0.25, fig: 0.4, facHand: 0.15, bRet: 1, bCease: 0.5, bCard: 0.8, bSelf: 0.5, threat: 0.35, siegeP: 0.2 };

function fastClone(st) { const ev = st.events, lb = st.lastBattle; st.events = []; st.lastBattle = null; const c = clone(st); st.events = ev; st.lastBattle = lb; c.events = []; c.rngState = (Math.random() * 4294967296) >>> 0; /* la IA no puede conocer los dados futuros: cada simulación usa su propia semilla */ return c; }
const KS = { deadmen: 'FP', eagles: 'FP', ents: 'FP', corsairs: 'SH', spiders: 'SH', dunl: 'SH' };
function facFeat(st, s) { const w = st.wome; if (!w?.on) return { fig: 0, facHand: 0 }; let fig = 0; for (const k of Object.keys(KS)) { const n = Object.values(w.fig[k]).reduce((a, b) => a + b, 0); fig += KS[k] === s ? n : -n; } return { fig, facHand: w.hand[s].length - w.hand[s === 'FP' ? 'SH' : 'FP'].length }; }
let SETT = null;
// rasgos posicionales aprendibles: control de asentamientos, amenaza sobre los propios, presión sobre los ajenos, liderazgo
function posFeat(st, s) {
  const o = M.other(s); if (!SETT) SETT = Object.keys(REG).filter((r) => REG[r].settlement);
  let settle = 0, threat = 0, siegeP = 0, leadership = 0;
  for (const r of SETT) {
    const own = M.settlementOwner(st, r); if (!own) continue; const v = M.isStronghold(r) ? 2 : M.isCity(r) ? 1.5 : 1;
    if (own === s) { settle += v; let e = 0; for (const a of REG[r].adj) e += M.sideUnits(st, a, o); const mine = M.sideUnits(st, r, s); threat -= Math.max(0, e - mine) * v * 0.2; }
    else if (own === o) { settle -= v; let m = 0; for (const a of REG[r].adj) m += M.sideUnits(st, a, s); const d = M.sideUnits(st, r, o); siegeP += Math.min(6, m) * v * 0.2 - Math.min(6, d) * v * 0.05; }
  }
  for (const [r, l] of Object.entries(st.leaders || {})) for (const [n, c] of Object.entries(l)) leadership += (side(n) === s ? 1 : -1) * c;
  return { settle, threat, siegeP, leadership };
}
export function features(st, s) {
  const o = M.other(s); let units = 0, ounits = 0, lead = 0, pressure = 0;
  for (const [r, u] of Object.entries(st.units)) for (const [n, x] of Object.entries(u)) {
    const c = x.r + x.e * 2; if (side(n) === s) units += c; else ounits += c;
  }
  for (const [n, p] of Object.entries(st.pol)) { if (side(n) === s) pressure += (3 - p.step); }
  const f = st.fellowship;
  const sign = s === SH ? 1 : -1;
  return {
    vp: st.vp[s] - st.vp[o], units: units - ounits, step: pressure,
    corr: sign * f.corruption, prog: sign * (-(f.mordorStep >= 0 ? f.mordorStep * 2 : 0) + 0) + (s === FP ? (f.mordorStep + 1) * 2 : 0),
    ...posFeat(st, s), pressure: 0, ...facFeat(st, s),
    dist: s === FP ? (f.mordorStep >= 0 ? -0 : -(distMap()[f.region] ?? 30)) : (f.mordorStep >= 0 ? 0 : (distMap()[f.region] ?? 30)),
  };
}
export function evaluate(st, s, W = DEFAULT_W) {
  if (st.winner) return st.winner.side === s ? 1e6 : -1e6;
  const f = features(st, s); let v = 0; for (const k in f) v += (W[k] || 0) * f[k];
  if (st.kome?.on) { const sv = Object.values(st.kome.sov); const aw = sv.filter((x) => x.st === 'awake').length, co = sv.filter((x) => x.st === 'corrupt').length, tl = sv.reduce((a, x) => a + (x.st === 'idle' ? x.tiles.length : 0), 0), dg = sv.filter((x) => x.st === 'gone').length; // KoME: Soberanos despiertos (PL) / corruptos y losetas de Reyes (Sombra)
    v += (s === 'FP' ? 1 : -1) * (0.9 * aw - 1.1 * co - 0.25 * tl - 0.4 * dg); }
  return v;
}

// distancia BFS a las puertas de Mordor
let DIST = null;
function distMap() { if (DIST) return DIST; DIST = {}; const q = ['Morannon', 'Minas Morgul']; q.forEach((r) => (DIST[r] = 0));
  while (q.length) { const r = q.shift(); for (const n of REG[r].adj) if (DIST[n] === undefined) { DIST[n] = DIST[r] + 1; q.push(n); } } return DIST; }
export function chooseCommunity(st, s) {
  const la = legalActions(st, s); const em = la.find((a) => a.t === 'enterMordor'); const f = st.fellowship, d = la.find((a) => a.t === 'declare');
  const cands = [em, d, { t: 'endCommunity' }].filter(Boolean);
  if (cands.length === 1) return cands[0];
  // decisión aprendida (arranque en frío: entrar en Mordor / declarar para curar con corrupción alta)
  const hd = d && f.hidden && f.corruption >= 4 && f.progress >= 2;
  st.aiLv = { ...(st.aiLv || {}), [s]: st.aiLv?.[s] || 'medium' };
  const labs = cands.map((a) => a.t), ctx = 'c' + Math.min(f.corruption, 8) + 'p' + Math.min(f.progress, 6) + (f.hidden ? 'h' : 'v');
  const i = PL.choose(st, s, 'community', ctx, labs, labs.map((t) => (t === 'enterMordor' ? 3 : t === 'declare' ? (hd ? 1.2 : 0) : (hd ? 0 : 0.8))));
  return cands[i];
}
function pick(arr, rnd) { return arr[Math.floor(rnd() * arr.length)]; }

// Heurística de prioridad por tipo de acción (nivel medio)
const PRIOR = { gPlace: 2.6, gWander: 1.1, gWanderPass: 0.2, gEye: 3, engine: 3.2, catapult: 3.5, catapult2: 3.5, endCat: 0.1, flipFD: 6, fmv: 2, fmvEnd: 0.3, forgoil: 5, mmove: 1.2, endNM: 0.2, wEnter: 4, wRecruit: 2.5, wPlay: 3, wDraw: 1, ring: 0.1, attack: 4, recruit: 3, minion: 6, enterFP: 6, lordEnter: 5, pol: 2, fmove: 3, move: 1.5, nazgul: 1, drawCard: 0.8, fhide: 2, discard: 0.1, pass: 0.05, declare: 1, lEnter: 5, gothRecruit: 3, sarVoice: 3, balrogUse: 2.5, balrogOff: 4, pick: 3, gatesUse: 4, forceDiscard: 2, skipImm: 0.3, narya: 1.5, vilya: 0.5, kAwaken: 2.5, kCorrupt: 1.5, kPower: 2, kRec: 1.5, kElven: 1.5, kRemoveCorrupted: 1.5, kRemoveTile: 1.5, kKeepTiles: 0.3, kPick: 0.5, kDraw: 0.5, tblForce: 1, kdiscard: 0.1, toiGrima: 1 };

// Variantes de ejército dividido: mitad de cada nación (con la mitad de los líderes) / sólo Élites; el resto queda atrás (retaguardia en Salidas)
function splitVariants(st, s, acts) {
  const out = []; const seen = new Set();
  for (const a of acts) {
    if (!['move', 'attack', 'sally'].includes(a.t)) continue; const from = a.t === 'sally' ? a.region : a.from; const key = a.t + from + (a.to || '') + a.die; if (seen.has(key)) continue; seen.add(key);
    const U = st.units[from] || {}; const mine = Object.entries(U).filter(([n]) => side(n) === s && (n !== 'Z')); let tot = 0; for (const [, u] of mine) tot += u.r + u.e; if (tot < 3) continue;
    const half = {}, eli = {}; for (const [n, u] of mine) { half[n] = { r: Math.ceil(u.r / 2), e: Math.ceil(u.e / 2) }; eli[n] = { r: 0, e: u.e }; }
    const lead = {}; for (const [n, c] of Object.entries(st.leaders[from] || {})) if (side(n) === s) lead[n] = c;
    const hl = {}; let first = true; for (const n in lead) { if (first) hl[n] = lead[n]; first = false; }
    out.push({ ...a, part: half, lead: Object.keys(hl).length ? hl : lead });
    if (mine.some(([, u]) => u.e > 0) && mine.some(([, u]) => u.r > 0)) out.push({ ...a, part: eli, lead });
  } return out; }
export function chooseAction(st, s, level = 'medium', W = null, rnd = Math.random) {
  if (!W) { W = st.wome?.on ? { ...DEFAULT_W, ...TRAINED, ...TRAINED_WOME } : { ...DEFAULT_W, ...TRAINED }; Object.assign(W, TRAINED_LV[level] || {}); for (const k in LEARN.W) W[k] = LEARN.W[k]; for (const k in LEARN.mult) if (W[k] !== undefined) W[k] *= LEARN.mult[k]; }
  st.aiLv = { ...(st.aiLv || {}), [s]: level };
  { const w = W || {}; st.bpar = { ...(st.bpar || {}), [s]: { ret: w.bRet ?? 1, cease: w.bCease ?? 0.5, card: w.bCard ?? 0.8, self: w.bSelf ?? 0.5 } }; }
  let acts = legalActions(st, s).filter((x) => x.t !== 'wsPeek' && x.t !== 'celeDiscard'); if (!acts.length) return null;
  if (level !== 'easy') acts = acts.concat(splitVariants(st, s, acts));
  if (acts.every((a) => a.t === 'toiGrima')) { // Gríma: casilla elegida por política aprendida
    const labs = acts.map((a) => a.loc), ctx = 'r' + (st.pol.R.active ? 1 : 0) + 's' + (st.minions?.saruman ? 1 : 0) + 'e' + (((st.units.Edoras?.R?.r || 0) + (st.units.Edoras?.R?.e || 0)) > 0 ? 1 : 0);
    return acts[PL.choose(st, s, 'grima', ctx, labs, labs.map((l) => (l === 'Meduseld' && !st.pol.R.active ? 0.6 : l === 'Orthanc' && st.minions?.saruman ? 0.4 : 0.2)))];
  }
  if (level === 'easy') {
    const useful = acts.filter((a) => a.t !== 'discard' && a.t !== 'pass');
    return rnd() < 0.7 && useful.length ? pick(useful, rnd) : pick(acts, rnd);
  }
  // 1-ply: simula cada acción (clon), evalúa; ruido según nivel
  const sample = acts.length > (level === 'hard' ? 40 : 24) ? shuffled(acts, rnd).slice(0, level === 'hard' ? 40 : 24) : acts;
  const scored = [];
  for (const a of sample) {
    const c = fastClone(st); c.humans = [];
    try { PL.sim(() => apply(c, a)); } catch (e) { continue; }
    const v = evaluate(c, s, W) + (PRIOR[a.t] || 0) + (LEARN.prior[a.t] || 0) + rnd() * (level === 'hard' ? 0.2 : level === 'medium' ? 0.8 : 2.4);
    scored.push({ a, c, v });
  }
  if (!scored.length) return pick(acts, rnd);
  scored.sort((x, y) => y.v - x.v);
  if (level === 'hard') { // 2 capas: considera la mejor réplica del rival y una proyección corta
    let best = null, bv = -Infinity;
    for (const { a, c, v } of scored.slice(0, 8)) {
      let tot = v + rolloutValue(c, s, W, rnd, 2);
      if (!c.winner && c.phase === 'actions' && actorOf(c) !== s) {
        const o = actorOf(c), ra = legalActions(c, o); let worst = Infinity;
        const rs = ra.length > 10 ? shuffled(ra, rnd).slice(0, 10) : ra;
        for (const r of rs) { const d = fastClone(c); d.humans = []; try { PL.sim(() => apply(d, r)); } catch (e) { continue; } const ev = evaluate(d, s, W) + 0.0 - (PRIOR[r.t] || 0) * 0.3; if (ev < worst) worst = ev; }
        if (worst < Infinity) tot = 0.5 * tot + 0.5 * worst;
      }
      if (tot > bv) { bv = tot; best = a; }
    }
    return best;
  }
  return scored[0].a;
}
function shuffled(a, rnd) { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; }
function rolloutValue(st, s, W, rnd, depth) { // 2 acciones aleatorias heurísticas siguientes
  let c = st, tot = 0;
  for (let i = 0; i < depth && !c.winner && c.phase === 'actions'; i++) {
    const a = legalActions(c, c.toAct).filter((x) => x.t !== 'pass' && x.t !== 'discard'); if (!a.length) break;
    c = fastClone(c); c.humans = []; PL.sim(() => apply(c, a[Math.floor(rnd() * a.length)]));
  }
  return (evaluate(c, s, W) - 0) * 0.5;
}

export function chooseAssign(st, level) { // dados de la Sombra a la Casilla de Búsqueda (decisión aprendida)
  const m = Math.min(Math.max(1, st.fellowship.members.length), st.diceCount.SH - (st.toi?.on && st.minions?.saruman ? 1 : 0)), min = Math.min(m, st.minHunt || 0), p = st.fellowship.progress;
  const h = level === 'easy' ? 1 : st.fellowship.mordorStep >= 0 ? Math.min(m, 4) : p >= 5 ? Math.min(m, 3) : p >= 2 ? 2 : 1;
  const labs = []; for (let i = Math.max(1, min); i <= m; i++) labs.push(String(i)); if (!labs.length) return Math.max(min, 1);
  st.aiLv = { ...(st.aiLv || {}), SH: level };
  const ctx = 'm' + m + 'p' + Math.min(p, 7) + (st.fellowship.mordorStep >= 0 ? 'M' : '') + 'c' + Math.min(st.fellowship.corruption, 8);
  return +labs[PL.choose(st, 'SH', 'assign', ctx, labs, labs.map((l) => -0.7 * Math.abs(+l - h)))];
}

// Self-play: ajusta W por mejora estocástica (hill climbing con ruido) y guarda JSON
export function selfPlay(newMatch, games = 20, W = { ...DEFAULT_W }, log = () => {}, mopts = {}) {
  let best = { ...W }, bestScore = -1;
  for (let it = 0; it < games; it++) {
    const cand = {}; for (const k in best) cand[k] = best[k] * (1 + (Math.random() - 0.5) * 0.4);
    let sc = 0;
    for (const side0 of [SH, FP]) {
      const st = newMatch({ ...mopts, seed: it * 2 + (side0 === SH ? 1 : 2) }); let n = 0;
      while (!st.winner && n++ < 3000) {
        const s = actorOf(st);
        if (st.phase === 'assign') { apply(st, { t: 'assign', n: chooseAssign(st, 'medium') }); continue; }
        const a = chooseAction(st, s, 'medium', s === side0 ? cand : best); if (!a) break; apply(st, a);
      }
      if (st.winner?.side === side0) sc++;
    }
    if (sc >= 1 && sc >= bestScore) { best = cand; bestScore = sc; }
    log(it, sc, bestScore);
  }
  return best;
}
