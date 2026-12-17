// Bucle de turno y API: legalActions(st) / apply(st, action) — primera versión (sin efectos de cartas)
import * as WD from './wome_dual.js';
import * as LM from './lome.js';
import * as WM from './wome.js';
import * as WA from './wome_act.js';
import * as LD from './lords.js';
import * as AC from './altcards.js';
import { newGame, REG, NATIONS, side, FP, SH, altOn } from './engine1.js';
import * as M from './engine2.js';
import { applyHits, fieldBattle, sideForce, siegeRound, sally, cleanupSieges, stashGarrison, battleStart, battleApplyChoice } from './engine3.js';
import * as F from './engine4.js';
import * as C from './cards.js';
import * as TT from './toicards.js';
import CH from './characters.js';
import * as RV from './rivendell.js';
import * as LE from './lome_events.js';
import * as SG from './sieges.js';
import * as GL from './gollum.js';
import * as KM from './kome.js';


LE.setF(F); LE.HOOK.ships = WA.shipsCont;
export function newMatch(opts = {}) {
  if (typeof process !== 'undefined' && process.env?.WOTR_EREBOR) opts = { ...opts, erebor: true }; // solo para las herramientas de auditoría (oráculos con la variante)
  if (typeof process !== 'undefined' && process.env?.WOTR_KOME) opts = { ...opts, kome: true };
  if (typeof process !== 'undefined' && process.env?.WOTR_TOI) opts = { ...opts, toi: true };
  const st = newGame(opts); C.setEreborText(!!opts.erebor); F.initFellowship(st); C.initDecks(st); if (opts.kome) { KM.init(st); C.addKomeCards(st); } C.setKomeText(!!opts.kome, !!opts.erebor); if (opts.toi) { st.toi = { on: true }; TT.addToiCards(st, opts); }
  st.lords = !!opts.lords; if (opts.sieges) SG.init(st); if (opts.altEvents) { st.altEvents = true; AC.addAltEvents(st); } if (opts.huntCards) { st.huntCards = true; LD.initHuntCards(st); F.setAdaptHook(LD.adaptCard); } if (opts.wome) { WM.initWome(st); WD.addDual(st); } if (opts.lome) { LM.initLome(st); LM.initSmeagol(st); LE.addEvents(st); if (opts.naryaGuide) LM.setInPlay(st, 'narya', true); } st.quests = {}; st.lordsIn = {}; st.control = {}; st.besieged = {}; st.comp = {}; if (opts.rivendell) RV.initRivendell(st, opts.rivendell); st.diceCount = { FP: 4, SH: 7 }; st.huntBox = { SH: 0, FP: 0 };
  st.rings = { FP: 3, SH: 0 }; st.ringUsed = { FP: false, SH: false }; st.humans = opts.humans || []; st.battle = null; st.turn = 1; st.phase = 'assign'; st.toAct = null; st.passed = { FP: false, SH: false }; st.events = [];
  startTurn(st); return st;
}
function ev(st, s, text, extra = {}) { st.events.push({ turn: st.turn, side: s, text, ...extra }); }

export function startTurn(st) {
  st.arwenUsed = false;
  // fase 1-2: recuperar dados (los de la casilla de FP vuelven), declaración omitida (acción 'declare' disponible en fase 'community')
  st.huntBox.FP = 0; st.phase = 'community'; st.toAct = FP; st.hlOpp = []; C.drawTurn(st, FP); C.drawTurn(st, SH); WM.startTurnWome(st);
  if (altOn(st, SH, 'Núrn, Farmland of Mordor') && (st.units.Nurn?.S?.r || 0) > 0) LE.startPick(st, SH, 'Núrn, tierra de labranza de Mordor: ¿eliminar un Regular de Sauron en Núrn para robar 1 Evento de Estrategia y 1 de Personaje?', [{ id: 'no', label: 'No' }, { id: 'yes', label: 'Sí: eliminar el Regular y robar' }], 'nurn', {}); // Núrn (alt.)
}
export function endCommunity(st) { // pasa a asignación de la Sombra
  st.phase = 'assign';
}
export function assignHunt(st, n) {
  const max = Math.max(1, st.fellowship.members.length) + (altOn(st, SH, 'The Will of the Ring') ? 2 : 0);
  st.huntBox.SH = Math.min(max, Math.max(0, n)); // Ojos se suman tras tirar
  F.rollDice(st); st.phase = 'actions'; st.toAct = st.kome?.discarding || FP; if (st.toi?.on) TT.grimaChoose(st); st.passed = { FP: false, SH: false };
}
const LITM = ['Estemnet', 'Tierras Pardas Orientales', 'Tierras Pardas Occidentales', 'Emyn Muil Orientales', 'Emyn Muil Occidentales'];
// alcance de Compañeros: coste 1 por región; Rohan Horses (-1 al cruzar un asentamiento libre de Rohan) y Lost in the Mountains (+1 en esas regiones)
function stepCost(st, x) { let c = 1; if (altOn(st, FP, 'Rohan Horses') && REG[x].nation === 'R' && REG[x].settlement && REG[x].settlement !== 'fort' && M.settlementOwner(st, x) !== SH) c--; if (altOn(st, SH, 'Lost in the Mountains') && LITM.includes(x)) c++; return c; }
const lvOf = (st, nm) => (nm === 'Treebeard' && st.toi?.roused ? 2 : CH.companions[nm].level); // Treebeard: Nivel 2 tras «Los Ents despiertan» (Roused)
function reach(from, n, st) { const d = { [from]: 0 }; const q = [from]; while (q.length) { const r = q.shift(); if (d[r] >= n) continue; for (const x of WM.adjN(st, r, 'comp')) { const nd = d[r] + stepCost(st, x); if (nd <= n && (d[x] === undefined || nd < d[x])) { d[x] = nd; q.push(x); } } } return Object.keys(d); }
const COMP_NATION = { Legolas: 'E', Gimli: 'D', Boromir: 'G' };
const TBL_BLOCK = { 'strat15': ['Bosque Viejo', 'La Comarca', 'Los Gamos'], 'strat20': ['Lórien', 'Rivendel', 'Puertos Grises'] };
function blockedByTable(c, to) { return (TBL_BLOCK[c.d + c.i] || []).includes(to); }
function activateByCompanion(st, name, r) { const rg = REG[r]; if (!['C', 'B'].includes(rg.settlement) || !rg.nation || !NATIONS[rg.nation] || side(rg.nation) !== FP) return; if (M.settlementOwner(st, r) !== FP) return; const only = COMP_NATION[name]; if (!only || only === rg.nation) st.pol[rg.nation].active = true; }
// Sirvientes de la Sombra (PrintSheets "SP Minion1"): entran con un resultado de Alistar si el asentamiento NO está conquistado
export const MINIONS = {
  saruman: { name: 'Saruman', nation: 'I', lead: 1, places: ['Orthanc'], dice: 1, note: 'Si Orthanc no está conquistada' },
  rey: { name: 'El Rey Brujo', nation: 'S', lead: 2, places: ['Angmar', 'Minas Morgul'], dice: 1, note: 'Si Angmar o Minas Morgul no están conquistadas' },
  jefe: { name: 'El Rey Brujo, Jefe de los Espectros', nation: 'S', lead: 1, places: [], dice: 1, lome: true },
  bocaN: { name: 'La Boca de Sauron, Númenóreo', nation: 'S', lead: 2, places: [], dice: 1, lome: true },
  boca: { name: 'La Boca de Sauron', nation: 'S', lead: 2, places: ['Barad-Dûr'], dice: 1, note: 'Si Barad-Dûr no está conquistada' },
  serp: { name: 'La Serpiente Negra', nation: 'H', lead: 2, places: [], dice: 0, kome: true },
  mirk: { name: 'La Sombra de Mirkwood', nation: 'S', lead: 1, places: [], dice: 0, kome: true },
  ugl: { name: 'Uglúk', nation: 'I', lead: 1, places: [], dice: 0, kome: true },
};
// Alcance del Balrog (siervo no volador, nivel 2): sin cruzar fortalezas besadas por enemigo ni entrar en fortalezas FP no sitiadas por la Sombra
function balrogReach(st) { const L = st.lome, from = L.pos?.balrog || 'Moria'; const ok = (r) => !(M.isStronghold(r) && M.settlementOwner(st, r) === FP && !st.besieged?.[r]); const seen = new Set([from]); let fr = [from];
  for (let k = 0; k < 2; k++) { const nx = []; for (const r of fr) { if (k > 0 || true) { if (st.besieged?.[r] && r !== from) continue; if (st.besieged?.[r] && r === from) continue; } for (const n of REG[r].adj) if (!seen.has(n) && REG[n] && ok(n) && !st.besieged?.[n]) { seen.add(n); nx.push(n); } } fr = nx; } seen.delete(from); return [...seen]; }
// Entrada de siervos según sus cartas (EOG p.8 y hoja de cartas LoME)
const FPN = ['D', 'E', 'G', 'N', 'R'];
const sauronStrongholds = (st) => Object.keys(REG).filter((r) => REG[r].nation === 'S' && M.isStronghold(r) && M.settlementOwner(st, r) === SH);
const CHIEF_KEY = { serp: 'La Serpiente Negra', mirk: 'La Sombra de Mirkwood', ugl: 'Uglúk' };
const hasU = (st, r, n) => (st.units[r]?.[n]?.r || 0) + (st.units[r]?.[n]?.e || 0) > 0;
export function chiefRegions(st, k) { const f = st.fellowship;
  if (k === 'serp') return M.atWar(st, 'G') ? Object.keys(st.units).filter((r) => hasU(st, r, 'H')) : [];
  if (k === 'mirk') return ['D', 'E', 'N'].some((n) => M.atWar(st, n)) ? Object.keys(st.units).filter((r) => hasU(st, r, 'S')) : [];
  if (k === 'ugl') { const a = M.atWar(st, 'R') || !f.hidden; if (!a) return []; const out = new Set(Object.keys(st.units).filter((r) => hasU(st, r, 'I')));
    if (!f.hidden) for (const r of [f.region, ...(REG[f.region]?.adj || [])]) if (REG[r] && !REG[r].pseudo && M.sideUnits(st, r, FP) === 0) out.add(r); return [...out]; }
  return []; }
export function minionRegions(st, k) {
  if (k === 'saruman') return M.atWar(st, 'I') && M.settlementOwner(st, 'Orthanc') === SH ? ['Orthanc'] : [];
  if (k === 'rey') return M.atWar(st, 'S') && FPN.some((n) => M.atWar(st, n)) ? Object.keys(st.units).filter((r) => (st.units[r].S?.r || 0) + (st.units[r].S?.e || 0) > 0) : [];
  if (k === 'boca') return st.fellowship.mordorStep >= 0 || FPN.every((n) => M.atWar(st, n)) ? sauronStrongholds(st) : [];
  return [];
}
const realUnused = (st, s) => unused(st, s).filter((d) => !d.tok);
const unused = (st, s) => st.dice[s].map((d, i) => ({ ...d, i })).filter((d) => !d.used);

export const actorOf = (st) => (st.toi?.grimaChoose && !st.battle && !st.pick ? SH : st.kome?.pending ? SH : (st.kome?.offers?.length || st.kome?.power || st.kome?.extraDraw) && !st.battle && !st.pick ? FP : st.fmv && !st.battle ? st.fmv.side : st.forgoil && !st.battle ? SH : st.huntPending ? (st.huntPending.actor || FP) : st.lome?.choose?.length ? st.lome.choose[0].side : st.pick ? st.pick.side : st.battle?.wait ? st.battle.wait.side : st.imm && !st.battle ? st.imm.side : st.phase === 'assign' ? SH : st.toAct);
// «Mover Nazgûl y Siervos»: uno, varios o todos con un solo dado. Nazgûl y Rey Brujo (vuelan): a cualquier región salvo baluarte PL no sitiado por la Sombra.
// Siervos sin vuelo (Boca de Sauron, Gothmog; Nivel 3): hasta su Nivel en regiones, ignorando ejércitos enemigos; no salen ni entran en baluarte propio sitiado.
const FLY = ['rey', 'jefe'], WALK = { boca: 3, bocaN: 3, gothmog: 3, serp: 2, mirk: 3, ugl: 2 };
const minionPos = (st, k) => (k === 'gothmog' ? st.lome?.pos?.gothmog : st.minions?.[k]);
function walkDests(st, from, lvl) { const d = { [from]: 0 }, q = [from]; if (st.besieged?.[from]?.def === SH) return [];
  while (q.length) { const r = q.shift(); if (d[r] >= lvl) continue; for (const x of REG[r].adj) if (d[x] === undefined && !(st.besieged?.[x]?.def === SH && M.isStronghold(x))) { d[x] = d[r] + 1; q.push(x); } }
  return Object.keys(d).filter((r) => r !== from); }
function nmActions(st, die) { const out = [];
  const shArmy = (r) => Object.entries(st.units[r] || {}).some(([n, u]) => side(n) === SH && (u.r || u.e));
  const okDest = (r) => !(M.isStronghold(r) && M.settlementOwner(st, r) === FP) || shArmy(r);
  // Reglamento: se mueven uno, algunos o todos los Nazgûl (cada uno a cualquier región); los ya movidos en esta acción no vuelven a moverse
  for (const from of Object.keys(st.nazgul)) { const avail = st.nazgul[from] - (st.nm?.arrived?.[from] || 0); if (avail > 0) for (const r of Object.keys(REG)) if (r !== from && !REG[r].pseudo && okDest(r)) for (let n = 1; n <= avail; n++) out.push({ t: 'nazgul', die, from, to: r, n, all: n === st.nazgul[from], key: 'N:' + from + ':' + r + ':' + n }); }
  for (const k of FLY) { const from = st.minions?.[k]; if (from) for (const r of Object.keys(REG)) if (r !== from && !REG[r].pseudo && okDest(r)) out.push({ t: 'mmove', die, minion: k, from, to: r, key: 'M:' + k }); }
  for (const [k, lv] of Object.entries(WALK)) { const from = minionPos(st, k); if (from && (k !== 'gothmog' || st.lome?.inPlay?.gothmog)) for (const r of walkDests(st, from, lv)) if (okDest(r)) out.push({ t: 'mmove', die, minion: k, from, to: r, key: 'M:' + k }); }
  return out; }
const POWER = { Brand: { f: 'muster', nation: 'N', steps: [{ k: 'two' }, { k: 'two' }, { k: 'same' }] }, 'Théoden': { f: 'muster', nation: 'R', steps: [{ k: 'two' }, { k: 'two' }, { k: 'same' }] }, 'Dáin': { f: 'muster', nation: 'D', steps: [{ k: 'sameU' }, { k: 'otherRL' }] } };
const freeSett = (st, n, r, besiegedOk) => { const g = REG[r]; if (!g.settlement || g.settlement === 'fort' || g.nation !== n || M.settlementOwner(st, r) !== side(n)) return false; if (M.sideUnits(st, r, M.other(side(n))) > 0 && !besiegedOk) return false; if (st.besieged?.[r] && !besiegedOk) return false; return true; };
function komePowerActs(st) { const P = st.kome.power, S = POWER[P.who], n = S.nation, stp = S.steps[P.i], out = [{ t: 'kPowerEnd' }]; const rs = st.reserves[n]; if (!stp) return out;
  const sovR = st.comp[P.who]?.region; const add = (r, kind) => { if (rs[kind] > 0) out.push({ t: 'kRec', region: r, kind }); };
  for (const g of Object.values(REG)) { const r = g.name;
    if (stp.k === 'two' && !P.used.includes(r) && freeSett(st, n, r) && M.atWar(st, n)) { add(r, 'r'); if (Object.entries(st.units[r] || {}).some(([un, q]) => side(un) === FP && q.r + q.e > 0)) add(r, 'l'); }
    if (stp.k === 'same' && r === sovR && freeSett(st, n, r) && M.atWar(st, n)) { add(r, 'r'); if (Object.entries(st.units[r] || {}).some(([un, q]) => side(un) === FP && q.r + q.e > 0)) add(r, 'l'); }
    if (stp.k === 'sameU' && r === sovR && freeSett(st, n, r, true) && M.atWar(st, n)) { add(r, 'r'); add(r, 'e'); }
    if (stp.k === 'otherRL' && r !== sovR && freeSett(st, n, r) && M.atWar(st, n)) { add(r, 'r'); if (Object.entries(st.units[r] || {}).some(([un, q]) => side(un) === FP && q.r + q.e > 0)) add(r, 'l'); } }
  return out; }
function komeActs(st, s, mine) { const K = st.kome, out = [];
  if (s === FP) {
    // Thranduil «Rey Elfo»: un Alistar sustituye 1 Regular Elfo del Ejército de Thranduil por 1 Élite (incluso asediado)
    if (K.sov.Thranduil.st === 'awake' && st.comp.Thranduil?.region === 'Reino del Bosque' && M.atWar(st, 'E') && st.reserves.E.e > 0 && (st.units['Reino del Bosque']?.E?.r || 0) > 0) for (const d of mine.filter((x) => !x.sp && !x.tok && (x.f === 'muster' || x.f === 'muster_army' || (x.ruler && x.f !== 'eye' && false)))) out.push({ t: 'kElven', die: d.i });
    for (const d of mine.filter((x) => x.ruler && !x.sp && !x.tok)) for (const n of KM.awake(st)) { const S = POWER[n]; if (!S || !M.atWar(st, S.nation) || !st.comp[n]) continue; const natural = d.f === 'will' || d.f === S.f || (S.f === 'muster' && d.f === 'muster_army');
      if (natural) out.push({ t: 'kPower', die: d.i, who: n }); else if (K.tokens[n] && !st.ringUsed.FP && K.tokenTurn !== -1) out.push({ t: 'kPower', die: d.i, who: n, token: true }); }
    for (const d of mine.filter((x) => x.ruler && !x.sp && !x.tok && K.sov.Denethor.st === 'awake' && st.comp.Denethor?.region === 'Minas Tirith' && (x.f === 'event' || x.f === 'will'))) { /* Palantír de Anárion: se resuelve tras robar/jugar con este dado */ }
    for (const d of mine.filter((x) => !x.sp && !x.tok && (x.f === 'char' || x.f === 'will'))) for (const n of KM.corrupted(st)) { const S = KM.SOV[n]; if (KM.appropriateAt(st, K.sov[n].region, S.nation)) out.push({ t: 'kRemoveCorrupted', die: d.i, who: n }); }
    for (const d of mine.filter((x) => !x.sp && !x.tok && (x.ruler || x.f === 'muster' || x.f === 'muster_army'))) for (const n of KM.idle(st)) {
      const S = KM.SOV[n]; if (!st.pol[S.nation].active || K.blocked?.[n]) continue;
      if (n === 'Thranduil' && !M.atWar(st, 'E')) continue;
      if (KM.ywd(st) && !M.atWar(st, S.nation)) continue;
      if (!d.ruler && (st.table?.SH || []).some((c) => c.d === 'strat' && c.i === 20)) continue; // Amenazas y Promesas: no se despierta con Alistar
      if (n === 'Denethor' && (st.table?.SH || []).some((c) => c.d === 'strat' && c.i === 8)) continue; // La Locura de Denethor
      if (n === 'Brand') { for (const to of reach(S.home, 1, st).filter((r) => ['B', 'C'].includes(REG[r].settlement) && side(REG[r].nation || 'N') === FP && M.settlementOwner(st, r) === FP)) out.push({ t: 'kAwaken', die: d.i, who: n, to }); }
      else if (M.settlementOwner(st, S.home) !== SH) out.push({ t: 'kAwaken', die: d.i, who: n, to: S.home });
    }
  } else if (s === SH) {
    const fpHas = unused(st, FP).length > 0;
    if (st.huntBox.SH > 1 && fpHas) for (const n of KM.idle(st)) if (!K.attempted[n]) out.push({ t: 'kCorrupt', who: n });
  }
  return out; }
export function legalActions(st, s = st.toAct) {
  if (st.winner) return [];
  if (st.kome?.power && !st.battle && !st.pick) return s === FP ? komePowerActs(st) : [];
  if (st.kome?.extraDraw && !st.battle && !st.pick) return s === FP ? [...['strat', 'char'].filter((dk) => st.cards.FP[dk].length).map((deck) => ({ t: 'kDraw', deck })), { t: 'kDraw', deck: null }] : [];
  if (st.kome?.offers?.length && !st.battle && !st.pick) return s === FP ? [{ t: 'kRemoveTile', who: st.kome.offers[0] }, { t: 'kKeepTiles', who: st.kome.offers[0] }] : [];
  if (st.toi?.grimaChoose && !st.battle && !st.pick) return s === SH ? TT.GRIMA_LOCS.map(([loc]) => ({ t: 'toiGrima', loc })) : [];
  if (st.kome?.pending && !st.battle) return s === SH ? st.kome.pending.drawn.map((t, i) => ({ t: 'kPick', i, v: t.v, king: !!t.king })) : []; // KoME: la Sombra elige la loseta de Corrupción
  if (st.kome?.discarding && !st.battle && !st.pick) { const d = st.kome.discarding; if (s !== d) return []; // KoME: descarte de un dado al final de la tirada
    return st.dice[d].map((x, i) => ({ ...x, i })).filter((x) => !x.used && (d === FP || x.ruler || x.f !== 'eye')).map((x) => ({ t: 'kdiscard', die: x.i })); }
  if (st.fmv && !st.battle) return s === st.fmv.side ? WA.fmvActs(st) : [];
  if (st.forgoil && !st.battle) return s === SH ? st.forgoil.opts.map((o) => ({ t: 'forgoil', from: o.from, to: o.to })) : [];
  if (st.huntPending) return s === (st.huntPending.actor || FP) ? [...st.huntPending.opts.map((v) => ({ t: 'huntChoice', v })), { t: 'huntChoice', v: null }] : [];
  if (st.lome?.choose?.length) { const c = st.lome.choose[0]; if (c.side !== s) return []; return c.opts.map((i, k) => ({ t: 'chooseSpecial', v: k, name: st.lome.rolled[c.side][i].name, f: st.lome.rolled[c.side][i].f })); }
  if (st.pick && !st.huntPending && !st.lome?.choose?.length) return s === st.pick.side ? st.pick.opts.map((o) => ({ t: 'pick', v: o.id, label: o.label, title: st.pick.title })) : [];
  if (st.battle) { const w = st.battle.wait; if (!w || w.side !== s) return [];
    if (w.kind === 'card') return [...w.options.map((o, i) => ({ t: 'battleChoice', v: i, name: o.name })), { t: 'battleChoice', v: -1, name: null }];
    if (w.kind === 'ctb' || w.kind === 'siegeExt') return [...w.options.map((o, i) => ({ t: 'battleChoice', v: i, name: o })), { t: 'battleChoice', v: -1, name: null }];
    if (w.kind === 'target') return w.options.map((o, i) => ({ t: 'battleChoice', v: i, kind: 'target', label: o.label }));
    if (w.kind === 'selfN') return Array.from({ length: w.max + 1 }, (_, i) => ({ t: 'battleChoice', v: i, kind: 'selfN' }));
    return [{ t: 'battleChoice', v: true, kind: w.kind, dest: w.dest }, { t: 'battleChoice', v: false, kind: w.kind }]; }
  if (st.phase === 'community') {
    const a = [{ t: 'endCommunity' }];
    if (s === FP && st.fellowship.hidden && st.fellowship.mordorStep < 0 && (st.fellowship.progress > 0 || st.fellowship.region !== st.fellowship.known)) a.push({ t: 'declare' });
    if (s === FP && st.fellowship.mordorStep < 0 && ['Morannon', 'Minas Morgul'].includes(st.fellowship.region) && st.fellowship.hidden && !(st.fellowship.region === 'Morannon' && altOn(st, SH, 'Black Gate Heavily Guarded'))) a.push({ t: 'enterMordor' });
    return s === FP ? a : [];
  }
  if (st.phase === 'assign') { const m = Math.max(1, st.fellowship.members.length); return Array.from({ length: Math.min(m, 7) + 1 }, (_, k) => ({ t: 'assign', n: k })).filter((x) => x.n >= Math.min(st.minHunt || 0, Math.min(m, 7), st.diceCount.SH - (st.toi?.on && st.minions?.saruman && !TT.ambitionForces(st) ? 1 : 0)) && x.n <= st.diceCount.SH - (st.toi?.on && st.minions?.saruman && !TT.ambitionForces(st) ? 1 : 0)); }
  if (st.phase !== 'actions') return [];
  const acts = []; const mine = unused(st, s), theirs = unused(st, M.other(s)); const nReal = realUnused(st, s).length, nTh = realUnused(st, M.other(s)).length;
  if (nReal < nTh || nReal === 0) { if (nReal <= nTh) acts.push({ t: 'pass' }); }
  if (s === SH && st.fdTable?.SH?.length) st.fdTable.SH.forEach((cd, idx) => { if (C.canFlip(st, SH, idx)) acts.push({ t: 'flipFD', idx }); });
  if (st.lome?.on && s === FP) { const L = st.lome;
    if (L.inPlay.elrond && L.rings.vilya === 'FP' && st.lastUsed?.s === FP) { const d = st.dice.FP[st.lastUsed.die]; if (d && d.used && d.f !== 'will') acts.push({ t: 'vilya', die: st.lastUsed.die }); }
    if (L.rings.narya === 'FP' && mine.length > 0) { const gr = gandalfRegion(st); if (gr && REG[gr].settlement && REG[gr].nation && side(REG[gr].nation) === FP && M.settlementOwner(st, gr) === FP) { const n = REG[gr].nation; if (!M.atWar(st, n)) for (const d of mine) acts.push({ t: 'narya', die: d.i, nation: n }); } } }
  if (s === SH && altOn(st, SH, 'Corsairs of Umbar') && st.wome?.on && st.wome.res.corsairs > 0) for (const d of mine.filter((x) => !x.sp && (x.f === 'army' || x.f === 'muster_army'))) for (const r of WA.SEA) if ((st.wome.fig.corsairs[r] || 0) < WM.STACK.corsairs) acts.push({ t: 'corsairNew', die: d.i, region: r });
  if (s === FP && altOn(st, FP, 'Celeborn')) for (const d of mine.filter((x) => !x.sp && x.f === 'card')) for (const sd of [FP, SH]) for (const c of st.table?.[sd] || []) acts.push({ t: 'celeDiscard', die: d.i, side: sd, d: c.d, i: c.i });
  if (s === FP && altOn(st, FP, 'Wizard Staff') && !st.hunt.top?.length) acts.push({ t: 'wsPeek' });
  if (st.lome?.on && s === FP) { const L = st.lome; for (const d of mine.filter((x) => !x.sp && (x.f === 'will' || x.f === 'muster' || x.f === 'muster_army'))) for (const [key, r] of [['elrond', 'Rivendel'], ['galadriel', 'Lórien']]) if (!L.inPlay[key] && !L.eliminated?.[key] && (M.atWar(st, 'S') || M.atWar(st, 'E')) && M.settlementOwner(st, r) === FP) acts.push({ t: 'lEnter', die: d.i, who: key }); }
  if (st.lome?.on && s === SH) { const L = st.lome; for (const d of mine.filter((x) => !x.sp && (x.f === 'muster' || x.f === 'muster_army'))) {
    if (!L.inPlay.gothmog && !L.eliminated?.gothmog && !L.inPlay.wkBlack && M.atWar(st, 'S') && M.settlementOwner(st, 'Minas Morgul') === SH) acts.push({ t: 'lEnter', die: d.i, who: 'gothmog' });
    if (!L.inPlay.balrog && !L.eliminated?.balrog) { acts.push({ t: 'lEnter', die: d.i, who: 'balrog' });
      if (M.settlementOwner(st, 'Moria') === SH && !st.besieged?.Moria) for (const k of ['r', 'e']) if (st.reserves.S[k] > 0) acts.push({ t: 'lEnter', die: d.i, who: 'balrog', rec: k }); }
    if (L.inPlay.gothmog && L.pos?.gothmog) { const gr = L.pos.gothmog; if (M.sideUnits(st, gr, SH) > 0 && M.sideUnits(st, gr, FP) === 0 && !(REG[gr].settlement && M.settlementOwner(st, gr) === FP)) {
      if (st.reserves.S.r > 0) acts.push({ t: 'gothRecruit', die: d.i, region: gr, kind: 'r' });
      if (st.reserves.S.e > 0 && (st.units[gr]?.S?.r || 0) > 0) acts.push({ t: 'gothRecruit', die: d.i, region: gr, kind: 'up' }); } } } }
  if (s === SH && st.minions?.saruman && M.settlementOwner(st, 'Orthanc') === SH && !st.besieged?.Orthanc) for (const d of mine.filter((x) => (st.toi?.on ? x.orthanc && x.f === 'wh' : x.f === 'muster') && !x.sp)) { // La Voz de Saruman (TToI: Mano Blanca del dado Orthanc)
    const sets = Object.keys(REG).filter((r) => REG[r].nation === 'I' && REG[r].settlement && M.settlementOwner(st, r) === SH && M.sideUnits(st, r, FP) === 0 && !st.besieged?.[r]);
    if (st.reserves.I.r > 0) acts.push({ t: 'sarVoice', die: d.i, kind: 'rec', regions: sets.slice(0, st.reserves.I.r) });
    if ((st.units.Orthanc?.I?.r || 0) >= 2 && st.reserves.I.e >= 2) acts.push({ t: 'sarVoice', die: d.i, kind: 'up' });
    if (st.toi?.on) for (const r of Object.keys(st.units)) if ((st.units[r].I?.r || 0) > 0 && st.reserves.I.e > 0 && M.sideUnits(st, r, FP) === 0) acts.push({ t: 'toiWolves', die: d.i, region: r }); } // Grandes Lobos
  if (st.lome?.on && s === SH && st.lome.inPlay.balrog) { const L = st.lome; for (const d of mine.filter((x) => x.f === 'balrog')) {
    if (!L.balrogActive) acts.push({ t: 'balrogUse', die: d.i, what: 'activate' });
    else for (const to of balrogReach(st)) acts.push({ t: 'balrogUse', die: d.i, what: 'move', to }); } }
  if (st.lome?.on && s === FP && st.lome.inPlay.balrog && st.lome.balrogActive) { const L = st.lome, br = L.pos?.balrog || 'Moria';
    for (const d of mine) { if (d.f === 'will' || (d.f === 'char' && ((st.comp['Gandalf el Gris'] || st.comp['Gandalf el Blanco'])?.region === br || (st.fellowship.region === br && st.fellowship.members.some((m) => m.startsWith('Gandalf')))))) acts.push({ t: 'balrogOff', die: d.i }); } }
  if (s === FP) for (const [nm, n, ok] of [['Boromir', 'G', (r) => REG[r].nation === 'G' && (M.isCity(r) || M.isStronghold(r)) && M.settlementOwner(st, r) === FP],   // Alto Guardián de la Torre Blanca
      ['Gimli', 'D', (r) => (st.erebor ? ['Colinas de Hierro', 'Ered Luin'].includes(r) : r === 'Erebor') && M.settlementOwner(st, r) === FP],                                                                                              // Enano de Erebor
      ['Legolas', 'E', (r) => REG[r].nation === 'E' && M.isStronghold(r) && M.settlementOwner(st, r) === FP],
      ...(st.riv?.on ? RV.MSG.filter(([nm]) => RV.isAlt(st, nm)).map(([nm, n, f]) => [nm, n, (r) => f(st, r) && M.settlementOwner(st, r) === FP]) : [])])                                                             // Príncipe de Mirkwood
    { const c = st.comp?.[nm]; if (c && ok(c.region) && st.pol[n].active && !M.atWar(st, n)) for (const d of mine.filter((x) => x.f !== 'eye' && !x.sp)) acts.push({ t: 'compAdv', die: d.i, who: nm, nation: n }); }
  if (st.rings[s] > 0 && !st.ringUsed[s] && st.kome?.tokenTurn !== st.turn) for (const d of mine.filter((x) => !x.sp && !x.orthanc)) { const owned = st.lome?.rings ? Object.keys(st.lome.rings).filter((k) => st.lome.rings[k] === s) : [null]; if (s === FP) { if (d.f !== 'will') for (const to of ['char', 'muster_army', 'event']) if (to !== d.f) for (const rg of owned) acts.push(rg ? { t: 'ring', die: d.i, to, ring: rg } : { t: 'ring', die: d.i, to }); } else if (d.f !== 'eye') for (const to of ['char', 'army', 'muster', 'muster_army', 'event', 'eye']) if (to !== d.f) acts.push({ t: 'ring', die: d.i, to, ...(owned[0] ? { ring: owned[0] } : {}) }); }
  for (const d of mine) {
    const f = d.f; acts.push({ t: 'discard', die: d.i });
    const nat = f === 'will' || f === 'army' || f === 'muster_army' || f === 'char'; const mus = !nat && f === 'muster' && s === SH && !d.sp; const msgr = mus && st.minions?.boca && st.msgrTurn !== st.turn; const gs = mus && st.minions?.bocaN && st.gsTurn !== st.turn;
    const bal = f === 'balrog' && s === SH && st.lome?.on && st.lome.inPlay.balrog && st.lome.balrogActive && !!st.lome.pos?.balrog;
    const W = f === 'will'; const wh = !!d.orthanc && f === 'wh'; const asArmy = W || wh || f === 'army' || f === 'muster_army' || msgr || gs || bal, asChar = W || f === 'char', asMuster = W || f === 'muster' || f === 'muster_army', asEvent = W || f === 'event' || (s === SH && (f === 'muster' || f === 'muster_army') && !d.sp && st.kome?.on && (st.table?.SH || []).some((c) => c.d === 'strat' && c.i === 313) && st.kome.pbTurn !== st.turn);
    if (asArmy || asChar) {
      for (const [r, uu] of Object.entries(st.units)) {
        if (M.sideUnits(st, r, s) === 0) continue;
        if (s === FP && asArmy && st.toi?.on && TT.grimaBlocksArmy(st, r)) continue;
        if (wh && !((st.units[r]?.I?.r || 0) + (st.units[r]?.I?.e || 0) > 0)) continue; // Mano Blanca: solo Ejércitos con unidad de Isengard
        if (mus && !msgr && gs && r !== st.minions.bocaN) continue;
        if (bal && f === 'balrog' && r !== st.lome.pos.balrog) continue;
        const bs = st.besieged[r];
        if (bs) { const hasL = Object.keys(st.leaders[r] || {}).some((n) => side(n) === s) || (s === SH && (st.nazgul[r] > 0 || (st.minions?.saruman && (st.units[r]?.I?.e || 0) > 0)));
          if (s === bs.def) { if (asArmy || hasL) acts.push({ t: 'sally', die: d.i, region: r }); continue; }
          if (asArmy || hasL) { acts.push({ t: 'siege', die: d.i, region: r }); } }
        const hasLead = Object.keys(st.leaders[r] || {}).some((n) => side(n) === s) || (s === SH && (st.nazgul[r] > 0 || (st.minions?.saruman && (st.units[r]?.I?.e || 0) > 0)));
        if (!asArmy && !hasLead) continue;
        const nations = Object.keys(uu).filter((n) => side(n) === s && uu[n].r + uu[n].e > 0);
        for (const to of REG[r].adj) {
          if (!M.canEnter(st, r, to, nations)) continue;
          if (s === SH && ((st.table?.FP || []).some((c) => blockedByTable(c, to)) || TT.argonathBlocks(st, r, to))) continue;
          if (M.enemyArmyPresent(st, to, s)) { if (nations.some((n) => M.atWar(st, n))) acts.push({ t: 'attack', die: d.i, from: r, to }); }
          else acts.push({ t: 'move', die: d.i, from: r, to });
        }
      }
    }
    if (asMuster) {
      if (s === SH && SG.on(st) && (!st.rec || (st.rec.side === SH && st.rec.die === d.i && (st.rec.n || 1) < 2))) for (const k of ['T', 'C']) for (const t of SG.placeTargets(st, k)) acts.push({ t: 'engine', die: d.i, region: t.region, kind: k, ...(t.from ? { from: t.from } : {}) });
      for (const n of Object.keys(NATIONS)) {
        if (side(n) !== s) continue;
        if (!M.atWar(st, n)) { if (n === 'R' && s === FP && (C.tableHas(st, SH, 'char', 0) || (st.toi?.on && TT.grimaBlocksPol(st, d)))) continue; if (s === SH || (st.pol[n].active || (st.pol[n].step > 1 && !((st.table?.SH || []).some((c) => c.d === 'strat' && c.i === 20))))) acts.push({ t: 'pol', die: d.i, nation: n }); continue; }
        for (const r of Object.values(REG)) if ((r.nation === n || (n === 'I' && KM.helmShadow(st, r.name))) && M.canRecruitIn(st, n, r.name)) {
          const rs = st.reserves[n];
          if (rs.r > 0) acts.push({ t: 'recruit', die: d.i, nation: n, region: r.name, kind: 'r' });
          if (rs.e > 0 && !KM.recruitBlocked(st, n, r.name, 'e')) acts.push({ t: 'recruit', die: d.i, nation: n, region: r.name, kind: 'e' });
          if (rs.l > 0 && !KM.recruitBlocked(st, n, r.name, 'l') && Object.entries(st.units[r.name] || {}).some(([un, q]) => side(un) === s && q.r + q.e > 0)) acts.push({ t: 'recruit', die: d.i, nation: n, region: r.name, kind: 'l' });
        }
      }
    }
    if (s === FP && st.toi?.on && st.toi.henneth && st.comp.Faramir && ['Ithilien del Norte', 'Ithilien del Sur'].includes(st.comp.Faramir.region) && st.fellowship.region === st.comp.Faramir.region && st.fellowship.corruption > 0 && !acts.some((x) => x.t === 'toiHenneth')) acts.push({ t: 'toiHenneth' });
    if (s === FP && st.toi?.on && st.toi.henneth && st.comp.Faramir && st.fellowship.region === st.comp.Faramir.region && ['Ithilien del Norte', 'Ithilien del Sur'].includes(st.fellowship.region) && st.fellowship.members.length > 0 && st.fellowship.members.every((m) => m === 'Merry' || m === 'Pippin') && !acts.some((x) => x.t === 'toiHennethJoin')) acts.push({ t: 'toiHennethJoin' });
    if (s === FP && st.toi?.on && asMuster && !d.sp) { // TToI: Faramir y Treebeard entran con un dado de Alistar
      if (!st.comp.Faramir && !st.fellowship.members.includes('Faramir') && !st.toi.dead?.Faramir && (M.atWar(st, 'G') || M.atWar(st, 'S'))) for (const r of ['Ithilien del Norte', 'Ithilien del Sur']) acts.push({ t: 'toiEnter', die: d.i, who: 'Faramir', region: r });
      if (!st.comp.Treebeard && !st.toi.dead?.Treebeard && (st.comp['Gandalf el Blanco'] || st.fellowship.members.includes('Gandalf el Blanco')) && Object.values(st.comp).some((c) => c.region === 'Fangorn')) acts.push({ t: 'toiEnter', die: d.i, who: 'Treebeard', region: 'Fangorn' }); }
    if (s === FP && st.lords) acts.push(...LD.lordsEntries(st, d));
    if (s === FP && W) { // Voluntad del Oeste: Gandalf el Blanco y Aragorn (Heredero de Isildur) — reglamento EN, rules/07
      const gone = (n) => !st.fellowship.members.includes(n);
      if (!st.comp['Gandalf el Blanco'] && !st.fellowship.members.includes('Gandalf el Blanco') && !st.whiteIn && gone('Gandalf el Gris') && (st.minionsEver || st.minions && Object.keys(st.minions).length)) {
        if (st.comp['Gandalf el Gris']) acts.push({ t: 'enterFP', die: d.i, who: 'Gandalf el Blanco', replace: 'Gandalf el Gris', region: st.comp['Gandalf el Gris'].region });
        else for (const r of ['Fangorn', ...Object.keys(REG).filter((x) => REG[x].nation === 'E' && REG[x].settlement && M.settlementOwner(st, x) === FP)]) acts.push({ t: 'enterFP', die: d.i, who: 'Gandalf el Blanco', region: r }); }
      if (st.comp['Trancos'] && !st.comp['Aragorn'] && ['Minas Tirith', 'Dol Amroth', 'Pelargir'].includes(st.comp['Trancos'].region) && M.settlementOwner(st, st.comp['Trancos'].region) === FP) acts.push({ t: 'enterFP', die: d.i, who: 'Aragorn', replace: 'Trancos', region: st.comp['Trancos'].region }); }
    if (s === SH && asMuster && st.lome?.on) { const L = st.lome, fr = st.fellowship.region;
      if (!st.minions?.jefe && !L.eliminated?.wkChief && !(L.wkSwapped && st.minions?.rey === undefined) && !(L.wkSwapped) && !(M.isStronghold(fr) && M.settlementOwner(st, fr) === FP)) acts.push({ t: 'minion', die: d.i, minion: 'jefe', region: st.minions?.rey || fr });
      if (st.minions?.jefe && !st.minions?.rey && !L.wkSwapped && !L.eliminated?.wkBlack && minionRegions(st, 'rey').length) acts.push({ t: 'minion', die: d.i, minion: 'rey', region: st.minions.jefe, swap: true }); // Capitán Negro sustituye al Jefe (solo una vez por partida)
      if (!st.minions?.bocaN && !st.minions?.boca && !L.eliminated?.bocaN && (st.vp.FP >= 1 || st.fellowship.mordorStep >= 0)) for (const r of Object.keys(REG)) if (M.isStronghold(r) && M.settlementOwner(st, r) === SH) acts.push({ t: 'minion', die: d.i, minion: 'bocaN', region: r }); }
    if (s === SH && asMuster) for (const [k, m] of Object.entries(MINIONS)) if (!m.lome && !m.kome && !st.minions?.[k] && !(k === 'rey' && st.lome?.on && (st.minions?.jefe || st.lome.wkSwapped)) && !(k === 'boca' && st.lome?.on && (st.minions?.bocaN || st.lome.eliminated?.bocaN))) for (const r of minionRegions(st, k)) acts.push({ t: 'minion', die: d.i, minion: k, region: r });
    if (s === SH && st.kome?.on && !d.sp && !d.tok && (d.ruler ? d.f !== 'eye' : (f === 'muster' || f === 'muster_army'))) for (const k of ['serp', 'mirk', 'ugl']) if (!st.minions?.[k]) for (const r of chiefRegions(st, k)) acts.push({ t: 'minion', die: d.i, minion: k, region: r });
    if (st.wome?.on) acts.push(...WA.factionActions(st, s, d));
    if (f === 'card') { for (const dk of ['strat', 'char']) if (st.cards[s][dk].length) acts.push({ t: 'drawCard', die: d.i, deck: dk }); }
    if (asEvent) { for (const dk of ['strat', 'char']) if (st.cards[s][dk].length) acts.push({ t: 'drawCard', die: d.i, deck: dk });
      for (const h of st.cards[s].hand) if (C.playable(st, s, h)) { acts.push({ t: 'playCard', die: d.i, card: h }); if (s === SH && altOn(st, SH, 'Under the Cover of Shadow') && C.EFFECTS[C.cardKey(s, h.d, h.i)]?.table) acts.push({ t: 'playCard', die: d.i, card: h, fd: true }); } }
    { const sy = (st.cards[s].hand || []).length && !asEvent ? (f === 'char' ? 'C' : f === 'army' ? 'A' : f === 'muster' ? 'M' : f === 'muster_army' ? 'AM' : null) : null;
      if (sy) for (const h of st.cards[s].hand) { const cs = C.cardSym(s, h.d, h.i); if (cs && sy.includes(cs) && (() => { const dd = st.dice[s][d.i]; const u = dd.used; dd.used = true; try { return C.playable(st, s, h); } finally { dd.used = u; } })()) acts.push({ t: 'playCard', die: d.i, card: h }); } }
    const far = s === FP && asChar && !!d.ruler && st.kome?.on && st.kome.sov.Thranduil.st === 'awake' && (st.comp.Thranduil || st.fellowship.members.includes('Thranduil'));
    if (s === FP && asChar) {
      const f0 = st.fellowship;
      if (f0.mordorStep < 0) for (const name of f0.members) { const lv = lvOf(st, name); for (const to of reach(f0.region, f0.progress + lv, st)) if (!TT.illNewsBlocks(st, to)) acts.push({ t: 'separate', die: d.i, name, to }); }
      const groups = {}; for (const [nm, c] of Object.entries(st.comp)) (groups[c.region] = groups[c.region] || []).push(nm);
      for (const [rg, names] of Object.entries(groups)) { const lv = Math.max(...names.map((n) => lvOf(st, n))); for (const to of reach(rg, lv, st)) if (to !== rg && !TT.illNewsBlocks(st, to)) acts.push({ t: 'cmove', die: d.i, from: rg, to }); }
      if (far) { // KoME Thranduil «Far-sighted»: mueve o separa Compañeros una región extra
        if (f0.mordorStep < 0) for (const name of f0.members) { const lv = lvOf(st, name) + 1; const base = new Set(reach(f0.region, f0.progress + lv - 1, st)); for (const to of reach(f0.region, f0.progress + lv, st)) if (!base.has(to) && !TT.illNewsBlocks(st, to)) acts.push({ t: 'separate', die: d.i, name, to, far: true }); }
        for (const [rg, names] of Object.entries(groups)) { const lv = Math.max(...names.map((n) => lvOf(st, n))); const base = new Set(reach(rg, lv, st)); for (const to of reach(rg, lv + 1, st)) if (to !== rg && !base.has(to) && !TT.illNewsBlocks(st, to)) acts.push({ t: 'cmove', die: d.i, from: rg, to, far: true }); }
      }
    }
    if (s === FP && asChar) {
      const f = st.fellowship;
      if (f.hidden) { if (f.mordorStep >= 0) acts.push({ t: 'fmove', die: d.i, to: null }); else for (const to of WM.adjN(st, f.region, 'fell')) acts.push({ t: 'fmove', die: d.i, to }); }
      if (f.hidden && far && f.mordorStep < 0) for (const to of WM.adjN(st, f.region, 'fell')) acts.push({ t: 'fmove', die: d.i, to, far: true });
      else acts.push({ t: 'fhide', die: d.i });
    }
    if (s === FP && st.toi?.on && f === 'event' && st.fellowship.guide === 'Faramir' && !st.fellowship.hidden && !d.sp && !acts.some((x) => x.t === 'fhide' && x.die === d.i)) acts.push({ t: 'fhide', die: d.i }); // Guía Faramir: los dados de Evento ocultan la Comunidad
    if (s === FP && !asChar && st.fellowship.guide === 'Trancos' && !st.fellowship.hidden && f !== 'eye' && !d.sp) acts.push({ t: 'fhide', die: d.i }); // Guía Trancos: cualquier resultado de dado oculta la Comunidad revelada
    if (s === SH && asChar) acts.push(...nmActions(st, d.i));
  }
  if (s === SH && st.dice[SH].some((d) => d.tok && !d.used)) { const ti = {}; st.dice[SH].forEach((d, i) => { if (d.tok && !d.used) ti[i] = d.tok; }); const keep = acts.filter((x) => x.die === undefined || !(x.die in ti) || LE.tokAllow(ti[x.die], x, st)); acts.length = 0; acts.push(...keep); }
  if (st.imm && st.imm.side === s && !st.battle) { const ix = st.imm.idx; const only = acts.filter((x) => x.die === ix); return st.second?.side === s ? [...only.filter((x) => x.t === 'move' && x.die === st.second.die && !st.second.moved.includes(x.from)), { t: 'endMove', die: st.second.die }] : [...only, { t: 'skipImm' }]; }
  
  if (s === FP && SG.on(st) && !st.lome?.on && st.sg.ftok > 0 && st.sg.afterChar && st.fellowship.mordorStep < 0 && !st.rec) { const f0 = st.fellowship; for (const name of f0.members) { const lv = lvOf(st, name); for (const to of reach(f0.region, f0.progress + lv, st)) acts.push({ t: 'ftokSep', name, to }); } if (acts.some((x) => x.t === 'ftokSep')) acts.push({ t: 'ftokPass' }); }
  if (s === SH && GL.on(st) && !st.battle) { for (const d of mine.filter((x) => x.f === 'char' && !x.sp)) if (GL.canPlace(st)) acts.push({ t: 'gPlace', die: d.i });
    if (st.gol.pos && st.gol.wand) { for (const to of GL.reach(st)) acts.push({ t: 'gWander', to }); acts.push({ t: 'gWanderPass' }); }
    for (const d of mine.filter((x) => x.gol && x.f === 'eye')) { acts.push({ t: 'gEye', die: d.i, mode: 'hunt' }); if (st.fellowship.hidden) acts.push({ t: 'gEye', die: d.i, mode: 'reveal' }); } }
  if (s === SH && SG.on(st) && !st.cat) { const rs = SG.catapultTargets(st); if (rs.length) for (const d of mine.filter((x) => !x.sp && ['army', 'muster', 'muster_army', 'char', 'event', 'will'].includes(x.f))) for (const r of rs) acts.push({ t: 'catapult', die: d.i, region: r }); }
  if (st.cat?.side === s) return SG.canRepeat(st, st.cat.region) ? [{ t: 'catapult2', region: st.cat.region }, { t: 'endCat' }] : [{ t: 'endCat' }];
  if (s === FP) acts.push(...LE.forceActs(st, mine));
  acts.push(...C.tableForceActs(st, s, mine));
  if (st.wome?.on) acts.push(...WA.forceActs(st, s, mine));
  if (st.nm?.side === s) return [...acts.filter((x) => (x.t === 'nazgul' || x.t === 'mmove') && x.die === st.nm.die && (x.t === 'nazgul' || !st.nm.done.includes(x.key))), { t: 'endNM', die: st.nm.die }];
  if (st.rec?.side === s) return [...acts.filter((x) => (x.t === 'engine' ? true : x.t === 'recruit' && x.kind !== 'e' && (!st.rec.eng || x.kind === 'r') && !st.rec.regions.includes(x.region)) && x.die === st.rec.die), { t: 'endRec', die: st.rec.die }];
  if (st.second?.side === s) return [...acts.filter((x) => x.t === 'move' && x.die === st.second.die && !st.second.moved.includes(x.from)), { t: 'endMove', die: st.second.die }];
  if (st.kome?.on) acts.push(...komeActs(st, s, mine));
  return acts;
}

// Fuerza que se mueve/ataca desde una región: todo el ejército o la parte elegida (a.part = {nación:{r,e}}, a.lead = {líder:n}, a.naz = n)
function mkMv(st, from, s, a, war) { const mv = { units: {}, leaders: {}, nazgul: 0 };
  for (const [n, u] of Object.entries(st.units[from] || {})) if (side(n) === s && (!war || M.atWar(st, n))) { const p = a.part?.[n]; const x = p ? { r: Math.min(u.r, p.r || 0), e: Math.min(u.e, p.e || 0) } : { r: u.r, e: u.e }; if (x.r + x.e > 0) mv.units[n] = x; }
  for (const [n, c] of Object.entries(st.leaders[from] || {})) if (side(n) === s && (!war || M.atWar(st, n))) { const k = a.lead ? Math.min(c, a.lead[n] || 0) : c; if (k > 0) mv.leaders[n] = k; }
  if (s === SH && st.nazgul[from]) mv.nazgul = a.naz !== undefined ? Math.min(a.naz, st.nazgul[from]) : st.nazgul[from];
  return mv; }
const gandalfRegion = (st) => { const c = Object.entries(st.comp || {}).find(([n]) => n.startsWith('Gandalf')); if (c) return c[1].region; if (st.fellowship.members.some((m) => m.startsWith('Gandalf')) && !st.fellowship.hidden) return st.fellowship.region; return null; };
// Retaguardia en la Salida: las unidades/líderes no elegidos no combaten (ni son baja) y se reincorporan al terminar
function takeRear(st, r, s, a) { const rear = { r, s, units: {}, leaders: {}, naz: 0 }; const U = st.units[r] || {};
  for (const [n, u] of Object.entries(U)) if (side(n) === s) { const p = a.part?.[n] || { r: 0, e: 0 }; const rr = { r: u.r - Math.min(u.r, p.r || 0), e: u.e - Math.min(u.e, p.e || 0) }; if (rr.r + rr.e > 0) { rear.units[n] = rr; u.r -= rr.r; u.e -= rr.e; if (u.r + u.e === 0) delete U[n]; } }
  const Ld = st.leaders[r] || {}; for (const [n, c] of Object.entries(Ld)) if (side(n) === s) { const k = c - Math.min(c, a.lead?.[n] || 0); if (k > 0) { rear.leaders[n] = k; Ld[n] -= k; if (Ld[n] <= 0) delete Ld[n]; } }
  if (s === SH && st.nazgul[r]) { const k = st.nazgul[r] - Math.min(st.nazgul[r], a.naz ?? st.nazgul[r]); if (k > 0) { rear.naz = k; st.nazgul[r] -= k; if (st.nazgul[r] <= 0) delete st.nazgul[r]; } }
  if (Object.keys(rear.units).length || Object.keys(rear.leaders).length || rear.naz) st.rear = rear; }
function putRear(st) { const R = st.rear; if (!R) return; st.rear = null; const r = R.r; const U = (st.units[r] ||= {});
  for (const [n, x] of Object.entries(R.units)) { const u = (U[n] ||= { r: 0, e: 0 }); u.r += x.r; u.e += x.e; }
  const Ld = (st.leaders[r] ||= {}); for (const [n, c] of Object.entries(R.leaders)) Ld[n] = (Ld[n] || 0) + c; if (R.naz) st.nazgul[r] = (st.nazgul[r] || 0) + R.naz; }
function K0(st, who) { st.kome.log = (st.kome.log || []); st.kome.log.push('awake:' + who); }
function K1(st, who) { st.kome.log = (st.kome.log || []); st.kome.log.push('corrupt:' + who); }
function apply0(st, a) {
  const s = a.side ? a.side : a.t === 'battleChoice' ? st.battle.actor : a.t === 'huntChoice' ? (st.huntPending?.actor || FP) : st.toAct; 
  const useDie = (i) => { const dd = st.dice[s][i]; dd.used = true; if (dd.tok) RV.tokUsed(st, dd); }; const wasHid = st.fellowship.hidden;
  if (a.die !== undefined && s === SH && st.dice[s][a.die]?.f === 'muster' && !st.dice[s][a.die].sp && ['move', 'attack', 'siege', 'sally'].includes(a.t)) { if (st.minions?.boca && st.msgrTurn !== st.turn) st.msgrTurn = st.turn; else st.gsTurn = st.turn; }
  switch (a.t) {
    case 'endCommunity': endCommunity(st); return;
    case 'declare': { const r = st.fellowship.region; const from0 = st.fellowship.known; F.declareFellowship(st, r); TT.afterDeclare(st, from0, r); ev(st, FP, `Declara la Comunidad en ${r}`, { region: r, kind: 'declare' }); const rg = REG[r]; if (rg.nation && NATIONS[rg.nation] && side(rg.nation) === FP && ['C', 'B'].includes(rg.settlement)) { if (st.toi?.on) st.toi.rohanOk = ['Edoras', 'Abismo de Helm'].includes(r); M.politicalAdvance(st, rg.nation, 0, true); if (st.toi?.on) st.toi.rohanOk = false; if (['C', 'B'].includes(rg.settlement) && M.settlementOwner(st, r) === FP) st.fellowship.corruption = Math.max(0, st.fellowship.corruption - 1); } return; }
    case 'enterMordor': { const f = st.fellowship; f.known = f.region; f.progress = 0; f.mordorStep = 0; { const h = st.hunt; const eyes = h.used.filter((t) => t.v === 'eye'); h.pool = [...h.pool, ...eyes, ...h.special.map((nm) => ({ ...F.SPECIAL[nm], name: nm }))]; h.used = []; h.special = []; } ev(st, FP, 'La Comunidad entra en Mordor', { kind: 'mordor' }); return; }
    case 'assign': assignHunt(st, a.n); if (st.lome?.choose?.length) st.loreDefer = true; else LE.afterRoll(st); return;
    case 'pick': LE.pickDone(st, a.v); return;
    case 'gatesUse': LE.gatesUse(st); return;
    case 'tblForce': useDie(a.die); C.tableForce(st, s, a); break;
    case 'forceDiscard': useDie(a.die); LE.forceApply(st, a); break;
    case 'wForce': useDie(a.die); WA.forceApply(st, s, a); break;
    case 'skipImm': { st.dice[st.imm.side][st.imm.idx].used = true; delete st.imm; break; }
    case 'kAwaken': useDie(a.die); KM.awaken(st, a.who); st.comp[a.who] = { region: a.to }; K0(st, a.who); break;
    case 'kCorrupt': { st.huntBox.SH--; st.dice.SH.push({ f: 'eye', used: true, ruler: false, kcor: true }); const r = KM.beginCorruption(st, a.who); if (!r.king && r.drawn.length) { st.kome.pending = { who: a.who, drawn: r.drawn }; if (r.drawn.length === 1) apply0(st, { t: 'kPick', i: 0 }); } else if (!r.king) st.kome.attempted[a.who] = true; break; }
    case 'toiEnter': { useDie(a.die); st.comp[a.who] = { region: a.region }; ev(st, FP, `${a.who} entra en juego en ${a.region}`, { kind: 'toi' }); if (a.who === 'Faramir') st.toi.henneth = true; break; }
    case 'toiHenneth': { st.toi.henneth = false; st.fellowship.corruption = Math.max(0, st.fellowship.corruption - 1); ev(st, FP, 'Henneth Annûn: la Comunidad cura 1 de Corrupción', { kind: 'toi' }); break; }
    case 'toiHennethJoin': { st.toi.henneth = false; delete st.comp.Faramir; const f = st.fellowship; f.members.push('Faramir'); if ((CH.companions.Faramir.level) >= (CH.companions[f.guide]?.level ?? 0)) f.guide = 'Faramir'; ev(st, FP, 'Henneth Annûn: Faramir se une a la Comunidad', { kind: 'toi' }); break; }
    case 'toiGrima': { st.toi.grima.loc = a.loc; st.toi.grimaChoose = false; ev(st, SH, `Gríma susurra desde ${a.loc}`, { kind: 'toi' }); st.toAct = st.kome?.discarding || FP; return; }
    case 'kPick': { const P = st.kome.pending; st.kome.pending = null; KM.finishCorruption(st, P.who, P.drawn, a.i); if (st.kome.sov[P.who].st === 'corrupt') K1(st, P.who); st.toAct = SH; break; }
    case 'kElven': { useDie(a.die); const u = st.units['Reino del Bosque'].E; u.r--; u.e++; st.reserves.E.e--; st.reserves.E.r++; ev(st, FP, 'Thranduil: Rey Elfo, un Regular élfico pasa a Élite', { region: 'Reino del Bosque', kind: 'recruit' }); break; }
    case 'kPower': { useDie(a.die); const K = st.kome; if (a.token) { K.tokens[a.who] = false; K.tokenTurn = st.turn; } K.power = { who: a.who, i: 0, used: [], n: 0 }; break; }
    case 'kRec': { const P = st.kome.power, S = POWER[P.who]; M.recruit(st, S.nation, a.region, a.kind); ev(st, s, `Recluta en ${a.region}`, { region: a.region, kind: 'recruit' }); P.used.push(a.region); P.i++; if (P.i >= S.steps.length) st.kome.power = null; break; }
    case 'kPowerEnd': st.kome.power = null; break;
    case 'kDraw': st.kome.extraDraw = false; if (a.deck) C.drawFrom ? C.drawFrom(st, FP, a.deck) : null; break;
    case 'kRemoveTile': st.kome.offers.shift(); KM.removeCorruptionTile(st, a.who); break;
    case 'kKeepTiles': st.kome.offers.shift(); break;
    case 'kRemoveCorrupted': useDie(a.die); KM.removeCorrupted(st, a.who); break;
    case 'kdiscard': { const K = st.kome; st.dice[s][a.die].used = true;
      if (s === SH) { for (const d of st.dice.SH) if (d.ruler && !d.used && d.f === 'eye') { d.used = true; st.huntBox.SH++; } K.discarding = K.fpDie ? FP : null; } else K.discarding = null;
      st.toAct = K.discarding || FP; break; }
    case 'pass': st.passed[s] = true; break;
    case 'discard': useDie(a.die); break;
    case 'chooseSpecial': { LM.chooseSpecial(st, a.v); if (!st.lome.choose.length && st.loreDefer) { st.loreDefer = false; LE.afterRoll(st); } if (st.lome.choose.length) { st.toAct = st.lome.choose[0].side; return; } st.toAct = FP; return; }
    case 'vilya': { const d = st.dice.FP[a.die]; d.used = false; if (st.lastUsed.box) st.huntBox.FP = Math.max(0, st.huntBox.FP - 1); st.lome.rings.vilya = 'SH'; st.rings.FP--; st.rings.SH++; st.lastUsed = null; ev(st, FP, 'Usa el Anillo Vilya: conserva el dado', { kind: 'ring' }); return; }
    case 'narya': { useDie(a.die); st.lome.rings.narya = 'SH'; st.rings.FP--; st.rings.SH++; M.politicalAdvance(st, a.nation, 9, true); ev(st, FP, `Usa el Anillo Narya: ${NATIONS[a.nation][0]} pasa a En Guerra`, { kind: 'ring' }); break; }
    case 'endMove': { useDie(a.die); st.second = null; break; }
    case 'move': { const army = ['army', 'muster_army', 'will'].includes(st.dice[s][a.die].f);
      if (st.second?.die === a.die) { useDie(a.die); st.second = null; } else if (army && !a.single) { st.second = { side: s, die: a.die, moved: [a.to] }; } else useDie(a.die);
      if (st.second && st.second.die === a.die && !st.second.moved.includes(a.to)) st.second.moved.push(a.to);
      const from = a.from, to = a.to; if (s === SH && st.lome?.on && st.dice.SH[a.die]?.f === 'balrog' && st.lome.pos?.balrog === from) st.lome.pos.balrog = to; // el Balrog se mueve con su ejército
      const mv = mkMv(st, from, s, a, false);
      M.moveForces(st, from, to, mv); M.captureIfEnemy(st, to, s); M.enforceStacking(st, to, s);
      ev(st, s, `Mueve ${from} → ${to}`, { from, to, kind: 'move' }); break; }
    case 'attack': { useDie(a.die);
      const from = a.from, to = a.to; if (s === SH && st.lome?.on && st.dice.SH[a.die]?.f === 'balrog' && st.lome.pos?.balrog === from) st.lome.pos.balrog = to; // el Balrog ataca con su ejército (Llama de Udûn / liderazgo cuentan en la batalla)
      const mv = mkMv(st, from, s, a, true);
      // el atacante combate desde su región: se coloca temporalmente en 'to' como atacante virtual
      stashGarrison(st, to, s); M.moveForces(st, from, to, mv); st.pendingFrom = from; battleStart(st, to, s, s);
      if (st.battle) return; // pausa: decisión del humano
      finalizeBattle(st, from, s); break; }
    case 'fmv': case 'fmvEnd': WA.fmvApply(st, a); break;
    case 'forgoil': { const plain = st.forgoil?.plain; st.forgoil = null; if (!plain) WA.forgoilBegin(st, a.from, a.to); const mv = mkMv(st, a.from, SH, {}, true); M.moveForces(st, a.from, a.to, mv); st.pendingFrom = a.from; ev(st, SH, `Muerte a los Forgoil: ataque ${a.from} → ${a.to}`, { auto: false }); battleStart(st, a.to, SH, SH); if (st.battle) return; finalizeBattle(st, a.from, SH); break; }
    case 'battleChoice': { battleApplyChoice(st, a.v); if (st.battle) return; finalizeBattle(st, null, s); break; }
    case '_unused_attack': { const from = '', to = ''; const logB = [];
      const sum = logB.filter((x) => x.attHits !== undefined).map((x) => `${x.attHits}–${x.defHits}` + (x.cards?.length ? ' [' + x.cards.map((c) => c.name).join(', ') + ']' : '')).join(' / ');
      ev(st, s, `Ataca ${from} → ${to} · impactos ${sum}${logB.some((x) => x.ended === 'siege') ? ' · el defensor se retira al asedio' : ''}`, { from, to, kind: 'attack', log: logB }); break; }
    case 'ring': { const d = st.dice[s][a.die]; st.rings[s]--; st.ringUsed[s] = true; if (s === FP) st.rings.SH++; if (st.lome?.rings) { const rg = a.ring || Object.keys(st.lome.rings).find((k) => st.lome.rings[k] === s); if (rg) st.lome.rings[rg] = s === FP ? SH : 'out'; } if (a.to === 'eye') { d.used = true; st.huntBox.SH++; } else d.f = a.to; ev(st, s, 'Usa un Anillo Élfico', { kind: 'ring' }); return; }
    case 'siege': { useDie(a.die); st.pendingFrom = null; battleStart(st, a.region, s, s, { siege: true }); if (st.battle) return; finalizeBattle(st, null, s); break; }
    case 'sally': { useDie(a.die); st.pendingFrom = null; if (a.part) takeRear(st, a.region, s, a); battleStart(st, a.region, s, s, { sally: true }); if (st.battle) return; finalizeBattle(st, null, s); break; }
    case 'separate': case 'ftokSep': { if (a.t === 'separate') useDie(a.die); else { st.sg.ftok--; st.sg.ptok++; st.sg.afterChar = false; } const f = st.fellowship; f.members = f.members.filter((x) => x !== a.name); st.comp[a.name] = { region: a.to }; if (f.guide === a.name) f.guide = F.bestGuideCandidates(st)[0];
      activateByCompanion(st, a.name, a.to); ev(st, FP, `${a.name} abandona la Comunidad → ${a.to}`, { region: a.to, kind: 'sep' }); break; }
    case 'cmove': { useDie(a.die); for (const [nm, c] of Object.entries(st.comp)) if (c.region === a.from) { c.region = a.to; activateByCompanion(st, nm, a.to); } ev(st, FP, `Compañeros ${a.from} → ${a.to}`, { from: a.from, to: a.to, kind: 'move' }); break; }
    case 'recruit': { const first = !st.rec || st.rec.die !== a.die; M.recruit(st, a.nation, a.region, a.kind); ev(st, s, `Recluta en ${a.region}`, { region: a.region, kind: 'recruit' });
      // Reglamento (dado Alistar): 1 Élite, o 2 piezas (Regulares y/o Caudillos) en 2 asentamientos distintos
      if (a.kind === 'e' || !first) { useDie(a.die); st.rec = null; } else { st.rec = { side: s, die: a.die, regions: [a.region], n: 1 }; if (!legalActions(st, s).some((x) => x.t === 'recruit' || x.t === 'engine')) { useDie(a.die); st.rec = null; } }
      break; }
    case 'engine': { const first = !st.rec || st.rec.die !== a.die; SG.place(st, a.region, a.kind, a.from); ev(st, s, `Coloca ${a.kind === 'T' ? 'una Torre' : 'una Catapulta'} de asedio en ${a.region}${a.from ? ` (retirada de ${a.from})` : ''}`, { region: a.region, kind: 'engine' });
      if (!first) { useDie(a.die); st.rec = null; } else { st.rec = { side: s, die: a.die, regions: [], n: 1, eng: true }; if (!legalActions(st, s).some((x) => x.t === 'recruit' || x.t === 'engine')) { useDie(a.die); st.rec = null; } } break; }
    case 'catapult': case 'catapult2': { if (a.t === 'catapult') useDie(a.die); const r = a.region; const ns = Object.keys(st.units[r] || {}).filter((n) => side(n) === FP);
      for (const n of ns) { M.politicalAdvance(st, n, 1, true); } M.threatsOff(st);
      const res = SG.catapultAttack(st, r, applyHits); ev(st, SH, `Ataque de Catapulta en ${r}: ${res.dice.join(' ')} → ${res.hits} impacto(s)`, { region: r, kind: 'catapult', dice: res.dice, hits: res.hits });
      if (M.sideUnits(st, r, FP) === 0) { const l = st.leaders[r] || {}; for (const k of Object.keys(l)) if (side(k) === FP) delete l[k]; for (const [nm, c] of Object.entries(st.comp || {})) if (c.region === r) RV.kill(st, nm, r); cleanupSieges(st); M.captureIfEnemy(st, r, SH); st.cat = null; }
      else st.cat = { side: SH, region: r }; if (st.cat && !SG.canRepeat(st, r)) st.cat = null; break; }
    case 'gPlace': { useDie(a.die); const f = GL.place(st); ev(st, SH, `Gollum se coloca en ${st.gol.pos}${f ? ' y obtiene un dado de Acción (Buscando el Anillo)' : ''}`, { region: st.gol.pos, kind: 'gollum' }); break; }
    case 'gWander': { const f = GL.move(st, a.to); st.gol.wand = false; ev(st, SH, `Gollum vaga hasta ${a.to}${f ? ' y obtiene un dado de Acción' : ''}`, { region: a.to, kind: 'gollum' }); break; }
    case 'gWanderPass': { st.gol.wand = false; break; }
    case 'gEye': { useDie(a.die); if (a.mode === 'hunt') { st.huntBox.SH = Math.min(5, st.huntBox.SH + 2); ev(st, SH, 'Ojo de Gollum: 2 puntos de Caza', { kind: 'hunt' }); } else { const f = st.fellowship; f.hidden = false; f.known = f.region; ev(st, SH, 'Ojo de Gollum: la Comunidad queda revelada', { kind: 'hunt' }); } break; }
    case 'ftokPass': { st.sg.afterChar = false; break; }
    case 'endCat': { st.cat = null; break; }
    case 'endRec': { useDie(a.die); st.rec = null; break; }
    case 'minion': { useDie(a.die); const m = MINIONS[a.minion]; st.minions = st.minions || {};
      if (a.swap) { delete st.minions.jefe; const ld = st.leaders[a.region]; if (ld?.S) { ld.S -= MINIONS.jefe.lead; if (ld.S <= 0) delete ld.S; } st.diceCount.SH -= 1; st.lome.inPlay.wkChief = false; }
      if (st.lome?.on && (a.swap || a.minion === 'jefe' && st.minions.rey)) st.lome.wkSwapped = true; st.minions[a.minion] = a.region; st.minionsEver = true;
      st.leaders[a.region] = st.leaders[a.region] || {}; st.leaders[a.region][m.nation] = (st.leaders[a.region][m.nation] || 0) + m.lead;
      if (st.lome?.on) { const K = { rey: 'wkBlack', jefe: 'wkChief', bocaN: 'bocaN', boca: 'boca' }[a.minion]; if (K) LM.setInPlay(st, K, true); }
      if (a.minion === 'rey' && !a.swap) for (const n of FPN) if (!M.atWar(st, n)) st.pol[n].active = true; // «Activar todas las Naciones PL»
      if (a.minion === 'jefe' && st.minions.rey) { delete st.minions.rey; st.lome.inPlay.wkBlack = false; st.lome.eliminated = st.lome.eliminated || {}; st.leaders[a.region][m.nation] -= MINIONS.rey.lead; st.diceCount.SH -= 1; } // reemplaza al Capitán Negro
      if (a.minion === 'saruman' && st.toi?.on) for (const r of Object.keys(REG)) if (REG[r].nation === 'I' && REG[r].settlement && M.canRecruitIn(st, 'I', r)) M.recruit(st, 'I', r, 'r'); // TToI: al entrar, un Regular de Isengard en cada Asentamiento de Isengard
      if (m.kome) st.kome.chief[CHIEF_KEY[a.minion]] = a.region; st.diceCount.SH += m.dice; // cada Sirviente añade un dado de Acción de la Sombra
      if (a.minion === 'boca') { // "El trato del Señor Oscuro": roba 5 de sus mazos de Evento, los PL eligen pila (la de menos cartas pasa a la mano)
        const pile = []; for (let i = 0; i < 5; i++) { const dk = st.cards.SH.strat.length ? 'strat' : 'char'; if (!st.cards.SH[dk].length) break; pile.push({ d: dk, i: st.cards.SH[dk].pop() }); }
        for (const c of pile.slice(0, 2)) st.cards.SH.hand.push(c); for (const c of pile.slice(2)) st.cards.SH.discard.push(c); C.trimHand(st, SH); }
      ev(st, s, `${m.name} entra en juego en ${a.region}`, { region: a.region, kind: 'recruit' }); break; }
    case 'lordEnter': { useDie(a.die); LD.lordsApply(st, a); activateByCompanion(st, a.who, a.region); ev(st, FP, `${a.who} entra en juego en ${a.region}`, { region: a.region, kind: 'sep' }); break; }
    case 'enterFP': { useDie(a.die); if (a.replace) delete st.comp[a.replace]; st.comp[a.who] = { region: a.region }; st.diceCount.FP += 1; if (SG.on(st) && !st.lome?.on && !st.kome?.on) st.sg.ftok++; if (a.who === 'Gandalf el Blanco') { st.whiteIn = true; LM.setInPlay(st, 'gandalfWhite', true); } activateByCompanion(st, a.who, a.region);
      ev(st, FP, `${a.who} entra en juego en ${a.region}`, { region: a.region, kind: 'sep' }); break; }
    case 'compAdv': { useDie(a.die); M.politicalAdvance(st, a.nation, 1, true); if (side(a.nation) === FP) M.threatsOff(st); ev(st, FP, `${a.who} hace avanzar a ${NATIONS[a.nation][0]} un paso en la pista política`, { kind: 'pol' }); break; }
    case 'pol': { useDie(a.die); M.politicalAdvance(st, a.nation, 1, false); if (s === FP && st.wome?.on && String(st.dice[s][a.die]?.f0 || st.dice[s][a.die]?.f || '').startsWith('muster')) WA.stoneAdvance(st); ev(st, s, `Avanza ${NATIONS[a.nation][0]}`, { kind: 'pol' }); break; }
    case 'drawCard': { useDie(a.die); C.drawFrom(st, s, a.deck || 'strat'); C.trimHand(st, s); ev(st, s, 'Roba una carta', { kind: 'card' }); break; }
    case 'flipFD': { const key = C.flipFacedown(st, s, a.idx); ev(st, s, `Gira una carta persistente boca abajo: ${C.CARD_TEXT[key]?.title || key}`, { kind: 'card' }); break; }
    case 'playCard': if (a.fd) { useDie(a.die); C.playFacedown(st, s, a.card); ev(st, s, 'Juega una carta persistente boca abajo', { kind: 'card', secret: true }); break; } { if (!a.noDie) useDie(a.die); if (a.choice === undefined) { const os = C.cardOpts(st, s, a.card); if (os.length > 1) { LE.startPick(st, s, `${C.CARD_TEXT[C.cardKey(s, a.card.d, a.card.i)]?.title}: elige`, os, 'cardChoice', { side: s, a }); break; } if (os.length === 1) a = { ...a, choice: os[0].id }; } const k = C.playCard(st, s, a.card, a.choice); const pal = s === SH && st.dice.SH[a.die]?.f === 'event' && C.tableHas(st, SH, 'char', 4); if (pal) C.drawFrom(st, SH, st.cards.SH.char.length ? 'char' : 'strat');
      if (s === FP && st.fellowship.guide === 'Gandalf el Gris' && st.dice.FP[a.die]?.f === 'event' && st.cards.FP[a.card.d]?.length) { C.drawFrom(st, FP, a.card.d); C.trimHand(st, FP); ev(st, FP, 'Gandalf Guía: roba una carta del mismo tipo', { kind: 'card' }); } // Guía: Gandalf el Gris
      else if (s === SH && st.lome?.on && st.lome.inPlay.wkChief && st.minions?.jefe === st.fellowship.region && a.card.d === 'char' && st.cards.SH.char.length) { C.drawFrom(st, SH, 'char'); ev(st, SH, 'Lanza del Terror: el Jefe de los Espectros está con la Comunidad: roba otra carta de Evento de personaje', { kind: 'card' }); } ev(st, s, `Juega: ${C.CARD_TEXT[k]?.title || k}`, { kind: 'card', card: k }); if (st.cardBattle) { st.cardBattle = false; if (st.battle) return; finalizeBattle(st, null, s); } break; }
    case 'huntChoice': { F.resolveHuntChoice(st, a.v); break; }
    case 'fmove': { if (st.fellowship.mordorStep >= 0) st.mordorActed = true; useDie(a.die); if (a.far) st.kome.farHunt = true; const o = F.moveFellowship(st, { to: a.to, interactive: true }); if (st.kome) st.kome.farHunt = false; if (!C.tableHas(st, FP, 'strat', 11) && !(st.riv?.on && st.riv.strider === 'dunadan' && st.fellowship.guide === 'Trancos' && st.fellowship.progress >= 1 && st.riv.dunTurn !== st.turn && (st.riv.dunTurn = st.turn))) st.huntBox.FP++; ev(st, FP, 'Mueve la Comunidad (oculta)', { kind: 'fellowship', hidden: true }); if (o?.tile) ev(st, SH, 'Búsqueda: loseta robada', { kind: 'hunt', secret: true }); break; }
    case 'fhide': { if (st.fellowship.mordorStep >= 0) st.mordorActed = true; useDie(a.die); st.fellowship.hidden = true; ev(st, FP, 'Oculta la Comunidad'); break; }
    case 'balrogUse': { useDie(a.die); const L = st.lome; if (a.what === 'activate') { L.balrogActive = true; ev(st, SH, 'El Balrog se activa (nivel 2, puede salir de Moria)', { kind: 'card' }); } else { L.pos = L.pos || {}; L.pos.balrog = a.to; ev(st, SH, `El Balrog se mueve a ${a.to}`, { kind: 'move', to: a.to }); } break; }
    case 'balrogOff': { useDie(a.die); const L = st.lome; L.balrogActive = false; if ((L.pos.balrog || 'Moria') !== 'Moria') { L.inPlay.balrog = false; L.eliminated = L.eliminated || {}; L.eliminated.balrog = true; ev(st, FP, 'El Balrog se vuelve inactivo fuera de Moria: eliminado'); } else ev(st, FP, 'El Balrog vuelve a ser inactivo (nivel 0)'); break; }
    case 'corsairNew': { useDie(a.die); WM.placeFig(st, 'corsairs', a.region, 1); st.events.push({ turn: st.turn, side: SH, text: `Corsairs of Umbar: nuevo barco Corsario en ${a.region}`, to: a.region, kind: 'place' }); break; }
    case 'celeDiscard': { useDie(a.die); C.tableDiscard(st, a.side, a.d, a.i); st.events.push({ turn: st.turn, side: FP, text: `Celeborn: se descarta la carta persistente «${C.CARD_TEXT[C.cardKey(a.side, a.d, a.i)]?.title || ''}»` }); break; }
    case 'wsPeek': { const h = st.hunt; if (!h.pool.length) { h.pool = h.used.map((t) => ({ ...t })); h.used = []; } const k = Math.floor(F.rand(st) * h.pool.length); const t = h.pool.splice(k, 1)[0]; (h.top = h.top || []).unshift(t); st.peek = t.name || 'loseta'; st.events.push({ turn: st.turn, side: FP, text: `Báculo de Mago: la carta superior de Caza es «${t.name || 'loseta'}»`, secret: true }); break; }
    case 'toiWolves': { useDie(a.die); const u = st.units[a.region].I; u.r--; u.e++; st.reserves.I.r++; st.reserves.I.e--; ev(st, SH, `Grandes Lobos: un Regular de Isengard pasa a Élite en ${a.region}`, { region: a.region, kind: 'recruit' }); break; }
    case 'sarVoice': { useDie(a.die); WA.neighVoice(st); if (a.kind === 'rec') for (const r of a.regions) M.recruit(st, 'I', r, 'r'); else { st.units.Orthanc.I.r -= 2; st.reserves.I.r += 2; M.recruit(st, 'I', 'Orthanc', 'e'); M.recruit(st, 'I', 'Orthanc', 'e'); } ev(st, SH, a.kind === 'rec' ? 'La Voz de Saruman: 1 unidad regular de Isengard en cada asentamiento' : 'La Voz de Saruman: 2 regulares de Isengard en Orthanc pasan a Élite', { region: 'Orthanc', kind: 'recruit' }); break; }
    case 'gothRecruit': { useDie(a.die); if (a.kind === 'r') M.recruit(st, 'S', a.region, 'r'); else { st.units[a.region].S.r--; st.reserves.S.r++; M.recruit(st, 'S', a.region, 'e'); } ev(st, SH, a.kind === 'r' ? `Gothmog: recluta una unidad regular de Sauron en ${a.region}` : `Gothmog: una unidad regular de Sauron pasa a Élite en ${a.region}`, { region: a.region, kind: 'recruit' }); break; }
    case 'lEnter': { useDie(a.die); LM.setInPlay(st, a.who, true); st.lome.pos = st.lome.pos || {}; st.lome.pos[a.who] = a.who === 'balrog' ? 'Moria' : a.who === 'gothmog' ? 'Minas Morgul' : null; if (a.who === 'balrog') { if (a.rec) M.recruit(st, 'S', 'Moria', a.rec); st.lome.balrogActive = false; M.politicalAdvance(st, 'E', 1); M.politicalAdvance(st, 'D', 1); } ev(st, FP, a.who === 'gothmog' ? 'Entra en juego Gothmog en Minas Morgul' : a.who === 'balrog' ? 'Entra en juego el Balrog en Moria: Elfos y Enanos avanzan 1 paso' : a.who === 'elrond' ? 'Entra en juego Lord Elrond, Guardián de Vilya (Rivendel)' : 'Entra en juego la Dama Galadriel, Guardiana de Nenya (Lórien)', { kind: 'card' }); break; }
    case 'wTok': case 'wBlack': case 'wEnter': case 'wRecruit': case 'wDraw': case 'wPlay': { useDie(a.die); WA.applyW(st, s, a); ev(st, s, a.t === 'wPlay' ? 'Juega carta de facción' : a.t === 'wDraw' ? 'Roba carta de facción' : (a.t === 'wEnter' ? 'Entra en juego una facción: ' : 'Recluta: ') + (a.kind ? WA.KNAME[a.kind] : ''), { kind: 'card' }); break; }
    case 'nazgul': case 'mmove': { if (st.nm?.die !== a.die) { useDie(a.die); st.nm = { side: s, die: a.die, done: [], arrived: {} }; } st.nm.done.push(a.key);
      if (a.t === 'nazgul') { const k = a.n || st.nazgul[a.from]; M.moveForces(st, a.from, a.to, { nazgul: k }); st.nm.arrived[a.to] = (st.nm.arrived[a.to] || 0) + k; ev(st, SH, `Nazgûl → ${a.to}`, { from: a.from, to: a.to, kind: 'move' }); }
      else { const k = a.minion, mn = MINIONS[k]; if (k === 'gothmog') st.lome.pos.gothmog = a.to; else { st.minions[k] = a.to; const n = mn.nation, ld = mn.lead; const fl = st.leaders[a.from]; if (fl?.[n]) { fl[n] = Math.max(0, fl[n] - ld); if (!fl[n]) delete fl[n]; } st.leaders[a.to] = st.leaders[a.to] || {}; st.leaders[a.to][n] = (st.leaders[a.to][n] || 0) + ld; }
        ev(st, SH, `${k === 'gothmog' ? 'Gothmog' : mn.name} → ${a.to}`, { from: a.from, to: a.to, kind: 'move' }); }
      if (!nmActions(st, a.die).some((x) => x.t === 'nazgul' || !st.nm.done.includes(x.key))) st.nm = null; break; }
    case 'endNM': { st.nm = null; break; }
  }
  if (st.lome?.on) for (const [key, r] of [['elrond', 'Rivendel'], ['galadriel', 'Lórien']]) if (st.lome.inPlay[key] && M.settlementOwner(st, r) !== FP) { st.lome.inPlay[key] = false; (st.lome.eliminated = st.lome.eliminated || {})[key] = true; ev(st, FP, (key === 'elrond' ? 'Elrond' : 'Galadriel') + ' es eliminado: ' + r + ' controlado por la Sombra', { auto: true }); }
  if (a.t === 'declare' && st.lome?.on && st.lome.inPlay.wkChief && st.minions?.jefe) { const fr = st.fellowship.region, from = st.minions.jefe; // Él ve, él sabe
    if (from !== fr && !(M.isStronghold(fr) && M.settlementOwner(st, fr) === FP && REG[fr].nation && side(REG[fr].nation) === FP)) { const ld = st.leaders[from]; if (ld?.S) { ld.S -= MINIONS.jefe.lead; if (ld.S <= 0) delete ld.S; } st.leaders[fr] = st.leaders[fr] || {}; st.leaders[fr].S = (st.leaders[fr].S || 0) + MINIONS.jefe.lead; st.minions.jefe = fr; ev(st, SH, `Él ve, él sabe: el Jefe de los Espectros se mueve a ${fr}`, { from, to: fr, kind: 'move' }); } }
  if (st.lome?.on && st.lome.inPlay.balrog && (a.t === 'declare' || (!st.fellowship.hidden && (wasHid || a.t === 'fmove' || a.t === 'fmoveOpen')))) { const o = F.fireShadow(st); if (o) ev(st, SH, o.noEffect ? 'Fuego y sombra: loseta de Ojo sin efecto (Gollum es el Guía)' : o.balrog ? `Fuego y sombra: Ojo → el Balrog y el Guía (${o.guide}) son eliminados` : 'Fuego y sombra: se roba una loseta de Caza y se aplica', { kind: 'hunt' }); }
  if (st.lome?.on) { const m = LM.smeagolCheck(st, REG, M.settlementOwner, M.isCity, M.isStronghold); if (m) ev(st, FP, m); }
  if (st.wome?.on) WA.passives(st);
  cleanupSieges(st); F.checkVictory(st); if (st.winner) return;
  if (s === FP && a.die !== undefined && !['vilya', 'ring', 'discard'].includes(a.t)) st.lastUsed = { s: FP, die: a.die, box: a.t === 'fmove' && !C.tableHas(st, FP, 'strat', 11) }; else if (s === SH || a.t === 'pass') st.lastUsed = null;
  // alternancia
  if (st.huntPending) return;
  const o = M.other(s);
  if (st.phase === 'actions' && (st.second || st.nm || st.rec)) { st.toAct = s; return; }
  if (st.phase === 'actions') {
    const mine = realUnused(st, s).length, theirs = realUnused(st, o).length;
    if (mine === 0 && theirs === 0) { if (st.imm || st.pick) return; return endTurn(st); }
    if (a.t === 'pass') st.toAct = theirs > 0 ? o : s; else st.toAct = theirs > 0 ? o : s;
    if (mine === 0 && theirs === 0 && !st.imm && !st.pick) endTurn(st);
  }
}

// Batalla: el atacante "ataca" desde su región; implementada moviendo las fuerzas participantes a un campo virtual
function finalizeBattle(st, from0, s) { let from = from0;
  const lb = st.lastBattle; const to = lb.r; const logB = lb.log; from = lb.from;
  const sum = logB.filter((x) => x.attHits !== undefined).map((x) => `${x.attHits}–${x.defHits}` + (x.cards?.length ? ' [' + x.cards.map((c) => c.name).join(', ') + ']' : '')).join(' / ');
  M.captureIfEnemy(st, to, s); M.captureIfEnemy(st, to, s === FP ? SH : FP); M.enforceStacking(st, to, s);
  ev(st, s, `Batalla en ${to} · impactos ${sum}${logB.some((x) => x.ended === 'siege') ? ' · el defensor se retira al asedio' : ''}`, { from, to, kind: 'attack', log: logB });
}
function attackBattle(st, from, to, s, mv) {
  // simplificación: combate en 'to' tras desplazar temporalmente las fuerzas atacantes
  M.moveForces(st, from, to, mv);
  const log = fieldBattle(st, to, s);
  // si el defensor queda eliminado: el atacante ya está en 'to' (avanza); si el atacante pierde, queda destruido
  M.captureIfEnemy(st, to, s); M.enforceStacking(st, to, s);
  return log.map((x) => ({ round: x.round, attHits: x.attHits, defHits: x.defHits, cards: x.cards, ended: x.ended }));
}

const QUESTS = { saruman: (st) => M.settlementOwner(st, 'Abismo de Helm') === SH,
  boca: (st) => new Set(Object.keys(REG).filter((r) => REG[r].settlement && ['E', 'D', 'N', 'R', 'G'].includes(REG[r].nation) && M.settlementOwner(st, r) === SH).map((r) => REG[r].nation)).size >= 4 };
export function checkQuests(st) { // Lords of Middle-earth: Misión cumplida = +1 dado de Acción (una vez)
  if (!st.lords) return; for (const [k, f] of Object.entries(QUESTS)) if (st.minions?.[k] && !st.quests[k] && f(st)) { st.quests[k] = true; st.diceCount.SH += 1; ev(st, SH, `Misión cumplida (${k}): +1 dado de Acción`, {}); } }
export function cleanTable(st) {
  checkQuests(st); LD.lordsQuests(st);
  if (!st.table) return; const f = st.fellowship;
  if (!f.hidden) { C.tableDiscard(st, FP, 'strat', 11); }
  if (!st.minions?.saruman) { C.tableDiscard(st, SH, 'char', 0); C.tableDiscard(st, SH, 'char', 4); }
  if (st.pol.R.active) C.tableDiscard(st, SH, 'char', 0);
  if (!f.hidden && ['C', 'B'].includes(REG[f.region].settlement) && M.settlementOwner(st, f.region) === FP) C.tableDiscard(st, SH, 'char', 18);
}
export function endTurn(st) {
  cleanTable(st); st.arwenUsed = false;
  if (altOn(st, SH, 'Exodus to Valinor')) { const rs = Object.keys(st.units).filter((x) => M.sideUnits(st, x, FP) > 0 && (st.units[x].E?.r || st.units[x].E?.e)); if (rs.length) LE.startPick(st, FP, 'Éxodo a Valinor: Ejército Elfo que recibe 1 impacto', rs.map((x) => ({ id: x, label: x })), 'exodus', {}); } // Éxodo a Valinor (alt.)
  if (st.fellowship.mordorStep >= 0 && !st.mordorActed) st.fellowship.corruption++;
  if (st.fellowship.corruption >= 12) { st.winner = { side: SH, how: 'corruption' }; return; } // Corrupción (1) prevalece sobre las victorias militares (3, 4)
  F.checkVictory(st, true); if (st.winner) return;
  st.mordorActed = false; st.ringUsed = { FP: false, SH: false }; st.turn++; if (st.turn > 60) st.winner = { side: SH, how: 'timeout' };
  st.minHunt = st.huntBox.FP > 0 ? 1 : 0; if (st.minHunt && st.toi?.on && st.minions?.saruman && TT.manyEyes(st)) st.minHunt = 2; st.huntBox.FP = 0; if (st.fellowship.corruption >= 12) st.winner = { side: SH, how: 'corruption' };
  st.phase = 'community'; st.toAct = FP; C.drawTurn(st, FP); C.drawTurn(st, SH);
}

export function stackSweep(st, depth = 0) {
  if (st.pick || st.battle || depth > 60) return;
  for (const r of Object.keys(st.units)) for (const sd of [FP, SH]) { const u = st.units[r]; if (!u) continue; const mine = Object.keys(u).filter((n) => side(n) === sd);
    const tot = mine.reduce((a, n) => a + u[n].r + u[n].e, 0); if (tot <= 10) continue;
    const opts = []; for (const n of mine) for (const k of ['r', 'e']) if (u[n][k] > 0) opts.push({ id: `${n}:${k}`, label: `${NATIONS[n]?.[0] || n}: ${k === 'e' ? 'Élite' : 'Regular'} (${u[n][k]})` });
    LE.startPick(st, sd, `Límite de 10 unidades en ${r}: elige qué unidad retirar (${tot - 10} de más)`, opts, 'stack', { side: sd, region: r }); return st.pick ? undefined : stackSweep(st, depth + 1); }
}
function trimSweep(st) {
  if (!st.pick && !st.battle) for (const sd of [FP, SH]) if (st.cards[sd].hand.length > C.handLim(st, sd)) { LE.startPick(st, sd, `Mano máxima: descarta ${st.cards[sd].hand.length - C.handLim(st, sd)} carta(s)`, st.cards[sd].hand.map((x, i) => ({ id: i, label: LE.cardTitle(sd, x) })), 'trim', { side: sd }); break; }
}
LE.HOOK.armyDests = (st, s, r) => { const uu = st.units[r] || {}; const nations = Object.keys(uu).filter((n) => side(n) === s && uu[n].r + uu[n].e > 0); const out = [];
  for (const to of REG[r].adj) { if (!M.canEnter(st, r, to, nations)) continue; if (s === SH && ((st.table?.FP || []).some((c) => blockedByTable(c, to)) || TT.argonathBlocks(st, r, to))) continue;
    if (M.enemyArmyPresent(st, to, s)) { if (nations.some((n) => M.atWar(st, n))) out.push({ to, att: true }); } else out.push({ to, att: false }); } return out; };
LE.HOOK.armyGo = (st, s, from, to, att, bopts) => { const mv = mkMv(st, from, s, {}, att); if (att) stashGarrison(st, to, s); M.moveForces(st, from, to, mv);
  for (const c of Object.values(st.comp || {})) if (s === FP && c.region === from) c.region = to;
  if (att) { st.pendingFrom = from; battleStart(st, to, s, s, bopts); if (st.battle) return; finalizeBattle(st, from, s); } else { M.captureIfEnemy(st, to, s); M.enforceStacking(st, to, s); ev(st, s, `Mueve ${from} → ${to}`, { from, to, kind: 'move' }); } };
LE.HOOK.cardChoice = (st, data, id) => apply(st, { ...data.a, side: data.side, choice: id, noDie: true });
export function apply(st, a) {
  const s0 = a.t === 'battleChoice' ? st.battle.actor : a.t === 'huntChoice' ? (st.huntPending?.actor || FP) : st.pick ? st.pick.side : st.imm && !st.battle ? st.imm.side : st.toAct;
  const bf = LE.beforeApply(st, a, s0); const hadImm = !!st.imm; if (hadImm && !['pick'].includes(a.t) && !st.battle) st.toAct = st.imm.side;
  const glc = GL.on(st) && s0 === SH && a.die !== undefined && st.dice.SH?.[a.die]?.f === 'char' && !['gPlace'].includes(a.t);
  const sgc = SG.on(st) && !st.lome?.on && s0 === FP && a.die !== undefined && st.dice.FP?.[a.die]?.f === 'char', sge = SG.on(st) && !st.lome?.on && s0 === FP && a.t === 'playCard' && a.die !== undefined && st.dice.FP?.[a.die]?.f === 'event';
  apply0(st, a); TT.upkeep(st, a);
  if (st.kome?.on && s0 === SH && a.die !== undefined && ['drawCard', 'playCard'].includes(a.t) && ['muster', 'muster_army'].includes(st.dice.SH[a.die]?.f) && (st.table?.SH || []).some((c) => c.d === 'strat' && c.i === 313)) st.kome.pbTurn = st.turn; // Palantír de Barad-dûr: una vez por turno
  if (st.kome?.on && s0 === FP && a.die !== undefined && ['drawCard', 'playCard'].includes(a.t) && st.dice.FP[a.die]?.ruler && ['event', 'will'].includes(st.dice.FP[a.die].f) && st.comp?.Denethor?.region === 'Minas Tirith' && st.kome.sov.Denethor.st === 'awake' && !st.winner) st.kome.extraDraw = true; // Palantír de Anárion
  if (GL.on(st)) { st.gol.wand = glc && !!st.gol.pos && !st.battle && !st.pick; const k = GL.smeagolDice(st); if (k >= 0 && !st.pick) C.smeagolDiscard(st, k); }
  if (SG.on(st)) { st.sg.afterChar = sgc && !st.battle && !st.pick; if (sge && st.sg.ptok > 0 && !st.winner) C.palantirPick(st); } // fichas Comunidad / Palantír
  if (!st.winner) { if (st.fellowship.corruption >= 12) st.winner = { side: SH, how: 'corruption' }; else F.checkVictory(st); } // Corrupción 12: instantánea (también por cartas/picks); st.vp siempre al día
  LE.afterApply(st, a, s0, bf);
  trimSweep(st);
  stackSweep(st); // límite de 10 unidades por región: al final de cualquier acción, el JUGADOR elige qué unidades del exceso vuelven a refuerzos
  if (st.smeagolDrawn && !st.huntPending) { st.smeagolDrawn = false; if (LE.wwgbOpts) { const o = LE.wwgbOpts(st); if (o) LE.startPick(st, SH, 'No volveremos atrás: ¿añadir 2 de Corrupción?', o, 'wwgb'); } }
  if (st.rear && !st.battle) putRear(st);
  if (st.forgoilTmp && !st.battle && !st.forgoil) WA.forgoilEnd(st);
  if (st.wome?.shipsPending && !st.battle) WA.shipsStart(st, LE.startPick);
  if (st.imm && st.dice[st.imm.side][st.imm.idx]?.used && !st.second && !st.rec && !st.battle) delete st.imm;
  if (st.imm && !st.pick && !st.battle && !st.huntPending) st.toAct = st.imm.side;
  if (st.phase === 'actions' && !st.winner && !st.imm && !st.pick && !st.forgoil && !st.fmv && !st.battle && !st.huntPending && !st.second && !st.rec && !st.nm && !st.lome?.choose?.length && realUnused(st, FP).length === 0 && realUnused(st, SH).length === 0) endTurn(st);
  trimSweep(st);
}
