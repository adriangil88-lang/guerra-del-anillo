// Gollum (Servidor de la Sombra) + «Capturing Gollum» / «Gollum Spying» + Sméagol (PrintSheets, hoja «SP Minion2» y «FP+SP Remainder»).
// Texto literal en data/gollum_printsheets.md. Solo con la opción de eventos alternativos (altEvents). Un solo estado: st.gol.
import { REG, FP, SH, roll, DICE_FACES_SH } from './engine1.js';
import * as M from './engine2.js';
export const on = (st) => !!st.gol;
export function init(st, cardI) { st.gol = { pos: null, dice: [], seen: [], gone: false, wand: false, cardI }; }
export const smeagolGuide = (st) => st.fellowship.guide === 'Gollum';
export const canPlace = (st) => on(st) && !st.gol.pos && !st.gol.gone && !smeagolGuide(st);
const newDie = () => DICE_FACES_SH[roll(st0) - 1]; let st0 = null;
// «Seeking the Ring»: al ser colocado o terminar su movimiento en una Ciudad/Baluarte controlado por los PL donde aún no ha estado, tira un nuevo dado de Acción y colócalo en esta carta
export function seek(st, r) { const g = st.gol; if (g.seen.includes(r)) return null; g.seen.push(r);
  if (['C', 'B'].includes(REG[r].settlement) && M.settlementOwner(st, r) === FP) { st0 = st; const f = newDie(); g.dice.push(f); return f; } return null; }
// Colocación: con un resultado de Personaje/Servidor, en la región de la figura de la Comunidad; la carta «Capturing Gollum» pasa a la mano de la Sombra
export function place(st) { const g = st.gol; g.pos = st.fellowship.region; const f = seek(st, g.pos); const k = st.cards.SH.discard.findIndex((x) => x.d === 'char' && x.i === g.cardI);
  if (k >= 0) st.cards.SH.hand.push(st.cards.SH.discard.splice(k, 1)[0]); else if (!st.cards.SH.hand.some((x) => x.d === 'char' && x.i === g.cardI)) st.cards.SH.hand.push({ d: 'char', i: g.cardI }); return f; }
// «Wanderer»: tras usar un resultado de Personaje/Servidor puede mover además a Gollum hasta 2 regiones
export function reach(st) { const from = st.gol.pos, seen = new Set([from]); let fr = [from];
  for (let k = 0; k < 2; k++) { const nx = []; for (const r of fr) for (const n of REG[r].adj) if (REG[n] && !seen.has(n)) { seen.add(n); nx.push(n); } fr = nx; }
  seen.delete(from); return [...seen]; }
export function move(st, to) { st.gol.pos = to; return seek(st, to); }
export const removeFromPlay = (st) => { st.gol.pos = null; st.gol.dice = []; st.gol.gone = true; st.gol.wand = false; };
// «Capturing Gollum»: Gollum en región con Ejército de la Sombra
export const captureOk = (st) => on(st) && !!st.gol.pos && M.sideUnits(st, st.gol.pos, SH) > 0;
export function capture(st) { const g = st.gol; for (const f of g.dice) st.dice.SH.push({ f, used: false, tmp: true, gol: true }); removeFromPlay(st); }
// «Gollum Spying»: tira un dado de Acción y colócalo en Gollum; la carta va arriba del mazo de Personaje
export function spy(st) { const g = st.gol; st0 = st; g.dice.push(newDie()); const c = st.cards.SH, k = c.discard.findIndex((x) => x.d === 'char' && x.i === g.cardI); if (k >= 0) { c.discard.splice(k, 1); c.char.push(g.cardI); } }
// Sméagol pasa a ser el Guía con Gollum en juego: los PL descartan 1 Evento por cada dado de Gollum; luego Gollum sale del juego
export const smeagolDice = (st) => (on(st) && st.gol.pos && smeagolGuide(st)) ? st.gol.dice.length : -1;
