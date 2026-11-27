import assert from 'node:assert/strict';
import { newMatch, legalActions, apply, actorOf } from '../src/game.js';
import * as W from '../src/wome.js';
let used = {}, err = 0;
for (let seed = 1; seed <= 30; seed++) {
  const st = newMatch({ seed, wome: true }); let n = 0;
  try {
    while (!st.winner && n++ < 4000) {
      const who = actorOf(st); const la = legalActions(st, who); if (!la.length) break;
      const w = la.filter((a) => a.t.startsWith('w')); const a = (w.length && Math.random() < .6) ? w[Math.floor(Math.random() * w.length)] : la[Math.floor(Math.random() * la.length)];
      used[a.t] = (used[a.t] || 0) + 1; apply(st, a);
    }
  } catch (e) { err++; console.log('ERR seed', seed, e.stack.split('\n').slice(0, 3).join(' | ')); }
}
console.log('wome sim', err, 'errores', JSON.stringify(used));
{ const st = newMatch({ seed: 7, wome: true }); const A = await import('../src/wome_act.js'); st.fellowship.known = 'Moria'; A.enter(st, 'eagles'); W.startTurnWome(st);
  st.wome.fdieNext.FP = true; W.startTurnWome(st); assert.equal(st.wome.fdie.FP, true);
  st.phase = 'actions'; st.toAct = 'FP'; st.dice.FP = [{ f: 'faction:recruit', used: false, i: 0 }];
  const la = legalActions(st, 'FP'); assert.ok(la.some((a) => a.t === 'wRecruit' && a.kind === 'eagles'));
  const before = W.figCount(st, 'eagles'); apply(st, la.find((a) => a.t === 'wRecruit' && a.kind === 'eagles')); assert.equal(W.figCount(st, 'eagles'), before + 1); }
console.log('wome unit OK');
{ const A = await import('../src/wome_act.js'); const { EFF } = await import('../src/wome_fx.js');
  const st = newMatch({ seed: 11, wome: true }); st.comp.Trancos = { region: 'Edoras' }; assert.ok(A.enter(st, 'deadmen')); assert.equal(W.figsAt(st, 'deadmen', 'Erech'), 2);
  W.recruitSpotsFor; A.recruit(st, 'deadmen'); assert.equal(W.figCount(st, 'deadmen'), 3);
  st.units['Dagorlad'] = { S: { r: 3, e: 0 } }; const total = () => W.figCount(st, 'deadmen') + st.wome.res.deadmen; EFF['Wraiths of Fear'].run(st, 'FP'); assert.equal(total(), 8, 'figuras conservadas (reserva+mapa)');
  const st2 = newMatch({ seed: 12, wome: true }); st2.fellowship.known = 'Moria'; A.enter(st2, 'eagles'); st2.units['Orthanc'] = { I: { r: 2, e: 0 } }; st2.nazgul = { Orthanc: 2 }; EFF['Upon the Nazgûl They Bore'].run(st2, 'FP'); assert.equal(W.figCount(st2, 'eagles') + st2.wome.res.eagles, 8); }
console.log('wome efectos OK');
// --- Llamada a la batalla ---
{
  const C = await import('../src/wome_ctb.js'); const W = await import('../src/wome.js'); const G = await import('../src/game.js');
  const st = G.newMatch({ wome: true, seed: 5 });
  st.wome.play.ents = true; st.wome.play.dunl = true;
  W.placeFig(st, 'ents', 'Fangorn', 2); W.placeFig(st, 'dunl', 'Tierras Brunas del Sur', 2);
  const R = 'Tierras Brunas del Sur'; st.units[R] = { I: { r: 2, e: 0 } };
  st.units['Fangorn'] = { R: { r: 2, e: 0 } };
  const B = { ctbUsed: {} };
  const av = C.ctbAvail(st, 'SH', R, B); assert(av.includes('Old Hatred') && av.includes('Fierce Folk'), 'ctb SH avail ' + av);
  const log = C.ctbPre(st, R, 'SH', 'Old Hatred', { opts: {}, slot: 'A', hit: () => {}, killFpLeader: () => null });
  assert(log.dice.length === 2, 'old hatred dice');
  console.log('wome ctb OK');
}
