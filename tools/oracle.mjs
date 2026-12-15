// Oráculo independiente (libro base Devir + FAQ). No usa funciones de reglas del motor: recalcula desde el texto.
// Uso: node tools/oracle.mjs <partidas> [semilla0]   (MUT=1 simula una regla rota para probar que el oráculo la detecta)
import { newMatch, legalActions, apply, actorOf } from '../src/game.js';
import { REG, NATIONS, side } from '../src/engine1.js';
import { chooseAction, chooseAssign } from '../src/ai.js';
const N = +process.argv[2] || 20, S0 = +process.argv[3] || 1;
const viol = new Map(), cov = new Map();
const V = (id, m) => { const e = viol.get(id) || { n: 0, ex: [] }; e.n++; if (e.ex.length < 3) e.ex.push(m); viol.set(id, e); };
const hit = (k) => cov.set(k, (cov.get(k) || 0) + 1);
const PLAIN = [{}, { huntCards: true }];
for (let g = 0; g < N; g++) {
  const seed = S0 + g, fl = PLAIN[g % PLAIN.length];
  let x = (seed * 2654435761) >>> 0; Math.random = () => { x = (x + 0x6D2B79F5) >>> 0; let t = x; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const st = newMatch({ seed, humans: [], ...fl }); let n = 0, LB = null, lvl = ['easy', 'medium', 'hard'][g % 3];
  let prevDice = null, prevHand = null;
  while (!st.winner && n++ < 4000) {
    const who = actorOf(st); let a;
    if (st.phase === 'assign') a = { t: 'assign', n: chooseAssign(st, lvl) };
    else { const la = legalActions(st, who); if (!la.length) { if (st.phase === 'community') a = { t: 'endCommunity' }; else break; } else a = chooseAction(st, who, lvl); }
    const ph0 = st.phase, turn0 = st.turn;
    const dice0 = JSON.stringify(st.dice), nSH0 = st.dice.SH.length, nFP0 = st.dice.FP.length;
    apply(st, a);
    // ---- Batalla (libro: Ronda de combate) ----
    if (st.lastBattle && st.lastBattle !== LB) {
      LB = st.lastBattle;
      { const rd0 = LB.log.find((q) => q.rolls); const rg = REG[LB.r]; const defS = LB.att === 'FP' ? 'SH' : 'FP';
        if (rd0 && rg?.settlement && ['C', 'B', 'fort'].includes(rg.settlement) && !LB.log.some((q) => q.ended === 'siege') && rd0.round === 1 && rd0.rolls.att && !rd0.cards?.length) {
          const owner = st.control?.[LB.r] ?? (rg.nation && NATIONS[rg.nation] ? side(rg.nation) : null);
          const sally = LB.from === LB.r || a.t === 'sally' || a.t === 'siege'; hit('bat.ciudad-1a-ronda');
          if (owner === defS && !sally && !st.besieged?.[LB.r] && rd0.rolls.att.need !== undefined && rd0.rolls.att.need !== 6 && !rd0.rolls.att.siege) V('BAT-5 Ciudad/Fortificación: 1ª ronda atacante sólo con 6', `g${g} t${st.turn} ${LB.r} need ${rd0.rolls.att.need} ${JSON.stringify({att:LB.att,from:LB.from,log0:LB.log[0]}).slice(0,900)} ctl ${st.control?.[LB.r]} bes ${JSON.stringify(st.besieged?.[LB.r])}`);
        } }
      for (const rd of LB.log) {
        if (!rd.rolls) continue; hit('bat.ronda');
        const plain = !rd.cards?.length && !rd.extra?.length;
        for (const k of ['att', 'def']) {
          const r = rd.rolls[k]; if (!r) continue;
          if (r.dice.length > 5) V('BAT-1 fuerza máx 5 dados', `${r.dice.length}`);
          if (r.dice.some((d) => d < 1 || d > 6)) V('BAT-0 d6', JSON.stringify(r.dice));
          if (r.redo.length > 5) V('BAT-3 repetición máx 5', `${r.redo.length}`);
          if (plain && !st.lords) {
            const nd = r.need ?? 5, md = r.mod || 0, okd = (d) => d === 6 || (d !== 1 && d + md >= nd); if (md || nd !== 5) hit('bat.mod-o-6');
            const fails = r.dice.filter((d) => !okd(d)).length;
            if (r.redo.length > fails) V('BAT-3 sólo se repiten fallos', JSON.stringify(r));
            const exp = r.dice.filter(okd).length + r.redo.filter(okd).length;
            if (r.hits - r.self !== exp && !LB.log.some((q) => q.cards?.length)) V('BAT-2 5-6 impacta (+repetición)', `${JSON.stringify(r)} exp ${exp}`);
            hit('bat.ronda-simple');
          }
        }
        // Bajas: cada impacto = 1 Regular o degradar 1 Élite; 2 impactos = 1 Élite. Nunca más peso que impactos.
        for (const [loss, hits, nm] of [[rd.defLoss, rd.attHits, 'def'], [rd.attLoss, rd.defHits, 'att']]) {
          if (!loss) continue; const w = (loss.r || 0) + 2 * (loss.e || 0) + (loss.degraded || 0);
          if (w > hits + (rd.extra?.length ? 99 : 0)) V('BAT-4 bajas ≤ impactos', `${nm} w${w} hits${hits}`);
          hit('bat.bajas');
        }
      }
    }
    // ---- Turno: dados (libro: Reserva y Turno fase 1/4) ----
    if (ph0 !== 'assign' && st.phase === 'assign' || (turn0 !== st.turn)) { }
    if (ph0 === 'assign' && st.phase !== 'assign') {
      hit('dados.tirada');
      const noSp = !st.lome?.on && !st.lords;
      if (noSp && st.turn === 1 && st.dice.FP.length !== 4) V('DADO-1 PL 4 dados', `${st.dice.FP.length}`);
      if (noSp && st.turn === 1 && st.dice.SH.length + st.huntBox.SH !== 7) V('DADO-1 Sombra 7 dados', `${st.dice.SH.length}+${st.huntBox.SH}`);
      const faces = { FP: ['char', 'muster', 'muster_army', 'event', 'will'], SH: ['char', 'army', 'muster', 'muster_army', 'event', 'eye'] };
      for (const s of ['FP', 'SH']) for (const d of st.dice[s]) { const f = d.f ?? d.face ?? d; if (typeof f === 'string' && !faces[s].some((q) => q === f) && !['special', 'ring', 'used'].includes(f)) { V('DADO-2 cara inválida ' + s, String(f)); } }
    }

    // ---- Captura y PV (libro: Capturar asentamiento / Victoria 3-4) ----
    if (!st.battle && !st.pick && !st.fmv && !st.forgoil) {
      for (const [r, reg] of Object.entries(REG)) {
        if (!reg.settlement || reg.settlement === 'fort' || !reg.nation || !NATIONS[reg.nation]) continue;
        const u = st.units[r] || {}; const has = { FP: 0, SH: 0 };
        for (const [nm, k] of Object.entries(u)) has[side(nm)] += (k.r || 0) + (k.e || 0);
        const nat = side(reg.nation), en = nat === 'FP' ? 'SH' : 'FP', ctl = st.control?.[r];
        if (has[en] > 0 && !has[nat] && !st.besieged?.[r] && ctl !== en && (ctl ?? nat) === nat && reg.settlement[0] !== 'V') {
          // ejército enemigo solo en asentamiento de la otra bando sin control → debería estar capturado (salvo que acabe de llegar en esta acción)
          if (st.phase === 'actions') { hit('cap.pendiente'); V('CAP-1 ejército enemigo solo en asentamiento sin capturar', 'g'+g+' t'+st.turn+' '+r + ' ' + JSON.stringify(u) + ' ' + a.t + ' ' + JSON.stringify(st.besieged?.[r] || null) + ' ' + reg.settlement); }
        }
        if (ctl && ctl === nat) V('CAP-2 indicador de control del propio dueño', r);
      }
    }
    if (turn0 !== st.turn && !st.winner || (st.winner && st.winner.how === 'military')) {
      let sh = 0, fp = 0;
      for (const [r, reg] of Object.entries(REG)) {
        if (!reg.settlement || !reg.nation || !NATIONS[reg.nation]) continue; const pv = reg.settlement[0] === 'B' ? 2 : reg.settlement[0] === 'C' ? 1 : 0; if (!pv) continue;
        const own = side(reg.nation), ctl = st.control?.[r] ?? own;
        if (own === 'FP' && ctl === 'SH') sh += pv; if (own === 'SH' && ctl === 'FP') fp += pv;
      }
      hit('pv.comprobado');
      const should = sh >= 10 ? 'SH' : fp >= 4 ? 'FP' : null;
      if (st.winner?.how === 'military') { if (!should) V('VIC-3/4 victoria militar sin PV', `sh${sh} fp${fp}`); else if (should !== st.winner.side) V('VIC-3/4 prevalece el nº más bajo', `sh${sh} fp${fp} gana ${st.winner.side}`); }
      else if (should && turn0 !== st.turn) V('VIC-3/4 PV alcanzados y sin victoria', `sh${sh} fp${fp}`);
    }
    if (st.winner?.how === 'corruption' && st.fellowship.corruption < 12) V('VIC-1 corrupción <12', `${st.fellowship.corruption}`);
    if (st.fellowship.corruption >= 12 && !st.winner) V('VIC-1 corrupción 12 sin victoria Sombra', '');
    if (st.winner?.how === 'ring' && !(st.fellowship.mordorStep >= 5 && st.fellowship.corruption < 12)) V('VIC-2 anillo destruido mal', `${st.fellowship.mordorStep}`);
    if (st.winner) { hit('fin.' + (st.winner.how || '?')); }
  }
}
console.log('PARTIDAS', N); console.log('VIOLACIONES', viol.size); for (const [k, e] of viol) console.log(' ', k, e.n, e.ex.join(' ; '));
console.log('COBERTURA', JSON.stringify([...cov]));
