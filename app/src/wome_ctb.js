// Cartas de Llamada a la batalla (WoME): reutilizables; se usan como máximo una vez por batalla y bando y ronda.
import { REG, FP, SH, side, roll } from './engine1.js';
import * as W from './wome.js';
import { reach } from './wome_act.js';
import * as M from './engine2.js';
import { altOn } from './engine1.js';
export const CTB_SIDE = { 'Hideous Speed': SH, 'Borne up on the Wind': SH, 'Fierce Folk': SH, 'Webs of Shadow': SH, 'The Last Stroke of Doom': SH, 'Old Hatred': SH, 'The King of the Dead': FP, 'Speeding on a Gathering Wind': FP, 'With Doom We Come': FP, 'Out of the High Airs': FP, 'The Terror of the Dead': FP, 'The Forest Is Rising': FP };
export const CTB_ES = { 'Hideous Speed': 'Velocidad horrenda', 'Borne up on the Wind': 'Alzados por el viento', 'Fierce Folk': 'Gente feroz', 'Webs of Shadow': 'Telarañas de sombra', 'The Last Stroke of Doom': 'El último golpe del destino', 'Old Hatred': 'Odio antiguo', 'The King of the Dead': 'El Rey de los Muertos', 'Speeding on a Gathering Wind': 'Raudos en el viento creciente', 'With Doom We Come': 'Llegamos con el destino', 'Out of the High Airs': 'Desde las altas brisas', 'The Terror of the Dead': 'El terror de los Muertos', 'The Forest Is Rising': 'El bosque se alza' };
const nearFigs = (st, k, r, d) => { const dm = reach(r, d); return Object.keys(st.wome.fig[k]).filter((x) => st.wome.fig[k][x] > 0 && dm[x] !== undefined).sort((a, b) => dm[a] - dm[b]); };
const take = (st, k, r, d) => { const x = nearFigs(st, k, r, d)[0]; if (x === undefined) return null; W.removeFig(st, k, x, 1); return x; };
const here = (st, k, r) => st.wome.fig[k][r] || 0;
const inTable = (st, s, title) => (st.wome.table[s] || []).some((ci) => W.card(s, ci).title === title);
const notSieged = (st, r) => !st.besieged?.[r] || st.besieged[r].def !== SH;
const hasSH = (st, r) => Object.entries(st.units[r] || {}).some(([n, u]) => side(n) === SH && (u.r || u.e));
const hasFP = (st, r) => Object.entries(st.units[r] || {}).some(([n, u]) => side(n) === FP && (u.r || u.e));
export const COND = {
  'Hideous Speed': (st, r) => here(st, 'spiders', r) > 0 && hasSH(st, r),
  'Borne up on the Wind': (st, r) => here(st, 'corsairs', r) > 0 && hasSH(st, r) && notSieged(st, r),
  'Fierce Folk': (st, r) => here(st, 'dunl', r) > 0 && hasSH(st, r) && notSieged(st, r),
  'Webs of Shadow': (st, r) => here(st, 'spiders', r) > 0 && hasSH(st, r),
  'Old Hatred': (st, r) => here(st, 'dunl', r) > 0 && hasSH(st, r) && notSieged(st, r),
  'The King of the Dead': (st, r) => nearFigs(st, 'deadmen', r, 1).length > 0 && hasFP(st, r),
  'Speeding on a Gathering Wind': (st, r) => nearFigs(st, 'eagles', r, 4).length > 0 && hasFP(st, r) && !(st.besieged?.[r] && st.besieged[r].def === FP),
  'With Doom We Come': (st, r) => nearFigs(st, 'ents', r, 1).length > 0 && hasFP(st, r),
  'Out of the High Airs': (st, r) => nearFigs(st, 'eagles', r, 4).length > 0 && hasFP(st, r),
  'The Terror of the Dead': (st, r) => nearFigs(st, 'deadmen', r, 1).length > 0 && hasFP(st, r),
  'The Forest Is Rising': (st, r) => nearFigs(st, 'ents', r, 1).length > 0 && hasFP(st, r),
};
const KIND = { 'Hideous Speed': 'spiders', 'Webs of Shadow': 'spiders', 'Borne up on the Wind': 'corsairs', 'Fierce Folk': 'dunl', 'Old Hatred': 'dunl', 'The King of the Dead': 'deadmen', 'The Terror of the Dead': 'deadmen', 'With Doom We Come': 'ents', 'The Forest Is Rising': 'ents', 'Speeding on a Gathering Wind': 'eagles', 'Out of the High Airs': 'eagles' };
const ARMED = { spiders: 'Huge and Horrible', dunl: 'Armed by Saruman' };
// Cartas jugables por un bando en la batalla (usadas ya en esta batalla quedan apartadas)
export function ctbAvail(st, sd, r, B) {
  if (!st.wome?.on) return [];
  if (B.noFaction?.[sd]) return [];
  if (sd === FP && altOn(st, SH, 'Strongly Guarded') && M.isStronghold(r) && M.settlementOwner(st, r) === SH) return [];
  return Object.keys(CTB_SIDE).filter((t) => CTB_SIDE[t] === sd && st.wome.play[KIND[t]] !== false && COND[t]?.(st, r) && !(B.ctbUsed?.[sd] || []).includes(t) && t !== 'The Last Stroke of Doom');
}
// Fase previa a la tirada. X: {hit(n) sobre el enemigo, opts, slot, killFpLeader()}
export function ctbPre(st, r, sd, t, X) {
  const log = { side: sd, ctb: t }; const k = KIND[t];
  const str = (n) => { if (inTable(st, sd, ARMED[k]) && n > 0) { X.opts[X.slot === 'A' ? 'strA' : 'strD'] = (X.opts[X.slot === 'A' ? 'strA' : 'strD'] || 0) + n; log.str = n; } };
  if (t === 'The King of the Dead' || t === 'With Doom We Come') { const from = take(st, k, r, 1); log.elim = from; let h = 0; for (let i = 0; i < 3; i++) if (roll(st) >= 4) h++; if (h) X.hit(h); log.pre = h; }
  else if (t === 'Hideous Speed') { const d = roll(st); log.die = d; if (d <= 2) take(st, 'spiders', r, 0); if (d >= 5) log.kill = X.killFpLeader(); str(here(st, 'spiders', r)); }
  else if (t === 'Old Hatred') { let n = here(st, 'dunl', r), h = 0; const rs = []; for (let i = 0; i < n; i++) rs.push(roll(st)); for (const d of rs) { if (d === 1) W.removeFig(st, 'dunl', r, 1); if (d === 6) h++; } log.dice = rs; if (h) X.hit(h); str(here(st, 'dunl', r)); }
  else if (t === 'Fierce Folk') str(here(st, 'dunl', r));
  else if (t === 'Webs of Shadow') str(here(st, 'spiders', r));
  else if (t === 'Speeding on a Gathering Wind' || t === 'Out of the High Airs') {
    for (const x of nearFigs(st, 'eagles', r, 4)) if (x !== r) W.moveFig(st, 'eagles', x, r, here(st, 'eagles', x)); log.eagles = here(st, 'eagles', r);
    if (t === 'Out of the High Airs') { W.removeFig(st, 'eagles', r, 1); X.opts[X.slot === 'A' ? 'leadLossD' : 'leadLossA'] = (X.opts[X.slot === 'A' ? 'leadLossD' : 'leadLossA'] || 0) + (st.nazgul[r] || 0); } }
  return log;
}
// Tras la tirada y la repetición del líder, antes de retirar bajas. res: {attHits,defHits}; mine/their: claves de res
export function ctbMid(st, r, sd, t, mineKey, theirKey, res, cap = 99) {
  const log = { side: sd, ctb: t };
  if (t === 'Fierce Folk') { const n = Math.min(here(st, 'dunl', r), res[theirKey], cap); if (n > 0) { W.removeFig(st, 'dunl', r, n); res[theirKey] -= n; log.cancel = n; } }
  if (t === 'Webs of Shadow' && res[mineKey] > res[theirKey] && here(st, 'spiders', r) > 0) { W.removeFig(st, 'spiders', r, 1); res[mineKey]++; log.plus = 1; }
  return log;
}
// Tras aplicar bajas: devuelve impactos al enemigo y/o transportes
// Unidades de la Sombra en regiones adyacentes que pueden ser transportadas (id 'región|ficha|r/e')
export function buCands(st, r, sel) { const o = []; for (const a of REG[r].adj) { if (hasFP(st, a)) continue; for (const [nm, u] of Object.entries(st.units[a] || {})) { if (side(nm) !== SH) continue; for (const k of ['e', 'r']) { const used = sel.filter((x) => x === `${a}|${nm}|${k}`).length; if ((u[k] || 0) - used > 0) o.push({ id: `${a}|${nm}|${k}`, label: `${k === 'e' ? 'Élite' : 'Regular'} ${nm} en ${a}`, lead: k === 'e' ? 2 : 1 }); } } } return o; }
export function ctbPost(st, r, sd, t, sel = []) {
  const log = { side: sd, ctb: t, hits: 0 };
  if (t === 'Speeding on a Gathering Wind') { const n = Math.min(5, here(st, 'eagles', r)); let h = 0; const ds = []; for (let i = 0; i < n; i++) ds.push(roll(st)); for (const d of ds) { if (d === 1) W.removeFig(st, 'eagles', r, 1); if (d === 6) h++; } log.dice = ds; log.hits = h; }
  if (t === 'Borne up on the Wind') { W.removeFig(st, 'corsairs', r, 1); let m = 0; for (const id of sel.slice(0, 2)) { const [a, nm, k] = id.split('|'); const u = st.units[a]?.[nm]; if (!u || !(u[k] > 0) || hasFP(st, a)) continue; u[k]--; (st.units[r][nm] ||= { r: 0, e: 0 })[k]++; m++; } log.moved = m; }
  return log;
}
// Fin de ronda opcional: ¿terminar la batalla?
export const ctbEndCards = (st, r, sd, B) => (st.wome?.on ? ['The Terror of the Dead', 'The Forest Is Rising'].filter((t) => CTB_SIDE[t] === sd && COND[t](st, r) && (B.ctbUsed?.[sd] || []).includes(t)) : []);
export function ctbEnd(st, r, t) { W.removeFig(st, KIND[t], nearFigs(st, KIND[t], r, 1)[0], 1); }
// El fin de batalla se juega como carta propia al final de la ronda (se ofrece además en ctbAvail para esos dos títulos)
