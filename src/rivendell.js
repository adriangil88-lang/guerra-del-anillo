// Consejo de Rivendel (opcional, reglamento LoME pp.30-31): compañeros alternativos y fichas de acción de la Sombra
import { REG } from './engine1.js';
export const START = { Boromir: 'Minas Tirith', Gimli: 'Erebor', Legolas: 'Reino del Bosque', Merry: 'La Comarca', Pippin: 'La Comarca' };
export const NAT = { Boromir: 'G', Gimli: 'D', Legolas: 'E', Merry: 'N', Pippin: 'N' };
// opts: {alt:{nombre:true}, out:{nombre:true}, strider:'dunadan'|'ranger'|null}
export function initRivendell(st, o = {}) {
  const alt = o.alt || {}, out = o.out || {}; st.riv = { on: true, alt: { ...alt }, strider: o.strider || null, out: Object.keys(out).filter((n) => out[n] && START[n]), tok: {}, dunTurn: 0 };
  const f = st.fellowship;
  for (const n of st.riv.out) { f.members = f.members.filter((m) => m !== n); st.comp[n] = { region: START[n] }; }
  const k = st.riv.out.length; if (k >= 1) { st.riv.tok = k === 1 ? { move: true, adv: true, one: true } : { move: true, adv: true }; }
  return st;
}
export const on = (st) => !!st.riv?.on;
export const isAlt = (st, n) => !!st.riv?.alt?.[n];
// Campeón: +1 a la fuerza del Ejército PL si el compañero está en la batalla y el Ejército defensor está en una región de su Nación
export function champion(st, r) {
  if (!on(st)) return 0; let b = 0;
  for (const n of Object.keys(NAT)) if (isAlt(st, n) && st.comp?.[n]?.region === r && (REG[r].nation === NAT[n] || (n === 'Boromir' && r === 'Osgiliath'))) b++;
  return b;
}
// Muerte del compañero en batalla; Merry/Pippin alt: vuelven a una región adyacente (Arte de desaparecer)
export function kill(st, name, r) {
  const c = st.comp?.[name]; if (st.sg?.on && st.lome?.on && name === 'Gandalf el Gris' && st.battle && (st.battle.siege || st.battle.sally) && st.besieged?.[r]?.def === 'FP') st.sg.desp[r] = Math.min(5, (st.sg.desp[r] || 0) + 1); /* Sieges+LoME: un Guardián muerto en asedio/salida da +1 Desesperación */ if (st.kome?.on && st.kome.sov[name] && st.kome.sov[name].st === 'awake') { // KoME: un Soberano despierto eliminado queda fuera de la partida; Sieges: +1 Desesperación si cae en asedio/salida
    if (st.sg?.on && st.battle && (st.battle.siege || st.battle.sally) && st.besieged?.[r]?.def === 'FP') st.sg.desp[r] = Math.min(5, (st.sg.desp[r] || 0) + 1);
    st.kome.sov[name].st = 'gone'; st.kome.sov[name].region = null; }
  delete st.comp[name]; if (c && name !== 'Gandalf el Gris') { (st.fallen ||= []).push(name); }
  if (on(st) && isAlt(st, name) && (name === 'Merry' || name === 'Pippin')) {
    const adj = REG[r].adj.filter((x) => !Object.entries(st.units[x] || {}).some(([n, u]) => (u.r || u.e) && ['S', 'I', 'A', 'F', 'H', 'X'].includes(n)) && !(st.nazgul?.[x] > 0));
    const to = adj[0] || REG[r].adj[0]; if (to) { st.comp[name] = { region: to }; st.events.push({ turn: st.turn, side: 'FP', text: `${name}: El Arte de Desaparecer, vuelve a ${to}`, kind: 'card', auto: true }); }
  }
  return c;
}
// Fichas de acción de la Sombra (se tratan como dados extra, no cuentan para pasar)
export function addTokens(st) {
  if (!on(st) || !st.riv.tok) return; const t = st.riv.tok;
  if (t.move) st.dice.SH.push({ f: 'char', used: false, tok: 'move' });
  if (t.adv) st.dice.SH.push({ f: 'muster', used: false, tok: 'adv' });
}
export function tokUsed(st, d) { if (!st.riv?.tok || !['move', 'adv'].includes(d.tok)) return; const t = st.riv.tok; t[d.tok] = false; for (const x of st.dice.SH) if (x.tok) x.used = true; if (t.one) { t.move = false; t.adv = false; } }
// Mensajero de Elrond (alternativos Merry/Pippin: Ciudad del Norte; Legolas: Baluarte élfico sólo avanza)
export const MSG = [['Merry', 'N', (st, r) => REG[r].nation === 'N' && REG[r].settlement?.[0] === 'C'], ['Pippin', 'N', (st, r) => REG[r].nation === 'N' && REG[r].settlement?.[0] === 'C']];
