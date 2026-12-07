// Efectos de cartas de facción (WoME). EFF[título] = { ok(st,s), run(st,s) }. Elecciones: por ahora automáticas (IA y humano) – pendiente popup.
import { REG, FP, SH } from './engine1.js';
import * as W from './wome.js';
import { HOOK } from './hook.js';
const w = (st) => st.wome;
const ctl = (st, M, r) => M.settlementOwner(st, r);
const PLAYED = (st, s, name, k) => w(st).play[k];
export const EFF = {};
const generic = (fn) => ({ ok: () => true, run: fn });
// --- genéricas ---
const ttl = (s, ci) => W.card(s, ci)?.title || '?';
const servants = (st, s) => { const o = w(st); for (let i = 0; i < 3; i++) W.drawFaction(st, s); const h = o.hand[s]; const three = h.splice(h.length - 3, 3).filter((x) => x !== undefined); if (!three.length) return;
  HOOK.startPick(st, s, 'Servidores de Sauron: carta que añades a tu mano (las otras vuelven al mazo con el descarte)', three.map((ci, k) => ({ id: String(k), label: ttl(s, ci) })), 'womeServ', { s, three }); };
function shuffleLocal(st, a) { for (let i = a.length - 1; i > 0; i--) { st.seed = (st.seed * 1664525 + 1013904223) >>> 0; const j = Math.floor(st.seed / 4294967296 * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
EFF['Servants of Sauron'] = generic(servants);
EFF['His Will and His Malice'] = { ok: (st, s) => w(st).discard[s].length > 0, run: (st, s) => { const o = w(st); HOOK.startPick(st, s, 'Su voluntad y su malicia: carta del descarte a tu mano', o.discard[s].map((ci, k) => ({ id: String(k), label: ttl(s, ci) })), 'womeWill', { s }); } };
EFF['By Chance or by Foresight'] = generic((st, s) => { const o = w(st); const drawn = []; for (let i = 0; i < 3; i++) { if (!o.deck[s].length && o.discard[s].length) o.deck[s] = shuffleLocal(st, o.discard[s].splice(0)); if (o.deck[s].length) drawn.push(o.deck[s].pop()); } if (!drawn.length) return;
  HOOK.startPick(st, s, 'Por azar o por previsión: carta que añades a tu mano', drawn.map((ci, k) => ({ id: String(k), label: ttl(s, ci) })), 'womeChance', { s, drawn }); });
// continuaciones de las elecciones de WoME
HOOK.wome = (st, cont, data, id) => { const o = w(st), s = data.s;
  if (cont === 'womeServ') { const rest = data.three.slice(); const keep = rest.splice(+id, 1)[0]; o.hand[s].push(keep); o.deck[s].push(...rest, ...o.discard[s].splice(0)); o.deck[s] = shuffleLocal(st, o.deck[s]); }
  else if (cont === 'womeWill') { o.hand[s].push(o.discard[s].splice(+id, 1)[0]); }
  else if (cont === 'womeChance') { const rest = data.drawn.slice(); o.hand[s].push(rest.splice(+id, 1)[0]); if (!rest.length) return;
    const [x, y] = rest, opts = []; const L = (a, b) => [a, b].filter((v) => v !== undefined).map((v) => ttl(s, v)).join(' → ');
    opts.push({ id: 'T1', label: `Arriba: ${L(x, y)}` }); if (y !== undefined) opts.push({ id: 'T2', label: `Arriba: ${L(y, x)}` }); opts.push({ id: 'B1', label: `Abajo: ${L(x, y)}` }); if (y !== undefined) opts.push({ id: 'B2', label: `Abajo: ${L(y, x)}` });
    HOOK.startPick(st, s, 'Por azar o por previsión: dónde y en qué orden dejas las otras cartas', opts, 'womeChance2', { s, rest }); }
  else if (cont === 'womeChance2') { const r = data.rest.slice(); const ord = id[1] === '2' ? r.reverse() : r; if (id[0] === 'T') o.deck[s].push(...ord.slice().reverse()); else o.deck[s].unshift(...ord.slice().reverse()); }
  else if (cont === 'womeUnion1') { const gone = o.hand[s].splice(+id, 1)[0]; o.discard[s].push(gone); const fac = W.card(s, gone).faction; const C = st.cards[s];
    const opts = []; o.discard[s].forEach((ci, k) => { const c = W.card(s, ci); if (['Ents', 'Eagles', 'Dead Men'].includes(c.faction) && c.faction !== fac) opts.push({ id: 'd' + k, label: `Del descarte: ${c.title}` }); });
    if (C.strat.length) opts.push({ id: 'strat', label: 'Robar un Evento de Estrategia' }); if (C.char.length) opts.push({ id: 'char', label: 'Robar un Evento de Personaje' });
    HOOK.startPick(st, s, 'La unión de todas nuestras fuerzas: recupera una carta o roba un Evento', opts, 'womeUnion2', { s }); }
  else if (cont === 'womeUnion2') { if (id[0] === 'd' && id.length > 1 && !isNaN(+id.slice(1))) o.hand[s].push(o.discard[s].splice(+id.slice(1), 1)[0]); else { const C = st.cards[s]; if (C[id]?.length) C.hand.push({ d: id, i: C[id].pop() }); } } };
export const RECRUIT_CARD = { 'Her Own Offspring': ['spiders'], 'A Great Fleet': ['corsairs'], 'Wild Hillmen': ['dunl'], 'The Ents Awaken': ['ents'], 'Speed Greater than any Wind': ['eagles'] };
export function cardKinds(c) { return c.faction === 'any' ? [] : [({ 'Dead Men': 'deadmen', Eagles: 'eagles', Ents: 'ents', Corsairs: 'corsairs', Spiders: 'spiders', Dunlendings: 'dunl' })[c.faction]]; }
