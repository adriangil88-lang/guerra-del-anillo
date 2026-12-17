import { newMatch } from '../src/game.js';
import { FP, SH } from '../src/engine1.js';
import { combatRound, sideForce, fieldBattle } from '../src/engine3.js';
let ok = 0, bad = 0; const T = (n, c, x = '') => { if (c) ok++; else { bad++; console.log('FALLO', n, x); } };
const R = 'Edoras';
{ const st = newMatch({ seed: 7, humans: [], kome: true }); st.units = { [R]: { R: { r: 3, e: 0 } } }; st.comp = { 'Théoden': { region: R } }; st.battle = { r: R, rounds: 1 };
  T('Théoden: Liderazgo 3 en la 1ª ronda', sideForce(st, R, FP).lead === 3); st.battle.rounds = 2; T('Théoden: Liderazgo 1 después', sideForce(st, R, FP).lead === 1); st.battle = null; }
{ const st = newMatch({ seed: 7, humans: [], kome: true }); st.units = { [R]: { S: { r: 5, e: 0 }, R: { r: 1, e: 0 } } }; st.leaders = {}; st.comp = {}; st.minions = {}; st.control = {}; st.besieged = {};
  let a = 0, b = 0; for (let i = 0; i < 400; i++) { st.rngState = 1000 + i; a += combatRound(st, R, SH, {}).rolls.att.hits; st.rngState = 1000 + i; b += combatRound(st, R, SH, { rollModA: 1 }).rolls.att.hits; }
  T('rollMod +1 solo aumenta los impactos', b > a, a + ' ' + b); }
let kome = 0, runs = 0;
for (let sd = 1; sd <= 60; sd++) { const st = newMatch({ seed: sd, humans: [], kome: true }); st.units = { [R]: { S: { r: 4, e: 0 }, H: { r: 2, e: 0 }, I: { r: 2, e: 0 }, N: { r: 2, e: 0 }, R: { r: 3, e: 0 } } };
  st.leaders = {}; st.minions = { serp: R, mirk: R, ugl: R }; st.leaders[R] = { H: 2, S: 1, I: 1 }; st.comp = { Brand: { region: R } }; st.kome.sov.Brand.st = sd % 2 ? 'awake' : 'corrupt'; if (sd % 2 === 0) delete st.comp.Brand; st.control = {}; st.besieged = {};
  try { fieldBattle(st, R, SH); runs++; kome += JSON.stringify(st.battle?.log || st.lastBattle || st.log || '').includes('kome') ? 1 : 0; } catch (e) { T('batalla ' + sd, false, e.message); break; } }
T('60 batallas con KoME sin errores', runs === 60, runs); console.log('con habilidad registrada:', kome);
console.log(`${ok} ok, ${bad} fallos`); process.exit(bad ? 1 : 0);
