import { newMatch, legalActions, apply } from '../src/game.js';
let ok = 0, bad = 0; const T = (n, c, x = '') => { if (c) ok++; else { bad++; console.log('FALLO', n, x); } };
const mk = () => { const st = newMatch({ seed: 5, humans: [] }); st.phase = 'actions'; st.toAct = 'FP'; st.table = { FP: [], SH: [] }; st.passed = { FP: false, SH: false }; return st; };
{ const st = mk(); st.table.SH.push({ d: 'strat', i: 8 }); st.dice = { FP: [{ f: 'char', used: false }, { f: 'will', used: false }], SH: [{ f: 'army', used: false }] };
  const a = legalActions(st, 'FP').filter((x) => x.t === 'tblForce'); T('Locura de Denethor: sólo con dado de Voluntad si no hay Gandalf/Aragorn en Minas Tirith', a.length === 1 && a[0].die === 1);
  st.comp = { Aragorn: { region: 'Minas Tirith' } }; T('con Aragorn en Minas Tirith cualquier dado', legalActions(st, 'FP').filter((x) => x.t === 'tblForce').length === 2);
  apply(st, a[0]); T('se descarta de la mesa', !st.table.SH.length && st.dice.FP[1].used); }
{ const st = mk(); st.table.FP.push({ d: 'strat', i: 15 }); st.toAct = 'SH'; st.dice = { FP: [], SH: [{ f: 'army', used: false }] }; st.cards.SH.hand = [{ d: 'strat', i: 3 }, { d: 'char', i: 2 }];
  const a = legalActions(st, 'SH').filter((x) => x.t === 'tblForce'); T('Tom Bombadil: la Sombra necesita un dado + Evento de Ejército y de Personaje', a.length === 1);
  apply(st, a[0]); T('la Sombra descarta una carta de cada tipo y la carta persistente sale', !st.table.FP.length && st.cards.SH.discard.some((c) => c.d === 'strat' && c.i === 3) && st.cards.SH.discard.some((c) => c.d === 'char' && c.i === 2)); }
{ const st = mk(); st.table.FP.push({ d: 'strat', i: 15 }); st.toAct = 'SH'; st.dice = { FP: [], SH: [{ f: 'army', used: false }] }; st.cards.SH.hand = [{ d: 'strat', i: 3 }];
  T('sin carta de Personaje no puede forzar', !legalActions(st, 'SH').some((x) => x.t === 'tblForce')); }
{ const st = mk(); st.table.SH.push({ d: 'char', i: 4 }); st.dice = { FP: [{ f: 'char', used: false }], SH: [{ f: 'army', used: false }] }; st.rings = { FP: 1, SH: 0 }; st.ringUsed = { FP: false, SH: false };
  const a = legalActions(st, 'FP').filter((x) => x.t === 'tblForce'); T('Palantír de Orthanc: dado cualquiera + Anillo Élfico', a.length === 1 && a[0].ring); apply(st, a[0]); T('gasta el Anillo y se descarta', st.rings.FP === 0 && !st.table.SH.length); }
console.log(`${ok} ok, ${bad} fallos`); process.exit(bad ? 1 : 0);
