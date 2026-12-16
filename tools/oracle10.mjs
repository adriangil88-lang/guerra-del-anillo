// Oráculo 10 (independiente; modelo de referencia reescrito desde rules/02,04,06): reclutar, política (dado), PV y condiciones de victoria.
// No importa nada del motor salvo newMatch/legalActions/apply/REG (datos). Uso: node tools/oracle10.mjs <partidas> [semilla0]  (MODE=plain|altEvents|lome|wome)
import { newMatch, legalActions, apply, actorOf } from '../src/game.js';
import { REG } from '../src/engine1.js';
import { chooseAction, chooseAssign } from '../src/ai.js';
const N = +process.argv[2] || 6, S0 = +process.argv[3] || 1, MODE = process.env.MODE || 'plain';
const viol = new Map(), cov = new Map(); const V = (id, m) => { const e = viol.get(id) || { n: 0, ex: [] }; e.n++; if (e.ex.length < 4) e.ex.push(m); viol.set(id, e); }; const hit = (k) => cov.set(k, (cov.get(k) || 0) + 1);
const FPN = ['E', 'D', 'N', 'R', 'G']; const isFP = (n) => FPN.includes(n);
const clone = (o) => JSON.parse(JSON.stringify(o));
// propietario actual de un asentamiento: ficha de control o nación de la región
const own = (st, r) => { const g = REG[r]; if (!g?.settlement || g.settlement === 'fort' || g.settlement === undefined) return null; return st.control?.[r] || (isFP(g.nation) ? 'FP' : 'SH'); };
const pv = (st) => { const t = { FP: 0, SH: 0 }; for (const r of Object.keys(REG)) { const g = REG[r]; if (!g.settlement || g.settlement === 'fort' || !g.nation) continue; const orig = isFP(g.nation) ? 'FP' : 'SH'; const o = own(st, r); if (o && o !== orig) { const v = g.settlement === 'B' ? 2 : g.settlement === 'C' ? 1 : 0; t[o] += v; } } return t; };
const units = (st, r) => { const o = {}; for (const [n, u] of Object.entries(st.units[r] || {})) o[n] = { r: u.r, e: u.e }; return o; };
const res = (st, n) => ({ r: st.reserves[n]?.r || 0, e: st.reserves[n]?.e || 0, l: st.reserves[n]?.l || 0, z: st.reserves[n]?.z || 0 });
for (let g = 0; g < N; g++) {
  const seed = S0 + g; let x = (seed * 15485863 + 5) >>> 0;
  Math.random = () => { x = (x + 0x9E3779B9) >>> 0; let t = x; t = Math.imul(t ^ (t >>> 16), 0x85ebca6b); t = Math.imul(t ^ (t >>> 13), 0xc2b2ae35); return ((t ^ (t >>> 16)) >>> 0) / 4294967296; };
  const opt = { seed, humans: [] }; if (MODE === 'altEvents') opt.altEvents = true; if (MODE === 'lome') opt.lome = true; if (MODE === 'wome') opt.wome = true; if (MODE === 'sieges') opt.sieges = true;
  const st = newMatch(opt); const lvl = ['easy', 'medium', 'hard'][g % 3]; let n = 0; const plain = MODE === 'plain' || MODE === 'sieges';
  while (!st.winner && n++ < 2500) {
    const who = actorOf(st); let a;
    if (st.phase === 'assign') a = { t: 'assign', n: chooseAssign(st, lvl) };
    else { const la = legalActions(st, who); if (!la.length) { if (st.phase === 'community') a = { t: 'endCommunity' }; else break; } else a = chooseAction(st, who, la, lvl) || la[0]; }
    const E0 = st.events.length; const P0 = clone(st.pol), D0 = clone(st.dice), U0 = a.t === 'recruit' ? units(st, a.region) : null, R0 = a.t === 'recruit' ? res(st, a.nation) : null, L0 = a.t === 'recruit' ? (st.leaders[a.region]?.[a.nation] || 0) : 0, Z0 = a.t === 'recruit' ? (st.nazgul[a.region] || 0) : 0;
    const ctl0 = a.t === 'recruit' ? { own: own(st, a.region), bes: !!st.besieged?.[a.region], enemy: Object.keys(st.units[a.region] || {}).filter((k) => (isFP(k) ? 'FP' : 'SH') !== (isFP(a.nation) ? 'FP' : 'SH') && st.units[a.region][k].r + st.units[a.region][k].e > 0) } : null;
    const tag = `g${g} t${st.turn} #${n} ${who} ${a.t}${a.nation ? ' ' + a.nation : ''}${a.region ? '@' + a.region : ''}`;
    try { apply(st, a); } catch (e) { V('EXC', `${tag} ${e.message}`); break; }
    // --- RECLUTAR (rules/02): nación En Guerra, asentamiento propio libre, composición legal
    if (a.t === 'recruit' && plain) { hit('rec.chk'); const nat = a.nation; const g0 = REG[a.region];
      if (P0[nat]?.step !== 0) V('REC-1 recluta una nación que no está En Guerra', `${tag} paso ${P0[nat]?.step}`);
      if (!g0.settlement || g0.settlement === 'fort') V('REC-2 recluta fuera de un asentamiento', `${tag}`);
      if (g0.nation !== nat && !(nat === 'S' && ['Puertas de los Trasgos'].includes(a.region))) V('REC-3 recluta en asentamiento de otra nación', `${tag} región de ${g0.nation}`);
      if (ctl0.own && ctl0.own !== (isFP(nat) ? 'FP' : 'SH')) V('REC-4 recluta en asentamiento capturado', `${tag}`);
      if (ctl0.enemy.length) V('REC-5 recluta con unidades enemigas en la región', `${tag} ${ctl0.enemy}`);
      if (ctl0.bes) V('REC-6 recluta en Baluarte asediado', `${tag}`);
      const U1 = units(st, a.region), R1 = res(st, nat), L1 = st.leaders[a.region]?.[nat] || 0, Z1 = st.nazgul[a.region] || 0;
      const dr = (U1[nat]?.r || 0) - (U0[nat]?.r || 0), de = (U1[nat]?.e || 0) - (U0[nat]?.e || 0), dl = L1 - L0, dz = Z1 - Z0;
      const sideTot = (U) => Object.entries(U).reduce((q, [k, u]) => q + (isFP(k) === isFP(nat) ? u.r + u.e : 0), 0); const pend = !!st.pick || !!st.battle || st.events.slice(E0).some((e) => /Límite de 10/.test(e.text)); const capped = pend || (sideTot(U1) === 10 && sideTot(U0) + 1 >= 10); if (sideTot(U1) > 10 && !pend) V('REC-10 más de 10 unidades tras reclutar', `${tag} ${sideTot(U1)}`); hit('rec.cap'); if (capped) hit('rec.capped');
      const total = dr + de * 2 + dl + dz; // 1 élite = 2 «piezas», 2 reg/líder/nazgûl = 2
      if (!capped) {
      if (dr < 0 || de < 0 || dl < 0 || dz < 0) V('REC-7 recluta cantidades negativas', `${tag} ${JSON.stringify(a)} U0 ${JSON.stringify(U0)} U1 ${JSON.stringify(U1)} L ${L0}→${L1} Z ${Z0}→${Z1}`);
      if (total > 2 || (de > 0 && dr + dl + dz > 0) || de > 1) V('REC-8 composición no permitida (2 reg | 2 líd/naz | reg+líd | 1 élite)', `${tag} r${dr} e${de} l${dl} z${dz}`);
      if (R0.r - R1.r < dr || R0.e - R1.e < de) V('REC-9 las unidades no salen de la reserva', `${tag} ${JSON.stringify(a)} U0 ${JSON.stringify(U0)} U1 ${JSON.stringify(U1)} res ${JSON.stringify(R0)}→${JSON.stringify(R1)}`);
      }
    }
    // --- APILAMIENTO (rules/02): sin selección ni batalla pendientes, ningún bando supera 10 unidades por región
    if (!st.pick && !st.battle) for (const r of Object.keys(st.units)) for (const sd of ['FP', 'SH']) { const q = Object.entries(st.units[r]).reduce((t, [k, u]) => t + (isFP(k) === (sd === 'FP') ? u.r + u.e : 0), 0); hit('stk.chk'); if (q > 10) V('STK-1 más de 10 unidades en una región sin elección pendiente', `${tag} ${r} ${sd} ${q}`); }
    // --- POLÍTICA con dado (rules/04): +1 paso hacia En Guerra; los PL pasivos no pasan de paso 1 a 0
    if (a.t === 'pol' && plain) { hit('pol.die'); const p0 = P0[a.nation], p1 = st.pol[a.nation];
      if (p0.step <= 0) V('POL-6 mover ficha política de nación ya En Guerra', `${tag}`);
      else if (isFP(a.nation) && !p0.active && p0.step === 1) { if (p1.step !== 1 && !(p1.active)) V('POL-7 nación PL pasiva pasa a En Guerra sin activarse', `${tag}`); }
      else if (p1.step !== p0.step - 1 && !(p1.step < p0.step)) V('POL-8 el dado política no avanza una casilla', `${tag} ${p0.step}→${p1.step}`);
      if (p1.step < p0.step - 1 && !p1.active && isFP(a.nation)) V('POL-9 avance >1 con dado política', `${tag}`); }
    // --- PUNTOS DE VICTORIA (rules/02 «Capturar asentamiento»): recuento independiente
    const rc = pv(st); hit('vp.chk'); if ((st.vp.FP !== rc.FP || st.vp.SH !== rc.SH) && !st.battle) V('PV-1 puntos de victoria distintos del recuento por asentamientos capturados', `${tag} motor ${JSON.stringify(st.vp)} recuento ${JSON.stringify(rc)}`);
    // --- VICTORIA (rules/06): solo con condiciones cumplidas
    if (st.winner) { hit('win.chk'); const w = st.winner, f = st.fellowship;
      if (w.how === 'corruption' && f.corruption < 12) V('VIC-1 victoria por corrupción sin 12', `${tag} ${f.corruption}`);
      if (w.how === 'ring' && !(f.mordorStep >= 5 && f.corruption < 12)) V('VIC-2 victoria del Anillo sin cumplir condiciones', `${tag} ${JSON.stringify({ m: f.mordorStep, c: f.corruption })}`);
      if (w.how === 'vp' || w.how === 'military') { const need = w.side === 'SH' ? 10 : 4; if ((w.side === 'SH' ? rc.SH : rc.FP) < need) V('VIC-3 victoria militar sin los PV necesarios', `${tag} ${JSON.stringify(rc)} lado ${w.side}`); }
      hit('win.' + w.how); }
  }
}
if (!viol.size) console.log('SIN VIOLACIONES'); else for (const [k, e] of viol) console.log(`${k}: ${e.n}\n   ${e.ex.join('\n   ')}`);
console.log('COBERTURA', JSON.stringify([...cov]));
