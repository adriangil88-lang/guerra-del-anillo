// Mazos, mano y efectos de eventos implementados (subconjunto; el resto no se puede jugar aún)
import { FP, SH, REG, side, roll, altOn } from './engine1.js';
import * as WM from './wome.js';
import * as M from './engine2.js';
import CT from './cardtext.js';
import { rand } from './engine4.js';
import { HOOK } from './hook.js';
import { applyHits, battleStart } from './engine3.js';
import * as SG from './sieges.js';
export const CARD_TEXT = CT;
const DECK = { FP: { strat: 'eSH', char: 'cSH' }, SH: { strat: 'ePL', char: 'cPL' } };
export const cardKey = (s, d, i) => (i >= 100 ? `a${s}${i}` : `${DECK[s][d]}${i}`);

export function initDecks(st) {
  st.cards = {};
  for (const s of [FP, SH]) { st.cards[s] = { strat: sh(st, [...Array(24).keys()]), char: sh(st, [...Array(24).keys()]), hand: [], discard: [] }; }
}
function sh(st, a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand(st) * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
export function drawFrom(st, s, d) { const c = st.cards[s]; if (!c[d].length) return false; c.hand.push({ d, i: c[d].pop() }); return true; }
export function drawTurn(st, s) { const c = st.cards[s]; drawFrom(st, s, 'strat'); drawFrom(st, s, 'char'); trimHand(st, s); }
export const handLim = (st, s) => 6 + (altOn(st, s, 'Bill the Pony') ? 2 : 0);
export function trimHand(st, s, force) { if (!force) return; const c = st.cards[s]; const lim = handLim(st, s); while (c.hand.length > lim) { const k = Math.floor(rand(st) * c.hand.length); c.discard.push(c.hand.splice(k, 1)[0]); } }

const free = (st, r, s) => M.sideUnits(st, r, M.other(s)) === 0;
export function place(st, n, r, kind, k = 1) { let c = 0; if (kind !== 'l' || true) { if (M.sideUnits(st, r, M.other(side(n))) > 0 && !st.besieged[r]) return 0; } for (let x = 0; x < k; x++) { const res = st.reserves[n]; if (res[kind] > 0) { res[kind]--; if (kind === 'r' || kind === 'e') { const u = M.unitsAt(st, r); u[n] = u[n] || { r: 0, e: 0 }; u[n][kind]++; } else if (kind === 'l') { const l = M.leadersAt(st, r); l[n] = (l[n] || 0) + 1; } c++; } } M.enforceStacking(st, r, side(n)); return c; }
export const best = (st, n, r) => (st.reserves[n].e > 0 ? 'e' : 'r');
const atWar = (st, n) => M.atWar(st, n);
export const heal = (st, k) => { const f = st.fellowship; f.corruption = Math.max(0, f.corruption - k); };
export const ownedFree = (st, r, s) => M.settlementOwner(st, r) === s && free(st, r, s) && !st.besieged[r];

// cada efecto: { ok(st,s) -> bool, run(st,s) }
export const EFFECTS = {
  // --- Pueblos Libres estrategia ---
  eSH0: { ok: (st) => ownedFree(st, 'Rivendel', FP), run: (st) => { place(st, 'E', 'Rivendel', best(st, 'E')); drawFrom(st, FP, 'strat'); } },
  eSH1: { ok: (st) => ownedFree(st, 'Reino del Bosque', FP), run: (st) => { place(st, 'E', 'Reino del Bosque', best(st, 'E')); drawFrom(st, FP, 'strat'); } },
  eSH17: { ok: (st) => ownedFree(st, 'Lórien', FP), run: (st) => { place(st, 'E', 'Lórien', best(st, 'E')); drawFrom(st, FP, 'strat'); } },
  eSH2: { ok: () => true, run: (st) => { const n = ['E', 'D', 'N', 'R', 'G'].filter((x) => st.pol[x].step > 0).sort((a, b) => st.pol[a].step - st.pol[b].step)[0]; if (n) M.politicalAdvance(st, n, 1, true); } },
  eSH3: { ok: (st) => ownedFree(st, 'Edoras', FP), run: (st) => { place(st, 'R', 'Edoras', best(st, 'R')); place(st, 'R', 'Edoras', 'l'); } },
  eSH4: { ok: (st) => ownedFree(st, 'Dol Amroth', FP), run: (st) => { place(st, 'G', 'Dol Amroth', best(st, 'G')); place(st, 'G', 'Dol Amroth', 'l'); } },
  eSH8: { ok: (st) => ownedFree(st, 'Minas Tirith', FP), run: (st) => { place(st, 'G', 'Minas Tirith', best(st, 'G')); place(st, 'G', 'Minas Tirith', 'l'); } },
  eSH7: { ok: (st) => ownedFree(st, 'Valle', FP), run: (st) => { place(st, 'N', 'Valle', 'r', 2); drawFrom(st, FP, 'strat'); } },
  eSH12: { ok: (st) => ownedFree(st, 'Carroca', FP), run: (st) => { place(st, 'N', 'Carroca', best(st, 'N')); place(st, 'N', 'Carroca', 'l'); } },
  eSH21: { ok: (st) => ownedFree(st, 'Erebor', FP), run: (st) => { place(st, 'D', 'Erebor', best(st, 'D')); place(st, 'D', 'Erebor', 'l'); } },
  eSH16: { ok: (st) => st.pol.G.active && ownedFree(st, 'Edoras', FP), run: (st) => { M.politicalAdvance(st, 'R', 1, false); place(st, 'R', 'Edoras', best(st, 'R')); place(st, 'R', 'Edoras', 'l'); } },
  eSH18: { ok: (st) => ownedFree(st, 'La Comarca', FP) && ownedFree(st, 'Ered Luin', FP), run: (st) => { place(st, 'N', 'La Comarca', best(st, 'N')); place(st, 'D', 'Ered Luin', best(st, 'D')); drawFrom(st, FP, 'strat'); } },
  // --- Pueblos Libres personaje ---
  cSH1: { ok: (st) => st.fellowship.corruption > 0, run: (st) => heal(st, 1) },
  cSH7: { ok: (st) => st.fellowship.corruption > 0, run: (st) => heal(st, st.fellowship.guide === 'Gollum' ? 2 : 1) },
  cSH9: { ok: (st) => st.fellowship.corruption > 0, run: (st) => { const need = st.fellowship.guide === 'Trancos' ? 3 : 5; let h = 0; for (let i = 0; i < 3; i++) if (roll(st) >= need) h++; heal(st, h); } },
  // --- Sombra estrategia ---
  ePL9: { ok: (st) => atWar(st, 'S'), run: (st) => { let k = 0; for (const r of ['Barad-Dûr', 'Minas Morgul', 'Morannon', 'Dol Guldur', 'Moria', 'Monte Gundabad', 'Angmar']) if (k < 3 && ownedFree(st, r, SH)) { place(st, 'S', r, 'r', 2); k++; } } },
  ePL14: { ok: (st) => ownedFree(st, 'Dol Guldur', SH) || ownedFree(st, 'Monte Gundabad', SH), run: (st) => { if (ownedFree(st, 'Dol Guldur', SH)) place(st, 'S', 'Dol Guldur', 'r', 3); if (ownedFree(st, 'Monte Gundabad', SH)) place(st, 'S', 'Monte Gundabad', 'r', 3); } },
  ePL6: { ok: () => true, run: (st) => { for (const r of ['Angmar', 'Landas de Etten', 'Colinas del Viento']) if (free(st, r, SH)) place(st, 'S', r, 'r'); if (free(st, 'Bosque de los Trolls', SH)) place(st, 'S', 'Bosque de los Trolls', 'e'); } },
  ePL23: { ok: (st) => ['S', 'I', 'H'].every((n) => atWar(st, n)), run: (st) => { place(st, 'H', 'Gorgoroth', 'r', 5); place(st, 'S', 'Nurn', 'r', 5); } },
  // --- Sombra personaje ---
  cPL7: { ok: (st) => !st.fellowship.hidden, run: (st) => { const f = st.fellowship; f.corruption += f.corruption <= 3 ? 2 : 1; } },
  cPL13: { ok: (st) => !origPL(st.fellowship.region), run: (st) => { const need = st.fellowship.guide === 'Gollum' ? 6 : 4; let c = 0; for (let i = 0; i < 3; i++) if (roll(st) >= need) c++; st.fellowship.corruption += c; } },
  cPL21: { ok: (st) => st.dice.SH.some((d) => !d.used), run: (st) => { let k = 0; for (const d of st.dice.SH) if (!d.used && k < 3) { d.used = true; k++; st.huntBox.SH++; } } },
};
// Símbolo del dado (esquina superior derecha de la carta): 'A' Ejército, 'M' Reclutamiento, 'C' Personaje. Carta de personaje = Personaje.
const SYM_PL = 'AAMMAAMMAMAAMAMAAMMAMMMM', SYM_SH = 'MMMMMAMMMMAMMAMAMMMMAMAA';
export const cardSym = (s, d, i) => { if (i >= 100) return null; if (d === 'char') return 'C'; return (s === 'SH' ? SYM_PL : SYM_SH)[i] || null; };
export const playable = (st, s, card) => { const e = EFFECTS[cardKey(s, card.d, card.i)]; return !!e && e.ok(st, s); };
export function cardOpts(st, s, card) { const e = EFFECTS[cardKey(s, card.d, card.i)]; return e?.opts ? e.opts(st, s) : []; }
export function playCard(st, s, card, choice) {
  const key = cardKey(s, card.d, card.i); const c = st.cards[s];
  const k = c.hand.findIndex((h) => h.d === card.d && h.i === card.i); if (k < 0) return false;
  EFFECTS[key].run(st, s, choice); const k2 = c.hand.findIndex((h) => h.d === card.d && h.i === card.i); const cd = k2 >= 0 ? c.hand.splice(k2, 1)[0] : null; if (!cd) return key; if (EFFECTS[key].table) { st.table = st.table || { FP: [], SH: [] }; st.table[s].push(cd); } else c.discard.push(cd); return key;
}

// --- losetas especiales de Búsqueda (entran al reservar al entrar en Mordor) ---
const SPEC = { cPL12: 'Y seguían trotando', cPL19: 'Ella-Laraña', cPL22: 'El Anillo es mío', cPL23: 'Dáselo a nosotros', cSH4: 'Sméagol', cSH5: 'Capas élficas', cSH14: 'Redoma', cSH23: 'Cuerda élfica' };
for (const [k, nm] of Object.entries(SPEC)) EFFECTS[k] = { ok: (st) => !st.hunt.special.includes(nm), run: (st) => { st.hunt.special.push(nm); } };
const armyRegion = (st, s) => { let best = null, bv = 0; for (const r of Object.keys(st.units)) { const c = M.sideUnits(st, r, s); if (c > bv) { bv = c; best = r; } } return best; };
EFFECTS.ePL0 = { ok: (st) => atWar(st, 'I') && !!armyRegion(st, SH), run: (st) => { const r = armyRegion(st, SH); place(st, 'I', r, best(st, 'I')); } };
EFFECTS.ePL16 = { ok: (st) => atWar(st, 'S') && !!armyRegion(st, SH), run: (st) => { const r = armyRegion(st, SH); place(st, 'S', r, best(st, 'S')); } };
EFFECTS.ePL18 = { ok: (st) => free(st, 'Monte Gram', SH) || free(st, 'Moria', SH), run: (st) => { const r = free(st, 'Monte Gram', SH) ? 'Monte Gram' : 'Moria'; place(st, 'S', r, best(st, 'S'), 2); if (st.reserves.S.z > 0) { st.reserves.S.z--; st.nazgul[r] = (st.nazgul[r] || 0) + 1; } } };
EFFECTS.ePL19 = { ok: (st) => atWar(st, 'S') && Object.values(st.units).some((u) => u.S && u.S.r > 0) && st.reserves.S.e > 0, run: (st) => { let k = 0; for (const [r, u] of Object.entries(st.units)) while (u.S && u.S.r > 0 && k < 2 && st.reserves.S.e > 0) { u.S.r--; st.reserves.S.r++; u.S.e++; st.reserves.S.e--; k++; } } };
EFFECTS.ePL11 = { ok: (st) => ['S', 'I', 'H'].every((n) => atWar(st, n)) && st.dice.FP.some((d) => !d.used && d.f === 'will'), run: (st) => { for (const d of st.dice.FP) if (!d.used && d.f === 'will') d.used = true; } };

// --- eventos de movimiento múltiple (decisión automática por heurística) ---
function whole(st, r, s) { const mv = { units: {}, leaders: {}, nazgul: 0 };
  for (const [n, u] of Object.entries(st.units[r] || {})) if (side(n) === s && u.r + u.e > 0) mv.units[n] = { r: u.r, e: u.e };
  for (const [n, c] of Object.entries(st.leaders[r] || {})) if (side(n) === s) mv.leaders[n] = c;
  if (s === SH && st.nazgul[r]) mv.nazgul = st.nazgul[r]; return mv; }
function paths(st, s, from, maxSteps) { // región -> camino (sin cruzar enemigos ni ejércitos amigos intermedios)
  const nat = Object.keys(st.units[from] || {}).filter((n) => side(n) === s); const res = { [from]: [] }; let fr = [from];
  for (let d = 0; d < maxSteps; d++) { const nx = [];
    for (const x of fr) { if (d > 0 && M.sideUnits(st, x, s) > 0) continue; // no atravesar ejércitos amigos
      for (const y of REG[x].adj) { if (res[y] || M.sideUnits(st, y, M.other(s)) > 0 || !M.canEnter(st, x, y, nat)) continue; res[y] = [...res[x], y]; nx.push(y); } }
    fr = nx; }
  delete res[from]; return res; }
function walk(st, s, from, path, compMove) { let cur = from; for (const to of path) { M.moveForces(st, cur, to, whole(st, cur, s)); if (compMove) for (const c of Object.values(st.comp || {})) if (c.region === cur) c.region = to; M.captureIfEnemy(st, to, s); cur = to; } M.enforceStacking(st, cur, s); return cur; }
function distMap(st, targets) { const d = {}; let fr = [...targets]; for (const t of fr) d[t] = 0; while (fr.length) { const nx = []; for (const x of fr) for (const y of REG[x].adj) if (d[y] === undefined) { d[y] = d[x] + 1; nx.push(y); } fr = nx; } return d; }
const enemyTargets = (st, s) => Object.keys(REG).filter((r) => REG[r].settlement && M.settlementOwner(st, r) === M.other(s));
const armiesOf = (st, s) => Object.keys(st.units).filter((r) => M.sideUnits(st, r, s) > 0);
function gather(st, s, steps, count) { // mover ejércitos que terminan en región con otro ejército amigo (no asediada)
  let moved = 0; const used = new Set();
  for (let i = 0; i < count; i++) { let best = null, bv = -1;
    for (const a of armiesOf(st, s)) { if (used.has(a) || st.besieged[a]) continue;
      const P = paths(st, s, a, steps);
      for (const [to, p] of Object.entries(P)) { if (M.sideUnits(st, to, s) === 0 || st.besieged[to] || to === a) continue;
        const v = M.sideUnits(st, to, s) * 2 + (M.settlementOwner(st, to) === M.other(s) ? 3 : 0) - M.sideUnits(st, a, s) * 0.5; if (v > bv) { bv = v; best = [a, to, p]; } } }
    if (!best) break; used.add(best[1]); walk(st, s, best[0], best[2]); moved++; }
  return moved; }
const canGather = (st, s, steps) => armiesOf(st, s).some((a) => !st.besieged[a] && Object.entries(paths(st, s, a, steps)).some(([to]) => M.sideUnits(st, to, s) > 0 && !st.besieged[to]));
EFFECTS.ePL13 = { ok: (st) => canGather(st, SH, 3), run: (st) => gather(st, SH, 3, 1) };
EFFECTS.ePL10 = { ok: (st) => canGather(st, SH, 2), run: (st) => gather(st, SH, 2, 2) };
EFFECTS.ePL15 = { ok: (st) => ['S', 'I', 'H'].every((n) => atWar(st, n)) && armiesOf(st, SH).length > 0, run: (st) => {
  const dm = distMap(st, enemyTargets(st, SH)); const done = new Set();
  for (let i = 0; i < 4; i++) { let best = null, bv = 0;
    for (const a of armiesOf(st, SH)) { if (done.has(a) || st.besieged[a]) continue; const P = paths(st, SH, a, 1);
      for (const [to, p] of Object.entries(P)) { if (M.sideUnits(st, to, SH) > 0) continue; const g = (dm[a] ?? 99) - (dm[to] ?? 99); if (g > bv) { bv = g; best = [a, to, p]; } } }
    if (!best) break; done.add(best[1]); walk(st, SH, best[0], best[2]); } } };
const compArmies = (st) => [...new Set(Object.values(st.comp || {}).map((c) => c.region))].filter((r) => M.sideUnits(st, r, FP) > 0 && !st.besieged[r]);
EFFECTS.eSH22 = { ok: (st) => compArmies(st).length > 0, run: (st) => { const dm = distMap(st, enemyTargets(st, FP)); let best = null, bv = -99;
  for (const a of compArmies(st)) for (const [to, p] of Object.entries(paths(st, FP, a, 2))) { if (M.sideUnits(st, to, FP) > 0) continue; const g = (dm[a] ?? 99) - (dm[to] ?? 99); if (g > bv) { bv = g; best = [a, p]; } }
  if (best) walk(st, FP, best[0], best[1], true); } };
const mtDest = (st) => { const mt = 'Minas Tirith'; if (M.sideUnits(st, mt, SH) === 0 && !st.besieged[mt] && M.settlementOwner(st, mt) === FP) return mt;
  return REG[mt].adj.find((x) => M.sideUnits(st, x, SH) === 0) || null; };
const rohanArmies = (st) => armiesOf(st, FP).filter((r) => REG[r].nation === 'R' && Object.keys(st.units[r]).some((n) => n === 'R' && (st.units[r][n].r + st.units[r][n].e) > 0));
EFFECTS.eSH5 = { ok: (st) => atWar(st, 'R') && rohanArmies(st).length > 0 && !!mtDest(st), run: (st) => { const to = mtDest(st); const a = rohanArmies(st).sort((x, y) => M.sideUnits(st, y, FP) - M.sideUnits(st, x, FP))[0];
  const mv = whole(st, a, FP); const sieged = !!st.besieged[a]; M.moveForces(st, a, to, mv); for (const c of Object.values(st.comp || {})) if (c.region === a) c.region = to; M.captureIfEnemy(st, to, FP); M.enforceStacking(st, to, FP); if (sieged) delete st.besieged[a]; } };

// --- eventos de daño y reclutamiento (lote 3) ---
const hitsOf = (st, n, need) => { let h = 0; for (let i = 0; i < n; i++) if (roll(st) >= need) h++; return h; };
const biggest = (st, rs, s) => rs.slice().sort((a, b) => M.sideUnits(st, b, s) - M.sideUnits(st, a, s))[0];
const hasNaz = (st, r) => (st.nazgul[r] || 0) > 0;
EFFECTS.ePL2 = { ok: (st) => Object.keys(REG).some((r) => REG[r].nation === 'H' && REG[r].settlement && ownedFree(st, r, SH)), run: (st) => { let k = 0; for (const r of Object.keys(REG)) if (k < 3 && REG[r].nation === 'H' && REG[r].settlement && ownedFree(st, r, SH)) { place(st, 'H', r, 'r', 2); k++; } } };
const brunas = (st) => { const src = Object.keys(REG).filter((r) => r.startsWith('Tierras Brunas')); const out = new Set(); for (const a of src) for (const b of REG[a].adj) if (!src.includes(b) && free(st, b, SH)) out.add(b); return [...out]; };
EFFECTS.ePL3 = { ok: (st) => atWar(st, 'I') && brunas(st).length > 0, run: (st) => { const d = brunas(st).sort((a, b) => M.sideUnits(st, b, SH) - M.sideUnits(st, a, SH))[0]; place(st, 'I', d, 'r', 2); } };
EFFECTS.ePL5 = { ok: (st) => Object.keys(REG).some((r) => REG[r].nation === 'E' && M.isStronghold(r) && M.settlementOwner(st, r) === FP), run: (st) => { for (const r of Object.keys(REG)) if (REG[r].nation === 'E' && M.isStronghold(r) && M.settlementOwner(st, r) === FP && !st.besieged[r]) { const n = Math.min(5, (st.units[r]?.E ? st.units[r].E.r + st.units[r].E.e : 0)); const h = hitsOf(st, n, 6); if (h) applyHits(st, r, FP, h); } } };
EFFECTS.eSH6 = { ok: (st) => ownedFree(st, 'Edoras', FP) || Object.values(st.comp || {}).some((c) => REG[c.region].nation === 'R' && free(st, c.region, FP)), run: (st) => { const r = ownedFree(st, 'Edoras', FP) ? 'Edoras' : Object.values(st.comp).find((c) => REG[c.region].nation === 'R' && free(st, c.region, FP)).region; place(st, 'R', r, best(st, 'R')); place(st, 'R', r, 'l'); } };
const mixedSH = (st) => armiesOf(st, SH).filter((r) => Object.keys(st.units[r]).filter((n) => side(n) === SH && st.units[r][n].r + st.units[r][n].e > 0).length >= 2);
EFFECTS.eSH10 = { ok: (st) => mixedSH(st).length > 0, run: (st) => { const r = biggest(st, mixedSH(st), SH); applyHits(st, r, SH, hitsOf(st, 5, 5)); } };
const coastFP = (st) => armiesOf(st, FP).filter((r) => REG[r].port && !st.besieged[r]);
EFFECTS.eSH14 = { ok: (st) => atWar(st, 'E') && coastFP(st).length > 0, run: (st) => { place(st, 'E', coastFP(st)[0], best(st, 'E'), 2); } };
const ithi = ['Osgiliath', 'Ithilien del Sur', 'Ithilien del Norte'];
EFFECTS.eSH23 = { ok: (st) => ithi.some((r) => M.sideUnits(st, r, SH) > 0), run: (st) => { const r = biggest(st, ithi.filter((x) => M.sideUnits(st, x, SH) > 0), SH); applyHits(st, r, SH, hitsOf(st, 3, 5)); if (M.sideUnits(st, 'Osgiliath', FP) > 0 && M.sideUnits(st, 'Osgiliath', SH) === 0) { place(st, 'G', 'Osgiliath', best(st, 'G')); place(st, 'G', 'Osgiliath', 'l'); } } };
const nazFront = (st) => Object.keys(st.nazgul).filter((r) => hasNaz(st, r) && M.sideUnits(st, r, SH) > 0 && (M.sideUnits(st, r, FP) > 0 || REG[r].adj.some((x) => M.sideUnits(st, x, FP) > 0)));
EFFECTS.cPL17 = { ok: (st) => nazFront(st).length > 0, run: (st) => { const r = nazFront(st)[0]; const tgt = M.sideUnits(st, r, FP) > 0 ? r : REG[r].adj.find((x) => M.sideUnits(st, x, FP) > 0); applyHits(st, tgt, FP, hitsOf(st, Math.min(5, st.nazgul[r] + (st.minions?.rey === r ? 1 : 0)), 5)); } };
EFFECTS.cSH13 = { ok: (st) => !!st.comp?.Boromir && REG[st.comp.Boromir.region].nation === 'G' && free(st, st.comp.Boromir.region, FP), run: (st) => { place(st, 'G', st.comp.Boromir.region, best(st, 'G')); drawFrom(st, FP, 'strat'); drawFrom(st, FP, 'strat'); } };
const nazNearComp = (st) => Object.keys(st.nazgul).filter((r) => hasNaz(st, r) && [r, ...REG[r].adj].some((x) => Object.values(st.comp || {}).some((c) => c.region === x) && M.sideUnits(st, x, FP) > 0));
EFFECTS.cSH15 = { ok: (st) => nazNearComp(st).length > 0, run: (st) => { const r = nazNearComp(st)[0]; let k = hitsOf(st, Math.min(5, st.nazgul[r]), 5); k = Math.min(k, st.nazgul[r]); st.nazgul[r] -= k; st.reserves.S.z += k; if (st.nazgul[r] <= 0) delete st.nazgul[r];
  const fort = Object.keys(REG).find((x) => REG[x].nation === 'S' && M.isStronghold(x) && M.settlementOwner(st, x) === SH); if (st.nazgul[r] && fort) { st.nazgul[fort] = (st.nazgul[fort] || 0) + st.nazgul[r]; delete st.nazgul[r]; } } };

// --- eventos de Búsqueda, Nazgûl y Compañeros (lote 4) ---
import * as F from './engine4.js';
// FAQ 2ª ed. (p.11): «Asentamiento PL/Sombra» en una carta = el del dueño original, sin importar el control actual
const origPL = (r) => !!REG[r]?.settlement && REG[r].settlement !== 'fort' && !!REG[r].nation && ['E', 'D', 'N', 'R', 'G'].includes(REG[r].nation);
const FELL_HERE_PL = (st) => origPL(st.fellowship.region);
const FELL_CTL_PL = (st) => ['C', 'B'].includes(REG[st.fellowship.region].settlement) && M.settlementOwner(st, st.fellowship.region) === FP; // texto explícito: Ciudad/Baluarte controlado por los PL
const isCommSpecial = (t) => t.side === FP;
function huntByCard(st, noReduce, killComp) {
  const f = st.fellowship; const t = F.drawTile(st); if (t.v === 'eye' || isCommSpecial(t)) return null;
  const ctl = {}; if (noReduce) ctl.reduce = () => 0;
  if (killComp) ctl.casualty = () => 'companion';
  return F.resolveTile(st, t, 0, ctl); }
const notInPL = (st) => st.fellowship.mordorStep < 0 && !FELL_HERE_PL(st);
EFFECTS.cPL11 = { ok: notInPL, run: (st) => { huntByCard(st); } };
EFFECTS.cPL16 = { ok: notInPL, run: (st) => { huntByCard(st, true); } };
EFFECTS.cPL20 = { ok: (st) => notInPL(st) && st.fellowship.members.length > 0, run: (st) => { huntByCard(st, false, true); } };
EFFECTS.cPL10 = { ok: (st) => !st.fellowship.hidden && st.fellowship.mordorStep < 0, run: (st) => { const f = st.fellowship; const t = F.drawTile(st); if (t.v === 'eye' || isCommSpecial(t)) return;
  if (f.guide === 'Gollum') { f.corruption++; return; }
  const n = typeof t.v === 'number' ? t.v : 0; const ms = f.members.filter((m) => m !== f.guide).concat(f.members.includes(f.guide) ? [f.guide] : []).sort((a, b) => 0);
  for (let i = 0; i < n && f.members.length > 0; i++) { const m = f.members.filter((x) => x !== f.guide)[0] || f.members[0]; f.members = f.members.filter((x) => x !== m); st.comp[m] = { region: f.region }; if (f.guide === m) f.guide = F.bestGuideCandidates(st)[0]; } } };
// Nazgûl
const nazMoveOk = (st) => Object.keys(st.nazgul).length > 0;
const pLStrong = (st, r) => M.isStronghold(r) && M.settlementOwner(st, r) === FP && !(st.besieged[r]);
function moveAllNaz(st, to) { for (const r of Object.keys(st.nazgul)) if (r !== to) { M.moveForces(st, r, to, { nazgul: st.nazgul[r] }); } }
EFFECTS.cPL8 = { ok: (st) => st.fellowship.progress >= 1 && st.fellowship.mordorStep < 0 && nazMoveOk(st) && !pLStrong(st, st.fellowship.region), run: (st) => { const f = st.fellowship; moveAllNaz(st, f.region); f.hidden = false; f.known = f.region; } };
EFFECTS.cPL9 = { ok: (st) => st.fellowship.progress >= 1 && st.fellowship.mordorStep < 0 && nazMoveOk(st) && !pLStrong(st, st.fellowship.region), run: (st) => { const f = st.fellowship; moveAllNaz(st, f.region);
  const h = F.huntRoll(st, {}); if (h.hits > 0) { const t = F.drawTile(st); F.resolveTile(st, t, h.hits, {}); } } };
EFFECTS.cPL2 = { ok: nazMoveOk, run: (st) => { const cands = armiesOf(st, SH).filter((r) => !pLStrong(st, r)); if (!cands.length) return;
  const to = cands.sort((a, b) => (REG[b].adj.some((x) => M.sideUnits(st, x, FP) > 0) ? 10 : 0) + M.sideUnits(st, b, SH) - ((REG[a].adj.some((x) => M.sideUnits(st, x, FP) > 0) ? 10 : 0) + M.sideUnits(st, a, SH)))[0]; moveAllNaz(st, to); } };
// Compañeros
function reachCompanions(st, from, k) { const seen = { [from]: 0 }; let fr = [from]; for (let d = 0; d < k; d++) { const nx = []; for (const x of fr) for (const y of WM.adjN(st, x, 'comp')) { if (seen[y] !== undefined) continue; if (M.sideUnits(st, y, SH) > 0 && !(st.besieged[y] && M.settlementOwner(st, y) === FP)) continue; seen[y] = d + 1; nx.push(y); } fr = nx; } return Object.keys(seen); }
function scoreDest(st, r, from) { let v = 0; const rg = REG[r]; if (rg.settlement && rg.nation && NATIONS_FP(rg.nation) && M.settlementOwner(st, r) === FP) v += st.pol[rg.nation].active ? 1 : 4; if (r === from) v -= 3; return v + (M.sideUnits(st, r, FP) > 0 ? 1 : 0); }
const NATIONS_FP = (n) => ['E', 'D', 'N', 'R', 'G'].includes(n);
const CN = { Legolas: 'E', Gimli: 'D', Boromir: 'G' };
function actComp(st, r, m) { const rg = REG[r]; if (CN[m] && CN[m] !== rg.nation) return; if (rg.settlement && rg.nation && NATIONS_FP(rg.nation) && M.settlementOwner(st, r) === FP) st.pol[rg.nation].active = true; }
function sepOne(st, extra, lvlOverride) { const f = st.fellowship; const cand = f.members.filter((m) => m !== f.guide); if (!cand.length) return null;
  const m = cand.sort((a, b) => (CH_L(b) - CH_L(a)))[0]; const range = f.progress + (lvlOverride ?? CH_L(m)) + extra;
  const dest = reachCompanions(st, f.region, range).sort((a, b) => scoreDest(st, b, f.region) - scoreDest(st, a, f.region))[0];
  f.members = f.members.filter((x) => x !== m); st.comp[m] = { region: dest }; actComp(st, dest, m); return [m, dest]; }
const CH_L = (m) => (CHARS.companions[m]?.level ?? 0);
import CHARS from './characters.js';
function moveGroup(st, extra, lvlOverride) { const groups = {}; for (const [m, c] of Object.entries(st.comp)) (groups[c.region] = groups[c.region] || []).push(m); let best = null, bv = -99;
  for (const [r, ms] of Object.entries(groups)) { const lv = lvlOverride ?? Math.max(...ms.map(CH_L)); for (const d of reachCompanions(st, r, lv + extra)) { const v = scoreDest(st, d, r); if (v > bv) { bv = v; best = [r, ms, d]; } } }
  if (!best) return null; for (const m of best[1]) { st.comp[m].region = best[2]; actComp(st, best[2], m); } return best; }
const canSep = (st) => st.fellowship.mordorStep < 0 && st.fellowship.members.filter((m) => m !== st.fellowship.guide).length > 0;
const hasComp = (st) => Object.keys(st.comp || {}).length > 0;
EFFECTS.cSH0 = { ok: (st) => canSep(st) || hasComp(st), run: (st) => { if (!(canSep(st) && sepOne(st, 2))) moveGroup(st, 2); } };
EFFECTS.cSH11 = { ok: (st) => canSep(st) || hasComp(st), run: (st) => { if (!(canSep(st) && sepOne(st, 0, 4))) moveGroup(st, 0, 4); } };
EFFECTS.cSH8 = { ok: (st) => canSep(st), run: (st) => { sepOne(st, 1); heal(st, 1); } };
EFFECTS.cSH16 = { ok: canSep, run: (st) => { const r = sepOne(st, 1); if (r && ['Gimli', 'Legolas'].includes(r[0]) && ['Valle', 'Erebor', 'Reino del Bosque'].includes(r[1])) { for (const n of ['D', 'N']) st.pol[n].active = true; for (const n of ['D', 'E', 'N']) M.politicalAdvance(st, n, 1, true); } } };
const warIf = (st, ns, regs) => { if (Object.values(st.comp).some((c) => regs.includes(c.region))) for (const n of ns) { st.pol[n].active = true; st.pol[n].step = 0; } };
EFFECTS.eSH9 = { ok: hasComp, run: (st) => { moveGroup(st, 0); warIf(st, ['D'], ['Erebor', 'Ered Luin']); } };
EFFECTS.eSH19 = { ok: hasComp, run: (st) => { moveGroup(st, 0); warIf(st, ['N'], ['La Comarca', 'Bree']); } };

// --- cartas 'sobre la mesa' (st.table) y eventos varios (lote 5) ---
const onTable = (st, i) => (st.table?.FP || []).some((x) => x.d === 'char' && x.i === i);
const members = (st) => st.fellowship.members;
EFFECTS.cSH3 = { table: true, ok: (st) => members(st).includes('Boromir') && !onTable(st, 3), run: () => {} };
EFFECTS.cSH12 = { table: true, ok: (st) => (members(st).includes('Gimli') || members(st).includes('Legolas')) && !onTable(st, 12), run: () => {} };
EFFECTS.cSH17 = { table: true, ok: (st) => members(st).includes('Gandalf el Gris') && !onTable(st, 17), run: () => {} };
EFFECTS.cSH22 = { table: true, ok: (st) => !onTable(st, 22), run: () => {} };
EFFECTS.ePL7 = { ok: (st) => ['E', 'D', 'N', 'R', 'G'].some((n) => !atWar(st, n) && (REG[st.fellowship.region].nation === n || Object.values(st.comp || {}).some((c) => REG[c.region].nation === n))),
  run: (st) => { const n = ['E', 'D', 'N', 'R', 'G'].find((x) => !atWar(st, x) && (REG[st.fellowship.region].nation === x || Object.values(st.comp || {}).some((c) => REG[c.region].nation === x))); st.pol[n].step++; if (st.pol[n].step > 3) st.pol[n].step = 3; 
    for (const r of Object.keys(st.units)) { const u = st.units[r][n]; if (u && u.r + u.e > 0) { if (u.r > 0) u.r--; else u.e--; st.out = (st.out || 0) + 1; if (u.r + u.e === 0) delete st.units[r][n]; break; } } } };
EFFECTS.cSH18 = { ok: (st) => !!st.comp?.Trancos && Object.entries(st.units[st.comp.Trancos.region] || {}).some(([n, u]) => side(n) === FP && u.r > 0 && st.reserves[n].e > 0), run: (st) => { const r = st.comp.Trancos.region; const [n, u] = Object.entries(st.units[r]).find(([n, u]) => side(n) === FP && u.r > 0 && st.reserves[n].e > 0); u.r--; st.reserves[n].r++; st.reserves[n].e--; u.e++; drawFrom(st, FP, 'strat'); drawFrom(st, FP, 'strat'); } };
EFFECTS.cSH10 = { ok: (st) => !!st.comp?.Trancos && M.sideUnits(st, st.comp.Trancos.region, FP) > 0 && ['G', 'R'].includes(REG[st.comp.Trancos.region].nation), run: (st) => { const ts = [F.drawTile(st), F.drawTile(st), F.drawTile(st)]; const eyes = ts.filter((t) => t.v === 'eye');
  if (eyes.length === 3) { delete st.comp.Trancos; } else for (const t of eyes) { const i = st.hunt.used.lastIndexOf(t); if (i >= 0) st.hunt.used.splice(i, 1); } // ojos descartados de forma permanente
  if (eyes.length < 3) for (const t of ts) if (t.v !== 'eye') { const i = st.hunt.used.lastIndexOf(t); if (i >= 0) st.hunt.used.splice(i, 1); st.hunt.pool.push(t); }
  if (eyes.length === 3) for (const t of ts) { const i = st.hunt.used.lastIndexOf(t); if (i >= 0) st.hunt.used.splice(i, 1); st.hunt.pool.push(t); } } };
const toDests = ['Erech', 'Lamedon', 'Pelargir'];
EFFECTS.cSH20 = { ok: (st) => !!st.comp?.Trancos && REG[st.comp.Trancos.region].nation === 'R', run: (st) => { const from = st.comp.Trancos.region; const to = toDests.find((d) => REG[d] && M.sideUnits(st, d, SH) === 0) || toDests.find((d) => REG[d]);
  for (const c of Object.values(st.comp)) if (c.region === from) c.region = to; if (M.sideUnits(st, to, SH) > 0) { const h = roll(st); applyHits(st, to, SH, h); if (M.sideUnits(st, to, SH) > 0) applyHits(st, to, SH, 99); }
  if (M.sideUnits(st, to, SH) === 0 && free(st, to, FP)) { place(st, 'G', to, 'r', 3); M.captureIfEnemy(st, to, FP); } } };

const onTblS = (st, d, i) => (st.table?.FP || []).some((x) => x.d === d && x.i === i);
EFFECTS.eSH15 = { table: true, ok: (st) => !onTblS(st, 'strat', 15), run: (st) => { M.politicalAdvance(st, 'N', 1, false); } };
EFFECTS.eSH20 = { table: true, ok: (st) => !onTblS(st, 'strat', 20), run: (st) => { M.politicalAdvance(st, 'E', 1, false); } };

const onTblSH = (st, d, i) => (st.table?.SH || []).some((x) => x.d === d && x.i === i);
EFFECTS.cPL15 = { table: true, ok: (st) => st.fellowship.mordorStep < 0 && !onTblSH(st, 'char', 15), run: () => {} };
EFFECTS.ePL20 = { table: true, ok: (st) => !onTblSH(st, 'strat', 20), run: () => {} };
EFFECTS.ePL8 = { table: true, ok: (st) => !onTblSH(st, 'strat', 8) && !!st.besieged['Minas Tirith'] && st.besieged['Minas Tirith'].def === FP,
  run: (st) => { const l = st.leaders['Minas Tirith'] || {}; const k = Object.keys(l).find((n) => side(n) === FP); if (k) { l[k]--; if (!l[k]) delete l[k]; } } };
EFFECTS.ePL22 = { ok: (st) => atWar(st, 'H') && ['Rhûn del Este', 'Khand', 'Rhûn del Sur', 'Rhûn del Norte'].some((r) => free(st, r, SH)), run: (st) => { const r = ['Rhûn del Este', 'Khand', 'Rhûn del Sur', 'Rhûn del Norte'].find((x) => free(st, x, SH)); place(st, 'H', r, 'r', 5); } };

// --- lote 6: eventos restantes ---
const sarumanIn = (st) => !!st.minions?.saruman;
const wkIn = (st) => !!st.minions?.rey;
const aragornIn = (st) => !!st.comp?.Aragorn || st.fellowship.members.includes('Aragorn');
const aragornRegion = (st) => st.comp?.Aragorn?.region || (st.fellowship.members.includes('Aragorn') ? st.fellowship.region : null);
function recruitNaz(st, r, k) { for (let i = 0; i < k; i++) M.recruit(st, 'S', r, 'z'); }
EFFECTS.ePL12 = { ok: (st) => wkIn(st) && M.sideUnits(st, 'Angmar', FP) === 0, run: (st) => { const from = st.minions.rey; if (from !== 'Angmar') M.moveForces(st, from, 'Angmar', { units: {}, leaders: { S: 2 }, nazgul: 0 }); st.minions.rey = 'Angmar'; place(st, 'S', 'Angmar', 'r', 2); place(st, 'S', 'Angmar', 'e', 1); } };
EFFECTS.ePL17 = { ok: (st) => sarumanIn(st), run: (st) => { if (ownedFree(st, 'Tierras Brunas del Norte', SH)) place(st, 'I', 'Tierras Brunas del Norte', 'r', 2); if (ownedFree(st, 'Tierras Brunas del Sur', SH)) place(st, 'I', 'Tierras Brunas del Sur', 'r', 2); if (ownedFree(st, 'Orthanc', SH)) for (let i = 0; i < 2; i++) place(st, 'I', 'Orthanc', st.reserves.I.e > 0 ? 'e' : 'r'); } };
EFFECTS.ePL21 = { ok: (st) => aragornIn(st), run: (st) => { if (ownedFree(st, 'Minas Morgul', SH)) { place(st, 'S', 'Minas Morgul', 'r', 5); recruitNaz(st, 'Minas Morgul', 1); } } };
EFFECTS.ePL1 = { ok: (st) => atWar(st, 'H') && M.sideUnits(st, 'Umbar', SH) > 0, run: (st) => {
  const dst = ['Pelargir', 'Dol Amroth'].sort((a, b) => M.sideUnits(st, b, FP) - M.sideUnits(st, a, FP))[0];
  const sieged0 = !!st.besieged[dst]; const mv = whole(st, 'Umbar', SH); mv.nazgul = 0; M.moveForces(st, 'Umbar', dst, mv); M.enforceStacking(st, dst, SH); M.captureIfEnemy(st, dst, SH);
  // batalla real (motor de batalla): el atacante no puede cesar salvo que el ejército PL ya estuviera asediado
  if (M.sideUnits(st, dst, FP) > 0) { st.pendingFrom = 'Umbar'; st.cardBattle = true; battleStart(st, dst, SH, SH, { noCease: !sieged0, cardAttack: 'Corsarios de Umbar' }); } } };
const sieger = (st, nat) => Object.keys(st.besieged).filter((r) => st.besieged[r]?.def === FP && Object.keys(st.units[r] || {}).some((n) => n === nat && (st.units[r][n].r + st.units[r][n].e) > 0));
// Sieges of Middle-earth sustituye el texto de estas dos cartas: hasta 2 Ingenios y asedio normal (sin 3 rondas); 1ª ronda sin Hazaña heroica y sin carta de Combate PL salvo con un Compañero
const sgCard = (st, r, name) => { st.pendingFrom = null; st.cardBattle = true;
  if (SG.on(st)) engNext(st, { r, left: 2, bo: { siege: true, noPLCard1: true, noHF1: true, cardAttack: name } });
  else battleStart(st, r, SH, SH, { siege: true, rounds3: true, noPLCard1: true, cardAttack: name }); };
EFFECTS.ePL4 = { ok: (st) => sarumanIn(st) && sieger(st, 'I').length > 0, run: (st) => sgCard(st, sieger(st, 'I')[0], 'Los Combatientes Uruk-hai') };
EFFECTS.cPL1 = { ok: (st) => wkIn(st) && st.besieged[st.minions.rey]?.def === FP && M.sideUnits(st, st.minions.rey, SH) > 0, run: (st) => sgCard(st, st.minions.rey, 'Grond, Martillo Infernal') };
const unBesieged = (st) => Object.keys(st.besieged).filter((r) => st.besieged[r]?.def === FP && M.sideUnits(st, r, SH) > 0 && M.sideUnits(st, r, FP) > 0 && REG[r].adj.some((x) => M.sideUnits(st, x, FP) > 0));
EFFECTS.eSH13 = { ok: (st) => unBesieged(st).length > 0, run: (st) => { const r = unBesieged(st)[0]; const n = Math.max(1, Math.min(5, M.sideUnits(st, r, SH)) - M.sideUnits(st, r, FP)); applyHits(st, r, SH, hitsOf(st, n, 5)); } };
EFFECTS.eSH11 = { table: true, ok: (st) => { const r = aragornRegion(st); return !!r && !onTblS(st, 'strat', 11) && M.sideUnits(st, r, FP) > 0 && !REG[r].nation; }, run: () => {} };
EFFECTS.cPL0 = { table: true, ok: (st) => sarumanIn(st) && !onTblSH(st, 'char', 0), run: () => {} };
EFFECTS.cPL4 = { table: true, ok: (st) => sarumanIn(st) && !onTblSH(st, 'char', 4), run: () => {} };
EFFECTS.cPL3 = { ok: (st) => !st.fellowship.hidden && st.fellowship.region === 'Moria' && st.fellowship.mordorStep < 0, run: (st) => { const f = st.fellowship; const t = F.drawTile(st); if (t.v === 'eye') return; if (FELL_CTL_PL(st)) t.reveal = false; F.resolveTile(st, t, 0, {}); } };
EFFECTS.cPL18 = { table: true, ok: (st) => !onTblSH(st, 'char', 18) && !(FELL_CTL_PL(st) && !st.fellowship.hidden), run: () => {} };
EFFECTS.cPL5 = { ok: (st) => !st.fellowship.hidden && st.fellowship.members.length > 0, run: (st) => { const f = st.fellowship; if (f.guide === 'Gollum') { f.corruption++; return; }
  const ms = f.members; const m = ms[Math.floor(rand(st) * ms.length)]; const lv = CH_L(m);
  if (f.corruption + lv >= 12 || (lv >= 2 && f.corruption >= 6)) { f.members = ms.filter((x) => x !== m); if (f.guide === m) f.guide = F.bestGuideCandidates(st)[0]; } else f.corruption += lv; } };
EFFECTS.cPL6 = { ok: (st) => st.fellowship.progress >= 1 && st.fellowship.mordorStep < 0, run: (st) => { const f = st.fellowship; const to = REG[f.region].adj.filter((x) => M.sideUnits(st, x, SH) === 0 || true)[0]; if (to) { f.region = to; f.hidden = true; f.known = to; } } };
EFFECTS.cPL14 = { ok: (st) => wkIn(st), run: (st) => { const r = st.minions.rey; recruitNaz(st, r, Math.min(2, st.reserves.S.z)); } };
EFFECTS.cSH2 = { ok: (st) => st.dice.FP.some((d) => !d.used && d.f === 'char'), run: (st) => { const d = st.dice.FP.find((x) => !x.used && x.f === 'char'); d.f = 'will'; if (st.fellowship.region === 'Lórien' && M.settlementOwner(st, 'Lórien') === FP) heal(st, 1); } };
const entsOk = (st) => !!st.whiteIn && Object.values(st.comp || {}).some((c) => c.region === 'Fangorn');
function entsRun(st) { const sh = M.sideUnits(st, 'Orthanc', SH); if (sh > 0) { const h = hitsOf(st, 3, 4); applyHits(st, 'Orthanc', SH, h); if (M.sideUnits(st, 'Orthanc', SH) === 0) { st.nazgul.Orthanc = 0; delete st.nazgul.Orthanc; } }
  else if (st.minions?.saruman === 'Orthanc') { st.minions.saruman = null; delete st.minions.saruman; st.diceCount.SH = Math.max(7, st.diceCount.SH - 1); const l = st.leaders.Orthanc; if (l?.I) delete l.I; } }
for (const k of ['cSH6', 'cSH19', 'cSH21']) EFFECTS[k] = { ok: entsOk, run: entsRun };
// hooks para cartas de mesa
export const tableHas = (st, s, d, i) => (st.table?.[s] || []).some((x) => x.d === d && x.i === i);
export function tableDiscard(st, s, d, i) { const t = st.table?.[s] || []; const k = t.findIndex((x) => x.d === d && x.i === i); if (k >= 0) st.cards[s].discard.push(t.splice(k, 1)[0]); return k >= 0; }

// --- elecciones del jugador en eventos de reclutamiento (el motor no decide por él) ---
const KN = { r: 'Regular', e: 'Élite' };
const kindsOf = (st, n) => ['r', 'e'].filter((k) => st.reserves[n][k] > 0);
const regKind = (st, n, regs, tag) => regs.flatMap((r) => kindsOf(st, n).map((k) => ({ id: `${r}|${k}`, label: `${tag || ''}${r} · ${KN[k]}` })));
const pk = (ch) => { const [r, k, m] = String(ch).split('|'); return { r, k, m }; };
const wk = (st, f) => { const o = EFFECTS[f]; return o; };
const patch = (key, optsFn, runFn) => { EFFECTS[key].opts = optsFn; EFFECTS[key].run = runFn; };
patch('eSH3', (st) => regKind(st, 'R', Object.keys(REG).filter((r) => REG[r].nation === 'R' && REG[r].settlement && ownedFree(st, r, FP))),
  (st, s, ch) => { const { r, k } = ch ? pk(ch) : { r: 'Edoras', k: best(st, 'R') }; place(st, 'R', r, k); place(st, 'R', r, 'l'); });
patch('ePL0', (st) => regKind(st, 'I', armiesOf(st, SH)),
  (st, s, ch) => { const { r, k } = ch ? pk(ch) : { r: armyRegion(st, SH), k: best(st, 'I') }; place(st, 'I', r, k); });
patch('ePL16', (st) => regKind(st, 'S', armiesOf(st, SH)),
  (st, s, ch) => { const { r, k } = ch ? pk(ch) : { r: armyRegion(st, SH), k: best(st, 'S') }; place(st, 'S', r, k); });
patch('eSH14', (st) => coastFP(st).map((r) => ({ id: r, label: r })),
  (st, s, ch) => { place(st, 'E', ch || coastFP(st)[0], best(st, 'E'), 2); });
// Colinas: ePL18 elige Monte Gram o Moria
patch('ePL18', (st) => ['Monte Gram', 'Moria'].filter((r) => free(st, r, SH)).map((r) => ({ id: r, label: r })),
  (st, s, ch) => { const r = ch || (free(st, 'Monte Gram', SH) ? 'Monte Gram' : 'Moria'); place(st, 'S', r, best(st, 'S'), 2); if (st.reserves.S.z > 0) { st.reserves.S.z--; st.nazgul[r] = (st.nazgul[r] || 0) + 1; } });
// ePL3: región libre adyacente a Tierras Brunas; opcionalmente mover hasta 4 unidades de Isengard desde las Tierras Brunas
const brunasSrc = (st) => Object.keys(REG).filter((r) => r.startsWith('Tierras Brunas'));
patch('ePL3', (st) => brunas(st).flatMap((r) => [{ id: `${r}||0`, label: `${r} · solo reclutar` }, ...(brunasSrc(st).some((b) => st.units[b]?.I && st.units[b].I.r + st.units[b].I.e > 0) ? [{ id: `${r}||1`, label: `${r} · reclutar y mover hasta 4 unidades desde Tierras Brunas` }] : [])]),
  (st, s, ch) => { const { r, m } = ch ? pk(ch) : { r: brunas(st).sort((a, b) => M.sideUnits(st, b, SH) - M.sideUnits(st, a, SH))[0], m: '0' }; place(st, 'I', r, 'r', 2);
    if (m === '1') { let left = 4; for (const b of brunasSrc(st)) { if (!REG[b].adj.includes(r)) continue; const u = st.units[b]?.I; while (u && left > 0 && u.e > 0) { u.e--; M.unitsAt(st, r).I = M.unitsAt(st, r).I || { r: 0, e: 0 }; M.unitsAt(st, r).I.e++; left--; } while (u && left > 0 && u.r > 0) { u.r--; M.unitsAt(st, r).I = M.unitsAt(st, r).I || { r: 0, e: 0 }; M.unitsAt(st, r).I.r++; left--; } } M.enforceStacking(st, r, SH); } M.captureIfEnemy(st, r, SH); });

// Fosos de Mordor: el jugador elige 3 Baluartes de Sauron (cada elección = un Baluarte; se repite hasta 3)
const SAURON_SH = ['Barad-Dûr', 'Minas Morgul', 'Morannon', 'Dol Guldur', 'Moria', 'Monte Gundabad', 'Angmar'];
patch('ePL9', (st) => { const ok = SAURON_SH.filter((r) => ownedFree(st, r, SH)); return ok.length <= 3 ? [] : ok.map((r) => ({ id: r, label: r })); },
  (st, s, ch) => { const ok = SAURON_SH.filter((r) => ownedFree(st, r, SH)); const first = ch ? [ch, ...ok.filter((r) => r !== ch)] : ok; let k = 0; for (const r of first) if (k < 3) { place(st, 'S', r, 'r', 2); k++; } });
// La Sabiduría de Elrond: el jugador elige la Nación PL a activar y avanzar
const elrondNats = (st) => ['E', 'D', 'N', 'R', 'G'].filter((x) => st.pol[x].step > 0);
patch('eSH2', (st) => elrondNats(st).map((n) => ({ id: n, label: { E: 'Elfos', D: 'Enanos', N: 'El Norte', R: 'Rohan', G: 'Gondor' }[n] })),
  (st, s, ch) => { const n = ch || elrondNats(st).sort((a, b) => st.pol[a].step - st.pol[b].step)[0]; if (n) M.politicalAdvance(st, n, 1, true); });

// El Ataque de los Nazgûl: el jugador PL elige entre descartar una carta de Evento de Personaje PL de la mesa o hacer la tirada de Búsqueda
patch('cPL9', (st) => { const t = (st.table?.FP || []).map((x, i) => ({ x, i })).filter((o) => o.x.d === 'char'); if (!t.length) return []; return [{ id: 'roll', label: 'Hacer la tirada de Búsqueda' }, ...t.map((o) => ({ id: 'T' + o.i, label: `Descartar «${CARD_TEXT[cardKey(FP, 'char', o.x.i)]?.title || o.x.i}» de la mesa` }))]; },
  (st, s, ch) => { const f = st.fellowship; moveAllNaz(st, f.region);
    if (ch && ch[0] === 'T') { const x = st.table.FP.splice(+ch.slice(1), 1)[0]; st.cards.FP.discard.push(x); return; }
    const h = F.huntRoll(st, {}); if (h.hits > 0) { const t = F.drawTile(st); F.resolveTile(st, t, h.hits, {}); } });

// ======================================================================
// Cadenas de elección (el jugador decide paso a paso; la IA lo hace con su autoaprendizaje en `pick`)
// ======================================================================
const CHAIN = {}, CONT = {};
CHAIN.palantir = (st, d, id) => { if (id !== 'no') { drawFrom(st, SH, id); st.sg.ptok--; } };
export function palantirPick(st) { SP(st, SH, 'Piedra vidente (Palantír): ¿robar 1 carta de uno de tus mazos? (se descarta la ficha)', [{ id: 'strat', label: 'Mazo de Estrategia' }, { id: 'char', label: 'Mazo de Personaje' }, { id: 'no', label: 'No usarla' }], 'palantir', {}); }
CHAIN.golDisc = (st, d, id) => { if (id !== 'x') { const h = st.cards.FP.hand, k = h.findIndex((c) => `${c.d}${c.i}` === id); if (k >= 0) st.cards.FP.discard.push(h.splice(k, 1)[0]); d.k--; } smeagolNext(st, d); };
function smeagolNext(st, d) { const h = st.cards.FP.hand; if (d.k <= 0 || !h.length) { st.gol.pos = null; st.gol.dice = []; st.gol.gone = true; st.gol.wand = false; st.events.push({ turn: st.turn, side: SH, text: 'Sméagol es el Guía: Gollum sale del juego', kind: 'gollum', auto: true }); return; }
  SP(st, FP, `Sméagol es el Guía y Gollum está en juego: descarta un Evento (quedan ${d.k})`, h.map((c) => ({ id: `${c.d}${c.i}`, label: `${CARD_TEXT[cardKey(FP, c.d, c.i)]?.title || 'carta'}` })), 'golDisc', d); }
export function smeagolDiscard(st, k) { smeagolNext(st, { k }); }
CONT.engBattle = (st, d) => battleStart(st, d.r, SH, SH, d.bo);
CHAIN.engP = (st, d, id) => { if (id !== 'none') { const t = SG.placeTargets(st, id).find((x) => x.region === d.r); if (t) SG.place(st, d.r, id, t.from); d.left--; } else d.left = 0; engNext(st, d); };
function engNext(st, d) { const opts = ['T', 'C'].filter((k) => SG.placeTargets(st, k).some((x) => x.region === d.r)).map((k) => ({ id: k, label: k === 'T' ? 'Torre de asedio' : 'Catapulta' }));
  if (d.left <= 0 || !opts.length) return CONT.engBattle(st, d); opts.push({ id: 'none', label: 'No colocar más Ingenios' }); SP(st, SH, `Coloca un Ingenio de asedio en el Ejército (hasta ${d.left})`, opts, 'engP', d); }
HOOK.chain = (st, d, id) => CHAIN[d.step](st, d, id);
const SP = (st, side, title, opts, step, d) => { d.step = step; return HOOK.startPick(st, side, title, opts, 'chain', d); };
const lab = (r) => r;
const nazDests = (st) => { const set = new Set([st.fellowship.region]); for (const r of Object.keys(REG)) if (REG[r].settlement || M.sideUnits(st, r, SH) > 0 || M.sideUnits(st, r, FP) > 0) set.add(r); return [...set]; };
function nazStart(st, then, ctx = {}) { const src = {}; for (const [r, n] of Object.entries(st.nazgul)) if (n > 0) src[r] = n; nazSrc(st, { src, then, ctx }); }
function nazSrc(st, d) { const opts = Object.entries(d.src).filter(([, n]) => n > 0).map(([r, n]) => ({ id: r, label: `${r} · ${n} Nazgûl` }));
  if (!opts.length) return CONT[d.then](st, d.ctx);
  opts.push({ id: '__done', label: 'Terminar el movimiento de Nazgûl' }); SP(st, SH, 'Mueve algunos o todos los Nazgûl: ¿desde dónde?', opts, 'nzS', d); }
CHAIN.nzS = (st, d, id) => { if (id === '__done') return CONT[d.then](st, d.ctx); d.from = id; const n = d.src[id];
  if (n > 1) SP(st, SH, `¿Cuántos Nazgûl mueves desde ${id}?`, Array.from({ length: n }, (_, i) => ({ id: String(n - i), label: String(n - i) })), 'nzC', d); else CHAIN.nzC(st, d, '1'); };
CHAIN.nzC = (st, d, id) => { d.cnt = +id; SP(st, SH, `Destino de ${id} Nazgûl desde ${d.from}`, nazDests(st).filter((r) => r !== d.from).map((r) => ({ id: r, label: lab(r) })), 'nzD', d); };
CHAIN.nzD = (st, d, id) => { M.moveForces(st, d.from, id, { nazgul: d.cnt }); d.src[d.from] -= d.cnt; if (st.fellowship && !st.fellowship.hidden) {} nazSrc(st, d); };
// ---- movimiento / ataque de Ejércitos por carta ----
const armyHas = (st, pred, r) => pred === 'naz' ? (st.nazgul[r] || 0) > 0 : pred === 'wk' ? st.minions?.rey === r : true;
function armyStart(st, s, { pred, moves, attacks, then }, ctx = {}) { armyStep(st, { s, pred, moves, attacks, used: [], then, ctx }); }
function armyOptsOf(st, d) { const out = [];
  for (const r of Object.keys(st.units)) { if (d.used.includes(r) || M.sideUnits(st, r, d.s) === 0 || !armyHas(st, d.pred, r) || st.besieged[r]) continue;
    const ds = HOOK.armyDests(st, d.s, r).filter((x) => (x.att ? d.attacks > 0 : d.moves > 0)); if (ds.length) out.push(r); } return out; }
function armyStep(st, d) { const rs = armyOptsOf(st, d); if (!rs.length || (d.moves <= 0 && d.attacks <= 0)) return d.then ? CONT[d.then](st, d.ctx) : undefined;
  SP(st, d.s, 'Elige un Ejército para mover o atacar', [...rs.map((r) => ({ id: r, label: `${r} (${M.sideUnits(st, r, d.s)} unid.)` })), { id: '__done', label: 'No hacer más' }], 'arS', d); }
CHAIN.arS = (st, d, id) => { if (id === '__done') return d.then ? CONT[d.then](st, d.ctx) : undefined; d.from = id;
  const ds = HOOK.armyDests(st, d.s, id).filter((x) => (x.att ? d.attacks > 0 : d.moves > 0));
  SP(st, d.s, `${id}: ¿adónde?`, ds.map((x) => ({ id: x.to + (x.att ? '|a' : '|m'), label: `${x.att ? '⚔ Atacar ' : '→ Mover a '}${x.to}` })), 'arD', d); };
CHAIN.arD = (st, d, id) => { const [to, k] = id.split('|'); const att = k === 'a'; d.used.push(to);
  if (att) { d.attacks--; d.moves = 0; } else d.moves--; if (att && d.attacks === 0 && d.s) { d.moves = 0; }
  HOOK.armyGo(st, d.s, d.from, to, att); if (att) return; armyStep(st, d); };
// ---- Los Espectros del Anillo ----
CONT.esp = (st) => armyStart(st, SH, { pred: 'naz', moves: 2, attacks: 1 });
patch('cPL2', () => [], (st) => { nazStart(st, 'esp'); });
EFFECTS.cPL2.ok = nazMoveOk;
// ---- La Búsqueda de los Nazgûl ----
CONT.busq = (st) => { const f = st.fellowship; if ((st.nazgul[f.region] || 0) > 0) { f.hidden = false; f.known = f.region; } };
patch('cPL8', () => [], (st) => { nazStart(st, 'busq'); });
EFFECTS.cPL8.ok = (st) => st.fellowship.progress >= 1 && st.fellowship.mordorStep < 0 && nazMoveOk(st);
// ---- El Ataque de los Nazgûl ----
CONT.ata = (st) => { const f = st.fellowship; if ((st.nazgul[f.region] || 0) === 0) return;
  const t = (st.table?.FP || []).map((x, i) => ({ x, i })).filter((o) => o.x.d === 'char');
  const opts = [{ id: 'roll', label: 'Hacer la tirada de Búsqueda' }, ...t.map((o) => ({ id: 'T' + o.i, label: `Descartar «${CARD_TEXT[cardKey(FP, 'char', o.x.i)]?.title || o.x.i}» de la mesa` }))];
  SP(st, FP, 'El Ataque de los Nazgûl: elige', opts, 'ata', {}); };
CHAIN.ata = (st, d, id) => { if (id[0] === 'T') { const x = st.table.FP.splice(+id.slice(1), 1)[0]; st.cards.FP.discard.push(x); return; } const h = F.huntRoll(st, {}); if (h.hits > 0) { const t = F.drawTile(st); F.resolveTile(st, t, h.hits, {}); } };
patch('cPL9', () => [], (st) => { nazStart(st, 'ata'); });
EFFECTS.cPL9.ok = (st) => st.fellowship.progress >= 1 && st.fellowship.mordorStep < 0 && nazMoveOk(st);
// ---- El Capitán Negro Dirige ----
CONT.cap2 = (st) => armyStart(st, SH, { pred: 'wk', moves: 1, attacks: 1 });
patch('cPL14', () => [], (st) => { const r = st.minions.rey; const opts = [];
  if (st.reserves.S.z > 0) opts.push({ id: 'rec', label: `Reclutar ${Math.min(2, st.reserves.S.z)} Nazgûl en ${r}` });
  if (nazMoveOk(st)) opts.push({ id: 'mov', label: 'Mover algunos o todos los Nazgûl' }); opts.push({ id: 'no', label: 'Ninguna de las dos' });
  SP(st, SH, 'El Capitán Negro Dirige', opts, 'cap1', { r }); });
CHAIN.cap1 = (st, d, id) => { if (id === 'rec') { recruitNaz(st, d.r, Math.min(2, st.reserves.S.z)); CONT.cap2(st); } else if (id === 'mov') nazStart(st, 'cap2'); else CONT.cap2(st); };

// ---- Rutas de Ejércitos (Sombra se Alarga / Se Reúnen / Se Mueve / Durante un Día y una Noche) ----
function routeStart(st, o) { routeStep(st, { ...o, used: [] }); }
function routeOpts(st, d) { const out = [];
  for (const a of (d.srcs ? d.srcs(st) : armiesOf(st, d.s))) { if (d.used.includes(a) || st.besieged[a]) continue;
    const P = paths(st, d.s, a, d.steps); const ds = Object.keys(P).filter((to) => d.merge ? (M.sideUnits(st, to, d.s) > 0 && !st.besieged[to]) : M.sideUnits(st, to, d.s) === 0);
    if (ds.length) out.push([a, ds]); } return out; }
function routeStep(st, d) { if (d.count <= 0) return; const o = routeOpts(st, d); if (!o.length) return;
  SP(st, d.s, `Elige el Ejército a mover (${d.count} restante${d.count > 1 ? 's' : ''})`, [...o.map(([a]) => ({ id: a, label: `${a} (${M.sideUnits(st, a, d.s)} unid.)` })), { id: '__done', label: 'No mover más' }], 'rtS', d); }
CHAIN.rtS = (st, d, id) => { if (id === '__done') return; d.from = id; const P = paths(st, d.s, id, d.steps);
  const ds = Object.keys(P).filter((to) => d.merge ? (M.sideUnits(st, to, d.s) > 0 && !st.besieged[to]) : M.sideUnits(st, to, d.s) === 0);
  SP(st, d.s, `${id}: destino`, ds.map((r) => ({ id: r, label: `${r} (${P[r].length} paso${P[r].length > 1 ? 's' : ''})` })), 'rtD', d); };
CHAIN.rtD = (st, d, id) => { const P = paths(st, d.s, d.from, d.steps); walk(st, d.s, d.from, P[id], d.comp); d.used.push(id); d.count--; routeStep(st, d); };
patch('ePL13', () => [], (st) => routeStart(st, { s: SH, steps: 3, count: 1, merge: true }));
patch('ePL10', () => [], (st) => routeStart(st, { s: SH, steps: 2, count: 2, merge: true }));
patch('ePL15', () => [], (st) => routeStart(st, { s: SH, steps: 1, count: 4, merge: false }));
patch('eSH22', () => [], (st) => routeStart(st, { s: FP, steps: 2, count: 1, merge: false, comp: true, srcs: compArmies }));
// ---- Compañeros: separar / mover ----
const groupAt = (st, r) => Object.entries(st.comp || {}).filter(([, c]) => c.region === r).map(([m]) => m);
function compStart(st, o) { compWho(st, { ...o, sel: [], moved: [] }); }
function compWho(st, d) { const f = st.fellowship; const opts = [];
  if (d.sep && f.mordorStep < 0) for (const m of f.members.filter((x) => x !== f.guide)) if (!d.sel.includes(m)) opts.push({ id: 'S:' + m, label: `Separar a ${m}` });
  if (d.sel.length) opts.push({ id: '__go', label: `Separar a ${d.sel.join(', ')} y elegir destino →` });
  if (!d.sel.length && d.move) for (const r of [...new Set(Object.values(st.comp || {}).map((c) => c.region))]) if (!d.moved.includes(r)) opts.push({ id: 'G:' + r, label: `Mover al grupo en ${r}: ${groupAt(st, r).join(', ')}` });
  if (d.repeat && !d.sel.length && d.moved.length) opts.push({ id: '__end', label: 'No mover más' });
  if (!opts.length) return d.then && CONT[d.then](st, d);
  SP(st, FP, d.title || 'Compañeros: elige', opts, 'cmW', d); }
CHAIN.cmW = (st, d, id) => { if (id === '__end') return d.then && CONT[d.then](st, d);
  if (id.startsWith('S:')) { d.sel.push(id.slice(2)); return compWho(st, d); }
  if (id === '__go') { d.from = st.fellowship.region; d.mem = d.sel.slice(); d.kind = 'sep'; } else { d.from = id.slice(2); d.mem = groupAt(st, d.from); d.kind = 'grp'; }
  const lv = d.lvl ?? Math.max(...d.mem.map(CH_L)); const range = (d.kind === 'sep' ? st.fellowship.progress : 0) + lv + (d.extra || 0);
  const ds = reachCompanions(st, d.from, range); SP(st, FP, `Destino de ${d.mem.join(', ')}`, ds.map((r) => ({ id: r, label: r })), 'cmD', d); };
CHAIN.cmD = (st, d, id) => { const f = st.fellowship;
  if (d.kind === 'sep') { f.members = f.members.filter((m) => !d.mem.includes(m)); for (const m of d.mem) { st.comp[m] = { region: id }; actComp(st, id, m); } if (!f.members.includes(f.guide)) f.guide = F.bestGuideCandidates(st)[0]; }
  else { for (const m of d.mem) { st.comp[m].region = id; actComp(st, id, m); } d.moved.push(id); }
  d.dest = id; const keep = d.repeat; d.sel = []; if (keep) return compWho(st, d); if (d.then) CONT[d.then](st, d); };
CONT.sh8 = (st) => heal(st, 1);
CONT.sh16 = (st, d) => { if (d.mem.some((m) => ['Gimli', 'Legolas'].includes(m)) && ['Valle', 'Erebor', 'Reino del Bosque'].includes(d.dest)) { for (const n of ['D', 'N']) st.pol[n].active = true; for (const n of ['D', 'E', 'N']) M.politicalAdvance(st, n, 1, true); } };
CONT.e9 = (st) => warIf(st, ['D'], ['Erebor', 'Ered Luin']);
CONT.e19 = (st) => warIf(st, ['N'], ['La Comarca', 'Bree']);
patch('cSH0', () => [], (st) => compStart(st, { sep: true, move: true, extra: 2, title: 'Probamos que somos más rápidos' }));
EFFECTS.cSH0.ok = (st) => canSep(st) || hasComp(st);
patch('cSH11', () => [], (st) => compStart(st, { sep: true, move: true, lvl: 4, extra: 0, title: 'Gwaihir' }));
EFFECTS.cSH11.ok = (st) => canSep(st) || hasComp(st);
patch('cSH8', () => [], (st) => compStart(st, { sep: true, move: false, extra: 1, then: 'sh8', title: 'Iré solo' }));
EFFECTS.cSH8.ok = (st) => canSep(st);
patch('cSH16', () => [], (st) => compStart(st, { sep: true, move: false, extra: 1, then: 'sh16', title: 'Historia de una ida y de una vuelta' }));
EFFECTS.cSH16.ok = canSep;
patch('eSH9', () => [], (st) => compStart(st, { sep: false, move: true, repeat: true, extra: 0, then: 'e9', title: 'Libro de Mazarbul: mueve Compañeros' }));
EFFECTS.eSH9.ok = hasComp;
patch('eSH19', () => [], (st) => compStart(st, { sep: false, move: true, repeat: true, extra: 0, then: 'e19', title: '¡Peligro! ¡Fuego! ¡Enemigos!: mueve Compañeros' }));
EFFECTS.eSH19.ok = hasComp;
// ---- La Disolución de la Comunidad: el jugador PL elige a quién separar ----
patch('cPL10', () => [], (st) => { const f = st.fellowship; const t = F.drawTile(st); if (t.v === 'eye' || isCommSpecial(t)) return;
  if (f.guide === 'Gollum') { f.corruption++; return; }
  const n = typeof t.v === 'number' ? t.v : 0; if (n > 0) disStep(st, { left: n }); });
EFFECTS.cPL10.ok = (st) => !st.fellowship.hidden && st.fellowship.mordorStep < 0;
function disStep(st, d) { const f = st.fellowship; if (d.left <= 0 || !f.members.length) return; SP(st, FP, `La Disolución de la Comunidad: separa ${d.left} Compañero(s)`, f.members.map((m) => ({ id: m, label: m })), 'dis', d); }
CHAIN.dis = (st, d, id) => { const f = st.fellowship; f.members = f.members.filter((x) => x !== id); st.comp[id] = { region: f.region }; if (f.guide === id) f.guide = F.bestGuideCandidates(st)[0]; d.left--; disStep(st, d); };
// ---- La Atracción del Anillo: el PL elige entre Corrupción o eliminar al Compañero ----
patch('cPL5', () => [], (st) => { const f = st.fellowship; if (f.guide === 'Gollum') { f.corruption++; return; }
  const ms = f.members; const m = ms[Math.floor(rand(st) * ms.length)]; const lv = CH_L(m);
  SP(st, FP, `La Atracción del Anillo: ${m} (nivel ${lv})`, [{ id: 'c', label: `Añadir ${lv} de Corrupción` }, { id: 'e', label: `Eliminar a ${m}` }], 'atr', { m, lv }); });
CHAIN.atr = (st, d, id) => { const f = st.fellowship; if (id === 'c') f.corruption += d.lv; else { f.members = f.members.filter((x) => x !== d.m); if (f.guide === d.m) f.guide = F.bestGuideCandidates(st)[0]; } };
// ---- Clima Cruel: la Sombra elige la región adyacente ----
patch('cPL6', (st) => REG[st.fellowship.region].adj.map((r) => ({ id: r, label: r })), (st, s, ch) => { const f = st.fellowship; const to = ch || REG[f.region].adj[0]; if (to) { f.region = to; f.hidden = true; f.known = to; } });
// ---- Águilas, Compañía Gris, Muertos del Sagrario, Encantamientos, Espíritu, Rangers: elecciones ----
const strongS = (st) => Object.keys(REG).filter((x) => REG[x].nation === 'S' && M.isStronghold(x) && M.settlementOwner(st, x) === SH);
patch('cSH15', () => [], (st) => { const r = nazNearComp(st)[0]; let k = hitsOf(st, Math.min(5, st.nazgul[r]), 5); k = Math.min(k, st.nazgul[r]); st.nazgul[r] -= k; st.reserves.S.z += k; const left = st.nazgul[r]; if (st.nazgul[r] <= 0) delete st.nazgul[r];
  if (left > 0) SP(st, SH, `¡Vienen las Águilas! ${left} Nazgûl supervivientes: Baluarte de Sauron`, strongS(st).map((x) => ({ id: x, label: x })), 'agl', { r, left }); });
CHAIN.agl = (st, d, id) => { M.moveForces(st, d.r, id, { nazgul: d.left }); };
patch('cSH20', () => toDests.filter((x) => REG[x]).map((r) => ({ id: r, label: r })), (st, s, ch) => { const from = st.comp.Trancos.region; const to = ch || toDests.find((d) => REG[d]);
  for (const c of Object.values(st.comp)) if (c.region === from) c.region = to; if (M.sideUnits(st, to, SH) > 0) { const h = roll(st); applyHits(st, to, SH, h); if (M.sideUnits(st, to, SH) > 0) applyHits(st, to, SH, 99); }
  if (M.sideUnits(st, to, SH) === 0 && free(st, to, FP)) { place(st, 'G', to, 'r', 3); M.captureIfEnemy(st, to, FP); } }); // FAQ: las unidades reclutadas toman el control si es necesario
patch('cPL17', (st) => nazFront(st).flatMap((r) => (M.sideUnits(st, r, FP) > 0 ? [r] : []).concat(REG[r].adj.filter((x) => M.sideUnits(st, x, FP) > 0)).map((t) => ({ id: `${r}|${t}`, label: `Nazgûl en ${r} → Ejército PL en ${t}` }))),
  (st, s, ch) => { const [r, tgt0] = ch ? ch.split('|') : [nazFront(st)[0], null]; const tgt = tgt0 || (M.sideUnits(st, r, FP) > 0 ? r : REG[r].adj.find((x) => M.sideUnits(st, x, FP) > 0)); applyHits(st, tgt, FP, hitsOf(st, Math.min(5, st.nazgul[r] + (st.minions?.rey === r ? 1 : 0)), 5)); });
patch('eSH10', (st) => mixedSH(st).map((r) => ({ id: r, label: `${r} (${M.sideUnits(st, r, SH)} unid.)` })), (st, s, ch) => { const r = ch || biggest(st, mixedSH(st), SH); applyHits(st, r, SH, hitsOf(st, 5, 5)); });
patch('eSH23', (st) => ithi.filter((x) => M.sideUnits(st, x, SH) > 0).map((r) => ({ id: r, label: r })), (st, s, ch) => { const r = ch || biggest(st, ithi.filter((x) => M.sideUnits(st, x, SH) > 0), SH); applyHits(st, r, SH, hitsOf(st, 3, 5)); if (M.sideUnits(st, 'Osgiliath', FP) > 0 && M.sideUnits(st, 'Osgiliath', SH) === 0) { place(st, 'G', 'Osgiliath', best(st, 'G')); place(st, 'G', 'Osgiliath', 'l'); } });

// ---- Ayuda Inesperada: ataque PL desde región adyacente contra el Ejército de la Sombra que asedia; la Sombra tira 1 dado menos por unidad PL dentro ----
const ayuda = (st) => unBesieged(st).flatMap((r) => REG[r].adj.filter((a) => M.sideUnits(st, a, FP) > 0 && !st.besieged[a] && HOOK.armyDests(st, FP, a).some((x) => x.to === r && x.att)).map((a) => ({ id: `${r}|${a}`, label: `Atacar el asedio de ${r} desde ${a}` })));
patch('eSH13', ayuda, (st, s, ch) => { const [r, a] = ch.split('|'); HOOK.armyGo(st, FP, a, r, true, { penD: M.sideUnits(st, r, FP) }); });
EFFECTS.eSH13.ok = (st) => ayuda(st).length > 0;

// --- Under the Cover of Shadow: persistentes de la Sombra boca abajo (st.fdTable.SH, sin efecto hasta girarlas) ---
export function playFacedown(st, s, card) { const c = st.cards[s]; const k = c.hand.findIndex((h) => h.d === card.d && h.i === card.i); if (k < 0) return false; (st.fdTable ||= { FP: [], SH: [] })[s].push(c.hand.splice(k, 1)[0]); return true; }
export function canFlip(st, s, idx) { const cd = st.fdTable?.[s]?.[idx]; return !!cd && !!EFFECTS[cardKey(s, cd.d, cd.i)]?.ok(st, s); }
export function flipFacedown(st, s, idx) { const cd = st.fdTable?.[s]?.[idx]; if (!cd) return null; const key = cardKey(s, cd.d, cd.i); st.fdTable[s].splice(idx, 1); EFFECTS[key].run(st, s); (st.table ||= { FP: [], SH: [] })[s].push(cd); return key; }
export function flipAllFacedown(st, s) { const out = []; for (let k = (st.fdTable?.[s] || []).length - 1; k >= 0; k--) { if (canFlip(st, s, k)) { const key = flipFacedown(st, s, k); if (key) out.push(key); } } return out; }
HOOK.flipAllFD = flipAllFacedown;

// ePL22 Horda del Este: el jugador elige la región libre (de los Sureños, adyacente al borde este del mapa)
const ESTE = ['Rhûn del Este', 'Khand', 'Rhûn del Sur', 'Rhûn del Norte'];
patch('ePL22', (st) => ESTE.filter((r) => free(st, r, SH)).map((r) => ({ id: r, label: r })),
  (st, s, ch) => { const r = ch || ESTE.find((x) => free(st, x, SH)); if (r) place(st, 'H', r, 'r', 5); });
// ePL19 Trolls de las Colinas: el jugador elige dónde (dos regulares de Sauron en cualquier lugar → élites)
const trollRegs = (st) => Object.keys(st.units).filter((r) => (st.units[r].S?.r || 0) > 0);
patch('ePL19', (st) => { const rs = trollRegs(st); const o = []; for (let i = 0; i < rs.length; i++) for (let j = i; j < rs.length; j++) { if (i === j && st.units[rs[i]].S.r < 2) continue; o.push({ id: `${rs[i]}|${rs[j]}`, label: i === j ? `2 en ${rs[i]}` : `${rs[i]} y ${rs[j]}` }); } return o; },
  (st, s, ch) => { let regs; if (ch) regs = String(ch).split('|'); else { regs = []; for (const r of trollRegs(st)) for (let k = 0; k < st.units[r].S.r && regs.length < 2; k++) regs.push(r); }
    for (const r of regs) { const u = st.units[r]?.S; if (u && u.r > 0 && st.reserves.S.e > 0) { u.r--; st.reserves.S.r++; u.e++; st.reserves.S.e--; } } });

// eSH6 Jinetes de Théoden: el jugador elige Edoras o una región de Rohan libre con un Compañero
const jinRegs = (st) => [...new Set([...(ownedFree(st, 'Edoras', FP) ? ['Edoras'] : []), ...Object.values(st.comp || {}).filter((c) => REG[c.region].nation === 'R' && free(st, c.region, FP)).map((c) => c.region)])];
patch('eSH6', (st) => { const o = jinRegs(st); return o.length > 1 ? o.map((r) => ({ id: r, label: r })) : []; },
  (st, s, ch) => { const r = ch || jinRegs(st)[0]; if (r) { place(st, 'R', r, best(st, 'R')); place(st, 'R', r, 'l'); } });

// cSH1 Hay otro camino: cura 1; si Gollum es el Guía, el jugador también puede ocultar o mover la Comunidad (reglas normales de movimiento, sin gastar dado)
patch('cSH1', (st) => { const f = st.fellowship; if (f.guide !== 'Gollum') return []; const o = [{ id: 'solo', label: 'Solo curar 1 de Corrupción' }];
    if (!f.hidden) o.push({ id: 'hide', label: 'Curar y ocultar la Comunidad' }); else if (f.mordorStep < 0) for (const to of WM.adjN(st, f.region, 'fell')) o.push({ id: 'mv|' + to, label: `Curar y mover la Comunidad a ${to}` }); return o; },
  (st, s, ch) => { heal(st, 1); const f = st.fellowship; if (ch === 'hide' && !f.hidden) { f.hidden = true; st.events?.push?.({ turn: st.turn, side: FP, text: 'Hay otro camino: oculta la Comunidad' }); }
    else if (String(ch).startsWith('mv|') && f.hidden) { F.moveFellowship(st, { to: String(ch).slice(3), interactive: true }); } });

// ======================================================================
// The Fate of Erebor (variante oficial; activa con st.erebor). Sustituye 6 eventos (solo cambia el EVENTO; el COMBATE es el mismo).
// ======================================================================
const feWrap = (key, fe) => { const b = EFFECTS[key]; const ok0 = b.ok, opts0 = b.opts, run0 = b.run;
  b.ok = (st, s) => (st.erebor ? fe.ok(st, s) : ok0(st, s));
  b.opts = (st, s) => (st.erebor ? (fe.opts ? fe.opts(st, s) : []) : (opts0 ? opts0(st, s) : []));
  b.run = (st, s, ch) => (st.erebor ? fe.run(st, s, ch) : run0(st, s, ch)); };
const feKinds = (st, n) => ['r', 'e'].filter((k) => st.reserves[n][k] > 0);
const feAdj = (st) => REG['Valle'].adj.concat(M.sideUnits(st, 'Valle', FP) > 0 ? ['Valle'] : []).filter((r) => free(st, r, FP));
// Los Bardings / Enanos de las Colinas de Hierro: 1 unidad (Reg. o Élite) + 1 Líder en región adyacente a Valle (o en Valle si hay Ejército PL)
const feRecruit = (n) => ({ ok: (st) => feAdj(st).length > 0 && (feKinds(st, n).length > 0 || st.reserves[n].l > 0),
  opts: (st) => feAdj(st).flatMap((r) => feKinds(st, n).map((k) => ({ id: `${r}|${k}`, label: `${r}: ${k === 'e' ? 'Élite' : 'Regular'}` }))),
  run: (st, s, ch) => { let [r, k] = (ch || '').split('|'); if (!r) { r = feAdj(st)[0]; k = best(st, n); } if (r) { if (feKinds(st, n).includes(k)) place(st, n, r, k); place(st, n, r, 'l'); } drawFrom(st, FP, 'strat'); } });
feWrap('eSH7', feRecruit('N')); feWrap('eSH21', feRecruit('D'));
// Libro de Mazarbul: tras mover, si hay Compañero en Colinas de Hierro o Ered Luin: Enanos directo a «En Guerra» y recluta 1 Enano (Reg. o Élite) en esa región
const feMazRegs = (st) => ['Colinas de Hierro', 'Ered Luin'].filter((r) => Object.values(st.comp || {}).some((c) => c.region === r));
CHAIN.feMaz = (st, d, id) => { const [r, k] = id.split('|'); if (feKinds(st, 'D').includes(k)) place(st, 'D', r, k); };
const feMazDone = (st) => { const rs = feMazRegs(st); if (!rs.length) return; st.pol.D.active = true; st.pol.D.step = 0;
  const o = rs.flatMap((r) => (free(st, r, FP) || st.besieged[r] ? feKinds(st, 'D').map((k) => ({ id: `${r}|${k}`, label: `${r}: ${k === 'e' ? 'Élite' : 'Regular'}` })) : []));
  if (o.length === 1) return CHAIN.feMaz(st, {}, o[0].id); if (o.length) SP(st, FP, 'Libro de Mazarbul: recluta una unidad Enana', o, 'feMaz', {}); };
const CONT_e9 = CONT.e9; CONT.e9 = (st) => (st.erebor ? feMazDone(st) : CONT_e9(st));
const CONT_sh16 = CONT.sh16; CONT.sh16 = (st, d) => { if (!st.erebor) return CONT_sh16(st, d);
  if (d.mem.some((m) => ['Gimli', 'Legolas'].includes(m)) && ['Carroca', 'Colinas de Hierro', 'Reino del Bosque'].includes(d.dest)) { st.pol.N.active = true; for (const n of ['D', 'E', 'N']) M.politicalAdvance(st, n, 1, true); } };
// El Despertar de los Monstruos (dos opciones) y Los Orcos Se Multiplican De Nuevo (Gundabad o Erebor)
const feMA = ['Angmar', 'Landas de Etten', 'Colinas del Viento'], feMB = ['Bosque Negro Occidental', 'Bosque Negro Septentrional', 'Brezal Marchito'];
feWrap('ePL6', { ok: () => true,
  opts: (st) => [{ id: 'A', label: 'Angmar, Landas de Etten y Colinas del Viento: 1 Regular c/u; Bosque de los Trolls: 1 Élite' }, ...feMB.filter((r) => free(st, r, SH)).map((r) => ({ id: `B|${r}`, label: `Bosque Negro Occ./Sept. y Brezal Marchito: 1 Regular c/u; 1 Élite en ${r}` }))],
  run: (st, s, ch) => { if (!ch || ch === 'A') { for (const r of feMA) if (free(st, r, SH)) place(st, 'S', r, 'r'); if (free(st, 'Bosque de los Trolls', SH)) place(st, 'S', 'Bosque de los Trolls', 'e'); return; }
    const er = ch.split('|')[1]; for (const r of feMB) if (free(st, r, SH)) place(st, 'S', r, 'r'); if (free(st, er, SH)) place(st, 'S', er, 'e'); } });
const feOrc = (st) => ['Monte Gundabad', 'Erebor'].filter((r) => ownedFree(st, r, SH));
feWrap('ePL14', { ok: (st) => ownedFree(st, 'Dol Guldur', SH) || feOrc(st).length > 0,
  opts: (st) => (feOrc(st).length > 1 ? feOrc(st).map((r) => ({ id: r, label: r })) : []),
  run: (st, s, ch) => { if (ownedFree(st, 'Dol Guldur', SH)) place(st, 'S', 'Dol Guldur', 'r', 3); const r = ch || feOrc(st)[0]; if (r && feOrc(st).includes(r)) place(st, 'S', r, 'r', 3); } });
const FE_TXT = {
  eSH7: ['Los Bardings', 'EVENTO: Recluta una unidad del Norte (Reg. o Élite) y un Líder del Norte en una región adyacente a Valle (o en Valle, si hay allí un Ejército PL). Luego roba una carta de Evento de Estrategia. COMBATE "Muro de escudos".'],
  eSH9: ['Libro De Mazarbul', 'EVENTO: Mueve algunos o todos los Compañeros que no estén con la Comunidad. Luego, si un Compañero está en Colinas de Hierro o Ered Luin, mueve la Nación Enana directamente a «En Guerra» y recluta una unidad Enana (Reg. o Élite) en esa región. COMBATE "Posición ventajosa".'],
  eSH21: ['Enanos De Las Colinas De Hierro', 'EVENTO: Recluta una unidad Enana (Reg. o Élite) y un Líder Enano en una región adyacente a Valle (o en Valle, si hay allí un Ejército PL). Luego roba una carta de Evento de Estrategia. COMBATE "Valor".'],
  cSH16: ['Historia De Una Ida Y De Una Vuelta', 'EVENTO: Separa de la Comunidad un Compañero o grupo. Puedes moverlos una región adicional. Si Gimli o Legolas están en Carroca, Colinas de Hierro o el Reino del Bosque, activa la Nación del Norte y avanza las Naciones Enana, Élfica y del Norte una casilla cada una. COMBATE "Resistencia valiente".'],
  ePL6: ['El Despertar De Los Monstruos', 'EVENTO: Recluta una unidad Regular de Sauron en cada una de Angmar, Landas de Etten y Colinas del Viento, y una Élite de Sauron en el Bosque de los Trolls; o una Regular de Sauron en cada una de Bosque Negro Occidental, Bosque Negro Septentrional y Brezal Marchito, y una Élite de Sauron en una de ellas. COMBATE "Batalla desesperada".'],
  ePL14: ['Los Orcos Se Multiplican De Nuevo', 'EVENTO: Recluta tres unidades Regulares de Sauron en Dol Guldur y tres unidades Regulares de Sauron en Monte Gundabad o en Erebor. COMBATE "Embestida".'] };
const FE_ORIG = {}; for (const k of Object.keys(FE_TXT)) FE_ORIG[k] = { title: CT[k].title, text: CT[k].text };
export function setEreborText(on) { for (const k of Object.keys(FE_TXT)) { CT[k].title = on ? FE_TXT[k][0] : FE_ORIG[k].title; CT[k].text = on ? FE_TXT[k][1] : FE_ORIG[k].text; CT[k].fe = !!on; } }

// ======================================================================
// Descartes forzados de cartas persistentes (reglas base): «La Locura de Denethor», «El Poder de Tom Bombadil», «Un Poder Demasiado Grande», «La Palantír de Orthanc»
// ======================================================================
const isGandalfOrAragorn = (st, r, extra = []) => { const names = ['Gandalf el Gris', 'Gandalf el Blanco', 'Trancos', 'Aragorn', ...extra]; return names.some((n) => st.comp?.[n]?.region === r) || (st.fellowship.region === r && st.fellowship.members.some((m) => names.includes(m))); };
const forceDice = (mine) => mine.filter((x) => !x.sp && !x.tok && !x.orthanc && x.f !== 'eye');
export function tableForceActs(st, s, mine) { const out = []; const dice = forceDice(mine); if (!dice.length) return out;
  const ringOk = st.rings[s] > 0 && !st.ringUsed[s] && st.kome?.tokenTurn !== st.turn;
  if (s === FP) {
    if (st.kome?.on && KM.ywd(st)) for (const d of dice) if (d.f === 'will' || (d.f === 'char' && KM.idle(st).some((w) => Object.keys(st.comp || {}).some((n) => st.comp[n].region === st.kome.sov[w].region)))) out.push({ t: 'tblForce', die: d.i, d: 'char', i: 310, cs: SH });
    if (st.kome?.on && onTblSH(st, 'strat', 313)) for (const d of dice) { if (d.f === 'will') out.push({ t: 'tblForce', die: d.i, d: 'strat', i: 313, cs: SH }); else if (ringOk) out.push({ t: 'tblForce', die: d.i, d: 'strat', i: 313, cs: SH, ring: true }); }
    const mt = st.kome?.on ? (st.kome.sov.Denethor.region || 'Minas Tirith') : 'Minas Tirith';
    if (onTblSH(st, 'strat', 8)) for (const d of dice) if (d.f === 'will' || isGandalfOrAragorn(st, mt, st.kome?.on ? ['Boromir'] : [])) out.push({ t: 'tblForce', die: d.i, d: 'strat', i: 8, cs: SH });
    if (onTblSH(st, 'char', 4)) for (const d of dice) { if (d.f === 'will') out.push({ t: 'tblForce', die: d.i, d: 'char', i: 4, cs: SH }); else if (ringOk) out.push({ t: 'tblForce', die: d.i, d: 'char', i: 4, cs: SH, ring: true }); }
  } else {
    const h = st.cards.SH.hand; if (h.some((c) => c.d === 'strat') && h.some((c) => c.d === 'char')) for (const i of [15, 20]) if (onTblS(st, 'strat', i)) for (const d of dice) out.push({ t: 'tblForce', die: d.i, d: 'strat', i, cs: FP });
    if (st.toi?.on && h.some((c) => c.d === 'strat') && onTblS(st, 'strat', 403)) for (const d of dice) out.push({ t: 'tblForce', die: d.i, d: 'strat', i: 403, cs: FP }); // TToI: Del Argonath al mar
  }
  return out; }
export function tableForce(st, s, a) {
  if (a.ring) { st.rings.FP--; st.rings.SH++; st.ringUsed.FP = true; if (st.lome?.rings) { const rg = Object.keys(st.lome.rings).find((k) => st.lome.rings[k] === FP); if (rg) st.lome.rings[rg] = SH; } }
  st.events?.push?.({ turn: st.turn, side: s, text: `Fuerza el descarte de «${CARD_TEXT[cardKey(a.cs, a.d, a.i)]?.title || 'carta persistente'}»` });
  if (s === FP) return tableDiscard(st, a.cs, a.d, a.i);
  const h = st.cards.SH.hand, o = (dk) => h.filter((c) => c.d === dk).map((c) => ({ id: `${c.d}${c.i}`, label: CARD_TEXT[cardKey(SH, c.d, c.i)]?.title || 'carta' }));
  SP(st, SH, 'Para forzar el descarte: elige una carta de Evento de Ejército (Estrategia) de tu mano que descartas', o('strat'), 'tfS', { a }); }
CHAIN.tfS = (st, d, id) => { const h = st.cards.SH.hand, k = h.findIndex((c) => `${c.d}${c.i}` === id); if (k >= 0) st.cards.SH.discard.push(h.splice(k, 1)[0]); if (d.a.i === 403) { tableDiscard(st, d.a.cs, d.a.d, d.a.i); return; } d.step2 = 1;
  SP(st, SH, 'Elige también una carta de Evento de Personaje de tu mano que descartas', h.filter((c) => c.d === 'char').map((c) => ({ id: `${c.d}${c.i}`, label: CARD_TEXT[cardKey(SH, c.d, c.i)]?.title || 'carta' })), 'tfC', d); };
CHAIN.tfC = (st, d, id) => { const h = st.cards.SH.hand, k = h.findIndex((c) => `${c.d}${c.i}` === id); if (k >= 0) st.cards.SH.discard.push(h.splice(k, 1)[0]); tableDiscard(st, d.a.cs, d.a.d, d.a.i); };

// ======================================================================
// Kings of Middle-earth: 11 cartas de reemplazo (activas con st.kome; mismo título y nº que la carta base). Combate: igual que la base salvo indicación.
// ======================================================================
import * as KM from './kome.js';
const kWrap = (key, ke, skipErebor = false) => { const b = EFFECTS[key]; const ok0 = b.ok, opts0 = b.opts, run0 = b.run; const on = (st) => st.kome?.on && !(skipErebor && st.erebor);
  b.ok = (st, s) => (on(st) ? ke.ok(st, s) : ok0(st, s));
  b.opts = (st, s) => (on(st) ? (ke.opts ? ke.opts(st, s) : []) : (opts0 ? opts0(st, s) : []));
  b.run = (st, s, ch) => (on(st) ? ke.run(st, s, ch) : run0(st, s, ch)); };
const kTiles = (st, who) => { const s = st.kome.sov[who]; return s.st === 'idle' && s.tiles.length > 0 && !KM.ywd(st); };
const kTileOpt = (who, nm) => ({ id: 'tile', label: `Descartar al azar una loseta de Corrupción oculta de ${nm || who} (vuelve a la reserva de Caza)` });
CHAIN.kTileRet = (st, d, id) => { KM.returnTile(st, d.who, +id); };
function kTilePick(st, who) { const s = st.kome.sov[who]; if (!s.tiles.length) return; SP(st, FP, `Mira las losetas de Corrupción de ${who} y devuelve una a la reserva de Caza`, s.tiles.map((t, i) => ({ id: String(i), label: KM.tileLabel(t) })), 'kTileRet', { who }); }
// Patrón común de las cartas de Soberano: si el corrupto está en juego, se retira; si no, una de las opciones (reclutar o quitar una loseta oculta al azar); luego roba.
function kSov(who, nation, recOpts, recRun, draw, skipErebor) { const sov = KM.SOV[who]; // recOpts(st) → [{id,label}], recRun(st, id)
  return { ok: (st) => st.kome.sov[who].st === 'corrupt' || recOpts(st).length > 0 || kTiles(st, who), opts: (st) => (st.kome.sov[who].st === 'corrupt' ? [] : [...recOpts(st), ...(kTiles(st, who) ? [kTileOpt(who, sov.title)] : [])]),
    run: (st, s, ch) => { if (st.kome.sov[who].st === 'corrupt') KM.removeCorrupted(st, who); else if (ch === 'tile') KM.removeCorruptionTile(st, who); else { const id = ch || recOpts(st)[0]?.id; if (id) recRun(st, id); }
      for (let i = 0; i < draw; i++) drawFrom(st, FP, 'strat'); } }; }
const kKinds = (st, n, ks = ['r', 'e']) => ks.filter((k) => st.reserves[n][k] > 0);
const kLbl = (k) => (k === 'e' ? 'Élite' : 'Regular');
// Brand: 2 Regulares del Norte en Valle
kWrap('eSH7', kSov('Brand', 'N', (st) => (ownedFree(st, 'Valle', FP) && st.reserves.N.r > 0 ? [{ id: 'rec', label: 'Reclutar 2 Regulares del Norte en Valle' }] : []), (st) => place(st, 'N', 'Valle', 'r', 2), 1), true);
// Dáin: 1 unidad Enana + 1 Líder Enano en Erebor
kWrap('eSH21', kSov('Dáin', 'D', (st) => (ownedFree(st, 'Erebor', FP) ? kKinds(st, 'D').map((k) => ({ id: 'rec|' + k, label: `Reclutar 1 ${kLbl(k)} y 1 Líder Enanos en Erebor` })) : []), (st, id) => { place(st, 'D', 'Erebor', id.split('|')[1]); place(st, 'D', 'Erebor', 'l'); }, 1), true);
// Thranduil: 1 unidad Élfica en el Reino del Bosque
kWrap('eSH1', kSov('Thranduil', 'E', (st) => (ownedFree(st, 'Reino del Bosque', FP) ? kKinds(st, 'E').map((k) => ({ id: 'rec|' + k, label: `Reclutar 1 ${kLbl(k)} Élfico en el Reino del Bosque` })) : []), (st, id) => place(st, 'E', 'Reino del Bosque', id.split('|')[1]), 1));
// Théoden: 1 unidad de Rohan + 1 Líder en Edoras o región de Rohan con un Compañero
kWrap('eSH6', kSov('Théoden', 'R', (st) => jinRegs(st).flatMap((r) => kKinds(st, 'R').map((k) => ({ id: `rec|${r}|${k}`, label: `Reclutar 1 ${kLbl(k)} y 1 Líder de Rohan en ${r}` }))), (st, id) => { const [, r, k] = id.split('|'); place(st, 'R', r, k); place(st, 'R', r, 'l'); }, 1));
// Casa de los Senescales: Boromir en Gondor; 1 unidad de Gondor en su región o quitar loseta de Denethor; roba 2 Estrategia
kWrap('cSH13', { ok: (st) => !!st.comp?.Boromir && REG[st.comp.Boromir.region].nation === 'G' && ((free(st, st.comp.Boromir.region, FP) && kKinds(st, 'G').length > 0) || kTiles(st, 'Denethor')),
  opts: (st) => { const r = st.comp.Boromir.region; return [...(free(st, r, FP) ? kKinds(st, 'G').map((k) => ({ id: 'rec|' + k, label: `Reclutar 1 ${kLbl(k)} de Gondor en ${r}` })) : []), ...(kTiles(st, 'Denethor') ? [kTileOpt('Denethor', 'Denethor')] : [])]; },
  run: (st, s, ch) => { if (ch === 'tile') KM.removeCorruptionTile(st, 'Denethor'); else { const r = st.comp.Boromir.region; const k = ch ? ch.split('|')[1] : best(st, 'G'); place(st, 'G', r, k); } drawFrom(st, FP, 'strat'); drawFrom(st, FP, 'strat'); } });
// La Sabiduría de Elrond: activar y avanzar una Nación PL, o mirar las losetas de un Soberano no corrupto y devolver una
kWrap('eSH2', { ok: () => true,
  opts: (st) => [...['E', 'D', 'N', 'R', 'G'].filter((n) => st.pol[n].step > 0).map((n) => ({ id: 'nat|' + n, label: `Activar y avanzar 1 casilla a ${n}` })), ...KM.idle(st).filter((w) => st.kome.sov[w].tiles.length && !KM.ywd(st)).map((w) => ({ id: 'look|' + w, label: `Mirar las losetas de Corrupción de ${w} y devolver una` }))],
  run: (st, s, ch) => { if (ch?.startsWith('look|')) return kTilePick(st, ch.slice(5)); const n = ch ? ch.split('|')[1] : ['E', 'D', 'N', 'R', 'G'].filter((x) => st.pol[x].step > 0).sort((a, b) => st.pol[a].step - st.pol[b].step)[0]; if (n) M.politicalAdvance(st, n, 1, true); } });
// Retorno a Valinor: también si hay un Soberano PL corrupto; con 2 o más corruptos, impacto con 5+
const rvOk = EFFECTS.ePL5.ok, rvRun = EFFECTS.ePL5.run;
kWrap('ePL5', { ok: (st, s) => rvOk(st, s) || KM.corrupted(st).length > 0,
  run: (st) => { const need = KM.corrupted(st).length >= 2 ? 5 : 6; for (const r of Object.keys(REG)) if (REG[r].nation === 'E' && M.isStronghold(r) && M.settlementOwner(st, r) === FP && !st.besieged[r]) { const n = Math.min(5, (st.units[r]?.E ? st.units[r].E.r + st.units[r].E.e : 0)); const h = hitsOf(st, n, need); if (h) applyHits(st, r, FP, h); } } });
// La Locura de Denethor (KoME): sobre la mesa si Denethor está en juego y no despierto; no puede despertar y el PL no usa cartas de Combate en Minas Tirith ni en su región
kWrap('ePL8', { table: true, ok: (st) => !onTblSH(st, 'strat', 8) && ['idle', 'corrupt'].includes(st.kome.sov.Denethor.st), run: () => {} });
EFFECTS.ePL8.table = true;
// Amenazas y Promesas (KoME): además, el PL no puede despertar a un Soberano con un resultado de Alistar (ver komeActs); se descarta si un Soberano se corrompe (KM.corrupt)
// Cuervo (Stormcrow): retrocede 1 paso a una Nación PL; si su Soberano no está despierto roba y añade 1 loseta de Corrupción; el PL elimina 1 unidad de Ejército de esa Nación
const scNats = (st) => ['E', 'D', 'N', 'R', 'G'].filter((n) => !M.atWar(st, n) && (REG[st.fellowship.region].nation === n || Object.values(st.comp || {}).some((c) => REG[c.region].nation === n)));
CHAIN.kScU = (st, d, id) => { const [r, k] = id.split('|'); const u = st.units[r]?.[d.n]; if (u && u[k] > 0) { u[k]--; if (k === 'r') st.reserves[d.n].r++; else st.out = (st.out || 0) + 1; if (u.r + u.e === 0) delete st.units[r][d.n]; } };
kWrap('ePL7', { ok: (st) => scNats(st).length > 0, opts: (st) => (scNats(st).length > 1 ? scNats(st).map((n) => ({ id: n, label: n })) : []),
  run: (st, s, ch) => { const n = ch || scNats(st)[0]; if (!n) return; st.pol[n].step = Math.min(3, st.pol[n].step + 1);
    const who = Object.keys(KM.SOV).find((w) => KM.SOV[w].nation === n); if (who && st.kome.sov[who].st === 'idle') KM.addRandomTile(st, who);
    const o = []; for (const r of Object.keys(st.units)) { const u = st.units[r][n]; if (u) for (const k of ['r', 'e']) if (u[k] > 0) o.push({ id: `${r}|${k}`, label: `${kLbl(k)} de ${n} en ${r}` }); }
    if (o.length === 1) CHAIN.kScU(st, { n }, o[0].id); else if (o.length) SP(st, FP, 'Cuervo: elimina una unidad de Ejército de esa Nación', o, 'kScU', { n }); } });
// El Rey es Descubierto: Aragorn o Denethor en juego; +1 Regular de Sauron o Nazgûl por cada Soberano despierto
CHAIN.kKing = (st, d, id) => { if (id === 'z') recruitNaz(st, 'Minas Morgul', 1); else place(st, 'S', 'Minas Morgul', 'r', 1); d.k--; if (d.k > 0) SP(st, SH, `El Rey es Descubierto: un Regular de Sauron o un Nazgûl más (${d.k})`, [{ id: 'r', label: 'Regular de Sauron' }, { id: 'z', label: 'Nazgûl' }], 'kKing', d); };
kWrap('ePL21', { ok: (st) => aragornIn(st) || ['idle', 'awake', 'corrupt'].includes(st.kome.sov.Denethor.st),
  run: (st) => { if (!ownedFree(st, 'Minas Morgul', SH)) return; place(st, 'S', 'Minas Morgul', 'r', 5); recruitNaz(st, 'Minas Morgul', 1); const k = KM.awake(st).length; if (k > 0) SP(st, SH, `El Rey es Descubierto: un Regular de Sauron o un Nazgûl más (${k})`, [{ id: 'r', label: 'Regular de Sauron' }, { id: 'z', label: 'Nazgûl' }], 'kKing', { k }); } });
const KM_TXT = {
  cSH13: ['Casa De Los Senescales', 'EVENTO: Juégala si Boromir está en una región de Gondor. O recluta una unidad de Gondor (Reg. o Élite) en la región de Boromir, o descarta al azar una loseta de Corrupción oculta de Denethor devolviéndola a la reserva de Caza. Luego roba dos cartas de Evento de Estrategia. COMBATE "Resistencia valiente": Juégala si algún Compañero participa. La Sombra tira un dado menos por cada Compañero presente (mín uno).'],
  eSH2: ['La Sabiduría De Elrond', 'EVENTO: O activa una Nación PL a tu elección y avanza esa Nación una casilla en el Marcador Político, o mira las losetas de Corrupción de un Soberano no corrupto y devuelve una de ellas a la reserva de Caza. COMBATE "Confusión": cada dado con resultado de «1» en la tirada de Combate del jugador de la Sombra se considera un impacto contra el Ejército de la Sombra. Los «1» no se pueden volver a tirar durante la Repetición del Líder.'],
  eSH6: ['Jinetes De Théoden', 'EVENTO: Si Théoden Corrupto está en juego, retíralo del juego. Si no: o recluta una unidad de Rohan (Reg. o Élite) y un Líder en Edoras o en una región de Rohan que contenga un Compañero, o descarta al azar una loseta de Corrupción oculta de Théoden. Luego roba una carta de Evento de Estrategia. COMBATE "Luz del día": el jugador de la Sombra tira como máximo tres dados en su tirada de Combate.'],
  eSH7: ["Los Hombres Del Rey Brand", 'EVENTO: Si Brand Corrupto está en juego, retíralo del juego. Si no: o recluta dos unidades Regulares del Norte en Valle, o descarta al azar una loseta de Corrupción oculta de Brand. Luego roba una carta de Evento de Estrategia. COMBATE "Muro de escudos".'],
  eSH21: ['Guardia De Dáin Pie De Hierro', 'EVENTO: Si Dáin Corrupto está en juego, retíralo del juego. Si no: o recluta una unidad Enana (Reg. o Élite) y un Líder Enano en Erebor, o descarta al azar una loseta de Corrupción oculta de Dáin. Luego roba una carta de Evento de Estrategia. COMBATE "Valor".'],
  eSH1: ['Arqueros De Thranduil', 'EVENTO: Si Thranduil Corrupto está en juego, retíralo del juego. Si no: o recluta una unidad Élfica (Reg. o Élite) en el Reino del Bosque, o descarta al azar una loseta de Corrupción oculta de Thranduil. Luego roba una carta de Evento de Estrategia. COMBATE "Valor": Juégala si alguna unidad de Élite PL participa en la batalla. Añade 1 a todos los dados de tu tirada de Combate.'],
  ePL5: ['Retorno A Valinor', 'EVENTO: Juégala si controlas al menos un Baluarte Élfico o si hay al menos un Soberano PL Corrupto en juego. Por cada región con un Baluarte Élfico que no esté bajo asedio, tira tantos dados como unidades de Ejército Élfico haya (hasta máx 5) y cada «6» es un impacto contra ese Ejército. Si hay dos o más Soberanos PL Corruptos en juego, cada «5» o «6». COMBATE "Lucha enconada".'],
  ePL8: ['La Locura De Denethor', 'EVENTO (sobre la mesa): Juégala si Denethor está en juego y no está Despierto. Mientras esté en juego, Denethor no puede despertar y el jugador PL no puede usar cartas de Combate en batallas en Minas Tirith ni en la región de Denethor. El jugador PL puede forzar su descarte con un resultado de Voluntad del Oeste, o con cualquier Dado de Acción si Gandalf, Boromir o Aragorn están en la región de Denethor. COMBATE "Brujería de Orthanc": Juégala si alguna unidad de Isengard participa y el Ejército defensor está en un Baluarte. Añade 1 a todos los dados de tu tirada de Combate.'],
  ePL20: ['Amenazas Y Promesas', 'EVENTO (sobre la mesa): mientras esté en juego, el jugador PL no puede avanzar una Nación pasiva en el Marcador Político ni despertar a un Soberano usando un resultado de Alistar. Se descarta si un Soberano se corrompe, o si una Nación PL avanza en el Marcador Político por un ataque o por la habilidad especial de un Compañero. COMBATE "Brujería de Orthanc".'],
  ePL7: ['El Cuervo Que Anuncia Tempestades', 'EVENTO: Juégala si la Comunidad o algún Compañero están dentro de las fronteras de una Nación PL que no esté «En Guerra». Mueve la Ficha Política de esa Nación una casilla hacia atrás. Luego, si el Soberano de esa Nación no está Despierto, roba y añade una loseta de Corrupción a él; el jugador PL debe eliminar una unidad de Ejército (Regular o Élite) de esa Nación. COMBATE "Gran hueste".'],
  ePL21: ['El Rey Es Descubierto', 'EVENTO: Juégala si Aragorn o Denethor están en juego. Recluta cinco unidades Regulares de Sauron y un Nazgûl en Minas Morgul, más un Regular de Sauron o un Nazgûl por cada Soberano Despierto en juego. COMBATE "Asalto implacable".'] };
const KM_ORIG = {}; for (const k of Object.keys(KM_TXT)) KM_ORIG[k] = { title: CT[k].title, text: CT[k].text };
export function setKomeText(on, erebor) { for (const k of Object.keys(KM_TXT)) { if (erebor && (k === 'eSH7' || k === 'eSH21')) { CT[k].kome = false; continue; } CT[k].title = on ? KM_TXT[k][0] : KM_ORIG[k].title; CT[k].text = on ? KM_TXT[k][1] : KM_ORIG[k].text; CT[k].kome = !!on; } }

// ======================================================================
// Kings of Middle-earth: 10 cartas nuevas (5 PL + 5 Sombra, incl. 2 promo). Se añaden a los mazos con opts.kome. Ids 200+.
// ======================================================================
import { ALT_COMBAT_NAME } from './altcombat.js';
export const KM_ID = { aid: 300, ever: 301, dark: 302, men: 303, seeing: 304, welcome: 310, failed: 311, work: 312, palBD: 313, palMT: 314 };
const ywd = (st) => onTblSH(st, 'char', KM_ID.welcome), pbd = (st) => onTblSH(st, 'strat', KM_ID.palBD);
const sovRegion = (st, w) => (st.kome.sov[w].st === 'awake' ? st.comp[w]?.region : st.kome.sov[w].region);
const NATS = ['E', 'D', 'N', 'R', 'G'];
// --- PL ---
CHAIN.kAid = (st, d, id) => { KM.awakenHere(st, id, st.kome.sov[id].region); };
CONT.kAid = (st) => { const o = KM.idle(st).filter((w) => Object.keys(st.comp || {}).some((n) => st.comp[n].region === st.kome.sov[w].region && n !== w)).map((w) => ({ id: w, label: `Despertar a ${w} en ${st.kome.sov[w].region}` }));
  if (o.length === 1) CHAIN.kAid(st, {}, o[0].id); else if (o.length) SP(st, FP, 'Ayuda en Tiempos de Necesidad: elige un Soberano que despertar', o, 'kAid', {}); };
CONT.kAid0 = CONT.kAid;
CHAIN.kEver = (st, d, id) => { const [w, k] = id.split('|'); const r = sovRegion(st, w), n = KM.SOV[w].nation; place(st, n, r, k); if (kTiles(st, w) && !ywd(st)) KM.removeCorruptionTile(st, w); };
const everOpts = (st) => Object.keys(KM.SOV).filter((w) => st.kome.sov[w].st !== 'corrupt' && st.kome.sov[w].st !== 'gone' && free(st, sovRegion(st, w), FP)).flatMap((w) => kKinds(st, KM.SOV[w].nation).map((k) => ({ id: `${w}|${k}`, label: `${w}: reclutar 1 ${kLbl(k)} en ${sovRegion(st, w)}` })));
CHAIN.kDarkN = (st, d, id) => { M.politicalAdvance(st, id, 1, false); const o = KM.idle(st).filter((w) => st.kome.sov[w].tiles.length && !KM.ywd(st)).map((w) => ({ id: w, label: `Mirar las losetas de ${w}` })); if (o.length) SP(st, FP, 'Aquí no está tan oscuro: elige un Soberano no corrupto', o, 'kDarkS', {}); };
CHAIN.kDarkS = (st, d, id) => kTilePick(st, id);
CHAIN.kMen = (st, d, id) => { const [n, r, k] = id.split('|'); if (id === 'stop') return; place(st, n, r, k); d.used.push(n); menNext(st, d); };
function menOpts(st, d) { const o = []; for (const n of NATS) { if (d.used.includes(n)) continue; for (const r of Object.keys(REG)) { if (!REG[r].settlement || REG[r].settlement === 'fort' || REG[r].nation !== n || !free(st, r, FP) || M.settlementOwner(st, r) !== FP) continue; for (const k of ['r', 'l']) if (st.reserves[n][k] > 0 && (k !== 'l' || Object.entries(st.units[r] || {}).some(([un, q]) => side(un) === FP && q.r + q.e > 0))) o.push({ id: `${n}|${r}|${k}`, label: `${n}: 1 ${k === 'l' ? 'Líder' : 'Regular'} en ${r}` }); } } return o; }
function menNext(st, d) { if (d.used.length >= 4) return; const o = menOpts(st, d); if (!o.length) return; SP(st, FP, `Hombres de Aldeas Pequeñas: recluta en una Nación distinta (${d.used.length}/4)`, [...o, ...(d.used.length ? [{ id: 'stop', label: 'No reclutar más' }] : [])], 'kMen', d); }
const topDeck = (st, dk) => st.cards.SH[dk];
CHAIN.kSeeDeck = (st, d, id) => { d.dk = id; const dk = st.cards.SH[id]; d.cards = []; for (let i = 0; i < 3 && dk.length; i++) d.cards.push({ d: id, i: dk.pop() });
  if (!d.cards.length) return kSeeDraw(st); SP(st, FP, 'Conocimiento de las Piedras Videntes: elige una carta para descartar', d.cards.map((c) => ({ id: String(c.i), label: CARD_TEXT[cardKey(SH, c.d, c.i)]?.title || 'carta' })), 'kSeeDisc', d); };
CHAIN.kSeeDisc = (st, d, id) => { const k = d.cards.findIndex((c) => String(c.i) === id); st.cards.SH.discard.push(d.cards.splice(k, 1)[0]); if (d.cards.length < 2) { for (const c of d.cards) st.cards.SH[d.dk].push(c.i); return kSeeDraw(st); }
  SP(st, FP, 'Elige una carta para barajar en el mazo (la otra vuelve encima)', d.cards.map((c) => ({ id: String(c.i), label: CARD_TEXT[cardKey(SH, c.d, c.i)]?.title || 'carta' })), 'kSeeShuf', d); };
CHAIN.kSeeShuf = (st, d, id) => { const k = d.cards.findIndex((c) => String(c.i) === id); const sh = d.cards.splice(k, 1)[0]; const dk = st.cards.SH[d.dk]; dk.splice(Math.floor(rand(st) * (dk.length + 1)), 0, sh.i); for (const c of d.cards) dk.push(c.i); kSeeDraw(st); };
function kSeeDraw(st) { const o = ['strat', 'char'].filter((dk) => st.cards.FP[dk].length).map((dk) => ({ id: dk, label: dk === 'strat' ? 'Mazo de Estrategia' : 'Mazo de Personaje' })); if (o.length) SP(st, FP, 'Roba una carta de Evento de uno de tus mazos', o, 'kSeeGet', {}); }
CHAIN.kSeeGet = (st, d, id) => { drawFrom(st, FP, id); };
// --- Sombra ---
const wfTargets = (st) => KM.idle(st).filter((w) => { const r = sovRegion(st, w); return Object.keys(st.nazgul || {}).some((z) => st.nazgul[z] > 0 && (z === r || REG[z].adj.includes(r))); });
CHAIN.kFail = (st, d, id) => { const r = KM.beginCorruption(st, id, { keepEye: true }); if (!r.king && r.drawn?.length) { st.kome.pending = { who: id, drawn: r.drawn }; if (r.drawn.length === 1) { st.kome.pending = null; KM.finishCorruption(st, id, r.drawn, 0); } } };
const workRegs = (st) => Object.keys(KM.SOV).map((w) => ({ w, r: sovRegion(st, w) })).filter((x) => x.r && st.kome.sov[x.w].st !== 'gone' && M.sideUnits(st, x.r, FP) > 0);
CHAIN.kWork = (st, d, id) => { const x = workRegs(st).find((y) => y.r === id); const need = x && st.kome.sov[x.w].st === 'corrupt' ? 4 : 5; const h = hitsOf(st, 3, need); if (h) applyHits(st, id, FP, h); };
CHAIN.kPMT = (st, d, id) => { const h = st.cards.FP.hand, k = h.findIndex((c) => `${c.d}${c.i}` === id); if (k < 0) return; const c = h.splice(k, 1)[0];
  if (pbd(st)) st.cards.FP.discard.push(c); else { const dk = st.cards.FP[c.d]; dk.splice(Math.floor(rand(st) * (dk.length + 1)), 0, c.i); }
  if (onTblSH(st, 'char', 4)) { const o = ['strat', 'char'].filter((dk) => st.cards.SH[dk].length).map((dk) => ({ id: dk, label: dk === 'strat' ? 'Mazo de Estrategia' : 'Mazo de Personaje' })); if (o.length) SP(st, SH, 'La Palantír de Orthanc: roba una carta de uno de tus mazos', o, 'kPMTd', {}); } };
CHAIN.kPMTd = (st, d, id) => { drawFrom(st, SH, id); };
const KMN = [
  { k: 'aid', side: FP, deck: 'char', title: 'Ayuda En Tiempos De Necesidad', init: 4, combat: 'El estandarte del rey',
    text: 'EVENTO: Mueve algunos o todos los Compañeros que no estén con la Comunidad. Luego elige un Soberano no Despierto ni Corrupto que esté en la misma región que un Compañero y despiértalo en esa región. COMBATE "El estandarte del rey": Juégala si Aragorn o un Soberano Despierto participa en la batalla. Antes de tu Repetición del Líder, renuncia al Liderazgo de Aragorn o del Soberano para cancelar la Repetición del Líder de la Sombra.',
    ok: (st) => Object.keys(st.comp || {}).length > 0 || KM.idle(st).some((w) => Object.keys(st.comp || {}).some((n) => st.comp[n].region === st.kome.sov[w].region)), run: (st) => compStart(st, { sep: false, move: true, repeat: true, extra: 0, then: 'kAid', title: 'Ayuda en Tiempos de Necesidad: mueve Compañeros' }) },
  { k: 'ever', side: FP, deck: 'strat', title: 'Siempre A Vuestro Servicio', init: 4, combat: 'Hay esperanza de victoria',
    text: 'EVENTO: Elige un Soberano no Corrupto. Recluta una unidad (Reg. o Élite) de la Nación de ese Soberano en su región. Luego, si ese Soberano tiene losetas de Corrupción ocultas, descarta una al azar devolviéndola a la reserva de Caza. COMBATE "Hay esperanza de victoria": Juégala si un Soberano no Corrupto participa. Si no está Despierto, despiértalo en su región actual. Añade 1 a todos los dados de tu Repetición del Líder.',
    ok: (st) => everOpts(st).length > 0, opts: everOpts, run: (st, s, ch) => CHAIN.kEver(st, {}, ch || everOpts(st)[0].id) },
  { k: 'dark', side: FP, deck: 'char', title: 'Aquí No Está Tan Oscuro', init: 2, combat: 'Como un dios de antaño',
    text: 'EVENTO: Avanza una Nación PL una casilla en el Marcador Político; luego mira las losetas de Corrupción de un Soberano no Corrupto, elige una y devuélvela a la reserva de Caza. COMBATE "Como un dios de antaño": Juégala si un Soberano Despierto participa. Antes de la tirada de Combate haz un ataque adicional con tantos dados como el Liderazgo del Soberano; cada resultado de 3+ es un impacto.',
    ok: (st) => NATS.some((n) => st.pol[n].step > 1), opts: (st) => NATS.filter((n) => st.pol[n].step > 1).map((n) => ({ id: n, label: `Avanzar ${n}` })), run: (st, s, ch) => CHAIN.kDarkN(st, {}, ch || NATS.find((n) => st.pol[n].step > 1)) },
  { k: 'men', side: FP, deck: 'strat', title: 'Hombres De Aldeas Pequeñas', init: 4, combat: 'Hay esperanza de victoria',
    text: 'EVENTO: Recluta un Regular o un Líder en cada una de hasta cuatro Naciones PL distintas, en una región libre que contenga un Asentamiento. COMBATE "Hay esperanza de victoria": Juégala si un Soberano no Corrupto participa. Si no está Despierto, despiértalo en su región actual. Añade 1 a todos los dados de tu Repetición del Líder.',
    ok: (st) => menOpts(st, { used: [] }).length > 0, run: (st) => menNext(st, { used: [] }) },
  { k: 'seeing', side: FP, deck: 'char', title: 'Conocimiento De Las Piedras Videntes', init: 4, combat: 'El estandarte del rey',
    text: 'EVENTO: Elige un mazo de Evento de la Sombra y roba sus 3 cartas superiores. Descarta una, baraja otra en ese mazo y deja la tercera encima. Luego roba una carta de Evento de uno de tus mazos. COMBATE "El estandarte del rey": Juégala si Aragorn o un Soberano Despierto participa en la batalla. Antes de tu Repetición del Líder, renuncia al Liderazgo de Aragorn o del Soberano para cancelar la Repetición del Líder de la Sombra.',
    ok: (st) => ['strat', 'char'].some((dk) => st.cards.SH[dk].length > 0), opts: (st) => ['strat', 'char'].filter((dk) => st.cards.SH[dk].length).map((dk) => ({ id: dk, label: dk === 'strat' ? 'Mazo de Estrategia de la Sombra' : 'Mazo de Personaje de la Sombra' })), run: (st, s, ch) => CHAIN.kSeeDeck(st, {}, ch || ['strat', 'char'].find((dk) => st.cards.SH[dk].length)) },
  { k: 'welcome', side: SH, deck: 'char', title: 'Vuestra Bienvenida Es Dudosa', init: 3, combat: 'Servidor de la Sombra', table: true,
    text: 'EVENTO (sobre la mesa): Mientras esté en juego, el jugador PL no puede quitar Corrupción de un Soberano y solo puede despertar a un Soberano si su Nación está «En Guerra». El jugador PL puede forzar su descarte con un resultado de Voluntad del Oeste, o con un Dado de Personaje si un Soberano no Corrupto y un Compañero están juntos en la misma región. COMBATE "Servidor de la Sombra": Juégala si un Siervo de la Sombra participa. Antes de tu tirada de Combate, renuncia al Liderazgo de un Siervo; el jugador PL tira un dado menos (mín. uno) por cada punto de Liderazgo al que renuncies.',
    ok: (st) => !ywd(st), run: () => {} },
  { k: 'failed', side: SH, deck: 'char', title: 'El Oeste Ha Fracasado', init: 1, combat: 'La batalla es vana',
    text: 'EVENTO: Inicia un Intento de Corrupción sobre un Soberano en una región adyacente a un Nazgûl o en la misma, sin retirar un dado de Ojo de la casilla de Caza (aunque el jugador PL no tenga dados sin usar). COMBATE "La batalla es vana": Juégala si el Liderazgo total de Nazgûl es 1 o más. Renuncia hasta 5 puntos de Liderazgo de Nazgûl para reducir el Liderazgo PL en la misma cantidad.',
    ok: (st) => wfTargets(st).length > 0 && st.huntBox.SH >= 1, opts: (st) => wfTargets(st).map((w) => ({ id: w, label: `Corromper a ${w}` })), run: (st, s, ch) => CHAIN.kFail(st, {}, ch || wfTargets(st)[0]) },
  { k: 'work', side: SH, deck: 'strat', title: 'Obra Del Enemigo', init: 3, combat: 'Su poder crece',
    text: 'EVENTO: Elige una región con un Soberano. Tira tres dados e inflige 1 impacto a un Ejército PL de esa región por cada 5+ (4+ si el Soberano está Corrupto). COMBATE "Su poder crece": Juégala si el Ejército defensor está en una región con un Soberano. Si el Soberano está Corrupto, añade 1 a todos los dados de tu tirada y repetición; si no, añade 1 a los dados de ambos Ejércitos.',
    ok: (st) => workRegs(st).length > 0, opts: (st) => [...new Set(workRegs(st).map((x) => x.r))].map((r) => ({ id: r, label: r })), run: (st, s, ch) => CHAIN.kWork(st, {}, ch || workRegs(st)[0].r) },
  { k: 'palBD', side: SH, deck: 'strat', title: 'La Palantír De Barad-dûr', init: 3, combat: 'Su poder crece', table: true,
    text: 'EVENTO (sobre la mesa): Una vez por turno, mientras esté en juego, la Sombra puede usar un resultado de Alistar como un resultado de Evento. El jugador PL puede forzar su descarte con un resultado de Voluntad del Oeste, o con cualquier resultado más un Anillo Élfico. COMBATE "Su poder crece": Juégala si el Ejército defensor está en una región con un Soberano. Si el Soberano está Corrupto, añade 1 a todos los dados de tu tirada y repetición; si no, añade 1 a los dados de ambos Ejércitos.',
    ok: (st) => !pbd(st), run: () => {} },
  { k: 'palMT', side: SH, deck: 'char', title: 'La Palantír De Minas Tirith', init: 1, combat: 'La batalla es vana',
    text: 'EVENTO: Juégala si controlas Minas Tirith o si Denethor Corrupto está en juego. Mira las cartas de Evento de la mano de un jugador PL y elige una: colócala en su mazo y baraja, o descártala si «La Palantír de Barad-dûr» está sobre la mesa. Luego, si «La Palantír de Orthanc» está sobre la mesa, roba una carta de Evento de uno de tus mazos. COMBATE "La batalla es vana": Juégala si el Liderazgo total de Nazgûl es 1 o más. Renuncia hasta 5 puntos de Liderazgo de Nazgûl para reducir el Liderazgo PL en la misma cantidad.',
    ok: (st) => (M.settlementOwner(st, 'Minas Tirith') === SH || st.kome.sov.Denethor.st === 'corrupt') && st.cards.FP.hand.length > 0, opts: (st) => st.cards.FP.hand.map((c) => ({ id: `${c.d}${c.i}`, label: CARD_TEXT[cardKey(FP, c.d, c.i)]?.title || 'carta' })), run: (st, s, ch) => CHAIN.kPMT(st, {}, ch || `${st.cards.FP.hand[0].d}${st.cards.FP.hand[0].i}`) },
];
for (const c of KMN) { const id = KM_ID[c.k], key = `a${c.side}${id}`; EFFECTS[key] = { ...(c.table ? { table: true } : {}), ok: (st, s) => !!st.kome?.on && c.ok(st, s), ...(c.opts ? { opts: c.opts } : {}), run: c.run };
  CARD_TEXT[key] = { title: c.title, meta: `${c.init}, KM`, text: c.text, kome: true }; ALT_COMBAT_NAME[c.title] = c.combat; }
export function addKomeCards(st) { for (const c of KMN) { const dk = st.cards[c.side][c.deck]; dk.splice(Math.floor(rand(st) * (dk.length + 1)), 0, KM_ID[c.k]); } }
export { SP, CHAIN, CONT, free, onTblS, onTblSH, recruitNaz };
