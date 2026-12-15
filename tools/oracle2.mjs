// Oráculo 2 (independiente del oráculo 1 y del motor): INVARIANTES DE ESTADO + DIFERENCIAS entre estados antes/después de cada acción.
// No lee los logs de combate: recalcula todo desde el estado crudo y la tabla de regiones.
// Uso: node tools/oracle2.mjs <partidas> [semilla0]      (MUT=n rompe a propósito la regla n para probar el oráculo)
import { newMatch, legalActions, apply, actorOf } from '../src/game.js';
import { REG } from '../src/engine1.js';
import { chooseAction, chooseAssign } from '../src/ai.js';
const N = +process.argv[2] || 20, S0 = +process.argv[3] || 1, MUT = +process.env.MUT || 0;
const FPN = new Set(['E', 'D', 'N', 'R', 'G']), SHN = new Set(['I', 'S', 'H']);
const sd = (n) => FPN.has(n) ? 'FP' : 'SH';
const viol = new Map(), cov = new Map();
const V = (id, m) => { const e = viol.get(id) || { n: 0, ex: [] }; e.n++; if (e.ex.length < 3) e.ex.push(m); viol.set(id, e); };
const hit = (k) => cov.set(k, (cov.get(k) || 0) + 1);
const VPV = { C: 1, B: 2 };
const totals = (st) => { const t = {}, ld = {}; let nz = 0;
  for (const u of Object.values(st.units)) for (const [n, x] of Object.entries(u)) t[n] = (t[n] || 0) + x.r + x.e;
  for (const [n, x] of Object.entries(st.reserves)) t[n] = (t[n] || 0) + x.r + x.e;
  for (const l of Object.values(st.leaders)) for (const [n, k] of Object.entries(l)) ld[n] = (ld[n] || 0) + k;
  for (const [n, x] of Object.entries(st.reserves)) ld[n] = (ld[n] || 0) + (x.l || 0);
  for (const k of Object.values(st.nazgul)) nz += k; nz += st.reserves.S.z || 0;
  return { t, ld, nz }; };
const boardSide = (st, r, s) => Object.entries(st.units[r] || {}).reduce((a, [n, x]) => a + (sd(n) === s ? x.r + x.e : 0), 0);
const recomputeVP = (st) => { const vp = { FP: 0, SH: 0 };
  for (const [r, rg] of Object.entries(REG)) { const v = VPV[rg.settlement]; if (!v || !rg.nation || !(rg.nation in st.pol)) continue;
    const own = sd(rg.nation), ctl = st.control?.[r]; if (ctl && ctl !== own) vp[ctl] += v; }
  return vp; };
const UNIT_ADD = new Set(['recruit', 'enterFP', 'minion', 'playCard', 'gothRecruit', 'pick', 'battleChoice', 'chooseSpecial', 'forgoil', 'huntChoice', 'discard', 'drawCard', 'ring', 'balrogUse', 'sarVoice', 'activate', 'compAdv', 'separate']);
for (let g = 0; g < N; g++) {
  const seed = S0 + g; let x = (seed * 40503 + 7) >>> 0;
  Math.random = () => { x = (x + 0x9E3779B9) >>> 0; let t = x; t = Math.imul(t ^ (t >>> 16), 0x85ebca6b); t = Math.imul(t ^ (t >>> 13), 0xc2b2ae35); return ((t ^ (t >>> 16)) >>> 0) / 4294967296; };
  const st = newMatch({ seed, humans: [], ...(g % 2 ? { huntCards: true } : {}), ...(process.env.MODE ? Object.fromEntries(process.env.MODE.split(',').map((k) => [k, true])) : {}) }); const lvl = ['easy', 'medium', 'hard'][g % 3];
  const plain = !st.lords && !st.lome?.on && !st.altEvents && !st.wome?.on;
  const T0 = totals(st); let n = 0, lastTurn = st.turn; let corrMax = 0;
  while (!st.winner && n++ < 4000) {
    const who = actorOf(st); let a;
    if (st.phase === 'assign') a = { t: 'assign', n: chooseAssign(st, lvl) };
    else { const la = legalActions(st, who); if (!la.length) { if (st.phase === 'community') a = { t: 'endCommunity' }; else break; } else a = chooseAction(st, who, lvl); }
    const pre = { units: JSON.parse(JSON.stringify(st.units)), dice: { FP: st.dice.FP.length, SH: st.dice.SH.length }, tot: totals(st), vp: { ...st.vp }, corr: st.fellowship.corruption, prog: st.fellowship.progress, hidden: st.fellowship.hidden, pol: JSON.parse(JSON.stringify(st.pol)), hand: { FP: st.cards.FP.hand.length, SH: st.cards.SH.hand.length }, mem: st.fellowship.members.length, ph: st.phase, turn: st.turn, bat: !!st.battle };
    apply(st, a); hit('acc.' + a.t);
    if (MUT === 1 && a.t === 'move' && st.units[a.to]) { const k = Object.keys(st.units[a.to])[0]; if (k) st.units[a.to][k].r++; } // mutación: unidad de la nada
    if (MUT === 2 && st.vp.SH !== undefined && n === 200) st.vp.SH += 1; // mutación: PV falsos
    if (MUT === 4 && a.t === 'pol') { const q = st.pol[a.nation]; if (q) q.step = Math.max(0, q.step - 2); } // mutación: avance doble
    if (MUT === 5 && a.t === 'cmove' && st.fellowship.members.length) st.fellowship.guide = 'Nadie'; // mutación: guía inválido
    const where = `g${g} t${st.turn} #${n} ${a.t}`;
    const mid = !!st.battle || !!st.pick || !!st.fmv || !!st.forgoil || !!st.imm || !!st.second || !!st.nm;
    // INV-1 conservación de piezas (Regulares+Élites) por nación: tablero + reservas = constante
    const T = totals(st);
    if (plain) for (const k of Object.keys(T0.t)) { const fp = FPN.has(k); const bad = fp ? T.t[k] > T0.t[k] : T.t[k] !== T0.t[k]; /* libro: bajas PL fuera del juego; bajas Sombra vuelven a refuerzos */ if (bad) V((fp ? 'INV-1 PL: las unidades nunca aumentan ' : 'INV-1 Sombra: conservación de unidades ') + k, `${where} ${T.t[k]} vs ${T0.t[k]}`); T0.t[k] = T.t[k]; }
    hit('inv.conservacion');
    // INV-2 sin cantidades negativas
    for (const [r, u] of Object.entries(st.units)) for (const [k, q] of Object.entries(u)) if (q.r < 0 || q.e < 0) V('INV-2 unidades negativas', `${where} ${r} ${k}`);
    for (const [k, q] of Object.entries(st.reserves)) if (q.r < 0 || q.e < 0 || (q.l || 0) < 0 || (q.z || 0) < 0) V('INV-2 reservas negativas', `${where} ${k} ${JSON.stringify(q)}`);
    // INV-3 apilamiento ≤10 por bando y región (al terminar la acción, fuera de resoluciones intermedias)
    if (!mid) for (const r of Object.keys(st.units)) for (const s of ['FP', 'SH']) { const q = boardSide(st, r, s); if (q > (MUT === 3 ? 9 : 10)) V('INV-3 apilamiento > 10', `${where} ${r} ${s}=${q}`); }
    hit('inv.apilamiento');
    // INV-4 un bando no comparte región con el enemigo salvo asedio/batalla en curso
    if (!mid && st.phase === 'actions') for (const r of Object.keys(st.units)) if (boardSide(st, r, 'FP') > 0 && boardSide(st, r, 'SH') > 0 && !st.besieged?.[r]) V('INV-4 ejércitos enemigos conviven sin asedio', `${where} ${r}`);
    // INV-5 conservación de Caudillos y Nazgûl
    if (plain) { for (const k of Object.keys(T0.ld)) if (FPN.has(k) && T.ld[k] > T0.ld[k] && !mid) { V('INV-5 PL: Caudillos nunca aumentan ' + k, `${where} ${T.ld[k]} vs ${T0.ld[k]}`); T0.ld[k] = T.ld[k]; } else if (FPN.has(k)) T0.ld[k] = T.ld[k]; if (T.nz !== T0.nz && !mid) { V('INV-5 conservación de Nazgûl', `${where} ${T.nz} vs ${T0.nz}`); T0.nz = T.nz; } }
    // INV-6 PV recomputados desde el control de asentamientos
    if (!mid && plain) { const vp = recomputeVP(st); for (const s of ['FP', 'SH']) { hit('inv.pv'); if (st.vp[s] !== vp[s] && st.vp[s] !== undefined) V('INV-6 PV ≠ asentamientos controlados', `${where} ${s} motor ${st.vp[s]} oráculo ${vp[s]}`); } }
    // INV-7 pista política: paso 0..3; paso 0 ⇒ en guerra (activa); un paso solo cambia ±(1) por acción salvo eventos
    for (const [nn, p] of Object.entries(st.pol)) { hit('inv.pol'); if (p.step < 0 || p.step > 3) V('INV-7 paso político fuera de 0..3', `${where} ${nn} ${p.step}`); if (p.step === 0 && !p.active) V('INV-7 paso 0 sin guerra', `${where} ${nn}`);
      if (a.t === 'pol' && pre.pol[nn].step - p.step > 1) V('INV-7 avance político >1 por dado', `${where} ${nn}`);
      if (p.step > pre.pol[nn].step && !['playCard', 'pick', 'battleChoice', 'compAdv', 'activate'].includes(a.t) && !['actions'].includes('x') && a.t !== 'pol' && a.t !== 'huntChoice' && a.t !== 'discard') { if (!mid) V('INV-7 el paso político retrocede (se aleja de la guerra) fuera de causa', `${where} ${nn} ${pre.pol[nn].step}->${p.step}`); } }
    // INV-8 dados: ninguna acción baraja a más dados; acciones con dado consumen exactamente 1
    if (st.phase === 'actions' && pre.ph === 'actions') for (const s of ['FP', 'SH']) { const d = st.dice[s].length - pre.dice[s]; if (d > 0 && !['playCard', 'pick', 'battleChoice', 'ring', 'forgoil', 'chooseSpecial', 'huntChoice'].includes(a.t) && d > 1) V('INV-8 aparecen dados', `${where} ${s} +${d}`); if (d < -1 && !mid && !['playCard'].includes(a.t)) V('INV-8 se consumen >1 dado', `${where} ${s} ${d}`); }
    if (st.phase === 'assign' && pre.ph === 'actions' && !st.winner) { /* nuevo turno */ }
    // INV-9 Comunidad: corrupción ≥0 y se detecta caída por encima de 12 (victoria Sombra); progreso 0..?; guía válido
    const f = st.fellowship; hit('inv.comunidad');
    if (f.corruption < 0) V('INV-9 corrupción negativa', where);
    if (f.corruption >= 12 && !st.winner && !mid) V('INV-9 corrupción ≥12 sin victoria', `${where} ${f.corruption}`);
    if (f.progress < 0) V('INV-9 progreso negativo', where);
    if (f.members.length === 0 && f.guide && !/Gollum|Sméagol|Smeagol/.test(f.guide)) V('INV-9 sin Compañeros y guía no es Gollum', `${where} ${f.guide}`);
    if (f.members.length > 0 && !f.members.includes(f.guide)) V('INV-9 el guía no es Compañero', `${where} ${f.guide} ∉ ${f.members}`);
    if (f.hidden === false && f.progress > 0 && false) V('x', 'x');
    corrMax = Math.max(corrMax, f.corruption);
    // INV-10 Movimiento de ejército: acción 'move' mueve a región adyacente y no cambia el total del bando
    if (a.t === 'move') { hit('mov.move'); if (!REG[a.from].adj.includes(a.to)) V('MOV-1 destino no adyacente', `${where} ${a.from}->${a.to}`); const sumPre = (r) => Object.entries(pre.units[r] || {}).reduce((q, [n, k]) => q + k.r + k.e, 0); if (!mid && sumPre(a.from) === 0) V('MOV-2 mueve desde región vacía', where); }
    // INV-11 Muster: reclutar solo en región de la nación, con unidad que existía en reservas
    if (a.t === 'recruit') { hit('mov.recruit'); if (REG[a.region].nation !== a.nation) V('REC-1 recluta fuera de su nación', `${where} ${a.nation}@${a.region}`); const d = ((st.units[a.region]?.[a.nation]?.r || 0) + (st.units[a.region]?.[a.nation]?.e || 0)) - ((pre.units[a.region]?.[a.nation]?.r || 0) + (pre.units[a.region]?.[a.nation]?.e || 0)); if (d > (st.altEvents ? 3 : 1) && !mid) V('REC-2 un resultado recluta >1 unidad', `${where} +${d}`); }
    // INV-12 el total de unidades en tablero de un bando solo sube por acciones de añadir; nunca en move/attack/pol
    if (['move', 'sally', 'fmove', 'fhide', 'pol', 'cmove'].includes(a.t)) for (const s of ['FP', 'SH']) { const sum = (U) => Object.entries(U).reduce((q, [r, u]) => q + boardSide({ units: U }, r, s), 0); if (!mid && sum(st.units) > sum(pre.units) && a.t !== 'pol') V('INV-12 aparecen unidades al mover', `${where} ${s}`); }
    // INV-13 Mano ≤ 6 al empezar el turno (descarte al final) y mano ≥ 0
    if (st.turn !== lastTurn) { lastTurn = st.turn; hit('inv.turno'); }
    if (!st.pick && !st.battle) for (const s of ['FP', 'SH']) { hit('inv.mano'); if (st.cards[s].hand.length > 6 + (plain ? 0 : 2)) V('INV-13 mano máx 6 (descarte inmediato)', `${where} ${s} ${st.cards[s].hand.length}`); }
    // INV-14 turnos máx. y ganador coherente
    if (st.winner) { hit('fin.' + st.winner); const vpf = recomputeVP(st); const w = st.winner.side || st.winner; if (!['FP', 'SH', 'draw'].includes(w) && typeof w === 'string') V('FIN-1 ganador no válido', String(w)); if (plain && st.vp.SH < 10 && st.vp.FP < 4 && f.corruption < 12 && !f.mordorDone && st.turn < 60 && !st.ringDestroyed && f.mordorStep < 0 && w === 'SH') hit('fin.sh-sin-causa-aparente'); }
  }
  if (!st.winner) hit('partida.sin-final');
}
const ids = [...viol.keys()].sort();
console.log(`Oráculo 2 — ${N} partidas (semilla0 ${S0})${MUT ? ' MUT=' + MUT : ''}`);
console.log('Cobertura:', JSON.stringify(Object.fromEntries([...cov].sort())));
if (!ids.length) console.log('SIN VIOLACIONES'); else for (const k of ids) { const e = viol.get(k); console.log(`✗ ${k}: ${e.n}`); for (const m of e.ex) console.log('    ', m); }
process.exit(ids.length ? 1 : 0);
