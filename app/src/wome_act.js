// Acciones legales y aplicación de WoME (entrada en juego, reclutar, robar, jugar carta de facción).
import { HOOK } from './hook.js';
import { REG, FP, SH, side, altOn, ALT_ID } from './engine1.js';
import * as M from './engine2.js';
import * as W from './wome.js';
import { EFF, cardKinds } from './wome_fx.js';
const FD = W.WOME_FACTIONS_REF;
export const KNAME = { deadmen: 'Muertos de Dunharrow', eagles: 'Águilas', ents: 'Ents', corsairs: 'Corsarios', spiders: 'Arañas', dunl: 'Montañeses' };
const DUNLAND = ['Tierras Brunas del Norte', 'Tierras Brunas del Sur'];
const reach = (from, n, pass = () => true, st = null, who = null) => { const d = { [from]: 0 }, q = [from]; while (q.length) { const r = q.shift(); if (d[r] >= n) continue; for (const x of (st && who ? W.adjN(st, r, who) : REG[r].adj)) if (d[x] === undefined && pass(x)) { d[x] = d[r] + 1; q.push(x); } } return d; };
export { reach };
const aragornRegion = (st) => { const c = st.comp?.Aragorn || st.comp?.Trancos; return c?.region || null; };
export function condOk(st, k) {
  const w = st.wome; if (w.play[k]) return false;
  switch (k) {
    case 'deadmen': { const r = aragornRegion(st); return !!r && reach(r, 1).Erech !== undefined || r === 'Erech'; }
    case 'eagles': return st.fellowship.known !== 'Rivendel' || !!st.whiteIn;
    case 'ents': return !!st.minions?.saruman && (Object.values(st.comp || {}).some((c) => c.region === 'Fangorn') || st.fellowship.region === 'Fangorn');
    case 'corsairs': return M.atWar(st, 'H');
    case 'spiders': return st.fellowship.known !== 'Rivendel';
    case 'dunl': return !!st.minions?.saruman;
  }
  return false;
}
export function recruitSpots(st, k) { // dónde se coloca 1 figura por cada lugar (según PDF p.17-19)
  const w = st.wome;
  if (k === 'spiders') return ['Dol Guldur', 'Minas Morgul'];
  if (k === 'corsairs') return ['Umbar'];
  if (k === 'eagles') return ['Nido de Águilas'];
  if (k === 'ents') return [Object.keys(w.fig.ents)[0] || 'Fangorn'];
  if (k === 'deadmen') return [Object.keys(w.fig.deadmen)[0] || 'Erech'];
  if (k === 'dunl') return DUNLAND.filter((r) => M.settlementOwner(st, r) === SH);
  return [];
}
export function enter(st, k, opt = {}) {
  const w = st.wome; if (!condOk(st, k)) return false;
  W.enterPlay(st, k);
  const extra = w.start?.[k]; if (extra) { for (const r of extra) W.placeFig(st, k, r, 1); delete w.start[k]; }
  if (k === 'deadmen' && !opt.noMove) { const c = st.comp.Aragorn || st.comp.Trancos; if (c) for (const o of Object.values(st.comp)) if (o.region === c.region) o.region = 'Erech'; }
  return true;
}
export function recruit(st, k, spots) {
  const w = st.wome; const sp = spots || recruitSpots(st, k);
  if (!w.play[k]) { w.start = w.start || {}; w.start[k] = [...(w.start[k] || []), ...sp]; return; } // sólo se añade al despliegue inicial
  for (const r of sp) W.placeFig(st, k, r, 1);
}
const rnd_ = (st) => { st.seed = (st.seed * 1664525 + 1013904223) >>> 0; return st.seed / 4294967296; };
const playable = (st, s, ci) => { const c = W.card(s, ci); const e = EFF[c.title]; return !!e && e.ok(st, s, c); };
export function factionActions(st, s, d) {
  const w = st.wome; if (!w?.on) return []; const out = []; const f = d.f; const fd = f.startsWith('faction:') ? f.slice(8) : null;
  const wild = fd === 'wild' || f === 'will';
  const asChar = wild || f === 'char', asArmy = wild || f === 'army' || f === 'muster_army', asMuster = wild || f === 'muster' || f === 'muster_army', asEvent = wild || f === 'event';
  const recruitOk = fd && ['recruit', 'recruit_play', 'recruit_draw', 'wild'].includes(fd), playOk = fd && ['play', 'recruit_play', 'wild'].includes(fd), drawOk = fd && ['play', 'recruit_draw', 'wild'].includes(fd);
  if (asMuster || recruitOk) for (const k of W.KINDS) if (W.KSIDE[k] === s) { if (!w.play[k] && condOk(st, k)) out.push({ t: 'wEnter', die: d.i, kind: k }); }
  if (recruitOk) for (const k of W.KINDS) if (W.KSIDE[k] === s && w.res[k] > 0) out.push({ t: 'wRecruit', die: d.i, kind: k });
  if ((asEvent || drawOk) && (w.deck[s].length || w.discard[s].length) && w.hand[s].length < FD().hand_limit) out.push({ t: 'wDraw', die: d.i });
  if (fd && s === SH && w.play.corsairs && W.onTable(st, SH, 'Black Sails')) {
    const gondor = !st.fellowship.hidden && (REG[st.fellowship.region].nation === 'G' || ['Harondor del Oeste', 'Osgiliath'].includes(st.fellowship.region)) && Object.values(w.fig.corsairs).some((n) => n > 0);
    for (const mode of ['recruit', 'move']) if (mode === 'move' ? Object.keys(w.fig.corsairs).length > 0 : w.res.corsairs > 0) for (const hit of gondor ? [false, true] : [false]) out.push({ t: 'wBlack', die: d.i, mode, hit }); }
  if (fd) out.push(...factionTokActs(st, s, d));
  w.hand[s].forEach((ci, idx) => { const c = W.card(s, ci); const ic = c.die; const dieOk = fd ? playOk : (asEvent || (ic === 'character' && asChar) || (ic === 'army' && asArmy) || (ic === 'muster' && asMuster)); if (dieOk && playable(st, s, ci)) out.push({ t: 'wPlay', die: d.i, idx }); });
  return out;
}
export function applyW(st, s, a) {
  const w = st.wome;
  if (a.t === 'wEnter') enter(st, a.kind);
  else if (a.t === 'wRecruit') recruit(st, a.kind);
  else if (a.t === 'wDraw') W.drawFaction(st, s);
  else if (a.t === 'wTok') { if (a.card === 'stone') stoneAdvance(st); else neighVoice(st); }
  else if (a.t === 'wBlack') { if (a.mode === 'recruit') W.placeFig(st, 'corsairs', 'Umbar', 1); else startMove(st, 'corsairs', 4);
    if (a.hit) { const r = Object.keys(w.fig.corsairs).find((x) => w.fig.corsairs[x] > 0); if (r) { W.removeFig(st, 'corsairs', r, 1); F.resolveTile(st, { v: 1 }, 0, {}); } } }
  else if (a.t === 'wPlay') { const ci = w.hand[s].splice(a.idx, 1)[0]; const c = W.card(s, ci); EFF[c.title].run(st, s, c); if (c.type === 'table') w.table[s].push(ci); else if (w.deadReshuffled) { w.deadReshuffled = false; w.deck[s].splice(Math.floor(rnd_(st) * (w.deck[s].length + 1)), 0, ci); } else w.discard[s].push(ci); afterFactionPlay(st, s, c); }
  W.checkFactions(st);
}
// ---- movimiento automático de figuras de facción (elección por heurística; TODO popup/aprendizaje) ----
const fpArmy = (st, r) => M.sideUnits(st, r, FP) > 0;
const GONDOR = (r) => REG[r].nation === 'G' && r !== 'Erech';
export const SEA = ['Puertos Grises', 'Harlindon', 'Forlindon', 'Anfalas', 'Dol Amroth', 'Pelargir', 'Harondor del Oeste', 'Umbar', 'Lamedon'];
// «Fuertemente custodiada»: ninguna Facción PL entra en regiones con Fortaleza controlada por la Sombra ni ataca allí
export const passFor = (st, k) => (r) => {
  if (['deadmen', 'eagles', 'ents'].includes(k) && altOn(st, SH, 'Strongly Guarded') && M.isStronghold(r) && M.settlementOwner(st, r) === SH) return false;
  if (k === 'corsairs') return SEA.includes(r) || GONDOR(r) || r === 'Osgiliath';
  if (k === 'spiders' || k === 'dunl') return !fpArmy(st, r) && !(M.isStronghold(r) && M.settlementOwner(st, r) === FP && !st.besieged?.[r]);
  return true;
};
// Movimiento de figuras de Facción con elección del jugador: cada grupo puede mover hasta n regiones o quedarse
const SHK = ['spiders', 'corsairs', 'dunl'];
export function startMove(st, k, n, target, after) {
  const w = st.wome; const side = SHK.includes(k) ? SH : FP; if (!Object.keys(w.fig[k] || {}).length) return;
  st.fmv = { side, k, n, target: target || null, done: [], after }; if (!fmvActs(st).length) endFmv(st); }
const AFTER = {};
function endFmv(st) { const af = st.fmv?.after; st.fmv = null; if (af && AFTER[af]) AFTER[af](st); }
export function fmvActs(st) {
  const m = st.fmv; if (!m) return []; const w = st.wome, pass = passFor(st, m.k), out = [];
  for (const from of Object.keys(w.fig[m.k] || {})) { if (m.done.includes(from)) continue; const cand = reach(from, m.n, pass, st, m.k === 'deadmen' ? 'dead' : null);
    for (const to of Object.keys(cand)) if (to !== from) out.push({ t: 'fmv', k: m.k, from, to }); }
  out.push({ t: 'fmvEnd' }); return out; }
export function fmvApply(st, a) { const m = st.fmv; if (!m) return; if (a.t === 'fmvEnd') { endFmv(st); return; }
  const cnt = st.wome.fig[m.k][a.from] || 0; if (cnt) W.moveFig(st, m.k, a.from, a.to, cnt); m.done.push(a.to);
  if (!fmvActs(st).some((x) => x.t === 'fmv')) endFmv(st); W.checkFactions(st); }
export function autoMove(st, k, n, target) {
  const w = st.wome, pass = passFor(st, k); const tr = target || st.fellowship.region;
  const dist = reach(tr, 30, undefined, st, k === 'deadmen' ? 'dead' : null); // distancia al objetivo
  for (const from of Object.keys(w.fig[k])) {
    const cnt = w.fig[k][from]; const cand = reach(from, n, pass, st, k === 'deadmen' ? 'dead' : null); let best = from, bv = dist[from] ?? 99;
    for (const r of Object.keys(cand)) { const dv = dist[r] ?? 99; if (dv < bv) { bv = dv; best = r; } }
    if (best !== from) W.moveFig(st, k, from, best, cnt);
  }
}
const REC = { 'Her Own Offspring': ['spiders', 2], 'A Great Fleet': ['corsairs', 4], 'Wild Hillmen': ['dunl', 2], 'The Ents Awakens': ['ents', 0] };
for (const [t, [k, n]] of Object.entries({ 'Her Own Offspring': ['spiders', 2], 'A Great Fleet': ['corsairs', 4], 'Wild Hillmen': ['dunl', 2] })) EFF[t] = { ok: (st, s) => st.wome.res[k] > 0 || st.wome.play[k], run: (st) => { recruit(st, k); if (st.wome.play[k]) startMove(st, k, n, k === 'corsairs' ? 'Pelargir' : k === 'dunl' ? 'Abismo de Helm' : undefined); } };
EFF['The Craft of Shelob'] = { ok: (st) => st.wome.play.spiders, run: (st) => { startMove(st, 'spiders', 2); st.wome.shelobLair = true; if (!st.hunt.special.includes('Ella-Laraña')) st.hunt.special.push('Ella-Laraña'); } };
EFF['Speed Greater than any Wind'] = { ok: (st) => st.wome.res.eagles > 0 || st.wome.play.eagles, run: (st, s) => { recruit(st, 'eagles'); afterRecruitCard(st, s, 'Eagles'); } };
EFF['The Ents Awaken'] = { ok: (st) => st.wome.res.ents > 0 || st.wome.play.ents, run: (st, s) => { recruit(st, 'ents'); afterRecruitCard(st, s, 'Ents'); } };
EFF['Paths of the Dead'] = { ok: (st) => !st.wome.play.deadmen ? condOk(st, 'deadmen') : true, run: (st, s) => { const w = st.wome; const ar = aragornRegion(st);
  if (!w.play.deadmen) enter(st, 'deadmen', { noMove: true }); recruit(st, 'deadmen');
  for (let i = w.discard[s].length - 1; i >= 0; i--) if (W.card(s, w.discard[s][i]).faction === 'Dead Men') w.deck[s].push(w.discard[s].splice(i, 1)[0]);
  for (let i = w.deck[s].length - 1; i > 0; i--) { st.seed = (st.seed * 1664525 + 1013904223) >>> 0; const j = Math.floor(st.seed / 4294967296 * (i + 1)); [w.deck[s][i], w.deck[s][j]] = [w.deck[s][j], w.deck[s][i]]; }
  w.deadReshuffled = true; // «incluida ésta»: wPlay la baraja al terminar (ver applyW)
  if (ar && ar !== 'Erech' && ['R', 'G'].includes(REG[ar].nation)) { const lead = st.comp.Aragorn ? 'Aragorn' : 'Trancos'; if (st.comp[lead]) { st.comp[lead].region = 'Erech'; deadCompanions(st, ar, [lead]); } } } };
function deadCompanions(st, from, moved) { const others = Object.entries(st.comp || {}).filter(([n, c]) => c.region === from && !moved.includes(n)).map(([n]) => n); if (!others.length) return;
  HOOK.startPick(st, FP, 'Senda de los Muertos: Compañeros que acompañan a Aragorn a Erech', [...others.map((n) => ({ id: n, label: n })), { id: '_done', label: 'No llevar más Compañeros' }], 'womeDead', { from, moved }); }
const prevW4 = HOOK.wome; HOOK.wome = (st, cont, data, id) => { if (cont !== 'womeDead') return prevW4(st, cont, data, id); if (id === '_done') return; st.comp[id].region = 'Erech'; deadCompanions(st, data.from, [...data.moved, id]); };
// ================= efectos de cartas (lote 2) =================
import { roll } from './engine1.js';
import { applyHits } from './engine3.js';
import * as F from './engine4.js';
const WM_adjN = (st, r, w) => W.adjN(st, r, w);
const hits3 = (st) => { let h = 0; for (let i = 0; i < 3; i++) if (roll(st) >= 4) h++; return h; };
const shRegions = (st) => Object.keys(st.units).filter((r) => M.sideUnits(st, r, SH) > 0);
const nearestSH = (st, from, max = 30) => { const d = reach(from, max); let best = null; for (const r of shRegions(st)) if (d[r] !== undefined && (best === null || d[r] < d[best])) best = r; return best; };
function retreatSH(st, r) { // el ejército SH superviviente se retira a una región adyacente libre de enemigos (si es posible)
  if (M.sideUnits(st, r, SH) === 0) return false;
  const opts = REG[r].adj.filter((x) => M.sideUnits(st, x, FP) === 0 && !(M.isStronghold(x) && M.settlementOwner(st, x) === FP));
  if (!opts.length) return false; const to = opts.find((x) => M.sideUnits(st, x, SH) > 0) || opts[0];
  const mv = { units: {}, leaders: {}, nazgul: 0 }; for (const [n, u] of Object.entries(st.units[r] || {})) if (side(n) === SH) mv.units[n] = { r: u.r, e: u.e };
  for (const [n, c] of Object.entries(st.leaders[r] || {})) if (side(n) === SH) mv.leaders[n] = c; mv.nazgul = st.nazgul[r] || 0;
  M.moveForces(st, r, to, mv); return true;
}
const attack3 = (st, target) => { if (altOn(st, SH, 'Strongly Guarded') && M.isStronghold(target) && M.settlementOwner(st, target) === SH) return 0; const h = hits3(st); if (h > 0) applyHits(st, target, SH, h); return h; };
const hasHand = (st, s, pred) => st.wome.hand[s].some((ci) => pred(W.card(s, ci)));
// Ents
EFF['Fathers of Trees'] = { ok: (st) => st.wome.play.ents, run: (st) => { const w = st.wome; for (const r of Object.keys(w.fig.ents)) if (r !== 'Fangorn') W.moveFig(st, 'ents', r, 'Fangorn', w.fig.ents[r]); W.placeFig(st, 'ents', 'Fangorn', 1);
  if (!w.ent2 && (w.fig.ents.Fangorn || 0) > 1 && M.sideUnits(st, 'Bosque Viejo', SH) === 0) HOOK.startPick(st, FP, 'Padres de los árboles: ¿formar un nuevo Entwood en el Bosque Viejo con un Ent de Fangorn?', [{ id: 'no', label: 'No' }, { id: 'yes', label: 'Sí: mover un Ent de Fangorn al Bosque Viejo' }], 'womeFathers', {}); } };
// «Armed by Saruman»: los Dunlendinos de la región pueden tomarse como bajas contra ataques de Ents (elige la Sombra, impacto a impacto)
const armedOn = (st, t) => W.onTable(st, SH, 'Armed by Saruman') && (st.wome.fig.dunl[t] || 0) > 0;
function armedStep(st, t, h) { if (h <= 0 || M.sideUnits(st, t, SH) === 0 && !(st.wome.fig.dunl[t] > 0)) { W.checkFactions(st); return entsMenu(st, st.entSrc); }
  if (!armedOn(st, t)) { applyHits(st, t, SH, h); W.checkFactions(st); return entsMenu(st, st.entSrc); }
  HOOK.startPick(st, SH, `Armed by Saruman: baja de un impacto (quedan ${h}) en ${t}`, [{ id: 'unit', label: 'Una unidad del Ejército de la Sombra' }, { id: 'dunl', label: 'Una figura de Dunlendinos' }], 'womeArmed', { t, h }); }
function entAttack(st, t) { if (altOn(st, SH, 'Strongly Guarded') && M.isStronghold(t) && M.settlementOwner(st, t) === SH) return entsMenu(st, st.entSrc); return armedStep(st, t, hits3(st)); }
// Marcha de los Ents: acciones repetibles a elección del jugador (Entwood = Fangorn)
const entTargets = (st) => { const es = Object.keys(st.wome.fig.ents); return shRegions(st).filter((r) => es.some((e) => e === r || reach(e, 1)[r] !== undefined)); };
const entDests = (st) => { const s = new Set(); for (const e of Object.keys(st.wome.fig.ents)) for (const x of REG[e].adj) if (M.sideUnits(st, x, SH) === 0) s.add(x); return [...s]; };
const entwoods = (st) => ['Fangorn', ...(st.wome.ent2 ? [st.wome.ent2] : [])].filter((r) => (st.wome.fig.ents[r] || 0) > 1);
function entsMenu(st, src) { const w = st.wome; const opts = []; const ew = src ? entwoods(st).filter((r) => r === src) : entwoods(st);
  if (!src && ew.length > 1 && !st.entSrcAsked) { st.entSrcAsked = true; return HOOK.startPick(st, FP, 'Marcha de los Ents: Entwood que usas (no ambos)', ew.map((r) => ({ id: r, label: `${r} (${w.fig.ents[r]} Ents)` })), 'womeEntSrc', {}); }
  if (!src && ew.length === 1) src = ew[0]; st.entSrc = src || st.entSrc; if (ew.length) { if (entDests(st).length) opts.push({ id: 'march', label: 'Marchar: sacar un Ent del Entwood a una región adyacente' }); if (entTargets(st).length) opts.push({ id: 'attack', label: 'Atacar: eliminar un Ent del Entwood (3 dados, impacto con 4+)' }); }
  opts.push({ id: 'done', label: 'Terminar la Marcha de los Ents' }); HOOK.startPick(st, FP, 'Marcha de los Ents: acción (repetible, en cualquier orden)', opts, 'womeEnt', { src }); }
EFF['March of the Ents'] = { ok: (st) => st.wome.play.ents, run: (st) => { st.entSrcAsked = false; st.entSrc = null; entsMenu(st); } };
// Espectros del miedo
function wraithsAttackMenu(st, d) { const w = st.wome; const cur = Object.keys(w.fig.deadmen)[0]; const have = W.figCount(st, 'deadmen'); const opts = [];
  if (cur && have > 1) { const near = reach(cur, 1, undefined, st, 'dead'); for (const r of shRegions(st)) if (r !== cur && near[r] !== undefined) opts.push({ id: r, label: `Atacar el Ejército de la Sombra en ${r} (eliminar 1 figura; 3 dados, 4+)` }); }
  if (!opts.length || d.last === undefined) { if (!opts.length) return wraithsEnd(st, d); }
  opts.push({ id: '_stop', label: d.last ? 'Terminar los ataques' : 'No atacar' }); HOOK.startPick(st, FP, 'Espectros del miedo: ataque (repetible)', opts, 'womeWr3', d); }
function wraithsEnd(st, d) { const t = d.last; W.checkFactions(st); if (!t || M.sideUnits(st, t, SH) === 0) return;
  const opts = REG[t].adj.filter((x) => M.sideUnits(st, x, FP) === 0 && !(M.isStronghold(x) && M.settlementOwner(st, x) === FP)); if (!opts.length) return;
  HOOK.startPick(st, SH, 'Espectros del miedo: región a la que se retira el Ejército de la Sombra', opts.map((x) => ({ id: x, label: x })), 'womeWr4', { t }); }
EFF['Wraiths of Fear'] = { ok: (st) => st.wome.play.deadmen, run: (st) => { const w = st.wome; const home = Object.keys(w.fig.deadmen)[0]; if (!home) return; const have = W.figCount(st, 'deadmen'); const o = [{ id: '0', label: 'No mover el Ejército' }];
  for (let n = 1; n < have; n++) o.push({ id: String(n), label: `Quitar ${n} figura(s) para mover hasta ${n} región(es)` });
  HOOK.startPick(st, FP, 'Espectros del miedo: figuras a quitar para mover el Ejército de los Muertos', o, 'womeWr1', { home }); } };
// Continuaciones Ents / Muertos / "juega una carta o baraja"
const playFree = (st, s, k) => { const w = st.wome; const ci = w.hand[s].splice(k, 1)[0]; const c = W.card(s, ci); EFF[c.title].run(st, s, c); if (c.type === 'table') w.table[s].push(ci); else if (w.deadReshuffled) { w.deadReshuffled = false; w.deck[s].splice(Math.floor(rnd_(st) * (w.deck[s].length + 1)), 0, ci); } else w.discard[s].push(ci); afterFactionPlay(st, s, c); W.checkFactions(st); };
export function afterRecruitCard(st, s, fac) { const w = st.wome; const opts = []; w.hand[s].forEach((ci, k) => { const c = W.card(s, ci); if (['event', 'table'].includes(c.type) && playable(st, s, ci)) opts.push({ id: 'p' + k, label: `Jugar: ${c.title}` }); });
  opts.push({ id: 'reshuffle', label: `Barajar en el mazo las cartas de ${fac} del descarte` }); HOOK.startPick(st, s, 'Juega un Evento de Facción o baraja las cartas de la facción del descarte', opts, 'womeFree', { s, fac }); }
const prevW3 = HOOK.wome; HOOK.wome = (st, cont, data, id) => { const w = st.wome;
  if (cont === 'womeFree') { const s = data.s; if (id === 'reshuffle') { const mine = w.discard[s].filter((ci) => W.card(s, ci).faction === data.fac); w.discard[s] = w.discard[s].filter((ci) => !mine.includes(ci)); w.deck[s].push(...mine); for (let i = w.deck[s].length - 1; i > 0; i--) { st.seed = (st.seed * 1664525 + 1013904223) >>> 0; const j = Math.floor(st.seed / 4294967296 * (i + 1)); [w.deck[s][i], w.deck[s][j]] = [w.deck[s][j], w.deck[s][i]]; } return; } return playFree(st, s, +id.slice(1)); }
  if (cont === 'womeEnt') { if (id === 'done') { W.checkFactions(st); return; } if (id === 'march') return HOOK.startPick(st, FP, 'Marcha de los Ents: región a la que marcha el Ent', entDests(st).map((x) => ({ id: x, label: x })), 'womeEntM', {});
    return HOOK.startPick(st, FP, 'Marcha de los Ents: Ejército de la Sombra a atacar', entTargets(st).map((x) => ({ id: x, label: x })), 'womeEntA', {}); }
  if (cont === 'womeFathers') { if (id === 'yes') { W.moveFig(st, 'ents', 'Fangorn', 'Bosque Viejo', 1); w.ent2 = 'Bosque Viejo'; } return; }
  if (cont === 'womeEntSrc') return entsMenu(st, id);
  if (cont === 'womeEntM') { W.moveFig(st, 'ents', st.entSrc || 'Fangorn', id, 1); return entsMenu(st, st.entSrc); }
  if (cont === 'womeEntA') { W.removeFig(st, 'ents', st.entSrc || 'Fangorn', 1); return entAttack(st, id); }
  if (cont === 'womeArmed') { if (id === 'dunl') W.removeFig(st, 'dunl', data.t, 1); else applyHits(st, data.t, SH, 1); return armedStep(st, data.t, data.h - 1); }
  if (cont === 'womeWr1') { const n = +id, home = data.home; if (n === 0) return wraithsAttackMenu(st, { last: null });
    const near = reach(home, n, undefined, st, 'dead'); const to = Object.keys(near).filter((x) => x !== home && M.sideUnits(st, x, SH) === 0);
    if (!to.length) return wraithsAttackMenu(st, { last: null }); return HOOK.startPick(st, FP, 'Espectros del miedo: región de destino del Ejército de los Muertos', to.map((x) => ({ id: x, label: x })), 'womeWr2', { home, n }); }
  if (cont === 'womeWr2') { W.removeFig(st, 'deadmen', data.home, data.n); const left = w.fig.deadmen[data.home]; if (left) W.moveFig(st, 'deadmen', data.home, id, left); return wraithsAttackMenu(st, { last: null }); }
  if (cont === 'womeWr3') { if (id === '_stop') return wraithsEnd(st, data); const cur = Object.keys(w.fig.deadmen)[0]; W.removeFig(st, 'deadmen', cur, 1); attack3(st, id); return wraithsAttackMenu(st, { last: id }); }
  if (cont === 'womeWr4') { const to = id, r = data.t; const mv = { units: {}, leaders: {}, nazgul: 0 }; for (const [n, u] of Object.entries(st.units[r] || {})) if (side(n) === SH) mv.units[n] = { r: u.r, e: u.e };
    for (const [n, c] of Object.entries(st.leaders[r] || {})) if (side(n) === SH) mv.leaders[n] = c; mv.nazgul = st.nazgul[r] || 0; M.moveForces(st, r, to, mv); return; }
  return prevW3(st, cont, data, id); };
// Águilas: «Mover todas las Águilas» es interactivo (cada Águila a cualquier región, elige el jugador); después, decisiones con pick
const eagleRegs = (st) => Object.keys(st.wome.fig.eagles);
const eagleCost = (st, card) => { const rs = eagleRegs(st); if (!rs.length) { W.checkFactions(st); return; } HOOK.startPick(st, FP, `${card}: ¿eliminar un Águila?`, [{ id: 'no', label: 'No' }, { id: 'yes', label: 'Sí: eliminar un Águila' }], 'womeEag1', { card }); };
AFTER.lifted = (st) => { if (!st.fellowship.hidden || st.fellowship.mordorStep >= 0) { W.checkFactions(st); return; } eagleCost(st, 'lifted'); };
AFTER.wings = (st) => { if (!Object.keys(st.comp || {}).length) { W.checkFactions(st); return; } eagleCost(st, 'wings'); };
AFTER.nazgul = (st) => { const w = st.wome; const rs = eagleRegs(st).filter((x) => (st.nazgul[x] || 0) > 0); if (!rs.length) { W.checkFactions(st); return; }
  HOOK.startPick(st, FP, 'Sobre los Nazgûl llevadas: región con Águilas y Nazgûl', rs.map((x) => ({ id: x, label: `${x} (${w.fig.eagles[x]} Águilas, ${st.nazgul[x]} Nazgûl)` })), 'womeEagN', {}); };
const prevW2 = HOOK.wome; HOOK.wome = (st, cont, data, id) => { if (!cont.startsWith('womeEag')) return prevW2(st, cont, data, id); const w = st.wome;
  const go = (card, from) => { W.removeFig(st, 'eagles', from, 1);
    if (card === 'lifted') { const to = WM_adjN(st, st.fellowship.region, 'fell'); return HOOK.startPick(st, FP, 'Levantados y llevados lejos: región adyacente a la que se mueve la Comunidad', to.map((x) => ({ id: x, label: x })), 'womeEag3', {}); }
    const grp = {}; for (const [nm, c] of Object.entries(st.comp || {})) (grp[c.region] = grp[c.region] || []).push(nm);
    const rs = Object.keys(grp); if (!rs.length) { W.checkFactions(st); return; }
    HOOK.startPick(st, FP, 'Sólo necesitamos alas: grupo de Compañeros a mover', rs.map((x) => ({ id: x, label: `${x}: ${grp[x].join(', ')}` })), 'womeEag4', { grp }); };
  if (cont === 'womeEag1') { if (id !== 'yes') { W.checkFactions(st); return; } const rs = eagleRegs(st); if (rs.length === 1) return go(data.card, rs[0]); return HOOK.startPick(st, FP, 'Águila a eliminar (región)', rs.map((x) => ({ id: x, label: `${x} (${w.fig.eagles[x]})` })), 'womeEag2', { card: data.card }); }
  if (cont === 'womeEag2') return go(data.card, id);
  if (cont === 'womeEag3') { F.moveFellowship(st, { to: id }); st.huntBox.FP++; W.checkFactions(st); return; }
  if (cont === 'womeEag4') { const to = Object.keys(reach(id, 4)).filter((x) => x !== id); return HOOK.startPick(st, FP, 'Sólo necesitamos alas: destino (como si fueran de Nivel 4)', to.map((x) => ({ id: x, label: x })), 'womeEag5', { from: id, grp: data.grp }); }
  if (cont === 'womeEag5') { for (const nm of data.grp[data.from]) st.comp[nm].region = id; W.checkFactions(st); return; }
  if (cont === 'womeEagN') { const r = id, ne = Math.min(5, w.fig.eagles[r]); let kills = 0; for (let i = 0; i < ne; i++) if (roll(st) >= 4 && (st.nazgul[r] || 0) > kills) kills++;
    if (!kills) { W.checkFactions(st); return; } W.removeFig(st, 'eagles', r, kills); st.nazgul[r] -= kills; st.reserves.S.z += kills; if (st.nazgul[r] <= 0) delete st.nazgul[r]; st.events.push({ turn: st.turn, side: FP, text: `Sobre los Nazgûl llevadas: ${kills} Águila(s) y ${kills} Nazgûl eliminados en ${r}`, kind: 'card', auto: true });
    if (!st.nazgul[r]) { W.checkFactions(st); return; } const dst = ['Barad-Dûr', 'Dol Guldur', 'Minas Morgul', 'Monte Gundabad', 'Orthanc'].filter((x) => REG[x] && M.settlementOwner(st, x) === SH);
    if (!dst.length) { W.checkFactions(st); return; } return HOOK.startPick(st, SH, 'Sobre los Nazgûl llevadas: Baluarte de Sauron no conquistado al que van los Nazgûl restantes', dst.map((x) => ({ id: x, label: x })), 'womeEagN2', { from: r }); }
  if (cont === 'womeEagN2') { const r = data.from; if (st.nazgul[r]) { st.nazgul[id] = (st.nazgul[id] || 0) + st.nazgul[r]; delete st.nazgul[r]; } W.checkFactions(st); } };
const eagMove = (st, after) => { startMove(st, 'eagles', 99, undefined, after); if (!st.fmv && !Object.keys(st.wome.fig.eagles).length) AFTER[after](st); };
EFF['Lifted up and Borne Far Away'] = { ok: (st) => st.wome.play.eagles && st.fellowship.mordorStep < 0, run: (st) => eagMove(st, 'lifted') };
EFF['We Only Need Wings'] = { ok: (st) => st.wome.play.eagles && (Object.keys(st.comp || {}).length > 0 || st.fellowship.members.length > 0), run: (st) => eagMove(st, 'wings') };
EFF['Upon the Nazgûl They Bore'] = { ok: (st) => st.wome.play.eagles, run: (st) => eagMove(st, 'nazgul') };
// Unión
EFF['The Union of All Our Strength'] = { ok: (st, s) => hasHand(st, s, (c) => ['Ents', 'Eagles', 'Dead Men'].includes(c.faction) && c.type === 'event'), run: (st, s) => { const w = st.wome; const opts = []; w.hand[s].forEach((ci, k) => { const c = W.card(s, ci); if (['Ents', 'Eagles', 'Dead Men'].includes(c.faction) && c.type === 'event') opts.push({ id: String(k), label: c.title }); });
  HOOK.startPick(st, s, 'La unión de todas nuestras fuerzas: Evento de Ents, Águilas o Muertos a descartar', opts, 'womeUnion1', { s }); } };
// SH: Arañas
const spiderHuntDmg = (st) => { const f = st.fellowship; if ((st.wome.fig.spiders[f.region] || 0) < 1) return; W.removeFig(st, 'spiders', f.region, 1); F.resolveTile(st, { v: 1 }, 0, {}); };
const fSp = (st) => st.wome.fig.spiders[st.fellowship.region] || 0;
AFTER.ungoliant = (st) => { if (fSp(st) < 1) { W.checkFactions(st); return; } HOOK.startPick(st, SH, 'Hijos de Ungoliant: ¿descartar una Araña para infligir 1 punto de daño de Caza?', [{ id: 'no', label: 'No' }, { id: 'yes', label: 'Sí: descartar una Araña' }], 'womeUng', {}); };
AFTER.evil = (st) => { if (fSp(st) > 0) { W.removeFig(st, 'spiders', st.fellowship.region, 1); const t = F.drawTile(st); if (t.v !== 'eye') F.resolveTile(st, t, 0, {}); } W.checkFactions(st); };
const prevW = HOOK.wome; HOOK.wome = (st, cont, data, id) => { if (!cont.startsWith('womeUng')) return prevW(st, cont, data, id);
  if (cont === 'womeUng') { if (id !== 'yes' || fSp(st) < 1) { W.checkFactions(st); return; } W.removeFig(st, 'spiders', st.fellowship.region, 1);
    if (st.fellowship.hidden) return HOOK.startPick(st, FP, 'Hijos de Ungoliant: ¿revelar la Comunidad para evitar el daño de Caza?', [{ id: 'no', label: 'No: recibir 1 de daño' }, { id: 'yes', label: 'Sí: revelarla y evitar el daño' }], 'womeUng2', {});
    F.resolveTile(st, { v: 1 }, 0, {}); W.checkFactions(st); }
  else if (cont === 'womeUng2') { const f = st.fellowship; if (id === 'yes') { f.hidden = false; f.known = f.region; } else F.resolveTile(st, { v: 1 }, 0, {}); W.checkFactions(st); } };
const sps = (st, after) => { const m0 = Object.keys(st.wome.fig.spiders).length; startMove(st, 'spiders', 2, undefined, after); if (!st.fmv && m0 === 0) AFTER[after](st); };
EFF['Children of Ungoliant'] = { ok: (st) => st.wome.play.spiders && !(REG[st.fellowship.region].settlement && M.settlementOwner(st, st.fellowship.region) === FP), run: (st) => sps(st, 'ungoliant') };
EFF['Evil Things'] = { ok: (st) => st.wome.play.spiders && !(REG[st.fellowship.region].settlement && M.settlementOwner(st, st.fellowship.region) === FP), run: (st) => sps(st, 'evil') };
// Corsarios: transporte
// Corsarios: «Naves de gran calado» — transporte por etapas con ventanas de elección (pick). Cada figura de Corsarios transporta hasta 2 unidades y cualquier nº de Siervos/Nazgûl de su región.
const shipSources = (st, used = []) => Object.keys(st.wome.fig.corsairs).filter((r) => !used.includes(r) && (M.sideUnits(st, r, SH) > 0 || (st.nazgul[r] || 0) > 0) && !(M.enemyArmyPresent(st, r, SH) && !st.besieged?.[r]));
const shipCap = (st, r) => 2 * (st.wome.fig.corsairs[r] || 0);
const shipUnits = (st, r) => Object.entries(st.units[r] || {}).filter(([n]) => side(n) === SH && M.atWar(st, n)).reduce((a, [, u]) => a + u.r + u.e, 0);
EFF['Ships of Great Draught'] = { ok: (st) => st.wome.play.corsairs && shipSources(st).length > 0, run: (st) => { st.ships = { mode: null, left: 0, max: 0, used: [], last: null }; st.wome.shipsPending = true; } };
export function shipsStart(st, SP) { delete st.wome.shipsPending; SP(st, SH, 'Naves de gran calado: elige el modo', [{ id: 'two', label: 'Transportar hasta dos Ejércitos, hasta 4 regiones cada uno' }, { id: 'attack', label: 'Transportar un Ejército hasta 2 regiones y atacar con él' }], 'shipsMode'); }
function shipsNext(st, SP) { const S = st.ships; const src = S.left > 0 ? shipSources(st, S.used) : [];
  const opts = src.map((r) => ({ id: r, label: `${r} (${shipUnits(st, r)} unidades, capacidad ${shipCap(st, r)})` })); if (S.used.length) opts.push({ id: '_done', label: 'Terminar el transporte' });
  if (!opts.length || (S.left <= 0)) return shipsEnd(st); SP(st, SH, 'Naves de gran calado: región del Ejército a transportar', opts, 'shipsFrom'); }
function shipsEnd(st) { const S = st.ships; st.ships = null; if (S.mode === 'attack' && S.last) { const d = S.last; const nat = Object.keys(st.units[d] || {}).filter((n) => side(n) === SH && M.atWar(st, n)); const opts = nat.length ? REG[d].adj.filter((x) => M.enemyArmyPresent(st, x, SH)).map((to) => ({ from: d, to })) : []; if (opts.length) st.forgoil = { plain: true, opts }; } W.checkFactions(st); }
export function shipsCont(st, cont, data, id, SP) { const S = st.ships; if (!S) return;
  if (cont === 'shipsMode') { S.mode = id; S.left = id === 'two' ? 2 : 1; S.max = id === 'two' ? 4 : 2; return shipsNext(st, SP); }
  if (cont === 'shipsFrom') { if (id === '_done') return shipsEnd(st); const cap = Math.min(shipCap(st, id), shipUnits(st, id)); const base = shipUnits(st, id);
    if (base <= 1 || cap <= 1) return shipsCont(st, 'shipsN', { from: id }, String(Math.max(0, cap)), SP);
    return SP(st, SH, `Naves de gran calado: nº de unidades a transportar desde ${id}`, Array.from({ length: cap }, (_, i) => ({ id: String(cap - i), label: `${cap - i} unidades` })), 'shipsN', { from: id }); }
  if (cont === 'shipsN') { const from = data.from, n = +id; const pass = passFor(st, 'corsairs'); const d = { [from]: 0 }, q = [from]; while (q.length) { const r = q.shift(); if (d[r] >= S.max) continue; for (const x of REG[r].adj) if (d[x] === undefined && pass(x) && !M.enemyArmyPresent(st, x, SH)) { d[x] = d[r] + 1; q.push(x); } }
    const dests = Object.keys(d).filter((r) => r !== from && !(REG[r].settlement && M.settlementOwner(st, r) === FP && M.isStronghold(r)));
    if (!dests.length) { S.used.push(from); return shipsNext(st, SP); }
    return SP(st, SH, `Naves de gran calado: destino del Ejército de ${from} (hasta ${S.max} regiones)`, dests.map((r) => ({ id: r, label: `${r} (${d[r]})` })), 'shipsTo', { from, n }); }
  if (cont === 'shipsTo') { const { from, n } = data, to = id; const mv = { units: {}, leaders: {}, nazgul: 0 }; let left = n;
    for (const el of [true, false]) for (const [nm, u] of Object.entries(st.units[from] || {})) if (side(nm) === SH && M.atWar(st, nm)) { const t = el ? Math.min(u.e, left) : Math.min(u.r, left); if (t > 0) { const x = (mv.units[nm] ||= { r: 0, e: 0 }); if (el) x.e += t; else x.r += t; left -= t; } }
    for (const [nm, c] of Object.entries(st.leaders[from] || {})) if (side(nm) === SH && mv.units[nm]) mv.leaders[nm] = c; mv.nazgul = st.nazgul[from] || 0;
    for (const k of Object.keys(st.minions || {})) if (st.minions[k] === from) st.minions[k] = to;
    M.moveForces(st, from, to, mv); const crew = Math.min(st.wome.fig.corsairs[from] || 0, Math.max(1, Math.ceil(n / 2))); W.moveFig(st, 'corsairs', from, to, crew); M.enforceStacking(st, to, SH);
    st.events.push({ turn: st.turn, side: SH, text: `Naves de gran calado: ${from} → ${to} (${n} unidades)`, auto: false });
    S.used.push(to); S.last = to; S.left--; return shipsNext(st, SP); } }
// Dunlendings: Death to the Forgoil
export const forgoilOpts = (st) => { const o = []; for (const r of shRegions(st)) if ((st.wome.fig.dunl[r] || 0) > 0) for (const to of REG[r].adj) { const u = st.units[to] || {}; if (((u.R?.r || 0) + (u.R?.e || 0) + (u.G?.r || 0) + (u.G?.e || 0)) > 0 && M.sideUnits(st, to, FP) > 0) o.push({ from: r, to }); } return o; };
EFF['Death to the Forgoil'] = { ok: (st) => st.wome.play.dunl && forgoilOpts(st).length > 0, run: (st) => { st.forgoil = { opts: forgoilOpts(st) }; } }; // el ataque lo elige la Sombra (acción 'forgoil'); los Montañeses cuentan como Regulares de Isengard hasta el final de la batalla
export function forgoilBegin(st, from, to) { const n = st.wome.fig.dunl[from] || 0; const u = (st.units[from] ||= {}); u.I = u.I || { r: 0, e: 0 }; u.I.r += n; st.forgoilTmp = { n, from, to, base: u.I.r }; W.removeFig(st, 'dunl', from, n); }
export function forgoilEnd(st) { const t = st.forgoilTmp; if (!t) return; st.forgoilTmp = null;
  // los Montañeses caídos son los primeros Regulares de Isengard perdidos; los supervivientes vuelven a ser figuras en la región donde terminó el Ejército
  const regs = [t.to, t.from].filter((r) => (st.units[r]?.I?.r || 0) > 0); const after = regs.reduce((a, r) => a + st.units[r].I.r, 0); const lost = Math.max(0, t.base - after);
  st.reserves.I.r = Math.max(0, st.reserves.I.r - Math.min(lost, t.n)); // los Montañeses caídos no son piezas de Isengard: no pasan a sus refuerzos
  let surv = Math.max(0, t.n - lost); const where = regs[0] || t.from;
  if (surv > 0 && st.units[where]?.I) { surv = Math.min(surv, st.units[where].I.r); st.units[where].I.r -= surv; if (!st.units[where].I.r && !st.units[where].I.e) delete st.units[where].I; W.placeFig(st, 'dunl', where, surv); }
  W.checkFactions(st); }
// Cartas de mesa (efectos pasivos se aplican en caza/batalla/ movimiento: pendiente)
EFF['Huge and Horrible'] = { ok: (st) => M.atWar(st, 'S') && st.wome.play.spiders, run: () => {} };
EFF['Armed by Saruman'] = { ok: (st) => M.atWar(st, 'I') && st.wome.play.dunl, run: () => {} };
EFF['Black Sails'] = { ok: (st) => st.wome.play.corsairs, run: () => {} };
EFF['The Dark Door'] = { ok: (st) => M.settlementOwner(st, 'Abismo de Helm') === FP || M.settlementOwner(st, 'Edoras') === FP, run: () => {} };
EFF['The Stone of Erech'] = { ok: () => true, run: (st) => { st.wome.onCard['Stone of Erech'] = 3; } };
EFF['Saruman is a Neighbour'] = { ok: (st) => !!st.minions?.saruman, run: (st) => { st.wome.onCard['Saruman is a Neighbour'] = 3; } };
EFF['In Long Swift Lines'] = { ok: (st) => st.wome.play.eagles, run: (st) => { st.wome.onCard['In Long Swift Lines'] = 3; } };

// Cartas de mesa con figuras encima (onCard): Piedra de Erech, Saruman es un vecino, En largas filas veloces
const TBL = { stone: ['The Stone of Erech', 'Stone of Erech'], neigh: ['Saruman is a Neighbour', 'Saruman is a Neighbour'], lines: ['In Long Swift Lines', 'In Long Swift Lines'] };
function cardTok(st, id) { const w = st.wome, [title, key] = TBL[id]; if (!W.onTable(st, FP, title) || !(w.onCard[key] > 0)) return false; w.onCard[key]--;
  if (w.onCard[key] <= 0) { delete w.onCard[key]; const i = w.table.FP.findIndex((ci) => W.card(FP, ci).title === title); if (i >= 0) w.discard.FP.push(w.table.FP.splice(i, 1)[0]); } return true; }
const tokLeft = (st, id) => W.onTable(st, FP, TBL[id][0]) && (st.wome.onCard[TBL[id][1]] || 0) > 0;
export function stoneAdvance(st) { if (st.wome?.on && cardTok(st, 'stone')) { recruit(st, 'deadmen'); st.events.push({ turn: st.turn, side: FP, text: 'Piedra de Erech: recluta una figura de los Muertos en el Ejército de los Muertos', kind: 'card', auto: true }); } }
export function neighVoice(st) { if (st.wome?.on && cardTok(st, 'neigh')) { recruit(st, 'ents'); st.events.push({ turn: st.turn, side: FP, text: 'Saruman es un vecino: recluta un Ent en Fangorn', kind: 'card', auto: true }); } }
export function afterFactionPlay(st, s, c) { if (s !== FP || c.title === 'In Long Swift Lines' || !tokLeft(st, 'lines') || !st.wome.play.eagles) return;
  HOOK.startPick(st, FP, 'En largas filas veloces: tras jugar el Evento de Facción', [{ id: 'no', label: 'Nada' }, { id: 'rec', label: 'Reclutar una de las figuras de esta carta en el Nido de Águilas' }, { id: 'move', label: 'Mover todas las Águilas' }], 'womeLines', {}); }
const prevW5 = HOOK.wome; HOOK.wome = (st, cont, data, id) => { if (cont !== 'womeLines') return prevW5(st, cont, data, id);
  if (id === 'rec' && cardTok(st, 'lines')) { recruit(st, 'eagles', ['Nido de Águilas']); W.checkFactions(st); } else if (id === 'move') startMove(st, 'eagles', 99); };
export const factionTokActs = (st, s, d) => { const out = []; if (s !== FP || !d.f.startsWith('faction:')) return out; if (tokLeft(st, 'stone')) out.push({ t: 'wTok', die: d.i, card: 'stone' }); if (tokLeft(st, 'neigh')) out.push({ t: 'wTok', die: d.i, card: 'neigh' }); return out; };
// Descartes forzados de cartas de mesa de WoME
export function forceActs(st, s, mine) { const w = st.wome; if (!w?.on) return []; const out = [];
  if (s === FP) for (const d of mine) { if (d.sp || d.tok) continue;
    if (d.f === 'will') for (const t of ['Huge and Horrible', 'Armed by Saruman']) if (W.onTable(st, SH, t)) out.push({ t: 'wForce', die: d.i, card: t });
    if (altOn(st, SH, 'Strongly Guarded')) { if (d.f === 'will') out.push({ t: 'forceDiscard', die: d.i, card: 'Strongly Guarded' }); else if (st.rings.FP > 0 && !st.ringUsed.FP) out.push({ t: 'forceDiscard', die: d.i, card: 'Strongly Guarded', ring: true }); } }
  if (s === SH && altOn(st, FP, 'Majesty and Glory') && (st.cards.SH.hand.length >= 2)) for (const d of mine) { if (d.sp || d.tok) continue; if (d.f === 'char') out.push({ t: 'wForce', die: d.i, card: 'Majesty and Glory' }); }
  return out; }
export function forceApply(st, s, a) { const w = st.wome;
  if (a.card === 'Majesty and Glory') return majForce(st, 2);
  const i = w.table.SH.findIndex((ci) => W.card(SH, ci).title === a.card); if (i >= 0) w.discard.SH.push(w.table.SH.splice(i, 1)[0]); st.events.push({ turn: st.turn, side: FP, text: `Fuerza el descarte de «${a.card}»`, kind: 'card', auto: true }); W.checkFactions(st); }
function majForce(st, n) { const h = st.cards.SH.hand; if (n === 0) { const k = st.table.FP.findIndex((x) => x.i === ALT_ID['Majesty and Glory']); if (k >= 0) st.cards.FP.discard.push(st.table.FP.splice(k, 1)[0]); st.events.push({ turn: st.turn, side: SH, text: 'Fuerza el descarte de «Majestad y gloria»', kind: 'card', auto: true }); return; }
  HOOK.startPick(st, SH, `Majestad y gloria: carta de Evento de la Sombra a descartar (faltan ${n})`, h.map((x, k) => ({ id: String(k), label: `${x.d === 'strat' ? 'Estrategia' : 'Personaje'} ${x.i}` })), 'womeMaj', { n }); }
const prevW6 = HOOK.wome; HOOK.wome = (st, cont, data, id) => { if (cont !== 'womeMaj') return prevW6(st, cont, data, id); const x = st.cards.SH.hand.splice(+id, 1)[0]; if (x) st.cards.SH.discard.push(x); majForce(st, data.n - 1); };
// Efectos pasivos que se comprueban tras cada acción
export function passives(st) { const w = st.wome; if (!w?.on) return;
  const i = w.table.FP.findIndex((ci) => W.card(FP, ci).title === 'The Dark Door');
  if (i >= 0 && M.settlementOwner(st, 'Abismo de Helm') === SH && M.settlementOwner(st, 'Edoras') === SH) w.discard.FP.push(w.table.FP.splice(i, 1)[0]); }
