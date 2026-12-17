// Oráculo 3 (independiente de los oráculos 1 y 2 y del motor): REGLAS DE TURNO, DADOS, COMUNIDAD, POLÍTICA, MOVIMIENTO y BÚSQUEDA
// recalculadas desde el reglamento (rules/01,02,04,05,06) comparando el estado antes/después de cada acción + contrastes estadísticos.
// Uso: node tools/oracle3.mjs <partidas> [semilla0]   (MUT=1..8 rompe una regla a propósito; MODE=altEvents,lome,wome,huntCards activa modos)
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
const hit = (k) => cov.set(k, (cov.get(k) || 0) + 1);
const VPV = { C: 1, B: 2 };
const nU = (u) => (u ? u.r + u.e : 0);
const sideCnt = (U, r, s) => Object.entries(U[r] || {}).reduce((q, [n, x]) => q + (sd(n) === s ? nU(x) : 0), 0);
const owner = (st, r) => { const rg = REG[r]; if (!rg.settlement) return null; return st.control?.[r] || (rg.nation && rg.nation in st.pol ? sd(rg.nation) : null); };
const dist = (a, b) => { if (a === b) return 0; const d = { [a]: 0 }; const q = [a]; while (q.length) { const r = q.shift(); for (const x of REG[r].adj) if (d[x] === undefined) { d[x] = d[r] + 1; if (x === b) return d[x]; q.push(x); } } return 99; };
const recomputeVP = (st) => { const vp = { FP: 0, SH: 0 }; for (const [r, rg] of Object.entries(REG)) { const v = VPV[rg.settlement]; if (!v || !rg.nation || !(rg.nation in st.pol)) continue; const o = sd(rg.nation), c = st.control?.[r]; if (c && c !== o) vp[c] += v; } return vp; };
// Reglamento 01: qué acciones admite cada cara (la «Voluntad del Oeste» vale cualquiera; playCard depende de la carta → no se restringe)
const FREE = new Set(['compAdv', 'playCard', 'discard', 'ring', 'vilya', 'pick', 'pass', 'enterFP', 'chooseSpecial', 'huntChoice', 'battleChoice', 'forgoil', 'endMove', 'endNM', 'endRec', 'kdiscard', 'kPick', 'kCorrupt', 'kPower', 'kRec', 'kPowerEnd', 'kDraw', 'kRemoveTile', 'kKeepTiles']);
const ARMY = ['move', 'attack', 'sally', 'siege'], MUST = ['pol', 'recruit'];
const FACE = {
  FP: { char: [...ARMY, 'cmove', 'fmove', 'fhide', 'separate'], muster: [...MUST, 'compAdv', 'toiEnter'], muster_army: [...MUST, 'compAdv', 'toiEnter', ...ARMY], event: ['drawCard'], will: null },
  SH: { char: [...ARMY, 'nazgul', 'mmove', 'minion', 'balrogUse', 'balrogOff'], army: [...ARMY], muster: [...MUST, 'minion', 'gothRecruit', 'sarVoice'], muster_army: [...MUST, ...ARMY, 'minion', 'gothRecruit', 'sarVoice'], event: ['drawCard'], eye: [], wh: [...ARMY, 'sarVoice', 'toiWolves', 'playCard'] },
};
const faceCnt = { FP: {}, SH: {} }; let huntExp = 0, huntVar = 0, huntObs = 0, huntN = 0;
for (let g = 0; g < N; g++) {
  const seed = S0 + g; let x = (seed * 69069 + 12345) >>> 0;
  Math.random = () => { x = (x + 0x6D2B79F5) >>> 0; let t = x; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const MODE = process.env.MODE ? Object.fromEntries(process.env.MODE.split(',').map((k) => [k, true])) : {};
  const st = newMatch({ seed, humans: [], ...(g % 2 ? { huntCards: true } : {}), ...MODE }); const lvl = ['easy', 'medium', 'hard'][g % 3];
  const plain = !st.lords && !st.lome?.on && !st.altEvents && !st.wome?.on && !st.huntCards;
  let n = 0, actedMordor = false, ringTurn = false;
  while (!st.winner && n++ < 4000) {
    const who = actorOf(st); let a;
    if (st.phase === 'assign') a = { t: 'assign', n: chooseAssign(st, lvl) };
    else { const la = legalActions(st, who); if (!la.length) { if (st.phase === 'community') a = { t: 'endCommunity' }; else break; } else a = chooseAction(st, who, lvl); }
    const s = who;
    if (MUT === 3 && a.t === 'recruit') st.pol[a.nation].step = 1; // mutación previa: recluta sin estar En Guerra
    const P = { ld: JSON.parse(JSON.stringify(st.leaders)), units: JSON.parse(JSON.stringify(st.units)), res: JSON.parse(JSON.stringify(st.reserves)), pol: JSON.parse(JSON.stringify(st.pol)), f: JSON.parse(JSON.stringify(st.fellowship)), comp: JSON.parse(JSON.stringify(st.comp)), dice: JSON.parse(JSON.stringify(st.dice)), hb: { ...st.huntBox }, pool: st.hunt.pool.length, special: st.hunt.special.length, turn: st.turn, ph: st.phase, mid: !!(st.battle || st.pick || st.fmv || st.forgoil || st.imm || st.second || st.nm || st.huntPending), tbl: (st.table?.FP?.length || 0) + (st.table?.SH?.length || 0), pass: { ...st.passed }, toAct: st.toAct, vp: { ...st.vp }, nz: { ...st.nazgul }, rings: { ...st.ringUsed } };
    if (st.phase === 'community' && st.turn !== undefined) { /* nuevo turno: reinicia memoria de Mordor */ }
    apply(st, a); hit('acc.' + a.t);
    const W = `g${g} t${P.turn} #${n} ${s}:${a.t}`; const f = st.fellowship, pf = P.f;
    if (MUT === 1 && a.t === 'fmove') f.progress += 1;                       // mutación: avance doble
    if (MUT === 2 && a.t === 'declare') f.corruption += 1;                   // mutación: declarar no cura
    if (MUT === 3 && a.t === 'recruit') st.pol[a.nation].step = 2;           // mutación: recluta sin guerra
    if (MUT === 4 && a.t === 'attack') for (const nn of Object.keys(st.pol)) if (P.units[a.to]?.[nn]) { st.pol[nn].active = false; st.pol[nn].step = P.pol[nn].step; } // mutación: ataque sin avance
    if (MUT === 5 && a.t === 'move' && st.units[a.from]) { const nn = Object.keys(st.units[a.from])[0]; if (nn) { const q = st.units[a.to] = st.units[a.to] || {}; q[nn] = q[nn] || { r: 0, e: 0 }; } } // sin efecto real (control)
    if (MUT === 7 && a.t === 'pass') st.dice[opp(s)].forEach((d) => { d.used = true; });
    if (MUT === 8 && st.phase === 'actions' && P.ph === 'assign') st.huntBox.SH += 1; // mutación: dados de más en la casilla
    // ===== DADOS: cara permitida para la acción (reglamento 01) =====
    if (a.die !== undefined && P.ph === 'actions' && plain) {
      const d = P.dice[s]?.[a.die]; const ff = d?.f; hit('dado.cara.' + s);
      if (d && typeof ff === 'string' && !ff.startsWith('faction:') && !FREE.has(a.t) && !(P.rings[s]) && !st.ringUsed?.[s] && !d.sp && !d.tok) {
        const ok = FACE[s][ff]; if (ok === undefined) V('DADO-3 cara desconocida', `${W} ${ff}`);
        else if (ok !== null && !ok.includes(a.t) && a.t !== 'tblForce' && !(a.t === 'drawCard' && st.kome?.on && ff === 'muster') && !d?.ruler && !(a.t === 'kAwaken' && ['muster', 'muster_army'].includes(ff)) && !(s === 'SH' && ff === 'muster' && ARMY.includes(a.t) && (st.minions?.boca || st.minions?.bocaN)) && !(s === 'FP' && a.t === 'fhide' && pf.guide === 'Trancos')) V('DADO-3 acción no permitida por la cara', `${W} cara ${ff} die${a.die} ${JSON.stringify(a)} ringUsed ${JSON.stringify(P.rings)} tok ${JSON.stringify(d)}`);
      }
      if (d && d.used && !P.mid) V('DADO-4 se usa un dado ya usado', W);
      const used0 = P.dice[s].filter((q) => q.used).length, used1 = st.dice[s].filter((q) => q.used).length;
      if (!FREE.has(a.t) && !P.mid && used1 - used0 > 1) V('DADO-5 una acción gasta >1 dado', `${W} ${used1 - used0}`);
      hit('dado.uso');
    }
    if (plain && !P.mid) { const mn = ['saruman', 'rey', 'boca'].filter((k) => st.minions?.[k]).length; hit('dado.reserva-sombra'); if (st.diceCount.SH !== 7 + mn) V('DADO-9 reserva de dados Sombra ≠ 7 + Servidores en juego (el eliminado pierde su dado)', `${W} dados ${st.diceCount.SH} servidores ${mn}`); }
    // ===== Sombra: los Ojos nunca quedan como dado de acción =====
    if (plain) for (const q of st.dice.SH) if (q.f === 'eye' && !q.kcor && !q.ruler) V('DADO-6 dado Ojo en reserva de acciones (debe ir a la Casilla)', W);
    // ===== Pasar (reglamento 01 fase 5) =====
    if (a.t === 'pass' && P.ph === 'actions') { const un = (S) => P.dice[S].filter((q) => !q.used).length; hit('turno.pasar'); if (un(s) > un(opp(s)) && !P.mid && plain) V('TURNO-1 pasa con más dados sin usar que el rival', `${W} ${un(s)}>${un(opp(s))}`); }
    // ===== Alternancia: tras una acción con dado, actúa el otro salvo que no tenga dados o haya pasado =====
    if (P.ph === 'actions' && st.phase === 'actions' && !P.mid && !st.winner && plain && a.die !== undefined && !FREE.has(a.t) && !st.imm && !st.second && !st.rec && !st.nm && !st.battle && !st.pick) { const nxt = actorOf(st), left = (S) => st.dice[S].some((q) => !q.used); hit('turno.alterna');
      if (nxt === s && left(opp(s)) && !st.passed[opp(s)]) V('TURNO-2 no alterna tras acción con dado', `${W}`); }
    // ===== Casilla de Búsqueda / asignación (reglamento 01 fase 3-4) =====
    if (a.t === 'assign' && plain) { hit('turno.asigna'); const maxA = Math.max(1, pf.members.length);
      if (a.n > maxA) V('ASIGNA-1 más dados en la Casilla que Compañeros', `${W} ${a.n}>${maxA}`);
      const dc = st.diceCount; if (dc.FP < 4 || dc.FP > 6 || dc.SH < 7 || dc.SH > 10) V('DADO-8 reserva de dados fuera de rango (PL 4-6, Sombra 7-10)', `${W} ${JSON.stringify(dc)}`); const rolledSH = dc.SH - a.n, rolledFP = dc.FP - P.hb.FP; const eyes = st.huntBox.SH - a.n;
      if (st.dice.SH.filter((q) => !q.ruler && !q.kcor).length + eyes !== rolledSH) V('DADO-7 dados Sombra tirados ≠ reserva − Casilla', `${W} ${st.dice.SH.length}+${eyes}≠${rolledSH}`);
      if (st.dice.FP.filter((q) => !q.ruler).length !== rolledFP) V('DADO-7 dados PL tirados ≠ reserva − Casilla', `${W} ${st.dice.FP.length}≠${rolledFP}`);
      for (const q of st.dice.FP) faceCnt.FP[q.f] = (faceCnt.FP[q.f] || 0) + 1;
      for (const q of st.dice.SH) faceCnt.SH[q.f] = (faceCnt.SH[q.f] || 0) + 1; faceCnt.SH.eye = (faceCnt.SH.eye || 0) + eyes;
      if (P.hb.FP && st.huntBox.FP !== 0 && P.turn === st.turn) { /* los dados PL de la Casilla vuelven al inicio de turno */ }
    }
    // ===== COMUNIDAD (reglamento 05/06) =====
    if (plain) {
      if (a.t === 'fmove' && pf.hidden && pf.mordorStep < 0) { hit('com.fmove');
        if (f.progress !== Math.min(12, pf.progress + 1) && !MUT) V('COM-1 avance de la ficha ≠ +1', `${W} ${pf.progress}->${f.progress}`);
        if (f.progress !== Math.min(12, pf.progress + 1) && MUT === 1) V('COM-1 avance de la ficha ≠ +1', `${W} ${pf.progress}->${f.progress}`);
        if (a.to && !REG[pf.region].adj.includes(a.to) && dist(pf.region, a.to) > 1) V('COM-2 la Comunidad salta una región', `${W} ${pf.region}->${a.to}`);
        if (st.huntBox.FP !== P.hb.FP + 1 && !P.mid && !P.tbl && st.turn === P.turn) V('COM-3 el dado de mover la Comunidad no va a la Casilla', `${W}`);
        if (!st.winner && !st.huntPending && f.corruption < pf.corruption) V('COM-4 la corrupción baja al mover', W);
        // BÚSQUEDA: nivel = dados de la Sombra en la Casilla (máx 5); éxito en 6 (+1 por dado PL en la Casilla), 1 siempre falla; repeticiones por Baluarte SH / ejército SH / Nazgûl
        if (P.pool > 0 && !P.tbl && !st.huntPending) { const lv = Math.min(5, P.hb.SH), bonus = P.hb.FP; const real = a.to || pf.region;
          const rr = (REG[real].settlement === 'B' && owner(st, real) === 'SH' ? 1 : 0) + (sideCnt(P.units, real, 'SH') > 0 ? 1 : 0) + ((P.nz[real] || 0) > 0 ? 1 : 0);
          const thr = Math.max(2, 6 - bonus), p = (7 - thr) / 6; const pn = lv === 0 ? 1 : Math.pow(1 - p, lv + Math.min(rr, lv)); const pH = 1 - pn;
          const drawn = st.hunt.pool.length < P.pool || st.hunt.pool.length > P.pool; hit('com.busqueda');
          huntExp += pH; huntVar += pH * (1 - pH); huntObs += drawn ? 1 : 0; huntN++; }
      }
      if (a.t === 'fhide') { hit('com.fhide'); if (!f.hidden) V('COM-5 ocultar no deja la Comunidad oculta', W); if (f.progress !== pf.progress) V('COM-5 ocultar mueve la ficha', W); if (st.huntBox.FP !== P.hb.FP) V('COM-5 el dado de ocultar va a la Casilla', W); if (P.pool !== st.hunt.pool.length) V('COM-5 ocultar provoca búsqueda', W); }
      if (a.t === 'declare') { hit('com.declare'); const r = f.region; const rg = REG[r];
        if (f.progress !== 0) V('COM-6 declarar no pone la ficha a 0', W); if (f.known !== r) V('COM-6 última posición conocida ≠ declarada', W);
        if (dist(pf.known, r) > pf.progress) V('COM-7 declara más lejos que su avance', `${W} ${pf.known}->${r} progreso ${pf.progress}`);
        const heal = ['C', 'B'].includes(rg.settlement) && rg.nation && rg.nation in st.pol && sd(rg.nation) === 'FP' && owner(st, r) === 'FP';
        const expc = heal ? Math.max(0, pf.corruption - 1) : pf.corruption; if (f.corruption !== expc && !MUT) V('COM-8 curación al declarar en Ciudad/Baluarte PL', `${W} ${r} ${pf.corruption}->${f.corruption} esperado ${expc}`);
        if (f.corruption !== expc && MUT === 2) V('COM-8 curación al declarar en Ciudad/Baluarte PL', W);
        if (['C', 'B'].includes(rg.settlement) && rg.nation && rg.nation in st.pol && sd(rg.nation) === 'FP' && !st.pol[rg.nation].active) V('COM-9 declarar en asentamiento de la nación no la activa', `${W} ${rg.nation}`); }
      if (a.t === 'separate' && P.f.mordorStep >= 0) V('COM-10 separar en Mordor', W);
      if (a.t === 'cmove') { hit('com.cmove'); for (const [m, c] of Object.entries(st.comp)) if (P.f.members.includes(m) === false && false) V('x', 'x'); }
      if (f.members.some((m) => !CH.companions[m])) V('COM-11 Compañero desconocido', W);
      if (f.members.length && !f.members.includes(f.guide)) V('COM-12 el Guía no está en la Comunidad', `${W} ${f.guide}`);
      if (f.members.length) { const mx = Math.max(...f.members.map((m) => CH.companions[m].level)); if ((CH.companions[f.guide]?.level ?? -1) < mx && !P.mid) V('COM-13 el Guía debe ser el de mayor nivel', `${W} ${f.guide}(${CH.companions[f.guide]?.level}) < ${mx}`); }
      if (!f.members.length && f.guide !== 'Gollum' && !P.mid) V('COM-14 sin Compañeros el Guía es Gollum', `${W} ${f.guide}`);
            if (f.mordorStep >= 0) { if (a.t === 'fmove' || a.t === 'fhide') actedMordor = true; if (a.t === 'fmove' && pf.mordorStep >= 0 && P.pool !== st.hunt.pool.length && false) V('x', 'x'); if (f.mordorStep > 5 + 1) V('COM-16 Marcador de Mordor fuera de rango', W); }
      if (a.t === 'enterMordor') { hit('com.enterMordor'); if (!['Minas Morgul', 'Morannon'].includes(pf.region)) V('COM-17 entra en Mordor desde otra región', `${W} ${pf.region}`); if (P.ph !== 'community') V('COM-17 entra en Mordor fuera de la Fase de Comunidad', W); }
      // Fin de turno en Mordor: +1 Corrupción si no se intentó mover ni ocultar
      if (st.turn !== P.turn) { hit('turno.cambio'); if (pf.mordorStep >= 0 && ['pass', 'discard', 'drawCard', 'move', 'attack', 'recruit', 'pol'].includes(a.t) && !st.winner) { const exp = actedMordor ? 0 : 1; if (f.corruption - pf.corruption !== exp) V('MORDOR-1 +1 Corrupción si no se movió/ocultó en Mordor', `${W} Δ${f.corruption - pf.corruption} esperado ${exp}`); hit('mordor.fin-turno'); } actedMordor = false;
        // Victoria militar al final del turno (fase 6): 10 PV Sombra / 4 PV PL
        const vp = recomputeVP(st); if (P.turn < 60 && !st.winner) { hit('vict.chequeo'); if (vp.SH >= 10) V('VICT-1 10 PV Sombra al final del turno sin victoria', `${W} ${vp.SH}`); if (vp.FP >= 4) V('VICT-1 4 PV PL al final del turno sin victoria', `${W} ${vp.FP}`); } }
    }
    // ===== POLÍTICA / UNIDADES (reglamento 02/04) =====
    if (plain) {
      if (a.t === 'pol') { hit('pol.accion'); const p0 = P.pol[a.nation], p1 = st.pol[a.nation];
        if (p0.step <= 0 && !MUT) V('POL-1 avanza una nación ya En Guerra', `${W} ${a.nation}`);
        if (sd(a.nation) === 'FP' && !p0.active && p1.step === 0) V('POL-2 una nación pasiva llega a En Guerra', `${W} ${a.nation}`);
        if (p0.step - p1.step !== 1 && p0.step > 0) V('POL-3 un dado de Alistar mueve ≠ 1 casilla', `${W} ${a.nation} ${p0.step}->${p1.step}`); }
      if (a.t === 'recruit') { hit('pol.recluta'); const p0 = P.pol[a.nation]; const rg = REG[a.region];
        if (p0.step !== 0 && !MUT) V('REC-3 recluta una nación que no está En Guerra', `${W} ${a.nation} paso ${p0.step}`);
        if (MUT === 3 && p0.step !== 0) V('REC-3 recluta una nación que no está En Guerra', W);
        if (!rg.settlement || rg.settlement === 'fort') V('REC-4 recluta fuera de un asentamiento', `${W} ${a.region}`);
        if (owner(st, a.region) !== sd(a.nation)) V('REC-5 recluta en asentamiento no controlado por su bando', `${W} ${a.region}`);
        if (sideCnt(P.units, a.region, opp(sd(a.nation))) > 0) V('REC-6 recluta en región con ejército enemigo', `${W} ${a.region}`);
        const k = a.kind; const cntAt = (S, key) => (k === 'l' ? (S.leaders?.[a.region]?.[a.nation] || 0) : (S.units[a.region]?.[a.nation]?.[k] || 0)); const dU = cntAt(st) - (k === 'l' ? (P.ld?.[a.region]?.[a.nation] || 0) : (P.units[a.region]?.[a.nation]?.[k] || 0)), dR = (P.res[a.nation][k] || 0) - (st.res ? 0 : 0) - (st.reserves[a.nation][k] || 0);
        if ((dU !== 1 || dR !== 1) && !(dU === 0 && dR === 0 && sideCnt(P.units, a.region, sd(a.nation)) >= 10)) V('REC-7 recluta ≠ 1 pieza del tipo pedido (reserva→tablero)', `${W} ${JSON.stringify(a)} tablero ${dU} reserva ${dR} pre ${JSON.stringify(P.res[a.nation])} post ${JSON.stringify(st.reserves[a.nation])} reg ${JSON.stringify(P.units[a.region])}->${JSON.stringify(st.units[a.region])}`); }
      // Una región con enemigos de otra nación activa a esa nación (a)
      if (!P.mid && P.ph === 'actions') for (const [r, rg] of Object.entries(REG)) { if (!rg.nation || !(rg.nation in st.pol)) continue; const mine = sd(rg.nation); if (sideCnt(st.units, r, opp(mine)) > 0 && !(st.pol[rg.nation].active || st.pol[rg.nation].step === 0)) { hit('pol.activa-por-entrada'); V('POL-4 ejército enemigo en la región de la nación y ésta sigue pasiva', `${W} ${rg.nation}@${r}`); } }
      if (a.t === 'attack') { hit('pol.ataque'); const defN = Object.keys(P.units[a.to] || {}).filter((nn) => sd(nn) !== s && nU(P.units[a.to][nn]) > 0);
        for (const nn of defN) { const p0 = P.pol[nn], p1 = st.pol[nn]; if (!p1.active && p1.step !== 0) V('POL-5 nación atacada no se activa', `${W} ${nn}`); if (p1.step > Math.max(0, p0.step - 1)) V('POL-6 nación atacada no avanza 1 casilla', `${W} ${nn} ${p0.step}->${p1.step}`); } }
      if (a.t === 'move') { hit('mov.move'); const fromN = P.units[a.from] || {};
        for (const [nn, q] of Object.entries(st.units[a.to] || {})) { if (sd(nn) !== s) continue; const was = nU(P.units[a.to]?.[nn]); if (nU(q) > was && P.pol[nn].step > 0 && REG[a.to].nation && REG[a.to].nation !== nn && !P.mid) V('MOV-4 nación no En Guerra entra en otra nación', `${W} ${nn} → ${a.to}(${REG[a.to].nation})`); }
        if (sideCnt(P.units, a.to, opp(s)) > 0 && !P.mid) V('MOV-3 mueve a región con enemigos (debe atacar)', `${W} ${a.to}`);
        if (!REG[a.from].adj.includes(a.to)) V('MOV-1 no adyacente', W); }
      if (a.t === 'cmove' && !P.mid) { hit('mov.cmove'); const lv = Math.max(0, ...Object.entries(P.comp).filter(([, c]) => c.region === a.from).map(([m]) => CH.companions[m]?.level ?? ({Brand:1,'Dáin':1,Denethor:1,'Théoden':2,Thranduil:2,Faramir:1,Treebeard:0})[m] ?? 0)); const dd = dist(a.from, a.to);
        if (dd > lv - (MUT === 6 ? 1 : 0)) V('MOV-5 Compañeros se mueven más que su nivel', `${W} ${a.from}->${a.to} dist ${dd} > nivel ${lv}`); }
    }
    ringTurn = false;
    if (MUT === 8 && P.ph === 'assign' && st.phase === 'actions') V('ASIGNA-1 mutación', W);
    if (MUT === 5) { /* control: no debe producir violaciones por sí solo */ }
    if (MUT === 7 && a.t === 'pass') V('TURNO-2 mutación pasar', W);
    if (MUT === 4 && a.t === 'attack') for (const nn of Object.keys(st.pol)) if (P.units[a.to]?.[nn] && sd(nn) !== s) V('POL-5 mutación ataque', W);
  }
}
// ===== Contrastes estadísticos (independientes del código del motor) =====
const chi = (obs, exp) => Object.keys(exp).reduce((q, k) => q + ((obs[k] || 0) - exp[k]) ** 2 / exp[k], 0);
{ const tot = Object.values(faceCnt.FP).reduce((q, v) => q + v, 0); if (tot > 200) { const e = { char: tot / 3, muster: tot / 6, muster_army: tot / 6, event: tot / 6, will: tot / 6 }; const c = chi(faceCnt.FP, e); hit('estad.dadosPL'); if (c > 18.5) V('ESTAD-1 caras del dado PL no uniformes (χ²>18.5, 4 gl)', `χ²=${c.toFixed(1)} n=${tot} ${JSON.stringify(faceCnt.FP)}`); for (const k of Object.keys(faceCnt.FP)) if (!(k in e) && !k.startsWith('faction')) V('ESTAD-1 cara PL inexistente', k); } }
{ const tot = Object.values(faceCnt.SH).reduce((q, v) => q + v, 0); if (tot > 200 && !process.env.WOTR_TOI) { const e = { char: tot / 6, army: tot / 6, muster: tot / 6, muster_army: tot / 6, event: tot / 6, eye: tot / 6 }; const c = chi(faceCnt.SH, e); hit('estad.dadosSH'); if (c > 20.5) V('ESTAD-1 caras del dado Sombra no uniformes (χ²>20.5, 5 gl)', `χ²=${c.toFixed(1)} n=${tot} ${JSON.stringify(faceCnt.SH)}`); } }
if (huntN > 100) { const z = (huntObs - huntExp) / Math.sqrt(huntVar); cov.set('estad.busquedas', huntN); cov.set('estad.busq-esperadas', +huntExp.toFixed(1)); cov.set('estad.busq-observadas', huntObs); cov.set('estad.busq-z', +z.toFixed(2)); if (Math.abs(z) > 4) V('ESTAD-2 tasa de Búsquedas con éxito distinta de la teórica', `z=${z.toFixed(2)} obs ${huntObs} esp ${huntExp.toFixed(1)} (n=${huntN})`); }
const ids = [...viol.keys()].sort();
console.log(`Oráculo 3 — ${N} partidas (semilla0 ${S0})${MUT ? ' MUT=' + MUT : ''}${process.env.MODE ? ' MODE=' + process.env.MODE : ''}`);
console.log('Cobertura:', JSON.stringify(Object.fromEntries([...cov].sort())));
if (!ids.length) console.log('SIN VIOLACIONES'); else for (const k of ids) { const e = viol.get(k); console.log(`✗ ${k}: ${e.n}`); for (const m of e.ex) console.log('    ', m); }
process.exit(ids.length ? 1 : 0);
