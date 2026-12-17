// Parte 2: consultas del mapa, control, movimiento, reclutamiento, política
import * as KM from './kome.js';
import { REG, NATIONS, side, FP, SH, altOn } from './engine1.js';

export const other = (s) => (s === FP ? SH : FP);
export const unitsAt = (st, r) => st.units[r] || (st.units[r] = {});
export const leadersAt = (st, r) => st.leaders[r] || (st.leaders[r] = {});
export const armyCount = (st, r) => Object.values(st.units[r] || {}).reduce((a, u) => a + u.r + u.e, 0);
export function armySide(st, r) { // bando del ejército presente (o null)
  const u = st.units[r] || {};
  for (const [n, x] of Object.entries(u)) if (x.r + x.e > 0) return side(n);
  const l = st.leaders[r] || {}; for (const [n, c] of Object.entries(l)) if (c > 0) return side(n);
  if ((st.nazgul[r] || 0) > 0 && !(st.companionsAt?.[r])) return SH;
  return null;
}
export const hasCombatUnits = (st, r) => armyCount(st, r) > 0;
export function sideUnits(st, r, s) { // unidades del bando s en r
  let c = 0; for (const [n, x] of Object.entries(st.units[r] || {})) if (side(n) === s) c += x.r + x.e; return c;
}
export function enemyArmyPresent(st, r, s) { return sideUnits(st, r, other(s)) > 0; }

// Control de asentamientos: st.control[region] = bando que lo controla (si capturado); si no, dueño original
export function settlementOwner(st, r) {
  const reg = REG[r]; if (!reg || !reg.settlement) return null;
  const c = st.control?.[r]; if (c) return c;
  return reg.nation && NATIONS[reg.nation] ? side(reg.nation) : null;
}
export const isStronghold = (r) => REG[r]?.settlement && REG[r].settlement[0] === 'B';
export const isCity = (r) => REG[r]?.settlement && REG[r].settlement[0] === 'C';
export const settlementPV = (r) => (isStronghold(r) ? 2 : isCity(r) ? 1 : 0);

// Región libre para movimiento de ejército del bando s: sin unidades enemigas (los ejércitos asediados no cuentan como libres)
export function isFreeFor(st, r, s) { return !enemyArmyPresent(st, r, s); }
export function adjacent(r) { return REG[r].adj; }

// Ejército de una nación "En Guerra"?
export const atWar = (st, n) => st.pol[n].step === 0;
export function nationOf(r) { return REG[r].nation; }

// Puede un ejército (con naciones dadas) entrar en la región destino?
export function canEnter(st, from, to, nations) {
  const dn = REG[to].nation;
  for (const n of nations) {
    if (!atWar(st, n) && dn && dn !== n) return false; // no beligerante no cruza fronteras
  }
  return true;
}

// Mover unidades: mv = {n: {r,e}}, leaders {n:c}, nazgul k; fusiona al destino
export function moveForces(st, from, to, mv) {
  for (const [n, x] of Object.entries(mv.units || {})) {
    const f = unitsAt(st, from)[n]; f.r -= x.r; f.e -= x.e;
    const t = unitsAt(st, to); t[n] = t[n] || { r: 0, e: 0 }; t[n].r += x.r; t[n].e += x.e;
    if (f.r + f.e === 0) delete st.units[from][n];
  }
  for (const [n, c] of Object.entries(mv.leaders || {})) {
    const f = leadersAt(st, from); f[n] -= c; if (f[n] <= 0) delete f[n];
    const t = leadersAt(st, to); t[n] = (t[n] || 0) + c;
  }
  { const dn = REG[to].nation; if (dn && st.pol[dn] && side(dn) === FP && Object.entries(mv.units || {}).some(([n, x]) => side(n) === SH && (x.r || x.e))) st.pol[dn].active = true; } // activación: ejército enemigo entra en la región de la nación
  if (mv.nazgul) { st.nazgul[from] -= mv.nazgul; if (st.nazgul[from] <= 0) delete st.nazgul[from]; st.nazgul[to] = (st.nazgul[to] || 0) + mv.nazgul; }
  // Siervos: acompañan al ejército si su Liderazgo (en fichas de Líder de su nación) ya no queda en la región de origen
  if (st.minions && mv.leaders && Object.keys(mv.leaders).length) { const MIN = { saruman: ['I', 1], rey: ['S', 2], jefe: ['S', 1], bocaN: ['S', 2], boca: ['S', 2], serp: ['H', 2], mirk: ['S', 1], ugl: ['I', 1] }; const stay = {};
    for (const k of ['saruman', 'boca', 'bocaN', 'rey', 'jefe', 'serp', 'mirk', 'ugl']) if (st.minions[k] === from && MIN[k]) { const [n, ld] = MIN[k]; const left = (st.leaders[from]?.[n] || 0) - (stay[n] || 0); if (k === 'saruman' || left >= ld) stay[n] = (stay[n] || 0) + ld; else st.minions[k] = to; } }
  // los líderes nunca se quedan sin unidades de combate
  if (Object.entries(mv.units || {}).some(([n, x]) => side(n) === FP && (x.r || x.e)) && sideUnits(st, from, FP) === 0) { // si la región se vacía, los Caudillos PL que quedaban siguen al ejército
    const lf = st.leaders[from]; if (lf) for (const n of Object.keys(lf)) if (side(n) === FP && lf[n] > 0) { const t = leadersAt(st, to); t[n] = (t[n] || 0) + lf[n]; delete lf[n]; } }
}

// Capturar asentamiento al entrar en región sin defensores
export function captureIfEnemy(st, r, s) {
  const reg = REG[r]; if (!reg.settlement || reg.settlement === 'fort') return; // Fortificación: no es asentamiento, no se captura
  const own = settlementOwner(st, r);
  if (own && own !== s && sideUnits(st, r, other(s)) === 0 && sideUnits(st, r, s) > 0) {
    st.control = st.control || {};
    if (reg.nation && NATIONS[reg.nation] && side(reg.nation) === s) { delete st.control[r]; return; } // el dueño original lo recupera: se quita el indicador (sin avance político)
    st.control[r] = s;
    // activación/avance política de la nación dueña
    const n = reg.nation; if (n && NATIONS[n]) politicalAdvance(st, n, 1, true);
  }
  else if (own === s && st.control?.[r] && reg.nation && side(reg.nation) === s) delete st.control[r]; // recuperado
}

// Límite de apilamiento 10 al final de la acción
export function enforceStacking(st, r, s) { // el recorte lo decide el jugador (game.js stackSweep); aquí solo ordena en los flujos internos sin selección
  if (st.stackPick !== false) return;
  const u = st.units[r]; if (!u) return; let tot = Object.entries(u).reduce((a, [n, x]) => a + (side(n) === s ? x.r + x.e : 0), 0); if (tot <= 10) return;
  for (const n of Object.keys(u)) { if (side(n) !== s) continue;
    while (tot > 10 && u[n].r > 0) { u[n].r--; st.reserves[n].r++; tot--; }
    while (tot > 10 && u[n].e > 0) { u[n].e--; st.reserves[n].e++; tot--; }
  }
}

// Política
export function activate(st, n) { const was = st.pol[n].active; st.pol[n].active = true; if (!was) KM.offerRemoval(st, n); }
export function threatsOff(st) { const k = (st.table?.SH || []).find((c) => c.i === 20 && c.d === 'strat'); if (k) { st.table.SH = st.table.SH.filter((c) => c !== k); st.cards.SH.discard.push(k); } } // «Amenazas y promesas»: se descarta cuando una Nación PL avanza por ataque o por habilidad de Compañero
export function politicalAdvance(st, n, k = 1, forced = false) {
  const p = st.pol[n];
  if (forced && n === 'R' && st.toi?.grima?.on && !p.active && !st.toi.rohanOk) return false; // Gríma (Wormtongue): Rohan solo se activa por ataque/declaración en Edoras o Abismo de Helm
  if (side(n) === FP && !p.active) { // Pasiva: avanza (dado/cartas) pero nunca a la última casilla (En Guerra); los disparadores (forced) la activan antes
    if (!forced) { if (p.step <= 1) return false; p.step = Math.max(1, p.step - k); return true; }
    p.active = true; }
  p.active = true; p.step = Math.max(0, p.step - k); KM.offerRemoval(st, n); return true;
}
export function canRecruitIn(st, n, r) {
  const reg = REG[r]; if (!reg.settlement || reg.settlement === 'fort' || (reg.nation !== n && !(n === 'I' && KM.helmShadow(st, r)))) return false; // Fortificación no es asentamiento: no se recluta
  if (!atWar(st, n)) return false;
  if (settlementOwner(st, r) !== side(n)) return false; // capturado por el enemigo
  if (r === 'Lórien' && st.lome?.on && st.lome.inPlay?.galadriel) return true; // Valor del Pueblo Élfico: Galadriel permite reclutar en Lórien aun asediada
  if (sideUnits(st, r, other(side(n))) > 0) return false;
  if (st.besieged?.[r]) return false;
  return true;
}
export function recruit(st, n, r, kind) { // kind: 'r','e','l','z'
  const res = st.reserves[n]; if (res[kind] <= 0) return false;
  res[kind]--;
  if (kind === 'r' || kind === 'e') { const u = unitsAt(st, r); u[n] = u[n] || { r: 0, e: 0 }; u[n][kind]++; }
  else if (kind === 'l') { const l = leadersAt(st, r); l[n] = (l[n] || 0) + 1; }
  else if (kind === 'z') st.nazgul[r] = (st.nazgul[r] || 0) + 1;
  if (n === 'I' && r === 'Orthanc' && (kind === 'r' || kind === 'e') && altOn(st, SH, 'Burn the Forest!')) { const k = Math.min(2, st.reserves.I.r); st.reserves.I.r -= k; unitsAt(st, r).I.r += k; } // Burn the Forest! (alt.)
  return true;
}
