// Efectos de cartas de facción (WoME). EFF[título] = { ok(st,s), run(st,s) }. Elecciones: por ahora automáticas (IA y humano) – pendiente popup.
import { REG, FP, SH } from './engine1.js';
import * as W from './wome.js';
const w = (st) => st.wome;
const ctl = (st, M, r) => M.settlementOwner(st, r);
const PLAYED = (st, s, name, k) => w(st).play[k];
export const EFF = {};
const generic = (fn) => ({ ok: () => true, run: fn });
// --- genéricas ---
const servants = (st, s) => { const o = w(st); for (let i = 0; i < 3; i++) W.drawFaction(st, s); const h = o.hand[s]; const three = h.splice(h.length - 3, 3).filter((x) => x !== undefined); if (!three.length) return; const keep = three.shift(); h.push(keep); o.deck[s].push(...three, ...o.discard[s].splice(0)); o.deck[s] = shuffleLocal(st, o.deck[s]); };
function shuffleLocal(st, a) { for (let i = a.length - 1; i > 0; i--) { st.seed = (st.seed * 1664525 + 1013904223) >>> 0; const j = Math.floor(st.seed / 4294967296 * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
EFF['Servants of Sauron'] = generic(servants);
EFF['His Will and His Malice'] = { ok: (st, s) => w(st).discard[s].length > 0, run: (st, s) => { const o = w(st); const k = o.discard[s].length - 1; o.hand[s].push(o.discard[s].splice(k, 1)[0]); } };
EFF['By Chance or by Foresight'] = generic((st, s) => { const o = w(st); const drawn = []; for (let i = 0; i < 3; i++) { if (!o.deck[s].length && o.discard[s].length) o.deck[s] = shuffleLocal(st, o.discard[s].splice(0)); if (o.deck[s].length) drawn.push(o.deck[s].pop()); } if (!drawn.length) return; o.hand[s].push(drawn.shift()); o.deck[s].unshift(...drawn); });
export const RECRUIT_CARD = { 'Her Own Offspring': ['spiders'], 'A Great Fleet': ['corsairs'], 'Wild Hillmen': ['dunl'], 'The Ents Awaken': ['ents'], 'Speed Greater than any Wind': ['eagles'] };
export function cardKinds(c) { return c.faction === 'any' ? [] : [({ 'Dead Men': 'deadmen', Eagles: 'eagles', Ents: 'ents', Corsairs: 'corsairs', Spiders: 'spiders', Dunlendings: 'dunl' })[c.faction]]; }
