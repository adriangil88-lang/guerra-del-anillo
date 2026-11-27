import assert from 'node:assert/strict';
import { newMatch, legalActions, apply, actorOf } from '../src/game.js';
import * as LM from '../src/lome.js';
// 1) dados especiales: añadir en juego Elrond y Galadriel y Gandalf Narya
let st = newMatch({ seed: 4, lome: true });
LM.setInPlay(st, 'narya', true); LM.setInPlay(st, 'elrond', true); LM.setInPlay(st, 'galadriel', true); LM.setInPlay(st, 'balrog', true); LM.setInPlay(st, 'gothmog', true);
let n = 0, chooses = 0, err = 0;
for (let i = 0; i < 30 && !st.winner; i++) {
  let guard = 0; while (!st.winner && guard++ < 3000) {
    const who = actorOf(st); const la = legalActions(st, who); if (!la.length) break;
    if (st.lome.choose.length) { chooses++; const c = st.lome.choose[0]; assert.ok(c.opts.length >= 1); const opts = c.opts.map((k) => st.lome.rolled[c.side][k]); if (opts.some((o) => o.f === 'eye')) assert.ok(opts.every((o) => o.f === 'eye'), 'ojo obligatorio'); }
    const a = la[Math.floor(Math.random() * la.length)]; apply(st, a); if (st.turn > 4) break;
  }
}
const names = [...st.dice.FP, ...st.dice.SH].filter((d) => d.sp).map((d) => d.sp);
console.log('lome dados OK', { chooses, special: names });
// 2) Nenya: cancelar loseta de Caza (humano PL con pausa)
{ let pend = 0, used = 0, stuck = 0, e2 = 0;
  for (let seed = 1; seed <= 40; seed++) { const s2 = newMatch({ seed, lome: true, humans: ['FP'] }); LM.setInPlay(s2, 'galadriel', true); let g = 0;
    try { while (!s2.winner && g++ < 3000) { const who = actorOf(s2); const la = legalActions(s2, who); if (!la.length) { stuck++; break; }
      if (s2.huntPending) { pend++; const a = la.find((x) => x.v === 'nenya') || la[0]; if (a.v === 'nenya') used++; apply(s2, a); continue; }
      apply(s2, la[Math.floor(Math.random() * la.length)]); } } catch (x) { e2++; console.log(x.stack.split('\n').slice(0, 3).join('|')); } }
  assert.equal(stuck, 0); assert.equal(e2, 0); console.log('lome nenya OK', { pend, used }); }
// 3) Vilya: conservar un dado recién usado
{ let seen = 0, e3 = 0;
  for (let seed = 1; seed <= 30; seed++) { const s3 = newMatch({ seed, lome: true }); LM.setInPlay(s3, 'elrond', true); let g = 0;
    try { while (!s3.winner && g++ < 3000) { const who = actorOf(s3); const la = legalActions(s3, who); if (!la.length) break;
      const v = la.find((x) => x.t === 'vilya'); if (v) { seen++; const u0 = s3.dice.FP.filter((d) => !d.used).length; apply(s3, v); assert.equal(s3.dice.FP.filter((d) => !d.used).length, u0 + 1); assert.equal(s3.lome.rings.vilya, 'SH'); break; }
      apply(s3, la[Math.floor(Math.random() * la.length)]); } } catch (x) { e3++; console.log(x.stack.split('\n').slice(0, 3).join('|')); } }
  assert.equal(e3, 0); assert.ok(seen > 0, 'vilya nunca disponible'); console.log('lome vilya OK', seen); }
// 3) Elrond/Galadriel: entrada con dado de Reclutamiento y eliminación si la Sombra controla el asentamiento
{ const s3 = newMatch({ seed: 7, lome: true }); s3.phase = 'actions'; s3.toAct = 'FP';
  s3.pol.E.step = 0; s3.dice.FP = [{ f: 'muster', used: false }, { f: 'muster', used: false }];
  const la = legalActions(s3, 'FP').filter((a) => a.t === 'lEnter');
  assert.ok(la.some((a) => a.who === 'elrond') && la.some((a) => a.who === 'galadriel'), 'lEnter disponible');
  apply(s3, la.find((a) => a.who === 'elrond')); assert.ok(s3.lome.inPlay.elrond);
  s3.control = { Rivendel: 'SH' }; apply(s3, { t: 'pass' });
  assert.ok(!s3.lome.inPlay.elrond && s3.lome.eliminated.elrond, 'Elrond eliminado');
  console.log('lome elrond OK'); }
{ const s4 = newMatch({ seed: 9, lome: true }); s4.phase = 'actions'; s4.toAct = 'SH'; s4.pol.S.step = 0; s4.dice.SH = [{ f: 'muster', used: false }, { f: 'muster', used: false }];
  const la = legalActions(s4, 'SH').filter((a) => a.t === 'lEnter'); assert.ok(la.some((a) => a.who === 'balrog') && la.some((a) => a.who === 'gothmog'));
  const e0 = s4.pol.E.step; apply(s4, la.find((a) => a.who === 'balrog')); assert.ok(s4.lome.inPlay.balrog && s4.pol.E.step < e0 || s4.pol.E.step === 0);
  console.log('lome balrog/gothmog OK'); }
{ const s5 = newMatch({ seed: 11, lome: true }); s5.phase = 'actions'; s5.toAct = 'SH';  s5.fellowship.region = 'Bree'; s5.fellowship.mordorStep = 0; s5.dice.SH = [{ f: 'muster', used: false }, { f: 'muster', used: false }];
  const la = legalActions(s5, 'SH'); assert.ok(la.some((a) => a.minion === 'jefe'), 'jefe'); assert.ok(la.some((a) => a.minion === 'bocaN'), 'bocaN');
  console.log('lome minions OK'); }
{ const s6 = newMatch({ seed: 12, lome: true }); s6.phase = 'actions'; s6.toAct = 'SH'; s6.pol.S.step = 0; s6.dice.SH = [{ f: 'muster', used: false }, { f: 'balrog', used: false, sp: 'balrog' }, { f: 'balrog', used: false, sp: 'balrog' }];
  apply(s6, legalActions(s6, 'SH').find((a) => a.t === 'lEnter' && a.who === 'balrog'));
  let la = legalActions(s6, 'SH'); assert.ok(la.some((a) => a.what === 'activate') && !la.some((a) => a.what === 'move'));
  apply(s6, la.find((a) => a.what === 'activate')); s6.toAct = 'SH'; la = legalActions(s6, 'SH'); assert.ok(la.some((a) => a.what === 'move'));
  const mv = la.find((a) => a.what === 'move'); apply(s6, mv); assert.equal(s6.lome.pos.balrog, mv.to);
  console.log('lome balrog uso OK'); }
{ const s7 = newMatch({ seed: 21, lome: true }); assert.equal(s7.hunt.pool.filter((t) => t.smeagol).length, 2);
  s7.hunt.top = [{ v: 0, smeagol: true, once: true }]; const F = await import('../src/engine4.js');
  const t = F.drawTile(s7); const r = F.resolveTile(s7, t, 3, {}); assert.ok(r.smeagol && s7.fellowship.guide === 'Sméagol' && s7.fellowship.members.includes('Sméagol') && r.dmg === 0);
  assert.ok(F.guideLevel(s7) >= 1, 'nivel dinámico');
  s7.fellowship.members = ['Sméagol']; s7.phase = 'actions'; s7.toAct = 'FP'; s7.dice.FP = [{ f: 'army', used: false }]; apply(s7, { t: 'discard', die: 0 });
  assert.equal(s7.fellowship.guide, 'Gollum'); assert.equal(s7.fellowship.members.length, 0); assert.ok(!s7.lome.weShallGetIt);
  console.log('lome smeagol OK'); }
{ const s8 = newMatch({ seed: 5, lome: true, naryaGuide: true }); assert.ok(s8.lome.inPlay.narya); const s9 = newMatch({ seed: 5, lome: true }); assert.ok(!s9.lome.inPlay.narya); console.log('lome narya guía OK'); }
{ const F = await import('../src/engine4.js'); const s10 = newMatch({ seed: 31, lome: true }); LM.setInPlay(s10, 'balrog', true); s10.lome.pos = { balrog: s10.fellowship.region }; s10.fellowship.hidden = false;
  s10.hunt.top = [{ v: 'eye' }]; const o = F.fireShadow(s10); assert.ok(o.eye && o.balrog === 'eliminado' && !s10.lome.inPlay.balrog && s10.fellowship.guide !== 'Gandalf el Gris'); console.log('lome fuego y sombra OK'); }
{ let ok = 0; for (let seed = 1; seed < 40 && !ok; seed++) { const s11 = newMatch({ seed, lome: true, humans: ['FP', 'SH'] }); s11.fellowship.members = []; s11.fellowship.guide = 'Gollum'; s11.lome.weShallGetIt = true;
    s11.phase = 'actions'; s11.toAct = 'FP'; s11.dice.FP = [{ f: 'char', used: false }]; s11.huntBox.SH = 5; s11.hunt.top = [{ v: 1 }, { v: 2 }];
    apply(s11, legalActions(s11, 'FP').find((a) => a.t === 'fmove'));
    if (s11.huntPending) { ok = 1; assert.equal(s11.huntPending.stage, 'wsgi'); assert.equal(actorOf(s11), 'SH'); apply(s11, { t: 'huntChoice', v: 'wsgi' }); assert.ok(!s11.lome.weShallGetIt); if (s11.huntPending) { assert.ok(s11.huntPending.opts.includes('gollum')); apply(s11, { t: 'huntChoice', v: 'gollum' }); } assert.ok(!s11.huntPending); } }
  assert.ok(ok); console.log('lome we shall get it OK'); }
{ const s12 = newMatch({ seed: 14, lome: true }); s12.minions = { jefe: 'Angmar' }; s12.leaders.Angmar = { S: 1 }; LM.setInPlay(s12, 'wkChief', true);
  s12.phase = 'actions'; s12.toAct = 'FP'; s12.fellowship.hidden = true; s12.fellowship.region = 'Bree'; s12.fellowship.progress = 1; s12.dice.FP = [{ f: 'char', used: false }];
  const dc = legalActions(s12, 'FP').find((a) => a.t === 'declare'); if (dc) { apply(s12, dc); assert.equal(s12.minions.jefe, 'Bree'); assert.ok(!s12.leaders.Angmar?.S); } console.log('lome jefe OK'); }
{ const s13 = newMatch({ seed: 15, lome: true }); s13.minions = { jefe: 'Angmar' }; s13.leaders.Angmar = { S: 1 }; LM.setInPlay(s13, 'wkChief', true); s13.pol.S.step = 0; s13.pol.N.step = 0; s13.diceCount.SH++;
  s13.phase = 'actions'; s13.toAct = 'SH'; s13.dice.SH = [{ f: 'muster', used: false }]; const la = legalActions(s13, 'SH').filter((a) => a.t === 'minion');
  assert.ok(la.length && la.every((a) => a.minion === 'rey' && a.swap)); apply(s13, la[0]); assert.ok(s13.minions.rey === 'Angmar' && !s13.minions.jefe && s13.lome.wkSwapped); console.log('lome capitan-jefe OK'); }
{ const s14 = newMatch({ seed: 16, lome: true }); LM.setInPlay(s14, 'balrog', true); s14.lome.pos = { balrog: 'Moria' }; s14.lome.balrogActive = true;
  s14.units.Moria = { S: { r: 3, e: 0 } }; s14.phase = 'actions'; s14.toAct = 'SH'; s14.dice.SH = [{ f: 'balrog', used: false, sp: 'balrog' }]; s14.pol.S.step = 0;
  const mv = legalActions(s14, 'SH').find((a) => a.t === 'move' && a.from === 'Moria'); if (mv) { apply(s14, mv); assert.equal(s14.lome.pos.balrog, mv.to); } console.log('lome balrog ejercito', !!mv, 'OK'); }
{ const s15 = newMatch({ seed: 17, lome: true }); LM.setInPlay(s15, 'balrog', true); s15.lome.pos = { balrog: 'Moria' }; s15.lome.balrogActive = true;
  s15.units.Moria = { S: { r: 3, e: 0 } }; s15.units['Paso Alto'] = { E: { r: 1, e: 0 } }; s15.phase = 'actions'; s15.toAct = 'SH'; s15.dice.SH = [{ f: 'balrog', used: false, sp: 'balrog' }]; s15.pol.S.step = 0; s15.pol.E.step = 0;
  const at = legalActions(s15, 'SH').find((a) => a.t === 'attack' && a.from === 'Moria'); if (at) { apply(s15, at); assert.equal(s15.lome.pos.balrog, at.to); } console.log('lome balrog ataque', !!at, 'OK'); }
{ const s16 = newMatch({ seed: 18, lome: true }); s16.comp = { Gimli: { region: 'Erebor' } }; s16.pol.D.active = true; s16.pol.D.step = 2; s16.phase = 'actions'; s16.toAct = 'FP'; s16.dice.FP = [{ f: 'army', used: false }];
  const ca = legalActions(s16, 'FP').find((a) => a.t === 'compAdv'); assert.ok(ca); const st0 = s16.pol.D.step; apply(s16, ca); assert.ok(s16.pol.D.step < st0, 'Dwarves avanzan'); console.log('lome compAdv OK'); }

// ---- Consejo de Rivendel
{ const st = newMatch({ lome: true, rivendell: { alt: { Boromir: 1, Gimli: 1, Merry: 1, Pippin: 1 }, out: { Boromir: 1, Gimli: 1 }, strider: 'dunadan' } });
  assert.ok(!st.fellowship.members.includes('Boromir') && st.comp.Boromir.region === 'Minas Tirith' && st.comp.Gimli.region === 'Erebor', 'rivendell: compañeros fuera de la Comunidad');
  assert.ok(st.riv.tok.move && st.riv.tok.adv && !st.riv.tok.one, 'rivendell: 2 fichas con más de un compañero fuera');
  const RV = await import('../src/rivendell.js');
  st.units['Minas Tirith'] = st.units['Minas Tirith'] || {};
  assert.ok(RV.champion(st, 'Minas Tirith') === 1 && RV.champion(st, 'Erebor') === 1 && RV.champion(st, 'Bree') === 0, 'rivendell: Campeón');
  const st2 = newMatch({ lome: true, rivendell: { alt: { Merry: 1, Pippin: 1 }, out: { Merry: 1 } } });
  assert.ok(st2.riv.tok.one, 'rivendell: 1 ficha si sólo uno fuera');
  st2.comp.Merry = { region: 'La Comarca' }; RV.kill(st2, 'Merry', 'La Comarca'); assert.ok(st2.comp.Merry && st2.comp.Merry.region !== 'La Comarca', 'rivendell: Arte de Desaparecer');
}
{ const F = await import('../src/engine4.js');
  const st = newMatch({ lome: true, rivendell: { alt: { Merry: 1, Pippin: 1 }, out: {} } });
  st.fellowship.guide = 'Merry'; const o = F.huntOptions(st, { v: 2 }); assert.ok(o.includes('hobbits'), 'hobbits opción');
  const r = F.finishHunt(st, { v: 2 }, { hits: 1 }, {}, 'hobbits'); assert.ok(!st.fellowship.members.includes('Merry') && !st.fellowship.members.includes('Pippin') && r.res.cancelled, 'hobbits cancelan loseta');
  console.log('rivendell OK'); }

// ---- 13 Eventos LoME
{ const LE = await import('../src/lome_events.js'); const C = await import('../src/cards.js'); const M = await import('../src/engine2.js');
  const st = newMatch({ seed: 9, lome: true });
  const all = [...st.cards.FP.strat, ...st.cards.FP.char, ...st.cards.SH.strat, ...st.cards.SH.char];
  assert.equal(all.filter((i) => i >= 200).length, 13, 'LoME: 13 eventos en mazos');
  assert.ok(!st.cards.SH.char.includes(3), 'Balrog de Moria (17) sustituido por «A Balrog is Come!»');
  // Tres Anillos
  st.rings = { FP: 1, SH: 2 }; C.EFFECTS.aFP201.run(st); assert.ok(st.rings.FP >= 1 && st.rings.FP + st.rings.SH === 3, 'Tres Anillos conserva 3 contadores');
  // Safe Paths
  st.fellowship.corruption = 3; C.EFFECTS.aFP200.run(st); assert.equal(st.fellowship.corruption, 2);
  // You Know the Way
  const n0 = st.hunt.pool.length; C.EFFECTS.aFP203.run(st); assert.equal(st.hunt.pool.length, n0 + 2);
  // Madness and Horror: ejército PL junto a Baluarte de Sauron
  const st2 = newMatch({ seed: 3, lome: true }); st2.pol.S.step = 3; st2.pol.S.active = true; M.unitsAt(st2, 'Dagorlad').G = { r: 2, e: 0, l: 0, n: 0 };
  const T = LE.LOME_CARDS; assert.equal(T.length, 13);
  // A Balrog is Come: inactivo -> activa
  LM.setInPlay(st2, 'balrog', true); st2.lome.pos = { balrog: 'Moria' }; st2.lome.balrogActive = false; C.EFFECTS.aSH214.run(st2); assert.ok(st2.lome.balrogActive, 'Balrog se activa');
  C.EFFECTS.aSH214.run(st2); assert.ok(st2.imm && st2.dice.SH[st2.imm.idx].tok === 'balrogEv', 'Balrog activo: acción gratuita');
  // Shadow of Dol Guldur
  st2.imm = null; st2.nazgul['Dol Guldur'] = 2; const r0 = st2.reserves.S.r; C.EFFECTS.aSH216.run(st2); assert.equal(r0 - st2.reserves.S.r, 2); assert.ok(st2.imm?.tok === 'dolEv');
  // Wind from the West: elige carta de la mano de la Sombra
  const st3 = newMatch({ seed: 5, lome: true }); st3.table = { FP: [], SH: [] }; C.EFFECTS.aFP202.run(st3); assert.ok(st3.pick && st3.pick.opts.length === st3.cards.SH.hand.length, 'Viento del Oeste: elección'); 
  const a = legalActions(st3, st3.pick.side); assert.ok(a.every((x) => x.t === 'pick')); const h = st3.cards.SH.hand.length; apply(st3, a[0]); assert.equal(st3.cards.SH.hand.length, h - 1); assert.ok(!st3.pick);
  console.log('lome eventos OK'); }
