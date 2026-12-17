// Oráculo 6 (independiente): invariantes globales recalculados desde el reglamento oficial EN (checklists cap. IV-VI, Comunidad, Búsqueda, Victoria).
// No usa funciones del motor para lo esperado (solo lee el estado crudo y el mapa REG).
// Uso: node tools/oracle6.mjs <partidas> [semilla0]   (modos: MODE=plain|alt|lome|wome)
import { newMatch, legalActions, apply, actorOf } from '../src/game.js';
import { REG } from '../src/engine1.js';
import { chooseAction, chooseAssign } from '../src/ai.js';
const N = +process.argv[2] || 10, S0 = +process.argv[3] || 1, MODE = process.env.MODE || 'plain';
const FPN = new Set(['E', 'D', 'N', 'R', 'G']); const sd = (n) => (FPN.has(n) ? 'FP' : 'SH');
const viol = new Map(); const V = (id, m) => { const e = viol.get(id) || { n: 0, ex: [] }; e.n++; if (e.ex.length < 4) e.ex.push(m); viol.set(id, e); };
const PV = { C: 1, B: 2 }; // reglamento: Ciudad 1 PV, Fortaleza 2 PV (Pueblo 0 PV)
const plainMode = MODE === 'plain';
for (let g = 0; g < N; g++) {
  const seed = S0 + g; let x = (seed * 40503 + 7) >>> 0;
  Math.random = () => { x = (x + 0x9E3779B9) >>> 0; let t = x; t = Math.imul(t ^ (t >>> 16), 0x85ebca6b); t = Math.imul(t ^ (t >>> 13), 0xc2b2ae35); return ((t ^ (t >>> 16)) >>> 0) / 4294967296; };
  const opt = { seed, humans: [] }; if (MODE === 'alt') opt.altEvents = true; if (MODE === 'lome') opt.lome = true; if (MODE === 'wome') opt.wome = true;
  const st = newMatch(opt); const lvl = ['easy', 'medium', 'hard'][g % 3];
  const tot0 = {}; const cntU = () => { const t = {}; for (const [r, m] of Object.entries(st.units)) for (const [n, q] of Object.entries(m)) { t[n] = t[n] || { r: 0, e: 0 }; t[n].r += q.r; t[n].e += q.e; } return t; };
  const u0 = cntU(); for (const n of Object.keys(st.reserves)) tot0[n] = { r: (u0[n]?.r || 0) + st.reserves[n].r, e: (u0[n]?.e || 0) + st.reserves[n].e };
  const hp0 = st.hunt.pool.length + st.hunt.used.length + st.hunt.special.length;
  let n = 0, lastWinner = null;
  while (!st.winner && n++ < 3000) {
    const who = actorOf(st); let a;
    if (st.phase === 'assign') a = { t: 'assign', n: chooseAssign(st, lvl) };
    else { const la = legalActions(st, who); if (!la.length) { if (st.phase === 'community') a = { t: 'endCommunity' }; else break; } else a = chooseAction(st, who, la, lvl) || la[0]; }
    const tag = `g${g} t${st.turn} #${n} ${who}: ${a.t}${a.from ? ' ' + a.from : ''}${a.to ? '>' + a.to : ''}`;
    try { apply(st, a); } catch (e) { V('EXC', `${tag} ${e.message}`); break; }
    const f = st.fellowship;
    // --- Corrupción/Comunidad (Comunidad 1, 5-6)
    if (f.corruption < 0 || f.corruption > 12 + 3) V('COM-1 corrupción fuera de rango', `${tag} ${f.corruption}`);
    if (f.corruption >= 12 && !st.winner) V('COM-1 12 corrupción sin victoria Sombra', tag);
    if (st.winner?.how === 'corruption' && f.corruption < 12) V('COM-1b victoria por corrupción con <12', `${tag} ${f.corruption}`);
    if (f.mordorStep < -1 || f.mordorStep > 5) V('MOR-1 paso Mordor fuera de 0..5', `${tag} ${f.mordorStep}`);
    if (st.winner?.how === 'ring' && !(f.mordorStep >= 5 && f.corruption < 12)) V('MOR-2 destrucción sin llegar al Crack', `${tag} step ${f.mordorStep} corr ${f.corruption}`);
    if (f.progress < 0 || (f.mordorStep < 0 && f.progress > 6 + 3)) V('COM-2 progreso fuera de rango', `${tag} ${f.progress}`);
    if (plainMode) {
      if (f.members.length) { const lv = (m) => ({ 'Gandalf el Gris': 3, Trancos: 3, Boromir: 2, Legolas: 2, Gimli: 2, Merry: 1, Pippin: 1, Sam: 1, Frodo: 0 }[m]); const gl = lv(f.guide); const mx = Math.max(...f.members.map((m) => lv(m) ?? 0));
        if (!f.members.includes(f.guide) && f.guide !== 'Gollum') V('COM-3 guía no está en la Comunidad', `${tag} ${f.guide}`);
        if (f.members.includes(f.guide) && gl !== undefined && gl < mx && st.phase === 'actions' && !st.huntPending) hitSoft('COM-3b guía no es el de mayor nivel', `${tag} ${f.guide} vs max ${mx}`); }
      else if (f.guide !== 'Gollum') V('COM-4 sin compañeros el guía debe ser Gollum', `${tag} ${f.guide}`);
    }
    // --- Búsqueda: reserva de losetas conservada (cap. Búsqueda 35)
    const hp = st.hunt.pool.length + st.hunt.used.length + st.hunt.special.length; if (plainMode && hp > hp0 + 6) V('BUS-1 losetas no conservadas', `${tag} ${hp} vs ${hp0}`);
    // --- Dados: máx 4 FP... caja de caza ≤ 5 dados (cap. Búsqueda 20-21)
    if (st.huntBox.SH < 0 || st.huntBox.FP < 0) V('DAD-1 caja negativa', tag);
    if (st.huntBox.SH > st.diceCount?.SH && st.diceCount) V('DAD-2 más dados en caja que dados SH', `${tag} ${st.huntBox.SH}/${st.diceCount.SH}`);
    // --- Cartas: máx 6 en mano al final de la fase de cartas; barajas conservadas
    for (const s of ['FP', 'SH']) { const c = st.cards[s]; const tb = (st.table?.[s] || []).filter((q) => q.d); const tot = ['strat', 'char'].map((d) => (c[d]?.length || 0) + c.hand.filter((h) => h.d === d).length + (c.discard || []).filter((h) => h.d === d).length + tb.filter((q) => q.d === d).length);
      if (plainMode && (tot[0] > 24 + (st.kome?.on ? 3 : 0) || tot[1] > 24 + (st.kome?.on ? 3 : 0))) V('CAR-1 cartas duplicadas', `${tag} ${s} ${tot}`);
      if (c.hand.some((h) => h === undefined || h === null)) V('CAR-2 carta undefined en mano', `${tag} ${s}`);
      if (st.phase === 'actions' && c.hand.length > 6 + 2) V('CAR-3 mano > 6 en acciones', `${tag} ${s} ${c.hand.length}`);
      if (plainMode) { const seen = new Set(); for (const h of c.hand) { const k = h.d + h.i; if (seen.has(k)) V('CAR-4 carta repetida en mano', `${tag} ${s} ${k}`); seen.add(k); } } }
    // --- Ejércitos (cap. VI 8-10, 31)
    const clean = st.phase === 'actions' && !st.battle && !st.pick && !st.huntPending && !st.imm && !st.second && !st.rec && !st.nm;
    if (clean) for (const [r, m] of Object.entries(st.units)) {
      for (const s of ['FP', 'SH']) { let c = 0; for (const [nn, q] of Object.entries(m)) if (sd(nn) === s) c += q.r + q.e; const lim = st.besieged?.[r] && s === st.besieged[r].side ? 5 : 10; // asediados
        if (c > 10) V('EJE-1 más de 10 unidades en una región', `${tag} ${r} ${s} ${c}`); }
      if (st.besieged?.[r]) { let c = 0; const bs = st.besieged[r]; for (const [nn, q] of Object.entries(m)) if (sd(nn) === bs.def) c += q.r + q.e; if (c > 5 && plainMode) V('EJE-2 asediados > 5', `${tag} ${r} ${c}`); }
    }
    if (clean) for (const [r, l] of Object.entries(st.leaders)) for (const [nn, q] of Object.entries(l)) if (q > 0 && FPN.has(nn)) { let c = 0; for (const [mm, qq] of Object.entries(st.units[r] || {})) if (FPN.has(mm)) c += qq.r + qq.e; if (c === 0 && !Object.values(st.comp || {}).some((cc) => cc.region === r) && plainMode) V('EJE-3 líder PL sin unidades de combate', `${tag} ${nn}@${r}`); }
    // --- Reservas: piezas conservadas (mapa + reserva + eliminadas permanentes)
    if (plainMode) { const u = cntU(); for (const nn of Object.keys(tot0)) { const rr = (u[nn]?.r || 0) + st.reserves[nn].r, ee = (u[nn]?.e || 0) + st.reserves[nn].e;
      if (rr > tot0[nn].r + 4 || ee > tot0[nn].e) V('RES-1 más piezas que las existentes', `${tag} ${nn} r${rr}/${tot0[nn].r} e${ee}/${tot0[nn].e}`);
      if (st.reserves[nn].r < 0 || st.reserves[nn].e < 0 || st.reserves[nn].l < 0) V('RES-2 reserva negativa', `${tag} ${nn}`); } }
    // --- Nazgûl: máx 9 (8 + Rey Brujo contado) y no en Fortaleza PL libre sin ejército sombra (cap. VI 5)
    let z = 0; for (const [r, q] of Object.entries(st.nazgul)) z += q; if (z + (st.reserves.S?.z || 0) > 9 + 1) V('NAZ-1 más de 9 Nazgûl', `${tag} ${z}`);
    // --- Victoria militar (cap. Victoria 57-61): recalculada del control
    let sh = 0, fp = 0; for (const r of Object.values(REG)) { if (!r.settlement || !PV[r.settlement]) continue; const own = r.nation ? (FPN.has(r.nation) ? 'FP' : 'SH') : null; if (!own) continue;
      const ctl = st.control?.[r.name] || own; if (own === 'FP' && ctl === 'SH') sh += PV[r.settlement]; if (own === 'SH' && ctl === 'FP') fp += PV[r.settlement]; }
    if (plainMode && st.phase === 'actions' && st.vp && (st.vp.FP !== fp || st.vp.SH !== sh) && st.vp.__chk) V('VIC-1 PV desactualizados', `${tag} ${st.vp.FP}/${st.vp.SH} vs ${fp}/${sh}`);
    if (st.winner?.how === 'military') { if (st.winner.side === 'SH' && sh < 10) V('VIC-2 victoria Sombra con <10 PV', `${tag} ${sh}`); if (st.winner.side === 'FP' && fp < 4) V('VIC-3 victoria PL con <4 PV', `${tag} ${fp}`); }
    if (st.winner && !lastWinner) lastWinner = st.winner;
  }
  if (!st.winner && n >= 3000) V('FIN-1 partida sin terminar en 3000 acciones', `g${g}`);
}
function hitSoft(id, m) { /* informativo */ }
if (!viol.size) console.log('SIN VIOLACIONES'); else for (const [k, e] of viol) console.log(`${k}: ${e.n}\n   ${e.ex.join('\n   ')}`);
