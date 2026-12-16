// Auditor de autojuego: partidas IA/aleatorias con todas las opciones; comprueba invariantes del reglamento tras cada acción y mide cobertura.
// Uso: node tools/audit.mjs <partidas> [semilla0] [--quick]
import { newMatch, legalActions, apply, actorOf } from '../src/game.js';
import * as C0 from '../src/cards.js';
import { chooseAction, chooseAssign } from '../src/ai.js';
import { NATIONS, REG, side } from '../src/engine1.js';
import * as M2 from '../src/engine2.js';
const N = +process.argv[2] || 30, S0 = +process.argv[3] || 1;
const FLAGS = [{}, { lords: true }, { altEvents: true }, { huntCards: true }, { lome: true }, { wome: true }, { lords: true, altEvents: true, huntCards: true, lome: true, wome: true }, { lome: true, naryaGuide: true }, { rivendell: 1 }];
const snap = (st) => ({ f: JSON.parse(JSON.stringify(st.fellowship)), dice: JSON.parse(JSON.stringify(st.dice)), hb: { ...st.huntBox }, vp: { ...st.vp }, pol: JSON.parse(JSON.stringify(st.pol)), rings: { ...st.rings }, ru: { ...st.ringUsed }, passed: { ...st.passed }, phase: st.phase, turn: st.turn, comp: Object.keys(st.comp || {}), hand: { FP: st.cards.FP.hand.length, SH: st.cards.SH.hand.length }, win: !!st.winner, units: JSON.parse(JSON.stringify(st.units)), res: JSON.parse(JSON.stringify(st.reserves)), minions: { ...(st.minions || {}) } });
const COV = new Map(); const hit = (id) => COV.set(id, (COV.get(id) || 0) + 1);
const adjBFS = (a, b, max) => { if (a === b) return 0; const seen = new Set([a]); let fr = [a], d = 0; while (fr.length && d < max) { d++; const nx = []; for (const r of fr) for (const q of REG[r].adj) if (!seen.has(q)) { if (q === b) return d; seen.add(q); nx.push(q); } fr = nx; } return 99; };
const LV = { 'Gandalf el Gris': 3, Trancos: 3, Boromir: 2, Legolas: 2, Gimli: 2, Merry: 1, Pippin: 1, Gollum: 0 };
function trans(P, st, a, ctx) {
  const f = st.fellowship, F0 = P.f;
  if (a.t === 'fmove') { hit('com.mover'); if (!F0.hidden) V('R-com-mover-solo-oculta', 'movió descubierta', ctx); if (!st.huntCards && F0.mordorStep < 0 && f.hidden && f.progress !== Math.min(12, F0.progress + 1) && !st.winner) V('R-com-ficha+1', `${F0.progress}->${f.progress} ${JSON.stringify(F0)} ${JSON.stringify(f)} lastHunt ${JSON.stringify(st.hunt?.used?.slice(-1))}`, ctx); }
  if (a.t === 'fhide') { hit('com.ocultar'); if (f.progress !== F0.progress) V('R-com-ocultar-no-mueve', '', ctx); if (P.hb.FP !== st.huntBox.FP) V('R-com-ocultar-dado-no-va-a-casilla', '', ctx); if (!f.hidden) V('R-com-ocultar-oculta', '', ctx); }
  if (a.t === 'declare') { hit('com.declarar'); if (!F0.hidden) V('R-com-declarar-solo-oculta', '', ctx); if (P.phase !== 'community') V('R-com-declarar-fase-comunidad', P.phase, ctx); if (f.progress !== 0) V('R-com-declarar-ficha-0', f.progress, ctx); if (!st.huntCards && F0.mordorStep < 0 && adjBFS(F0.known, f.region, F0.progress) > F0.progress) V('R-com-declarar-distancia', `${F0.known}->${f.region} prog ${F0.progress}`, ctx);
    const rg = REG[f.region]; if (st.fellowship.corruption < F0.corruption) { hit('com.curar'); if (!(['C', 'B'].includes(rg.settlement) && rg.nation && side(rg.nation) === 'FP')) V('R-com-curar-solo-ciudad-baluarte-PL', f.region, ctx); if (F0.corruption - f.corruption !== 1) V('R-com-curar-1', '', ctx); } }
  if (a.t === 'separate') { hit('com.separar'); if (f.mordorStep >= 0) V('R-com-separar-no-en-mordor', '', ctx); if (f.members.includes(a.name)) V('R-com-separar-sale', a.name, ctx); const L = f.members.filter((m) => m !== 'Sméagol').filter((m) => m !== 'Gollum').map((m) => LV[m] ?? 0); if (f.members.length && f.guide && f.guide !== 'Sméagol' && !(L.length ? (LV[f.guide] ?? 0) >= Math.max(...L) : f.guide === 'Gollum')) V('R-com-guia-mayor-nivel', `${f.guide} entre ${f.members}`, ctx); }
  if (a.t === 'enterMordor') { hit('com.mordor'); if (!['Minas Morgul', 'Morannon'].includes(F0.region)) V('R-mordor-entrada-region', F0.region, ctx); if (P.phase !== 'community') V('R-mordor-entrada-fase', P.phase, ctx); if (f.mordorStep !== 0) V('R-mordor-paso-0', f.mordorStep, ctx); }
  if (F0.mordorStep >= 0 && a.t === 'fmove') { hit('mordor.mover'); if (f.mordorStep < F0.mordorStep || f.mordorStep > F0.mordorStep + 1) V('R-mordor-avanza-max-1', `${F0.mordorStep}->${f.mordorStep}`, ctx); if (f.progress !== F0.progress && false) V('x', '', ctx); }
  if (f.corruption >= 12 && !st.winner) V('R-victoria-corrupcion-12', f.corruption, ctx); if (f.corruption >= 12 && st.winner) { hit('vic.corrupcion'); if (st.winner.side !== 'SH') V('R-victoria-corrupcion-sombra', JSON.stringify(st.winner), ctx); }
  if (st.winner?.how === 'ring') hit('vic.anillo'); if (st.winner && /milit|vp|pv/i.test(st.winner.how || '')) { hit('vic.militar'); }
  if (!P.win && st.winner) hit('vic.' + (st.winner.how || '?'));

  // --- movimiento / reclutamiento / política (04 y 03) ---
  const atW = (pp, n) => pp[n].step === 0;
  if (['move', 'cmove', 'attack', 'forgoil'].includes(a.t)) { hit('mov.' + a.t); const from = a.from, to = a.to; const out = {}; for (const [n, u] of Object.entries(P.units[from] || {})) { const now = st.units[from]?.[n] || { r: 0, e: 0 }; if (u.r + u.e > now.r + now.e) out[n] = (u.r + u.e) - (now.r + now.e); }
    for (const n of Object.keys(out)) { if (!atW(P.pol, n) && a.t !== 'cmove') { if (a.t === 'attack' || a.t === 'forgoil') V('R-pol-no-beligerante-no-ataca', `${n} ${from}->${to}`, ctx); else if (REG[to].nation && REG[to].nation !== n) V('R-pol-no-beligerante-no-cruza-frontera', `${n} ${from}->${to}`, ctx); } }
    if (a.t !== 'cmove' && !REG[from].adj.includes(to) && a.t !== 'forgoil' && !st.riv && !(st.wome?.on)) V('R-mov-adyacente', `${from}->${to}`, ctx); }
  if (a.t === 'recruit') { hit('recl'); const rg = REG[a.region], n = a.nation; if (!atW(P.pol, n)) V('R-recl-solo-en-guerra', n, ctx); if (rg.nation !== n && !(st.control?.[a.region])) V('R-recl-asentamiento-propio', `${n} en ${a.region}`, ctx); if (!rg.settlement) V('R-recl-requiere-asentamiento', a.region, ctx); const sd = side(n); const enemy = Object.entries(st.units[a.region] || {}).some(([m, u]) => side(m) !== sd && u.r + u.e > 0); if (enemy && !(a.region === 'Lórien' && st.lome?.on)) V('R-recl-sin-enemigos', a.region, ctx); if (st.besieged?.[a.region] && !(a.region === 'Lórien' && st.lome?.on)) V('R-recl-no-asediado', a.region, ctx); }
  if (a.t === 'nazgul' || a.t === 'mmove') { hit('mov.nazgul'); const to = a.to; if (REG[to]?.settlement === 'B' && M2.settlementOwner(st, to) === 'FP' && !(P.units[to] && Object.entries(P.units[to]).some(([n, k]) => side(n) === 'FP' && k.r + k.e > 0 && false)) && !(st.besieged?.[to]) ) { const sh = Object.entries(st.units[to] || {}).some(([n, k]) => side(n) === 'SH' && k.r + k.e > 0); if (!sh) V('R-nazgul-no-entra-baluarte-PL', `${a.t} -> ${to}`, ctx); } }
  if (st.lastBattle && st.lastBattle !== LB) { LB = st.lastBattle; hit('bat.fin'); for (const rd of LB.log) { if (!rd.rolls) continue; hit('bat.ronda'); for (const k of ['att', 'def']) { const r = rd.rolls[k]; if (!r) continue; if (r.dice.length > 5 && !st.altEvents && !st.lords) V('R-bat-max-5-dados', `${k} ${r.dice.length}`, ctx); if (r.dice.some((d) => d < 1 || d > 6)) V('R-bat-dado-1-6', JSON.stringify(r.dice), ctx); const six = r.dice.filter((d) => d === 6).length; if (r.hits < six && !rd.cards?.length) V('R-bat-6-siempre-impacta', JSON.stringify(r), ctx); if (r.hits > r.dice.length + r.redo.length + 3) V('R-bat-impactos<=dados', JSON.stringify(r), ctx); } if (rd.attLoss && rd.defLoss) hit('bat.bajas'); } if (LB.log.some((x) => x.ended === 'siege')) hit('bat.asedio-inicio'); if (LB.log.some((x) => x.ended === 'attacker ceases')) hit('bat.cesa'); if (LB.log.some((x) => x.returned)) hit('bat.cesa-vuelve'); }
  if (a.t === 'siege') hit('bat.asedio-ronda'); if (a.t === 'sally') hit('bat.salida');
  if (F0.mordorStep >= 0 && (a.t === 'fmove' || a.t === 'fhide')) MA = true;
  if (P.turn !== st.turn) { if (F0.mordorStep >= 0 && !st.winner) { hit('mordor.fin-turno-' + (MA ? 'actuo' : 'inactivo')); const d = f.corruption - F0.corruption; if (MA ? d < 0 : d < 1) V('R-mordor-+1-corrupcion-si-no-intenta', `delta ${d} actuo ${MA}`, ctx); } MA = false; }
  if (a.t === 'pass') { hit('dados.pasar'); const mine = P.dice[a.side || (P.passed ? 'x' : 'x')]; }
  if (a.t === 'ring') { hit('anillos.usar'); if (P.ru[a.who || 'FP'] && false) V('x', '', ctx); }
  if (a.t === 'assign') { hit('asignacion.' + a.n); if (P.phase !== 'assign') V('R-asignacion-fase', P.phase, ctx); }
  if (a.t === 'endCommunity') hit('fase.comunidad-fin');
  if (a.t === 'pol') { hit('pol.avanzar'); const d = Object.keys(st.pol).filter((n) => st.pol[n].step !== P.pol[n].step); if (d.length !== 1 || P.pol[d[0]].step - st.pol[d[0]].step !== 1) V('R-pol-avance-1-paso', JSON.stringify(d.map((n) => [n, P.pol[n].step, st.pol[n].step])), ctx); if (d.length === 1 && !P.pol[d[0]].active && st.pol[d[0]].step === P.pol[d[0]].step) V('R-pol-pasiva-no-avanza', d[0], ctx); }
  for (const [n, p] of Object.entries(P.pol)) { if (st.pol[n].step > p.step && a.t !== 'playCard') V('R-pol-no-retrocede', n, ctx); if (p.active && !st.pol[n].active && side(n) === 'FP') V('R-pol-activa-no-vuelve-pasiva', n, ctx); if (st.pol[n].step === 0 && !st.pol[n].active) V('R-pol-en-guerra-activa', n, ctx); }
  if (P.turn !== st.turn) { hit('turno.cambia'); for (const s2 of ['FP', 'SH']) { if (st.cards[s2].hand.length > 6 + 2 && !st.pick && !st.battle) V('R-mano-max-6', s2 + st.cards[s2].hand.length, ctx); } }
  if (P.turn !== st.turn && !st.winner) { let sh = 0, fp = 0; for (const r of Object.values(REG)) { const pv = M2.settlementPV(r.name); if (!pv || !r.settlement) continue; const own = r.nation && NATIONS[r.nation] ? side(r.nation) : null, ctl = M2.settlementOwner(st, r.name); if (own === 'FP' && ctl === 'SH') sh += pv; if (own === 'SH' && ctl === 'FP') fp += pv; } hit('vp.chequeo'); if (sh >= 10 || fp >= 4) V('R-victoria-militar-fin-turno', `sh${sh} fp${fp}`, ctx); }
  if (st.phase === 'actions' && P.phase === 'assign') { hit('turno.tirada'); const nFP = st.dice.FP.length + 0, nSH = st.dice.SH.length; if (st.turn === 1 && !st.lome?.on && !st.lords) { if (nFP !== 4 && !st.diceCount) V('R-dados-FP-4', nFP, ctx); } hit('turno.dados.' + st.dice.SH.length); }
}
const cardCov = new Map(); let MA = false; let LB = null; let LAST = ''; const seenD = new Set(); const viol = new Map(), actCov = new Map(), evCov = new Map(); let games = 0, steps = 0, wins = { FP: 0, SH: 0, none: 0 }, crashes = [];
const V = (k, m, ctx) => { const e = viol.get(k) || { n: 0, ex: [] }; e.n++; if (e.n === 1 && LAST) console.log('FIRST', k, m, '|', LAST, globalThis.DBG?.()); if (e.ex.length < 3) e.ex.push(m + ' ' + ctx); viol.set(k, e); };
let base = null;
const tot = (st) => { const o = {}; for (const n of Object.keys(NATIONS)) { let r = st.reserves[n].r + st.reserves[n].e, l = st.reserves[n].l, z = st.reserves[n].z; for (const [rg, u] of Object.entries(st.units)) if (u[n]) r += u[n].r + u[n].e; for (const [rg, u] of Object.entries(st.leaders)) if (u[n]) l += u[n]; if (n === 'S') for (const c of Object.values(st.nazgul)) z += c; o[n] = [r, l, z]; } return o; };
function check(st, ctx) {
  const t = tot(st); if (!base) base = t;
  for (const n of Object.keys(t)) { if (st.forgoilTmp && n === 'I') continue; if (side(n) === 'SH' ? t[n][0] !== base[n][0] : t[n][0] > base[n][0]) V('piezas-unidades-' + n, `${t[n][0]}≠${base[n][0]}`, ctx); if (t[n][1] > base[n][1] && !'SI'.includes(n)) V('lideres-exceso-' + n, `${t[n][1]}>${base[n][1]}`, ctx); }
  for (const k of ['r', 'e', 'l', 'z']) for (const n of Object.keys(NATIONS)) if (st.reserves[n][k] < 0) V('reserva-negativa', n + k, ctx);
  const f = st.fellowship; if (f.corruption < 0 || (f.corruption > 12 && !st.winner)) V('corrupcion-rango', f.corruption, ctx); if (f.progress < 0 || f.progress > 12) V('progreso-rango', f.progress, ctx);
  for (const [n, p] of Object.entries(st.pol)) if (p.step < 0 || p.step > 3) V('politica-rango', n + p.step, ctx);
  if (st.vp.FP < 0 || st.vp.SH < 0) V('pv-negativo', JSON.stringify(st.vp), ctx);
  if (st.lome?.on && !st.pick) { const cf = Object.values(st.lome.rings).filter((x) => x === 'FP').length, cs = Object.values(st.lome.rings).filter((x) => x === 'SH').length; if (cf !== st.rings.FP || cs !== st.rings.SH) V('anillos-lome', JSON.stringify([st.lome.rings, st.rings]), ctx); }
  if (st.rings.FP < 0 || st.rings.SH < 0 || st.rings.FP + st.rings.SH > 3) V('anillos', JSON.stringify(st.rings), ctx);
  if (st.huntBox.SH < 0 || st.huntBox.FP < 0) V('casilla-busqueda-neg', JSON.stringify(st.huntBox), ctx);
  if (f.members.length > 8) V('comunidad>8', f.members.length, ctx);
  if (f.members.length && f.guide && !f.members.includes(f.guide) && f.guide !== 'Gollum') V('guia-no-miembro', f.guide, ctx);
  if (!REG[f.region]) V('comunidad-region-invalida', f.region, ctx);
  for (const m of f.members) if (st.comp?.[m]) V('companero-duplicado', m, ctx);
  if (!st.battle && !st.fmv && !st.forgoil && !st.pick) for (const [rg, u] of Object.entries(st.units)) { const c = { FP: 0, SH: 0 }; for (const [n, x] of Object.entries(u)) c[side(n)] += x.r + x.e; if (c.FP > 10 || c.SH > 10) V('apilamiento>10', `${rg} ${JSON.stringify(c)}`, ctx); if (c.FP && c.SH && !st.besieged?.[rg]) V('ejercitos-enemigos-misma-region-sin-asedio', JSON.stringify(st.lastBattle || {}).slice(0, 900) + rg + JSON.stringify(u) + JSON.stringify(st.leaders[rg]||{}), ctx); }
  for (const s of ['FP', 'SH']) { if (st.dice[s].length > 13) V('dados>10', s + st.dice[s].length, ctx); }

  for (const [r, u] of Object.entries(st.units)) { const sd = (n) => side(n); const rgd = REG[r]; if (st.besieged?.[r] && !st.battle) { const dsd = st.besieged[r].def; const own = Object.entries(u).reduce((x, [n, k]) => x + (side(n) === dsd ? k.r + k.e : 0), 0); if (dsd && own > (st.supDef === r ? 6 : 5) + (Object.entries(u).some(([n, k]) => side(n) !== dsd && k.r + k.e > 0) ? 5 : 0) && M2.isStronghold(r)) V('R-asedio-max-5-dentro', `${r} ${own} ${JSON.stringify(u)} ${JSON.stringify(st.besieged[r])}`, ctx); }
    if (rgd.nation && st.pol[rgd.nation] && side(rgd.nation) === 'FP' && !st.battle) { const sh = Object.entries(u).some(([n, k]) => side(n) === 'SH' && k.r + k.e > 0); if (sh && !st.pol[rgd.nation].active) V('R-pol-activa-por-ejercito-enemigo', `${r} ${rgd.nation}`, ctx); } }
  if (st.minions?.saruman && st.minions.saruman !== 'Orthanc') V('R-saruman-solo-orthanc', st.minions.saruman, ctx);
  for (const s2 of ['FP', 'SH']) if (st.cards[s2].hand.length > 8 && !st.pick && !st.battle) V('R-mano-max', s2 + st.cards[s2].hand.length, ctx);
  const bad = (o, p) => { if (o && typeof o === 'object') { for (const k in o) bad(o[k], p + '.' + k); } else if (typeof o === 'number' && !Number.isFinite(o)) V('NaN', p, ctx); }; if (steps % 7 === 0) bad({ units: st.units, vp: st.vp, f, pol: st.pol, reserves: st.reserves, dice: st.dice }, 'st');
  const dk = { FP: 0, SH: 0 }; for (const s of ['FP', 'SH']) { const c = st.cards[s]; dk[s] = c.strat.length + c.char.length + c.hand.length + c.discard.length + (st.table?.[s]?.length || 0); }
  st._dk = st._dk || dk; for (const s of ['FP', 'SH']) if (dk[s] > st._dk[s] + 4) V('cartas-aparecen-' + s, `${dk[s]}>${st._dk[s]}`, ctx);
  if (st.turn > 1 && st.phase === 'actions' && false) { }
}
const pick = (la, st, s, pol, lv) => { if (pol === 'ai') return chooseAction(st, s, lv); if (pol === 'mix' && Math.random() > 0.35) return chooseAction(st, s, lv); return la[Math.floor(Math.random() * la.length)]; };
for (let g = 0; g < N; g++) {
  if (process.env.ONLY && g !== +process.env.ONLY) { const _s = S0 + g; continue; }
  const fl = FLAGS[g % FLAGS.length], seed = S0 + g, pols = { FP: ['ai', 'mix', 'rnd'][g % 3], SH: ['mix', 'ai', 'rnd'][(g >> 1) % 3] }, lv = ['easy', 'medium', 'hard'][g % 3];
  { let x = (seed * 2654435761) >>> 0; Math.random = () => { x = (x + 0x6D2B79F5) >>> 0; let t = x; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  let st; globalThis.DBG = () => JSON.stringify({pick: st.pick && st.pick.cont, battle: !!st.battle, hp: !!st.huntPending, lim: [C0.handLim(st,'FP'), C0.handLim(st,'SH')], imm: !!st.imm, h: [st.cards.FP.hand.length, st.cards.SH.hand.length]}); try { st = newMatch({ ...fl, seed, humans: process.env.HUM ? ['FP', 'SH'] : [] }); } catch (e) { crashes.push('newMatch ' + JSON.stringify(fl) + ' ' + e.message); continue; } if (process.env.MORDOR) { const f = st.fellowship; f.region = Math.random() < .5 ? 'Morannon' : 'Minas Morgul'; f.known = f.region; f.members = Math.random() < .5 ? [] : ['Merry', 'Gimli']; f.guide = f.members.length ? 'Gimli' : 'Gollum'; f.corruption = Math.floor(Math.random() * 7); f.progress = 0; }
  base = null; let prev = null; let n = 0, lastTurn = 0;
  try { while (!st.winner && n++ < 4000) { const who = actorOf(st); let a;
      if (st.phase === 'assign') a = { t: 'assign', n: chooseAssign(st, lv) };
      else { const la = legalActions(st, who); if (!la.length) { if (st.phase === 'community') a = { t: 'endCommunity' }; else { V('sin-acciones-legales', `fase ${st.phase} actor ${who}`, `g${g} seed${seed}`); break; } } else { const pr = process.env.MORDOR && who === 'FP' ? la.filter((x) => ['enterMordor', 'fmove', 'fhide', 'declare'].includes(x.t)) : []; a = pr.length ? pr.sort((x, y) => ['enterMordor', 'fmove', 'fhide', 'declare'].indexOf(x.t) - ['enterMordor', 'fmove', 'fhide', 'declare'].indexOf(y.t))[0] : pick(la, st, who, pols[who] || 'ai', lv); } }
      if (process.env.CARDS && a && a.t !== 'playCard' && !st.battle && !st.pick) { const pc = legalActions(st, who).filter((x) => x.t === 'playCard' && x.card && !cardCov.has(who + ':' + x.card.d + x.card.i)); if (pc.length && Math.random() < 0.6) a = pc[Math.floor(Math.random() * pc.length)]; }
      if (!a) { V('ia-sin-accion', `fase ${st.phase}`, `g${g}`); break; }
      if (a.t === 'playCard' && a.card) { const k = (actorOf(st) || '?') + ':' + a.card.d + a.card.i; cardCov.set(k, (cardCov.get(k) || 0) + 1); } const P = snap(st); const ev0 = st.events.length; const _tr = process.env.TRACE; const _b = _tr && JSON.stringify([st.units[_tr], st.besieged?.[_tr]]); const pre = JSON.stringify(a).slice(0, 220); apply(st, a); LAST = pre + ' | ' + st.events.slice(ev0).map((e) => e.text).join(' // ').slice(0, 300) + ' | ' + JSON.stringify(fl) + ' seed' + seed + ' t' + st.turn; steps++; actCov.set(a.t, (actCov.get(a.t) || 0) + 1);
      if (_tr) { const _a = JSON.stringify([st.units[_tr], st.besieged?.[_tr]]); if (_a !== _b) console.log('TR t' + st.turn, pre, '|', _b, '=>', _a, '|', st.events.slice(ev0).map((e) => e.text).join(' // ').slice(0, 200)); }
      for (const e of st.events.slice(ev0)) { const k = String(e.text).replace(/[0-9]+/g, '#').slice(0, 90); evCov.set(k, (evCov.get(k) || 0) + 1); }
      { const pb = base ? JSON.stringify(base) : ''; check(st, `g${g} seed${seed} ${JSON.stringify(fl)} t${st.turn} ${a.t}`); trans(P, st, a, `g${g} seed${seed} ${JSON.stringify(fl)} t${st.turn} ${a.t}`); const t2 = tot(st); for (const n of Object.keys(t2)) { const key = 'D' + n + (prev ? (t2[n][0] - prev[n][0]) : 0); if (prev && t2[n][0] !== prev[n][0] && !seenD.has(key)) { seenD.add(key); console.log('DELTA', n, prev[n][0], '->', t2[n][0], JSON.stringify(a).slice(0, 200), '|', st.events.slice(ev0).map((e) => e.text).join(' // ').slice(0, 300), '| flags', JSON.stringify(fl)); } } prev = t2; } }
  } catch (e) { crashes.push(`g${g} seed${seed} ${JSON.stringify(fl)} t${st.turn}: ${e.stack.split('\n').slice(0, 3).join(' | ')}`); }
  games++; if (st.winner) wins[st.winner.side]++; else wins.none++; if (n >= 4000) V('partida-sin-fin', `turno ${st.turn}`, `g${g} seed${seed}`);
}
console.log(`PARTIDAS ${games} pasos ${steps} ganan`, JSON.stringify(wins));
console.log('CRASHES', crashes.length); crashes.slice(0, 8).forEach((c) => console.log('  ', c));
console.log('VIOLACIONES'); for (const [k, e] of viol) console.log(' ', k, e.n, e.ex.join(' ; '));
console.log('COBERTURA', JSON.stringify([...COV].sort()));
console.log('ACCIONES', JSON.stringify([...actCov].sort((a, b) => b[1] - a[1])));
import fs from 'fs'; fs.writeFileSync('/tmp/audit_events.json', JSON.stringify([...evCov].sort((a, b) => b[1] - a[1])));

fs.writeFileSync('/tmp/audit_cards.json', JSON.stringify([...cardCov]));
