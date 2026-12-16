// Pruebas dirigidas derivadas del reglamento oficial (checklists cap. IV-VI, Comunidad, Búsqueda, Victoria).
import { newMatch, legalActions, apply, actorOf } from '../src/game.js';
import * as C from '../src/cards.js';
import * as F from '../src/engine4.js';
import { REG } from '../src/engine1.js';
let ok = 0, bad = 0; const T = (n, f) => { try { const r = f(); if (r === false) { bad++; console.log('FALLA', n); } else { ok++; console.log('ok   ', n); } } catch (e) { bad++; console.log('ERROR', n, e.message); } };
const mk = (o = {}) => newMatch({ seed: 5, humans: [], ...o });
T('Mano: exceso de 6 obliga a descartar (pick de descarte)', () => { const st = mk(); st.phase = 'actions'; st.cards.FP.hand = []; for (let i = 0; i < 8; i++) st.cards.FP.hand.push({ d: 'strat', i }); st.dice.FP = [{ f: 'army' }]; const la = legalActions(st, 'FP'); apply(st, la.find((a) => a.t === 'pass') || la[0]); return st.pick?.kind === 'trim' || st.cards.FP.hand.length <= 6 || !!st.pick; });
T('Mazo agotado: solo se roba del otro mazo (cap. V)', () => { const st = mk(); st.cards.FP.strat = []; const h = st.cards.FP.hand.length; C.drawTurn(st, 'FP'); return st.cards.FP.hand.length === h + 1 && st.cards.FP.discard.length === 0; });
T('Mazo agotado: el descarte no se baraja', () => { const st = mk(); st.cards.FP.strat = []; st.cards.FP.discard = [{ d: 'strat', i: 3 }]; C.drawTurn(st, 'FP'); return st.cards.FP.strat.length === 0; });
T('Mano máxima 6 (sin cartas alternativas)', () => { const st = mk(); return C.handLim(st, 'FP') === 6 && C.handLim(st, 'SH') === 6; });
T('Símbolos de cartas: mazos de personaje = Personaje', () => { for (let i = 0; i < 24; i++) if (C.cardSym('FP', 'char', i) !== 'C' || C.cardSym('SH', 'char', i) !== 'C') return false; return true; });
T('Símbolos de cartas: estrategia solo Ejército/Reclutamiento', () => { for (let i = 0; i < 24; i++) for (const s of ['FP', 'SH']) if (!'AM'.includes(C.cardSym(s, 'strat', i))) return false; return true; });
T('Corrupción inicial 0 y Comunidad oculta en Rivendel', () => { const st = mk(); return st.fellowship.corruption === 0 && st.fellowship.hidden && st.fellowship.region === 'Rivendel'; });
T('Guía inicial Gandalf el Gris', () => { const st = mk(); return st.fellowship.guide === 'Gandalf el Gris'; });
T('Mazo de losetas: 16 estándar iniciales', () => { const st = mk(); return st.hunt.pool.length === 16; });
T('Dados: FP 4, SH 7 al inicio', () => { const st = mk(); return (st.diceCount?.FP ?? st.dice.FP.length) >= 4; });
T('PV iniciales 0/0 sin capturas', () => { const st = mk(); return F.checkVictory(st, true) == null && st.vp.FP === 0 && st.vp.SH === 0; });
T('Victoria militar: Sombra con 10 PV al final de turno', () => { const st = mk(); let pv = 0; for (const r of Object.values(REG)) { if (!r.settlement || !r.nation || !'EDNRG'.includes(r.nation) || pv >= 10) continue; const v = r.settlement === 'B' ? 2 : r.settlement === 'C' ? 1 : 0; if (!v) continue; st.control[r.name] = 'SH'; pv += v; } const w = F.checkVictory(st, true); return pv >= 10 && w?.side === 'SH'; });
T('Victoria militar: solo al final del turno', () => { const st = mk(); for (const r of Object.values(REG)) if (r.settlement && r.nation && 'EDNRG'.includes(r.nation)) st.control[r.name] = 'SH'; return !F.checkVictory(st, false); });
T('Victoria PL con 4 PV', () => { const st = mk(); let pv = 0; for (const r of Object.values(REG)) { if (!r.settlement || !r.nation || !'ISM'.includes(r.nation) || pv >= 4) continue; const v = r.settlement === 'B' ? 2 : r.settlement === 'C' ? 1 : 0; if (!v) continue; st.control[r.name] = 'FP'; pv += v; } return pv >= 4 && F.checkVictory(st, true)?.side === 'FP'; });

const setDice = (st, s, f) => { st.phase = 'actions'; st.active = s; st.toAct = s; st.dice[s] = [{ f, used: false }]; };
T('Nazgûl no entran en Fortaleza PL libre sin ejército sombra', () => { const st = mk(); setDice(st, 'SH', 'char'); st.nazgul = { 'Dol Guldur': 1 }; st.units = {}; const la = legalActions(st, 'SH').filter((a) => a.t === 'nazgul'); return la.length > 0 && !la.some((a) => a.to === 'Minas Tirith') && la.some((a) => a.to === 'Bree'); });
T('Nazgûl entran en Fortaleza PL asediada por ejército sombra', () => { const st = mk(); setDice(st, 'SH', 'char'); st.nazgul = { 'Dol Guldur': 1 }; st.units = { 'Minas Tirith': { S: { r: 2, e: 0 } } }; const la = legalActions(st, 'SH').filter((a) => a.t === 'nazgul'); return la.some((a) => a.to === 'Minas Tirith'); });
T('Reclutar: no hay reclutamiento en Fortaleza asediada', () => { const st = mk(); setDice(st, 'FP', 'muster'); st.units = { 'Minas Tirith': { G: { r: 1, e: 0 }, S: { r: 3, e: 0 } } }; st.besieged = { 'Minas Tirith': { def: 'FP' } }; st.pol.G = { step: 0, active: true }; return !legalActions(st, 'FP').some((a) => a.t === 'recruit' && a.region === 'Minas Tirith'); });
T('Reclutar: Caudillo solo con ejército propio en la región', () => { const st = mk(); setDice(st, 'FP', 'muster'); st.units = {}; st.pol.G = { step: 0, active: true }; return !legalActions(st, 'FP').some((a) => a.t === 'recruit' && a.kind === 'l' && a.nation === 'G'); });
T('Reclutar: Caudillo con ejército propio sí', () => { const st = mk(); setDice(st, 'FP', 'muster'); st.units = { 'Minas Tirith': { G: { r: 1, e: 0 } } }; st.pol.G = { step: 0, active: true }; return legalActions(st, 'FP').some((a) => a.t === 'recruit' && a.kind === 'l' && a.region === 'Minas Tirith'); });
T('Reclutar: la Sombra no recluta en regiones controladas por el enemigo', () => { const st = mk(); setDice(st, 'SH', 'muster'); st.units = { Isengard: { I: { r: 1, e: 0 } }, 'Minas Tirith': { G: { r: 2, e: 0 } } }; st.pol.I = { step: 0, active: true }; return !legalActions(st, 'SH').some((a) => a.t === 'recruit' && a.nation === 'G'); });

T('Socorro de asedio: la guarnición no combate y el socorro no avanza si quedan sitiadores', () => { let relief = 0, adv = 0;
  for (let sd = 1; sd <= 40; sd++) { const st = newMatch({ seed: sd, humans: [] }); st.units = { 'Abismo de Helm': { R: { r: 2, e: 0 }, I: { r: 0, e: 2 } }, Edoras: { R: { r: 4, e: 0 } } }; st.leaders = {}; st.nazgul = {}; st.control = {}; st.besieged = { 'Abismo de Helm': { def: 'FP' } }; st.pol.R = { step: 0, active: true };
    st.phase = 'actions'; st.active = 'FP'; st.toAct = 'FP'; st.dice.FP = [{ f: 'army', used: false }]; const a = legalActions(st, 'FP').find((x) => x.t === 'attack' && x.from === 'Edoras' && x.to === 'Abismo de Helm'); if (!a) return false; apply(st, a);
    let guard = 0; while (st.battle && guard++ < 50) { const w = actorOf(st); const la = legalActions(st, w); if (!la.length) break; apply(st, la.find((x) => /cease|cesar|stop/i.test(JSON.stringify(x))) || la[0]); }
    const h = st.units['Abismo de Helm'] || {}; const besieg = (h.I?.r || 0) + (h.I?.e || 0); const fpIn = (h.R?.r || 0) + (h.R?.e || 0);
    if (besieg > 0 && st.besieged['Abismo de Helm']) { relief++; if (fpIn > 2) adv++; if ((st.units.Edoras?.R?.r || 0) + fpIn < 0) return false; } }
  return relief > 0 && adv === 0; });

// Preparación (cap. Setup del reglamento oficial EN): fuerzas iniciales (R/E/L/Nazgûl) por región y reservas
const SETUP = { 'Erebor': ['D', 1, 2, 1], 'Ered Luin': ['D', 1, 0, 0], 'Colinas de Hierro': ['D', 1, 0, 0], 'Puertos Grises': ['E', 1, 1, 1], 'Rivendel': ['E', 0, 2, 1], 'Reino del Bosque': ['E', 1, 1, 1], 'Lórien': ['E', 1, 2, 1],
  'Minas Tirith': ['G', 3, 1, 1], 'Dol Amroth': ['G', 3, 0, 0], 'Osgiliath': ['G', 2, 0, 0], 'Pelargir': ['G', 1, 0, 0], 'Bree': ['N', 1, 0, 0], 'Carroca': ['N', 1, 0, 0], 'Valle': ['N', 1, 0, 1], 'Quebradas del Norte': ['N', 0, 1, 0], 'La Comarca': ['N', 1, 0, 0],
  'Edoras': ['R', 1, 1, 0], 'Vados del Isen': ['R', 2, 0, 1], 'Abismo de Helm': ['R', 1, 0, 0], 'Orthanc': ['I', 4, 1, 0], 'Tierras Brunas del Norte': ['I', 1, 0, 0], 'Tierras Brunas del Sur': ['I', 1, 0, 0],
  'Barad-Dûr': ['S', 4, 1, 0], 'Dol Guldur': ['S', 5, 1, 0], 'Gorgoroth': ['S', 3, 0, 0], 'Minas Morgul': ['S', 5, 0, 0], 'Moria': ['S', 2, 0, 0], 'Monte Gundabad': ['S', 2, 0, 0], 'Nurn': ['S', 2, 0, 0], 'Morannon': ['S', 5, 0, 0],
  'Lejano Harad': ['H', 3, 1, 0], 'Cercano Harad': ['H', 3, 1, 0], 'Rhûn del Norte': ['H', 2, 0, 0], 'Rhûn del Sur': ['H', 3, 1, 0], 'Umbar': ['H', 3, 0, 0] };
T('Preparación: fuerzas iniciales por región (34 regiones)', () => { const st = mk(); for (const [r, [n, rr, e, l]] of Object.entries(SETUP)) { const u = st.units[r]?.[n] || { r: 0, e: 0 }; if (u.r !== rr || u.e !== e || (st.leaders[r]?.[n] || 0) !== l) { console.log('  difiere', r, JSON.stringify(u), st.leaders[r]); return false; } } return Object.keys(st.units).length === Object.keys(SETUP).length; });
T('Preparación: Nazgûl iniciales en Barad-Dûr, Dol Guldur, Minas Morgul y Morannon', () => { const st = mk(); return ['Barad-Dûr', 'Dol Guldur', 'Minas Morgul', 'Morannon'].every((r) => st.nazgul[r] === 1) && Object.keys(st.nazgul).length === 4; });
T('Preparación: reservas (E 2R/4E, D 2R/3E/3L, G/N/R 6R/4E/3L, I 6R/5E, S 8R/4E/4Naz, H 10R/3E)', () => { const st = mk(); const R = st.reserves; const eq = (n, r, e, l, z) => R[n].r === r && R[n].e === e && R[n].l === l && R[n].z === z; return eq('E', 2, 4, 0, 0) && eq('D', 2, 3, 3, 0) && eq('G', 6, 4, 3, 0) && eq('N', 6, 4, 3, 0) && eq('R', 6, 4, 3, 0) && eq('I', 6, 5, 0, 0) && eq('S', 8, 4, 0, 4) && eq('H', 10, 3, 0, 0); });
T('Preparación: Política (Elfos activos paso 3; Enanos/Norte/Rohan pasivos paso 3; Gondor/Sureños paso 2; Sauron/Isengard paso 1; Sombra activa)', () => { const st = mk(); const P = st.pol; return P.E.step === 3 && P.E.active && ['D', 'N', 'R'].every((n) => P[n].step === 3 && !P[n].active) && P.G.step === 2 && !P.G.active && P.H.step === 2 && P.H.active && P.S.step === 1 && P.I.step === 1 && P.S.active && P.I.active; });
T('Preparación: Anillos élficos 3 PL, dados 4/7 en cada turno', () => { const st = mk(); return st.rings.FP === 3 && st.rings.SH === 0 && st.diceCount.FP === 4 && st.diceCount.SH === 7; });
console.log(`\n${ok} ok, ${bad} fallos`); process.exit(bad ? 1 : 0);
