import assert from 'node:assert';
import { newMatch, legalActions, apply, actorOf } from '../src/game.js';
import { EFF } from '../src/wome_fx.js';
import * as W from '../src/wome.js';
import * as WA from '../src/wome_act.js';
import * as LE from '../src/lome_events.js';
const mk = (o = {}) => { const st = newMatch({ seed: 7, humans: [], ...o }); st.phase = 'actions'; st.toAct = 'SH'; st.passed = { FP: false, SH: false }; return st; };
{ // Los Muertos siempre juntos
  const st = mk({ wome: true }); st.wome.play.deadmen = true; W.placeFig(st, 'deadmen', 'Erech', 2); W.placeFig(st, 'deadmen', 'Lamedon', 1);
  assert.equal(Object.keys(st.wome.fig.deadmen).length, 1, 'reclutas se unen al Ejército'); W.moveFig(st, 'deadmen', 'Erech', 'Lamedon', 1);
  assert.equal(st.wome.fig.deadmen.Lamedon, 3, 'se mueven todos juntos'); }
{ // Puerta Oscura: Erech adyacente a Abismo de Helm, Oestemnet y Edoras para Compañeros y Muertos
  const st = mk({ wome: true }); assert.ok(!W.adjN(st, 'Erech', 'comp').includes('Oestemnet')); st.wome.table.FP.push(W.FCARDS.FP.findIndex((c) => c.title === 'The Dark Door'));
  for (const r of ['Abismo de Helm', 'Oestemnet', 'Edoras']) assert.ok(W.adjN(st, 'Erech', 'dead').includes(r) && W.adjN(st, r, 'comp').includes('Erech')); assert.ok(!W.adjN(st, 'Erech', 'army').includes('Oestemnet')); }
{ // Muerte a los Forgoil: ataque con Montañeses como Regulares de Isengard
  const st = mk({ wome: true }); st.wome.play.dunl = true; st.pol.I.step = 0; st.pol.R.step = 0; st.wome.fig.dunl = { Enedwaith: 2 }; st.wome.res.dunl = 6; st.units.Enedwaith = { I: { r: 1, e: 0 } }; st.units['Drúwaith Iaur'] = { R: { r: 2, e: 0 } };
  EFF['Death to the Forgoil'].run(st, 'SH'); assert.equal(actorOf(st), 'SH'); const a = legalActions(st, 'SH')[0]; assert.equal(a.t, 'forgoil'); let n = 0; apply(st, a); while (st.battle && n++ < 30) apply(st, legalActions(st, actorOf(st))[0]);
  assert.ok(!st.forgoilTmp && !st.forgoil, 'sin estado residual'); }
{ // Naves de gran calado
  const st = mk({ wome: true }); st.wome.play.corsairs = true; st.wome.fig.corsairs = { Umbar: 2 }; st.wome.res.corsairs = 5; st.units.Umbar = { H: { r: 3, e: 0 } }; st.pol.H.step = 0;
  EFF['Ships of Great Draught'].run(st, 'SH'); WA.shipsStart(st, LE.startPick); assert.ok(st.pick && st.pick.cont === 'shipsMode'); let n = 0; while ((st.pick || st.forgoil || st.battle) && n++ < 30) apply(st, legalActions(st, actorOf(st))[0]);
  assert.ok(!st.ships); }
{ // Mover Nazgûl y Siervos: varios con un dado
  const st = mk(); st.dice.SH = [{ f: 'char', used: false }]; st.dice.FP = [{ f: 'event', used: true }]; st.minions = { rey: 'Angmar', boca: 'Barad-Dûr' }; st.leaders.Angmar = { S: 2 }; st.leaders['Barad-Dûr'] = { S: 2 };
  const t = legalActions(st, 'SH'); assert.ok(t.some((a) => a.t === 'mmove' && a.minion === 'rey') && t.some((a) => a.t === 'mmove' && a.minion === 'boca'));
  apply(st, t.find((a) => a.minion === 'rey' && a.to === 'Dol Guldur')); assert.equal(st.minions.rey, 'Dol Guldur'); assert.ok(st.nm && !st.dice.SH.every((d) => !d.used)); assert.ok(legalActions(st, 'SH').some((a) => a.t === 'endNM')); }
{ // Un Siervo acompaña al ejército cuando su Liderazgo se va con él
  const st = mk(); st.minions = { boca: 'Barad-Dûr' }; st.leaders['Barad-Dûr'] = { S: 2 }; st.units['Barad-Dûr'] = { S: { r: 3, e: 0 } }; st.pol.S.step = 0;
  import('../src/engine2.js').then((M) => { M.moveForces(st, 'Barad-Dûr', 'Gorgoroth', { units: { S: { r: 3, e: 0 } }, leaders: { S: 2 } }); assert.equal(st.minions.boca, 'Gorgoroth'); console.log('rules2 OK'); }); }
