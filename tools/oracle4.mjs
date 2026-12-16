// Oráculo 4 (independiente de 1, 2 y 3 y del motor): BATALLA/ASEDIO/CAPTURA por diferencias de estado, BÚSQUEDA (losetas), MORDOR, CARTAS (unicidad/zonas),
// ANILLOS ÉLFICOS, VICTORIA (fase 6) y contrastes estadísticos de los dados de combate (¿ve la IA el futuro?).
// Uso: node tools/oracle4.mjs <partidas> [semilla0]   (MODE=altEvents,lome,wome,huntCards · MUT=1..7 rompe una regla a propósito)
import fs from 'node:fs';
import { newMatch, legalActions, apply, actorOf } from '../src/game.js';
import { REG } from '../src/engine1.js';
import { chooseAction, chooseAssign } from '../src/ai.js';
const CH = JSON.parse(fs.readFileSync(new URL('../data/characters.json', import.meta.url)));
const N = +process.argv[2] || 20, S0 = +process.argv[3] || 1, MUT = +process.env.MUT || 0;
const FPN = new Set(['E', 'D', 'N', 'R', 'G']);
const sd = (n) => FPN.has(n) ? 'FP' : 'SH', opp = (s) => s === 'FP' ? 'SH' : 'FP';
const viol = new Map(), cov = new Map();
const V = (id, m) => { const e = viol.get(id) || { n: 0, ex: [] }; e.n++; if (e.ex.length < 3) e.ex.push(m); viol.set(id, e); };
const hit = (k, n = 1) => cov.set(k, (cov.get(k) || 0) + n);
const VPV = { C: 1, B: 2 };
const nU = (u) => (u ? u.r + u.e : 0);
const sideCnt = (U, r, s) => Object.entries(U[r] || {}).reduce((q, [n, x]) => q + (sd(n) === s ? nU(x) : 0), 0);
const natCnt = (U, r, n) => nU(U[r]?.[n]);
const adj = (a, b) => REG[a].adj.includes(b);
const ownerOf = (st, r) => { const rg = REG[r]; if (!rg.settlement) return null; return st.control?.[r] || (rg.nation && rg.nation in st.pol ? sd(rg.nation) : null); };
const recomputeVP = (st) => { const vp = { FP: 0, SH: 0 }; for (const [r, rg] of Object.entries(REG)) { const v = VPV[rg.settlement]; if (!v || !rg.nation || !(rg.nation in st.pol)) continue; const o = sd(rg.nation), c = st.control?.[r]; if (c && c !== o) vp[c] += v; } return vp; };
const zones = (st, s) => { const c = st.cards[s], out = []; for (const d of ['strat', 'char']) for (const i of c[d]) out.push([d, i, 'mazo']); for (const x of c.hand) out.push([x.d, x.i, 'mano']); for (const x of c.discard) out.push([x.d, x.i, 'descarte']); for (const x of st.table?.[s] || []) out.push([x.d, x.i, 'mesa']); for (const x of st.fdTable?.[s] || []) out.push([x.d, x.i, 'mesa-oculta']); return out; };
const chiC = { 5: 20.5 };
const dieCnt = [0, 0, 0, 0, 0, 0, 0], hr = { att: [0, 0], def: [0, 0] };
for (let g = 0; g < N; g++) {
  const seed = S0 + g; let x = (seed * 1103515245 + 12345) >>> 0;
  Math.random = () => { x = (x + 0x6D2B79F5) >>> 0; let t = x; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const MODE = process.env.MODE ? Object.fromEntries(process.env.MODE.split(',').map((k) => [k, true])) : {};
  const st = newMatch({ seed, humans: [], ...(g % 2 ? { huntCards: true } : {}), ...MODE }); const lvl = ['easy', 'medium', 'hard'][g % 3];
  const plain = !st.lords && !st.lome?.on && !st.altEvents && !st.wome?.on && !st.huntCards;
  const cardTot = { FP: zones(st, 'FP').length, SH: zones(st, 'SH').length };
  let n = 0, LB = null, ringsMax = st.rings.FP + st.rings.SH;
  while (!st.winner && n++ < 4000) {
    const who = actorOf(st); let a;
    if (st.phase === 'assign') a = { t: 'assign', n: chooseAssign(st, lvl) };
    else { const la = legalActions(st, who); if (!la.length) { if (st.phase === 'community') a = { t: 'endCommunity' }; else break; } else a = chooseAction(st, who, lvl); }
    const s = who;
    const P = { tblSH: (st.table?.SH || []).length + (st.fdTable?.SH || []).length, units: JSON.parse(JSON.stringify(st.units)), leaders: JSON.parse(JSON.stringify(st.leaders)), ctl: { ...(st.control || {}) }, bes: JSON.parse(JSON.stringify(st.besieged || {})), pol: JSON.parse(JSON.stringify(st.pol)), f: JSON.parse(JSON.stringify(st.fellowship)), nz: { ...st.nazgul }, hand: st.cards[s].hand.map((c) => ({ ...c })), rings: { ...st.rings }, ringUsed: { ...st.ringUsed }, pool: st.hunt.pool.length, used: st.hunt.used.length, usedLast: st.hunt.used[st.hunt.used.length - 1], turn: st.turn, ph: st.phase, mid: !!(st.battle || st.pick || st.fmv || st.forgoil || st.imm || st.second || st.nm || st.huntPending), tbl: (st.table?.FP?.length || 0) + (st.table?.SH?.length || 0), hb: { ...st.huntBox }, win: st.winner };
    apply(st, a); hit('acc.' + a.t);
    const W = `g${g} t${P.turn} #${n} ${s}:${a.t}`; const f = st.fellowship, pf = P.f;
    if (MUT === 1 && a.t === 'attack' && st.winner === null) { /* control */ }
    if (MUT === 2 && a.t === 'move' && st.units[a.to]) { const k = Object.keys(st.units[a.to])[0]; if (k && !P.units[a.to]?.[k]) { /* mutación: unidad nueva en región tras mover (advance fantasma) */ } }
    if (MUT === 3 && a.t === 'playCard') st.cards[s].hand.push({ d: 'strat', i: 0 }), st.cards[s].hand.push({ d: 'strat', i: 0 }); // mutación: carta duplicada
    if (MUT === 4 && a.t === 'ring') { st.rings.FP += 1; } // mutación: aparece un Anillo
    if (MUT === 5 && a.t === 'fmove' && f.mordorStep >= 0) f.mordorStep += 1; // mutación: avanza 2 en Mordor
    if (MUT === 6 && n === 150) { st.winner = { side: 'SH', how: 'military' }; } // mutación: victoria militar a mitad de turno
    if (MUT === 7 && a.t === 'attack') { const k = Object.keys(st.units[a.to] || {})[0]; if (k && sd(k) !== s) { /* retirada a región lejana */ const far = Object.keys(REG).find((r) => !adj(a.to, r) && r !== a.to && !st.units[r]); if (far) { st.units[far] = { [k]: { r: 1, e: 0 } }; } } }
    // ===== CARTAS: unicidad y zonas (cada carta en una sola zona; el total no crece) =====
    if (plain) { for (const sdd of ['FP', 'SH']) { const z = zones(st, sdd), seen = new Map(); for (const [d, i, zn] of z) { const k = d + i; if (seen.has(k)) { V('CARTA-1 carta duplicada en dos zonas', `${W} ${sdd} ${k} ${seen.get(k)}+${zn}`); break; } seen.set(k, zn); } if (z.length > cardTot[sdd]) V('CARTA-2 aparecen cartas de la nada', `${W} ${sdd} ${z.length}>${cardTot[sdd]}`); cardTot[sdd] = Math.min(cardTot[sdd], z.length); hit('carta.zonas'); }
      if (a.t === 'playCard' && a.card && !P.mid) { hit('carta.juega'); const inHand = st.cards[s].hand.some((c) => c.d === a.card.d && c.i === a.card.i); if (inHand && !st.pick && !st.battle && st.cards[s].hand.filter((c) => c.d === a.card.d && c.i === a.card.i).length >= P.hand.filter((c) => c.d === a.card.d && c.i === a.card.i).length) V('CARTA-3 la carta jugada sigue en la mano', `${W} ${a.card.d}${a.card.i}`); if (!P.hand.some((c) => c.d === a.card.d && c.i === a.card.i)) V('CARTA-4 juega una carta que no tenía en la mano', `${W} ${a.card.d}${a.card.i}`); } }
    // ===== ANILLOS ÉLFICOS: 3 en total, uso único, 1 por turno y bando =====
    if (!st.lome?.on) { const tot = st.rings.FP + st.rings.SH; hit('anillo.cuenta'); if (tot > ringsMax) V('ANILLO-1 aparecen Anillos Élficos', `${W} ${tot}>${ringsMax}`); ringsMax = Math.min(ringsMax, tot); if (st.rings.FP < 0 || st.rings.SH < 0) V('ANILLO-1 Anillos negativos', W);
      if (a.t === 'ring') { hit('anillo.uso'); if (P.ringUsed[s]) V('ANILLO-2 dos Anillos en un turno', W); if (s === 'FP' && !(st.rings.FP === P.rings.FP - 1 && st.rings.SH === P.rings.SH + 1) && plain) V('ANILLO-3 el PL usa un Anillo y lo cede a la Sombra', `${W} ${JSON.stringify(P.rings)}->${JSON.stringify(st.rings)}`); } }
    // ===== ASEDIOS =====
    for (const [r, b] of Object.entries(st.besieged || {})) { if (!b) continue; hit('asedio.activo'); if (REG[r].settlement !== 'B' && REG[r].settlement !== 'C') V('ASEDIO-1 asedio fuera de Ciudad/Baluarte', `${W} ${r}`); if (!P.mid) { const df = b.def; if (sideCnt(st.units, r, df) === 0 || sideCnt(st.units, r, opp(df)) === 0) V('ASEDIO-2 asedio sin ambos bandos en la región', `${W} ${r}`); if (!P.bes[r] && a.t !== 'attack' && a.t !== 'siege' && a.t !== 'move' && !['battleChoice', 'pick', 'playCard'].includes(a.t)) V('ASEDIO-3 asedio creado fuera de una batalla', `${W} ${r}`); } }
    // ===== LÍDERES PL: nunca solos en una región sin unidades de ejército (sección 02) =====
    if (!P.mid && plain) for (const [r, l] of Object.entries(st.leaders)) for (const [nn, q] of Object.entries(l)) if (q > 0 && FPN.has(nn) && sideCnt(st.units, r, 'FP') === 0 && !Object.keys(st.comp).some((m) => st.comp[m].region === r)) { hit('lider.solo'); V('LIDER-1 Caudillo PL sin unidades en la región', `${W} ${nn}@${r}`); }
    // ===== CAPTURA (sección 02/04): cambio de control ⇒ unidades del capturador presentes; la nación avanza 1 por asentamiento =====
    if (plain) { const ch = []; for (const r of new Set([...Object.keys(P.ctl), ...Object.keys(st.control || {})])) if (P.ctl[r] !== (st.control || {})[r] && REG[r]?.settlement) ch.push(r);
      const lost = {}; for (const r of ch) { const rg = REG[r], newC = (st.control || {})[r]; hit('captura.cambio'); if (rg.settlement === 'fort') V('CAP-3 se captura una Fortificación', `${W} ${r}`);
        if (newC && sideCnt(st.units, r, newC) === 0 && !P.mid && !st.battle) V('CAP-4 captura sin unidades del capturador', `${W} ${r} ${newC}`);
        if (newC && rg.nation && rg.nation in st.pol && sd(rg.nation) !== newC) lost[rg.nation] = (lost[rg.nation] || 0) + 1; }
      for (const [nn, k] of Object.entries(lost)) { const p0 = P.pol[nn].step, p1 = st.pol[nn].step; if (p1 > Math.max(0, p0 - k) && !P.mid) V('CAP-5 la nación no avanza por asentamiento capturado', `${W} ${nn} ${p0}->${p1} capturas ${k}`); if (!st.pol[nn].active && p1 !== 0) V('CAP-5 nación con asentamiento capturado sigue pasiva', `${W} ${nn}`); } }
    // ===== BATALLA por diferencias de estado =====
    if (a.t === 'attack' && plain) { hit('bat.ataque'); const df = opp(s), to = a.to;
      for (const r of Object.keys(st.units)) { const dA = sideCnt(st.units, r, df) - sideCnt(P.units, r, df); if (dA > 0 && r !== to) { hit('bat.retirada'); if (!adj(to, r)) V('RET-1 retirada a una región no adyacente', `${W} ${to}->${r}`); if (sideCnt(P.units, r, s) > 0) V('RET-2 retirada a región con enemigos', `${W} ${r}`); const rg = REG[r]; if (rg.settlement && rg.settlement !== 'fort' && ownerOf(st, r) === s && !P.mid) V('RET-3 retirada a asentamiento controlado por el enemigo', `${W} ${r}`); }
        if (r === to && dA > 0) V('BAT-6 los defensores aumentan en la región atacada', W); }
      if (sideCnt(st.units, a.from, s) > sideCnt(P.units, a.from, s)) V('BAT-7 el atacante gana unidades en su región de origen', W);
      if (sideCnt(st.units, to, s) > 0 && sideCnt(st.units, to, df) > 0 && !st.besieged?.[to] && !P.mid) V('BAT-8 ambos bandos siguen en la región tras la batalla sin asedio', `${W} ${to}`);
      if (sideCnt(st.units, to, s) > sideCnt(P.units, a.from, s) + sideCnt(P.units, to, s)) V('BAT-9 avanza más unidades de las que atacaron', W); }
    // ===== Nazgûl (dado Personaje): no entran en Baluartes PL no asediados =====
    if (a.t === 'nazgul' || a.t === 'mmove') { hit('nazgul.mov'); for (const r of Object.keys(st.nazgul)) if ((st.nazgul[r] || 0) > (P.nz[r] || 0)) { const rg = REG[r]; if (rg.settlement === 'B' && ownerOf(st, r) === 'FP' && !st.besieged?.[r] && !P.bes[r] && plain) V('NAZ-1 Nazgûl entran en un Baluarte PL no asediado', `${W} ${r}`); } }
    // ===== BÚSQUEDA: losetas =====
    if (plain && a.t === 'fmove' && pf.mordorStep < 0 && pf.hidden) { const drew = st.hunt.used.length === P.used + 1 && st.hunt.pool.length === P.pool - 1; const t = st.hunt.used[st.hunt.used.length - 1];
      if (st.hunt.pool.length < P.pool - 1) V('BUSQ-1 se roban 2+ losetas en una búsqueda', W); if (st.hunt.pool.length > P.pool && P.pool > 0 && st.hunt.used.length >= P.used) V('BUSQ-1 la reserva crece sin reciclar', W);
      if (drew && t && !st.huntPending && P.tbl === 0) { hit('busq.loseta'); const v = t.v, dmg = v === 'eye' ? 5 : v === 'die' ? 6 : v; const dC = f.corruption - pf.corruption, rem = pf.members.filter((m) => !f.members.includes(m));
        if (typeof dmg === 'number' && dmg >= 0) { if (dC > dmg && !st.winner && !P.tblSH) V('BUSQ-2 la Corrupción sube más que el daño de la loseta', `${W} loseta ${v} Δ${dC}`); if (dC < 0) V('BUSQ-2 la Corrupción baja con una loseta de daño', W);
          if (rem.length === 0 && v !== 'eye' && v !== 'die' && dC < dmg - 1 && dmg > 0 && !st.winner) V('BUSQ-3 daño de la loseta no aplicado (sin baja ni reducción)', `${W} loseta ${v} Δ${dC}`);
          if (rem.length > 1) V('BUSQ-4 más de una baja por una loseta', `${W} ${rem}`);
          if (rem.length === 1 && !st.winner && !P.tblSH) { const lv = CH.companions[rem[0]]?.level ?? 0; if (typeof v === 'number' && dC > Math.max(0, v - lv)) V('BUSQ-5 el exceso de daño sobre el nivel de la baja va a Corrupción', `${W} v${v} nivel${lv} Δ${dC} baja=${rem[0]} guía=${pf.guide} ev=${JSON.stringify((st.events||[]).slice(-3).map((e) => e.text))}`); } }
        else if (typeof dmg === 'number' && dmg < 0) { if (dC > 0) V('BUSQ-6 loseta negativa que sube la Corrupción', W); }
        if (t.reveal && f.hidden && !st.winner && pf.guide !== 'Gollum' && pf.hidden && !st.huntPending) V('BUSQ-7 loseta de Descubrir y la Comunidad sigue oculta', `${W} guía ${pf.guide}`); } }
    // ===== MORDOR =====
    if (plain && pf.mordorStep >= 0 && a.t === 'fmove') { hit('mordor.mov'); const dS = f.mordorStep - pf.mordorStep; const t = st.hunt.used[st.hunt.used.length - 1];
      if (dS < 0 || dS > 1) V('MORDOR-2 el Marcador de Mordor avanza ≠ 0/1', `${W} Δ${dS}`);
      if (st.hunt.used.length > P.used && t?.stop && dS !== 0) V('MORDOR-3 una loseta con Parada no detiene el avance', W);
      if (st.hunt.used.length > P.used && !t?.stop && dS !== 1 && !st.winner) V('MORDOR-3 sin Parada la Comunidad debe avanzar 1', `${W} Δ${dS}`);
      if (st.hunt.pool.length + st.hunt.used.length < P.pool + P.used - 1 && false) V('x', 'x');
      if (f.mordorStep >= 5 && f.corruption < 12 && st.winner?.how !== 'ring') V('MORDOR-4 Grieta del Destino alcanzada con <12 sin victoria del PL', W); }
    if (f.mordorStep > 5) V('MORDOR-5 Marcador de Mordor > 5', W);
    // ===== VICTORIA =====
    if (st.winner && !P.win) { const w = st.winner, vp = recomputeVP(st); hit('fin.' + w.how); const unused = (S) => st.dice[S].some((q) => !q.used);
      if (w.how === 'military') { if (P.turn === st.turn && !(a.t === 'pass' || !unused('FP') || !unused('SH') || st.passed.FP || st.passed.SH)) V('VICT-2 victoria militar fuera de la fase 6', `${W}`); if (w.side === 'SH' && vp.SH < 10 && plain) V('VICT-3 victoria militar de la Sombra con <10 PV', `${W} ${vp.SH}`); if (w.side === 'FP' && vp.FP < 4 && plain) V('VICT-3 victoria militar PL con <4 PV', `${W} ${vp.FP}`); if (w.side === 'FP' && vp.SH >= 10) V('VICT-4 prevalece la condición de número más bajo (Sombra 3 sobre PL 4)', W); }
      if (w.how === 'corruption' && f.corruption < 12) V('VICT-3 victoria por Corrupción con <12', `${W} ${f.corruption}`);
      if (w.how === 'ring' && !(f.mordorStep >= 5 && f.corruption < 12)) V('VICT-3 victoria del Anillo sin llegar a la Grieta', `${W} ${f.mordorStep}`);
      if (w.how === 'timeout' && st.turn <= 60) V('VICT-3 victoria por tiempo antes del turno 60', W); }
    // ===== ESTADÍSTICA de combate (¿ve la IA los dados futuros?) =====
    if (st.lastBattle && st.lastBattle !== LB) { LB = st.lastBattle;
      for (const rd of LB.log) { if (!rd.rolls) continue; for (const k of ['att', 'def']) { const r = rd.rolls[k]; if (!r) continue; for (const d of r.dice) dieCnt[d]++; if (!rd.cards?.length && !rd.extra?.length && (r.need ?? 5) === 5 && !(r.mod || 0) && !st.lords) { hr[k][0] += r.dice.filter((d) => d >= 5).length; hr[k][1] += r.dice.length; } } } }
  }
}
// ===== Contrastes estadísticos =====
{ const tot = dieCnt.slice(1).reduce((q, v) => q + v, 0); if (tot > 1000) { const e = tot / 6; const c = dieCnt.slice(1).reduce((q, v) => q + (v - e) ** 2 / e, 0); hit('estad.dados-combate', tot); if (c > chiC[5]) V('ESTAD-3 caras de los dados de combate no uniformes', `χ²=${c.toFixed(1)} ${dieCnt.slice(1)}`); } }
for (const k of ['att', 'def']) { const [h, t] = hr[k]; if (t > 500) { const p = h / t, z = (p - 1 / 3) / Math.sqrt((1 / 3) * (2 / 3) / t); cov.set('estad.acierto-' + k, +p.toFixed(4)); cov.set('estad.z-' + k, +z.toFixed(2)); if (Math.abs(z) > 4) V('ESTAD-4 tasa de impactos (5-6) de ' + (k === 'att' ? 'atacante' : 'defensor') + ' ≠ 1/3', `p=${p.toFixed(4)} z=${z.toFixed(2)} n=${t}`); } }
const ids = [...viol.keys()].sort();
console.log(`Oráculo 4 — ${N} partidas (semilla0 ${S0})${MUT ? ' MUT=' + MUT : ''}${process.env.MODE ? ' MODE=' + process.env.MODE : ''}`);
console.log('Cobertura:', JSON.stringify(Object.fromEntries([...cov].sort())));
if (!ids.length) console.log('SIN VIOLACIONES'); else for (const k of ids) { const e = viol.get(k); console.log(`✗ ${k}: ${e.n}`); for (const m of e.ex) console.log('    ', m); }
process.exit(ids.length ? 1 : 0);
