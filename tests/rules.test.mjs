import assert from 'node:assert/strict';
import { newMatch, legalActions, apply, actorOf } from '../src/game.js';
import * as M from '../src/engine2.js';
import { REG } from '../src/engine1.js';
const st = newMatch({ seed: 1 });
// política inicial
assert.equal(st.pol.R.step, 3); assert.equal(st.pol.S.step, 1); assert.equal(st.pol.E.active, true); assert.equal(st.pol.R.active, false);
// reservas
assert.equal(st.reserves.S.z, 4);
// nación pasiva no recluta
assert.equal(M.canRecruitIn(st, 'G', 'Minas Tirith'), false);
st.pol.G.step = 0; assert.equal(M.canRecruitIn(st, 'G', 'Minas Tirith'), true);
// activación solo avanza si activa (PL) salvo forzado
st.pol.D.active = false; assert.equal(M.politicalAdvance(st, 'D', 1, false), false); assert.equal(st.pol.D.step, 3);
M.politicalAdvance(st, 'D', 1, true); assert.equal(st.pol.D.step, 2); assert.equal(st.pol.D.active, true);
// no beligerante no cruza fronteras de otra nación
assert.equal(M.canEnter(st, 'Rivendel', 'Moria', ['E']), false);
// valores de PV
assert.equal(M.settlementPV('Minas Tirith'), 2); assert.equal(M.settlementPV('Edoras'), 1);
// límite de apilamiento
const st2 = newMatch({ seed: 2 }); st2.units['Edoras'] = { R: { r: 8, e: 4 } }; M.enforceStacking(st2, 'Edoras', 'FP'); assert.equal(M.armyCount(st2, 'Edoras'), 10);
// 60 partidas aleatorias sin excepciones
for (let g = 0; g < 20; g++) { const s = newMatch({ seed: g }); let n = 0; while (!s.winner && n++ < 3000) { const who = actorOf(s); const la = s.phase === 'assign' ? legalActions(s, 'SH') : legalActions(s, who); if (!la.length) { if (s.phase === 'community') { apply(s, { t: 'endCommunity' }); continue; } break; } apply(s, la[Math.floor(Math.random() * la.length)]); } }
console.log('tests OK');

// Sirvientes de la Sombra: entrada con Alistar según las cartas (PrintSheets SP Minion1)
{ const G = await import('../src/game.js'); const st = G.newMatch({ seed: 3 }); st.phase = 'actions'; st.toAct = 'SH';
  st.pol.I.step = 0; st.dice.SH = [{ f: 'muster', used: false }]; const acts = G.legalActions(st, 'SH').filter((a) => a.t === 'minion');
  console.assert(acts.some((a) => a.minion === 'saruman' && a.region === 'Orthanc'), 'Saruman puede entrar en Orthanc');
  const d0 = st.diceCount.SH; G.apply(st, acts.find((a) => a.minion === 'saruman')); console.assert(st.minions.saruman === 'Orthanc' && st.diceCount.SH === d0 + 1 && st.leaders.Orthanc.I >= 1, 'Saruman en juego, +1 dado, +1 liderazgo'); }
// auditoría: ejército de la Sombra que entra en región de nación PL la activa; un dado mueve todos los Nazgûl de una región
{ const s2 = newMatch({ seed: 5 }); s2.pol.R.active = false; s2.units['Edoras'] = s2.units['Edoras'] || {};
  s2.units['Fangorn'] = { I: { r: 2, e: 0 } }; M.moveForces(s2, 'Fangorn', 'Edoras', { units: { I: { r: 2, e: 0 } } });
  assert.equal(s2.pol.R.active, true, 'activación por entrada de ejército enemigo');
  s2.phase = 'actions'; s2.toAct = 'SH'; s2.nazgul = { Orthanc: 3 }; s2.dice.SH = [{ f: 'char', used: false, i: 0 }];
  const na = legalActions(s2, 'SH').find((a) => a.t === 'nazgul' && a.to === 'Dol Guldur'); assert.ok(na && na.all);
  apply(s2, na); assert.equal(s2.nazgul['Dol Guldur'], 3); }
console.log('audit OK');
