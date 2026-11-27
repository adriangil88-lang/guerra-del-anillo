// Motor de La Guerra del Anillo (2ª ed.) — parte 1: estado, RNG, preparación, utilidades
import { DATA } from './data.js';

export const FP = 'FP', SH = 'SH';
export const ALT_ID = {}; // título de carta alternativa persistente -> id
export const altOn = (st, s, t) => (st.table?.[s] || []).some((x) => x.i === ALT_ID[t]);
export const NATIONS = {
  // código: [nombre, bando]
  E: ['Elfos', FP], D: ['Enanos', FP], N: ['El Norte', FP], R: ['Rohan', FP], G: ['Gondor', FP],
  I: ['Isengard', SH], S: ['Sauron', SH], H: ['Hombres del Sur y del Este', SH],
};
// Casilla inicial política (pasos hasta En Guerra), Dized "Preparativos"
export const POL_START = { R: 3, N: 3, E: 3, D: 3, G: 2, H: 2, S: 1, I: 1 };
export const DICE_FACES_FP = ['char', 'char', 'muster', 'muster_army', 'event', 'will'];
export const DICE_FACES_SH = ['char', 'army', 'muster', 'muster_army', 'event', 'eye'];

export function rng(seed) { // mulberry32
  let s = seed >>> 0;
  const f = () => { s += 0x6D2B79F5; let t = s; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  return f;
}

export const REG = {}; export const REG_BY_ID = DATA.regions;
for (const r of DATA.regions) REG[r.name] = r;
// Casilla de carta «El Camino del Oeste» (WoME): región virtual, sólo conecta mientras la carta está en mesa
REG['Camino del Oeste'] = { id: DATA.regions.length, name: 'Camino del Oeste', nation: null, settlement: null, port: false, anchor: [620, 960], anchors: [[620, 960]], adj: [], init: null, pseudo: true };
export const side = (n) => NATIONS[n][1];

export function newGame(opts = {}) {
  const seed = opts.seed ?? (Math.random() * 2 ** 32) >>> 0;
  const st = {
    seed, rngState: seed, turn: 1, phase: 'recover', active: null,
    log: [],
    armies: {}, // región -> {nation,r,e,l,nazgul, side, comp:[]} unidades por nación
    units: {},  // región -> {N: {r,e}} unidades por nación
    leaders: {}, // región -> {N: n}
    nazgul: {}, // región -> n   (Sombra)
    pol: {}, // nación -> {step, active}
    reserves: {}, // nación -> {r,e,l,n}
    dice: { FP: [], SH: [] }, // dados de acción en la reserva (tras la tirada)
    huntBox: { SH: 0, FP: 0 }, // dados en la casilla de Búsqueda
    fellowship: { region: 'Rivendel', progress: 0, hidden: true, corruption: 0, guide: 'Gandalf el Gris', members: [], mordor: -1 },
    cards: { FP: { strat: [], char: [], hand: [], discard: [] }, SH: { strat: [], char: [], hand: [], discard: [] } },
    vp: { FP: 0, SH: 0 },
    winner: null,
  };
  for (const r of DATA.regions) {
    if (r.init) {
      const i = r.init; const n = i.nation;
      st.units[r.name] = { [n]: { r: i.r || 0, e: i.e || 0 } };
      if (i.l) st.leaders[r.name] = { [n]: i.l };
      if (i.n) st.nazgul[r.name] = i.n;
    }
  }
  for (const n of Object.keys(NATIONS)) {
    st.pol[n] = { step: POL_START[n], active: side(n) === SH || n === 'E' };
    const rf = DATA.reinforcements[n];
    // se restan las ya desplegadas
    let r = rf[0], e = rf[1], l = rf[2], z = rf[3];
    st.reserves[n] = { r, e, l, z };
  }
  // REINF ya es la reserva tras el despliegue inicial (Dized + PDF)
  return st;
}

export function roll(st) { // d6 con RNG del estado
  const f = rng(st.rngState); const v = f(); st.rngState = (st.rngState * 1664525 + 1013904223) >>> 0 ^ Math.floor(v * 4294967296);
  st.rngState >>>= 0; return 1 + Math.floor(v * 6);
}
export function clone(st) { return JSON.parse(JSON.stringify(st)); }
