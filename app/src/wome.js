// Warriors of Middle-earth (facciones). Estado en st.wome; todo se activa sólo con newMatch({wome:true}).
import { REG, side, FP, SH, altOn } from './engine1.js';
import { WOME_CARDS, WOME_FACTIONS } from './wome_data.js';
const FD = WOME_FACTIONS; export const WOME_FACTIONS_REF = () => FD;
export const KINDS = ['deadmen', 'eagles', 'ents', 'corsairs', 'spiders', 'dunl'];
export const KSIDE = { deadmen: FP, eagles: FP, ents: FP, corsairs: SH, spiders: SH, dunl: SH };
export const FCARDS = { FP: WOME_CARDS.filter((c) => c.deck === 'Free_Peoples_Faction_Deck'), SH: WOME_CARDS.filter((c) => c.deck === 'Shadow_Faction_Deck') };
const rnd = (st) => { st.seed = (st.seed * 1664525 + 1013904223) >>> 0; return st.seed / 4294967296; };
const shuffle = (st, a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd(st) * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
export const RES_MAX = 8;
export function initWome(st) {
  st.wome = { on: true, deck: { FP: shuffle(st, FCARDS.FP.map((_, i) => i)), SH: shuffle(st, FCARDS.SH.map((_, i) => i)) }, hand: { FP: [], SH: [] }, discard: { FP: [], SH: [] }, table: { FP: [], SH: [] },
    play: Object.fromEntries(KINDS.map((k) => [k, false])), fig: Object.fromEntries(KINDS.map((k) => [k, {}])), res: Object.fromEntries(KINDS.map((k) => [k, RES_MAX])), onCard: {}, fdie: { FP: false, SH: false }, fdieNext: { FP: false, SH: false }, ctb: { FP: [], SH: [] } };
}
export const W = (st) => st.wome;
export const card = (s, i) => FCARDS[s][i];
export const figCount = (st, k) => Object.values(st.wome.fig[k]).reduce((a, b) => a + b, 0);
export const figsAt = (st, k, r) => st.wome.fig[k][r] || 0;
export const STACK = { corsairs: 5, dunl: 3 };
export function placeFig(st, k, r, n = 1) { const w = st.wome; if (k === 'deadmen') { const at = Object.keys(w.fig.deadmen)[0]; if (at) r = at; } // el Ejército de los Muertos siempre está junto
  n = Math.min(n, w.res[k], (STACK[k] ?? 99) - (w.fig[k][r] || 0)); if (n <= 0) return 0; w.res[k] -= n; w.fig[k][r] = (w.fig[k][r] || 0) + n; return n; }
export function removeFig(st, k, r, n = 1) { const w = st.wome; const have = w.fig[k][r] || 0; n = Math.min(n, have); if (n <= 0) return 0; w.fig[k][r] = have - n; if (!w.fig[k][r]) delete w.fig[k][r]; w.res[k] += n; return n; }
export function moveFig(st, k, from, to, n = 1) { const w = st.wome; if (k === 'deadmen') n = w.fig.deadmen[from] || 0; // siempre juntos: se mueven todas las figuras
  n = Math.min(n, w.fig[k][from] || 0, from === to ? 0 : (STACK[k] ?? 99) - (w.fig[k][to] || 0)); if (n <= 0) return 0; w.fig[k][from] -= n; if (!w.fig[k][from]) delete w.fig[k][from]; w.fig[k][to] = (w.fig[k][to] || 0) + n; return n; }
// Facción fuera de juego si deja de cumplirse su condición de permanencia
export function checkFactions(st) {
  const w = st.wome; if (!w?.on) return;
  for (const k of KINDS) if (w.play[k]) {
    let out = figCount(st, k) === 0 && k !== 'ents';
    if (k === 'ents') out = !(w.fig.ents.Fangorn > 0 || Object.keys(w.fig.ents).length > 0);
    if (k === 'deadmen' && figCount(st, k) === 0) out = true;
    if (out) { w.play[k] = false; for (const r of Object.keys(w.fig[k])) removeFig(st, k, r, w.fig[k][r]); }
  }
  for (const s of [FP, SH]) if (!KINDS.some((k) => KSIDE[k] === s && w.play[k])) w.fdie[s] = false;
}
export const anyInPlay = (st, s) => KINDS.some((k) => KSIDE[k] === s && st.wome.play[k]);
export function enterPlay(st, k) { // entra en juego: figuras iniciales + dado de facción al inicio del turno siguiente
  const w = st.wome; if (w.play[k]) return false; w.play[k] = true; const setup = FD[k].setup;
  for (const [r, n] of Object.entries(setup)) placeFig(st, k, r, n);
  const s = KSIDE[k]; if (!w.fdie[s]) w.fdieNext[s] = true; return true;
}
// robar 1 carta de facción al principio de cada turno (no cuenta para el límite de 6 cartas; máx. 4 en mano)
export function drawFaction(st, s) {
  const w = st.wome; if (!w?.on) return false;
  if (!w.deck[s].length) { if (!w.discard[s].length) return false; w.deck[s] = shuffle(st, w.discard[s].splice(0)); }
  w.hand[s].push(w.deck[s].pop()); return true;
}
export function trimFaction(st, s) { const w = st.wome; while (w.hand[s].length > FD.hand_limit) w.discard[s].push(w.hand[s].splice(Math.floor(rnd(st) * w.hand[s].length), 1)[0]); }
export function startTurnWome(st) { const w = st.wome; if (!w?.on) return; for (const s of [FP, SH]) { if (w.fdieNext[s]) { w.fdie[s] = true; w.fdieNext[s] = false; } drawFaction(st, s); trimFaction(st, s); } }
// dado de facción: caras
export function rollFactionDie(st, s) { const f = FD.dice[s]; return f[Math.floor(rnd(st) * f.length)]; }
const onWT = (st, s, title) => (st.wome?.table?.[s] || []).some((ci) => card(s, ci).title === title);
// «Huge and Horrible» / «Armed by Saruman»: sus figuras con la Comunidad cuentan como unidades de Ejército de la Sombra para la Caza
export function huntFigs(st, r) { const w = st.wome; if (!w?.on) return false; return (onWT(st, SH, 'Huge and Horrible') && (w.fig.spiders[r] || 0) > 0) || (onWT(st, SH, 'Armed by Saruman') && (w.fig.dunl[r] || 0) > 0); }
export const onTable = (st, s, title) => (st.wome?.table?.[s] || []).some((ci) => card(s, ci).title === title);

// Adyacencia efectiva (cartas «La Puerta Oscura» y «El Camino del Oeste») para Comunidad ('fell'), Compañeros ('comp') y Ejército de los Muertos ('dead')
const DOOR_X = ['Abismo de Helm', 'Oestemnet', 'Edoras'], WAY_X = ['Puertos Grises', 'Anfalas', 'Lamedon', 'Dol Amroth', 'Pelargir'];
export function adjN(st, r, who) {
  const base = REG[r].adj; let ex = [];
  if ((who === 'comp' || who === 'dead') && st?.wome?.on && onTable(st, FP, 'The Dark Door')) { if (r === 'Erech') ex.push(...DOOR_X); else if (DOOR_X.includes(r)) ex.push('Erech'); }
  if ((who === 'comp' || who === 'fell') && altOn(st, FP, 'The Western Way')) { if (r === 'Camino del Oeste') ex.push(...WAY_X); else if (WAY_X.includes(r)) ex.push('Camino del Oeste'); }
  if (who === 'fell' && st?.toi?.on && (st.table?.FP || []).some((c) => c.d === 'char' && c.i === 408)) { if (r === 'Puertos Grises') ex.push('Dol Amroth', 'Lamedon'); else if (r === 'Dol Amroth' || r === 'Lamedon') ex.push('Puertos Grises'); } // TToI: Donde yacen las naves grises
  return ex.length ? [...base, ...ex.filter((x) => !base.includes(x))] : base;
}
