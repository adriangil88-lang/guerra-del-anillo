// Tests de The Fate of Erebor (opts.erebor): tablero, despliegue, cartas
import { newMatch, legalActions, apply } from '../src/game.js';
import { REG } from '../src/engine1.js';
import * as C from '../src/cards.js';
import * as M from '../src/engine2.js';
let ok = 0, bad = 0; const T = (n, c, x = '') => { if (c) ok++; else { bad++; console.log('FALLO', n, x); } };
const st = newMatch({ seed: 5, erebor: true });
const u = (r) => JSON.stringify(st.units[r] || {});
T('Erebor: sin Enanos, 2 Regulares de Sauron', st.units['Erebor']?.S?.r === 2 && !st.units['Erebor']?.D, u('Erebor'));
T('Erebor: Fortaleza de Sauron (nación S, plaza fuerte)', REG['Erebor'].nation === 'S' && M.isStronghold('Erebor') && M.settlementOwner(st, 'Erebor') === 'SH');
T('Valle: sin unidades, Fortificación, sin Nación', !st.units['Valle'] && REG['Valle'].settlement === 'fort' && REG['Valle'].nation === null);
T('Carroca: 2 Reg + 1 Líder del Norte', st.units['Carroca']?.N?.r === 2 && st.leaders['Carroca']?.N === 1);
T('Colinas de Hierro: Ciudad, 2 Reg + 1 Líder Enano', REG['Colinas de Hierro'].settlement === 'C' && st.units['Colinas de Hierro']?.D?.r === 2 && st.leaders['Colinas de Hierro']?.D === 1);
T('Ered Luin: 2 Reg Enanos', st.units['Ered Luin']?.D?.r === 2);
T('Nación Enana activa al inicio', st.pol.D.active === true);
T('Reservas: Enanos 1/5/3, Sauron 6/4/-/4 (total fichas conservado)', st.reserves.D.r === 1 && st.reserves.D.e === 5 && st.reserves.D.l === 3 && st.reserves.S.r === 6 && st.reserves.S.e === 4);
// conservación de fichas respecto al juego base
const tot = (s, n) => { let r = s.reserves[n].r, e = s.reserves[n].e, l = s.reserves[n].l; for (const g of Object.keys(s.units)) { r += s.units[g][n]?.r || 0; e += s.units[g][n]?.e || 0; } for (const g of Object.keys(s.leaders)) l += s.leaders[g][n] || 0; return [r, e, l]; };
const base = newMatch({ seed: 5 });
for (const n of ['D', 'N', 'S']) T('Conservación de fichas ' + n, JSON.stringify(tot(st, n)) === JSON.stringify(tot(base, n)), JSON.stringify([tot(st, n), tot(base, n)]));
T('Partida base no queda contaminada (Erebor enano)', base.units['Erebor']?.D?.r === 1 && REG['Erebor'].nation === 'D' && REG['Valle'].settlement === 'C');
// cartas
const mk = () => newMatch({ seed: 9, erebor: true });
{ const s = mk(); const e = C.EFFECTS.eSH7; T('Bardings jugable', e.ok(s, 'FP')); const o = e.opts(s, 'FP'); T('Bardings: opciones solo adyacentes a Valle', o.length > 0 && o.every((x) => REG['Valle'].adj.includes(x.id.split('|')[0])), JSON.stringify(o.map((x) => x.id)));
  const op = o.find((x) => x.id.endsWith('|e')); const n0 = s.reserves.N.e, l0 = s.reserves.N.l; const h0 = s.cards.FP.strat.length; e.run(s, 'FP', op.id); const r = op.id.split('|')[0];
  T('Bardings: coloca Élite y Líder del Norte y roba Estrategia', s.units[r]?.N?.e === 1 && s.leaders[r]?.N === 1 && s.reserves.N.e === n0 - 1 && s.reserves.N.l === l0 - 1 && s.cards.FP.strat.length === h0 - 1); }
{ const s = mk(); const e = C.EFFECTS.eSH21; const o = e.opts(s, 'FP'); e.run(s, 'FP', o[0].id); const r = o[0].id.split('|')[0]; T('Enanos de las Colinas de Hierro: unidad + Líder enanos', s.units[r]?.D && s.leaders[r]?.D >= 1); }
{ const s = mk(); s.units['Valle'] = { N: { r: 1, e: 0 } }; T('Bardings: con Ejército PL en Valle, Valle es destino válido', C.EFFECTS.eSH7.opts(s, 'FP').some((x) => x.id.startsWith('Valle|'))); }
{ const s = mk(); s.units['Brezal Marchito'] = { S: { r: 1, e: 0 } }; T('Bardings: no en regiones con ejército enemigo', !C.EFFECTS.eSH7.opts(s, 'FP').some((x) => x.id.startsWith('Brezal'))); }
{ const s = mk(); const e = C.EFFECTS.ePL14; e.run(s, 'SH', 'Erebor'); T('Orcos: 3 Regulares en Dol Guldur y 3 en Erebor', s.units['Erebor'].S.r === 5 && s.units['Dol Guldur'].S.r === 8, JSON.stringify([s.units['Erebor'], s.units['Dol Guldur']])); T('Orcos: opciones Gundabad/Erebor', e.opts(s, 'SH').length === 2); }
{ const s = mk(); const e = C.EFFECTS.ePL6; const o = e.opts(s, 'SH'); T('Monstruos: opción A + 3 opciones B', o.length === 4); e.run(s, 'SH', 'B|Brezal Marchito');
  T('Monstruos B: 1 Regular en cada una de las 3 regiones y 1 Élite en la elegida', ['Bosque Negro Occidental', 'Bosque Negro Septentrional', 'Brezal Marchito'].every((r) => s.units[r]?.S?.r === 1) && s.units['Brezal Marchito'].S.e === 1);
  const s2 = mk(); e.run(s2, 'SH', 'A'); T('Monstruos A', s2.units['Angmar'].S.r === 1 && s2.units['Landas de Etten'].S.r === 1 && s2.units['Colinas del Viento'].S.r === 1 && s2.units['Bosque de los Trolls'].S.e === 1); }
{ const s = mk(); T('Textos FE activos', C.CARD_TEXT.eSH7.title === 'Los Bardings'); const b = newMatch({ seed: 9 }); T('Textos base restaurados', C.CARD_TEXT.eSH7.title !== 'Los Bardings'); }
{ // Libro de Mazarbul + Cuentas: Compañero en Ered Luin
  const s = mk(); s.comp['Gimli'] = { region: 'Ered Luin' }; s.fellowship.members = s.fellowship.members.filter((m) => m !== 'Gimli'); s.pol.D.step = 2; const e = C.EFFECTS.eSH9; e.run(s, 'FP');
  let g = 0; while (s.pick && g++ < 20) { const a = legalActions(s, s.pick.side).filter((x) => x.t === 'pick'); const m = a.find((x) => /Ered Luin|__end|__go/.test(String(x.v))) || a[a.length - 1]; if (!m) break; apply(s, m); }
  T('Libro de Mazarbul FE: Enanos «En Guerra» y 3.ª unidad en Ered Luin', s.pol.D.step === 0 && (s.units['Ered Luin']?.D?.r + (s.units['Ered Luin']?.D?.e || 0)) === 3, JSON.stringify([s.pol.D, s.units['Ered Luin'], s.pick?.title])); }
// Puntos de victoria (FE: Erebor Fortaleza de Sauron; Colinas de Hierro Ciudad; Valle Fortificación sin Nación)
import { checkVictory } from '../src/engine4.js';
{ const s = mk(); checkVictory(s); T('PV inicial 0/0', s.vp.FP === 0 && s.vp.SH === 0);
  s.control['Erebor'] = 'FP'; checkVictory(s); T('FE: FP captura Erebor = +2 PV para FP', s.vp.FP === 2 && s.vp.SH === 0, JSON.stringify(s.vp));
  const s2 = mk(); s2.control['Colinas de Hierro'] = 'SH'; checkVictory(s2); T('FE: Sombra captura Colinas de Hierro (Ciudad) = +1 PV', s2.vp.SH === 1, JSON.stringify(s2.vp));
  const s3 = mk(); s3.control['Valle'] = 'SH'; checkVictory(s3); T('FE: Valle (Fortificación sin Nación) no da PV', s3.vp.SH === 0 && s3.vp.FP === 0);
  const s4 = newMatch({ seed: 3 }); s4.control['Valle'] = 'SH'; checkVictory(s4); T('Base: Valle (Ciudad del Norte) = +1 PV Sombra', s4.vp.SH === 1); }
{ const s = mk(); T('Valle sin nación: no activa Naciones al entrar un ejército', REG['Valle'].nation === null); T('Sauron controla Erebor desde el inicio (sin PV para la Sombra)', M.settlementOwner(s, 'Erebor') === 'SH'); }
console.log(`${ok} ok, ${bad} fallos`); process.exit(bad ? 1 : 0);
