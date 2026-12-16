// Oráculo 9 (literal del reglamento): movimiento de ejércitos, conservación de piezas, Comunidad/Corrupción/Mordor, reservas.
// Uso: node tools/oracle9.mjs <partidas> [semilla0]   (MODE=plain|altEvents|lome|wome)
import { newMatch, legalActions, apply, actorOf } from '../src/game.js';
import { REG } from '../src/engine1.js';
import { chooseAction, chooseAssign } from '../src/ai.js';
const N = +process.argv[2] || 6, S0 = +process.argv[3] || 1, MODE = process.env.MODE || 'plain';
const viol = new Map(), cov = new Map(); const V = (id, m) => { const e = viol.get(id) || { n: 0, ex: [] }; e.n++; if (e.ex.length < 4) e.ex.push(m); viol.set(id, e); }; const hit = (k) => cov.set(k, (cov.get(k) || 0) + 1);
// Reglas SIN FUENTE (no están en el reglamento ni FAQ disponibles): el oráculo exige que el motor NO las resuelva con efectos inventados.
const UNV = ['Capturing Gollum', 'Gollum Spying', 'Siege Engines', 'Defense Expert', "Minion's Power", 'Covered by Bats', 'Capturar a Gollum', 'Gollum espiando', 'Cubiertos de murciélagos', 'Dado de Fortificación'];
const NAT = ['E', 'D', 'N', 'R', 'G', 'I', 'S', 'H'];
const tot = (st) => { const t = {}; for (const n of NAT) t[n] = (st.reserves[n]?.r || 0) + (st.reserves[n]?.e || 0); for (const r of Object.keys(st.units)) for (const [n, u] of Object.entries(st.units[r])) t[n] = (t[n] || 0) + u.r + u.e; return t; };
const cnt = (st, r, n) => { const u = st.units[r]?.[n]; return u ? u.r + u.e : 0; };
const nz = (st) => Object.values(st.nazgul || {}).reduce((a, b) => a + b, 0);
for (let g = 0; g < N; g++) {
  const seed = S0 + g; let x = (seed * 7919 + 11) >>> 0;
  Math.random = () => { x = (x + 0x9E3779B9) >>> 0; let t = x; t = Math.imul(t ^ (t >>> 16), 0x85ebca6b); t = Math.imul(t ^ (t >>> 13), 0xc2b2ae35); return ((t ^ (t >>> 16)) >>> 0) / 4294967296; };
  const opt = { seed, humans: [] }; if (MODE === 'altEvents') opt.altEvents = true; if (MODE === 'lome') opt.lome = true; if (MODE === 'wome') opt.wome = true; if (MODE === 'sieges') opt.sieges = true;
  const st = newMatch(opt); const lvl = ['easy', 'medium', 'hard'][g % 3]; let n = 0, logN = 0; const plain = MODE === 'plain' || MODE === 'sieges';
  while (!st.winner && n++ < 2500) {
    const who = actorOf(st); let a;
    if (st.phase === 'assign') a = { t: 'assign', n: chooseAssign(st, lvl) };
    else { const la = legalActions(st, who); if (!la.length) { if (st.phase === 'community') a = { t: 'endCommunity' }; else break; } else a = chooseAction(st, who, la, lvl) || la[0]; }
    const T0 = tot(st), F0 = JSON.parse(JSON.stringify(st.fellowship)), Z0 = nz(st);
    const pre = {}; if (a.t === 'move') pre.from = JSON.parse(JSON.stringify(st.units[a.from] || {})), pre.to = JSON.parse(JSON.stringify(st.units[a.to] || {})), pre.enemy = Object.keys(st.units[a.to] || {}).filter((k) => ['S', 'I', 'H'].includes(k) !== ['S', 'I', 'H'].includes(Object.keys(pre.from || {})[0] || 'E') && cnt(st, a.to, k) > 0);
    const tag = `g${g} t${st.turn} #${n} ${who} ${a.t}${a.to ? '>' + a.to : ''}`;
    try { apply(st, a); } catch (e) { V('EXC', `${tag} ${e.message}`); break; }
    const T1 = tot(st);
    { const nl = st.log.slice(logN).map((l) => (typeof l === 'string' ? l : JSON.stringify(l))).join('\n'); logN = st.log.length; for (const u of UNV) if (nl.toLowerCase().includes(u.toLowerCase())) V('UNV-1 el motor resuelve una regla sin fuente verificable', `${tag} ${u}`); hit('unv.scan'); const lb = st.lastBattle && JSON.stringify(st.lastBattle.log || ''); if (lb) for (const u of UNV) if (lb.toLowerCase().includes(u.toLowerCase())) V('UNV-2 batalla usa carta de combate sin fuente verificable', `${tag} ${u}`); }
    // --- Conservación de piezas por nación: nunca aumentan; solo bajan por cartas/eventos de eliminación
    for (const nn of NAT) { hit('uni.cons'); if (T1[nn] > T0[nn]) V('UNI-1 aparecen unidades de la nada', `${tag} ${nn} ${T0[nn]}→${T1[nn]}`);
      if (plain && T1[nn] < T0[nn] && !['attack', 'siege', 'sally', 'playCard', 'pick', 'declare', 'assign'].includes(a.t) && !st.battle) V('UNI-2 unidades desaparecen sin combate ni carta', `${tag} ${nn} ${T0[nn]}→${T1[nn]}`); }
    // --- Reservas nunca negativas
    for (const nn of NAT) { const r = st.reserves[nn]; if (r && (r.r < 0 || r.e < 0)) V('RES-1 reserva negativa', `${tag} ${nn} ${JSON.stringify(r)}`); }
    // --- Movimiento de ejército (cap. V): adyacente, sin enemigos en destino, no se crean unidades
    if (a.t === 'move' && plain) { const adj = REG[a.from]?.adj || []; hit('mov.army'); if (!adj.includes(a.to)) V('MOV-1 movimiento a región no adyacente', `${tag} ${a.from}→${a.to}`);
      for (const k of Object.keys(st.units[a.to] || {})) { const before = pre.to[k] ? pre.to[k].r + pre.to[k].e : 0; const after = cnt(st, a.to, k); const fromB = pre.from[k] ? pre.from[k].r + pre.from[k].e : 0; if (after - before > fromB) V('MOV-2 llegan más unidades de las que había', `${tag} ${k}`); }
      const sideOf = (k) => (['E', 'D', 'N', 'R', 'G'].includes(k) ? 'FP' : 'SH'); const mine = who;
      for (const k of Object.keys(pre.to)) if (cnt({ units: { [a.to]: pre.to } }, a.to, k) > 0 && sideOf(k) !== mine && !st.battle && !st.besieged?.[a.to]) V('MOV-3 movimiento a región con enemigos (debe ser ataque)', `${tag} ${k}`); }
    // --- Nazgûl: el total de figuras no cambia al moverlos; no más de 9
    if (a.t === 'nazgul' && plain) { hit('mov.naz'); if (nz(st) !== Z0) V('NAZ-2 cambia el número de Nazgûl al moverlos', `${tag} ${Z0}→${nz(st)}`); }
    if (nz(st) > 9) V('NAZ-3 más de 9 Nazgûl', `${tag} ${nz(st)}`);
    // --- Comunidad (cap. Comunidad): avance, corrupción, Mordor
    const F1 = st.fellowship; hit('fel.chk');
    if (F1.corruption < 0 || (F1.corruption > 12 && !st.winner)) V('COR-1 corrupción fuera de 0..12', `${tag} ${F1.corruption}`);
    if (F1.progress < 0 || F1.progress > 12) V('COM-9 ficha de avance fuera de 0..12', `${tag} ${F1.progress}`);
    if (plain && a.t === 'fmove' && F0.mordorStep < 0) { hit('fel.fmove'); if (F0.hidden && F1.hidden && F1.progress !== F0.progress + 1 && !st.huntPending) V('COM-10 mover oculta debe avanzar 1', `${tag} ${F0.progress}→${F1.progress}`); }
    if (plain && a.t === 'fhide') { if (F1.progress !== F0.progress || F1.region !== F0.region) V('COM-11 ocultar no mueve ni avanza', `${tag}`); if (!F1.hidden && F0.hidden === false) V('COM-12 ocultar deja descubierta', `${tag}`); }
    if (plain && F0.hidden && !F1.hidden && F1.progress !== 0 && a.t !== 'fmove' && !st.huntPending) hit('fel.reveal');
    if (a.t === 'declare' && F1.corruption < F0.corruption) { hit('cor.heal'); const rg = REG[F0.region]; const okHeal = ['C', 'B'].includes(rg.settlement) && (st.control?.[F0.region] || ((['E', 'D', 'N', 'R', 'G'].includes(rg.nation)) ? 'FP' : 'SH')) === 'FP'; if (!okHeal || F0.corruption - F1.corruption !== 1) V('COR-3 curación fuera de Ciudad/Baluarte PL o distinta de 1', `${tag} ${F0.region} ${F0.corruption}→${F1.corruption}`); }
    if (F1.corruption < F0.corruption && plain && !['declare', 'playCard', 'pick', 'heal', 'ring', 'sarVoice', 'minion'].includes(a.t) && !st.battle) V('COR-2 la corrupción baja sin curación', `${tag} ${F0.corruption}→${F1.corruption}`);
    if (F1.mordorStep > 5 || F1.mordorStep < -1) V('MOR-1 paso de Mordor fuera de rango', `${tag} ${F1.mordorStep}`);
    if (F0.mordorStep >= 0 && F1.mordorStep >= 0 && F1.mordorStep < F0.mordorStep) V('MOR-2 la Comunidad retrocede en Mordor', `${tag} ${F0.mordorStep}→${F1.mordorStep}`);
    if (F1.mordorStep > F0.mordorStep + 1 && F0.mordorStep >= 0) V('MOR-3 avanza más de 1 paso en Mordor por acción', `${tag} ${F0.mordorStep}→${F1.mordorStep}`);
    // --- Compañeros: la Comunidad tiene ≤ 8 miembros; el Guía es miembro o Gollum
    if ((F1.members || []).length > 8) V('COM-13 más de 8 miembros', `${tag}`);
    if (F1.guide && F1.guide !== 'Gollum' && !(F1.members || []).includes(F1.guide)) V('COM-14 Guía no está en la Comunidad', `${tag} ${F1.guide}`);
    // --- Casilla de Búsqueda: ≤ dados SH
    if (st.huntBox.SH < 0 || st.huntBox.SH > 10 || st.huntBox.FP < 0 || st.huntBox.FP > 1 + (st.diceCount?.FP > 4 ? 1 : 0) + 5) V('CAS-1 dados en casilla de Búsqueda fuera de rango', `${tag} ${JSON.stringify(st.huntBox)}`);
    // --- Losetas: reserva + usadas + en juego = 16 base (+especiales)
    const h = st.hunt; if (h) { const tiles = h.pool.length + h.used.length; hit('hun.tiles'); if (plain && tiles > 16 + 6) V('HUN-1 demasiadas losetas', `${tag} ${tiles}`); for (const t of [...h.pool, ...h.used]) if (!(t.v === 'eye' || (t.v >= 0 && t.v <= 3))) V('HUN-2 valor de loseta inválido', `${tag} ${t.v}`); }
  }
}
if (!viol.size) console.log('SIN VIOLACIONES'); else for (const [k, e] of viol) console.log(`${k}: ${e.n}\n   ${e.ex.join('\n   ')}`);
console.log('COBERTURA', JSON.stringify([...cov]));
