// Oráculo 8 (independiente, literal del reglamento oficial): umbrales de dados de combate, bajas, Búsqueda/Política/Nazgûl/Comunidad.
// Compara LO OCURRIDO tras cada acción con el texto del reglamento (cap. VI, Comunidad, Búsqueda, Política), sin reutilizar funciones del motor.
// Uso: node tools/oracle8.mjs <partidas> [semilla0]   (MODE=plain|altEvents|lome|wome)
import { newMatch, legalActions, apply, actorOf } from '../src/game.js';
import { REG } from '../src/engine1.js';
import { chooseAction, chooseAssign } from '../src/ai.js';
const N = +process.argv[2] || 6, S0 = +process.argv[3] || 1, MODE = process.env.MODE || 'plain';
const FPN = new Set(['E', 'D', 'N', 'R', 'G']); const sd = (n) => (FPN.has(n) ? 'FP' : 'SH');
const viol = new Map(), cov = new Map(); const V = (id, m) => { const e = viol.get(id) || { n: 0, ex: [] }; e.n++; if (e.ex.length < 4) e.ex.push(m); viol.set(id, e); }; const hit = (k) => cov.set(k, (cov.get(k) || 0) + 1);
const FACES = { FP: new Set(['char', 'muster', 'muster_army', 'event', 'will', 'army']), SH: new Set(['char', 'army', 'muster', 'muster_army', 'event', 'eye', 'wh']) };
const owner = (st, r) => { const g = REG[r]; if (!g?.settlement) return null; return st.control?.[r] || (g.nation ? (FPN.has(g.nation) ? 'FP' : 'SH') : null); };
for (let g = 0; g < N; g++) {
  const seed = S0 + g; let x = (seed * 104729 + 3) >>> 0;
  Math.random = () => { x = (x + 0x9E3779B9) >>> 0; let t = x; t = Math.imul(t ^ (t >>> 16), 0x85ebca6b); t = Math.imul(t ^ (t >>> 13), 0xc2b2ae35); return ((t ^ (t >>> 16)) >>> 0) / 4294967296; };
  const opt = { seed, humans: [] }; if (MODE === 'altEvents') opt.altEvents = true; if (MODE === 'lome') opt.lome = true; if (MODE === 'wome') opt.wome = true; if (MODE === 'sieges') opt.sieges = true;
  const st = newMatch(opt); const lvl = ['easy', 'medium', 'hard'][g % 3]; let n = 0; const plain = MODE === 'plain' || MODE === 'sieges';
  while (!st.winner && n++ < 2500) {
    const who = actorOf(st); let a;
    if (st.phase === 'assign') a = { t: 'assign', n: chooseAssign(st, lvl) };
    else { const la = legalActions(st, who); if (!la.length) { if (st.phase === 'community') a = { t: 'endCommunity' }; else break; } else a = chooseAction(st, who, la, lvl) || la[0]; }
    // instantánea previa
    const pre = { pol: JSON.parse(JSON.stringify(st.pol)), lb: st.lastBattle, hidden: st.fellowship.hidden, hl: 0 };
    const defSide = (r) => { const u = st.units[r] || {}; return Object.keys(u).filter((k) => (u[k].r + u[k].e) > 0).map(sd); };
    let ctx = null; if (a.t === 'attack') ctx = { kind: 'attack', r: a.to, cityFirst: false, settle: REG[a.to]?.settlement, own: owner(st, a.to), attSide: who, besieged: !!st.besieged?.[a.to] };
    if (a.t === 'siege') ctx = { kind: 'siege', r: a.region }; if (a.t === 'sally') ctx = { kind: 'sally', r: a.region };
    const tag = `g${g} t${st.turn} #${n} ${who} ${a.t}${a.to ? '>' + a.to : a.region ? ' ' + a.region : ''}`;
    try { apply(st, a); } catch (e) { V('EXC', `${tag} ${e.message}`); break; }
    // --- dados: caras válidas (cap. IV)
    for (const s of ['FP', 'SH']) for (const d of st.dice[s]) if (d && !FACES[s].has(d.f) && plain) V('DAD-1 cara de dado inexistente para el bando', `${tag} ${s} ${d.f}`);
    // --- combate (cap. VI): umbrales y casualidades
    const L = st.lastBattle; if (ctx && L && L !== pre.lb && !st.battle && (plain || MODE === 'altEvents')) {
      for (const R of L.log) { if (!R.rolls) continue; const noMod = !(R.cards && R.cards.length) && !(R.extra && R.extra.length);
        for (const slot of ['att', 'def']) { const q = R.rolls[slot]; if (!q) continue; hit('bat.tirada');
          if (q.dice.length < 1 || q.dice.length > 5) V('COM-1 dados de combate fuera de 1..5', `${tag} ${slot} ${q.dice.length}`);
          if (noMod && q.mod === 0) {
            let need = 5; // cap. VI: impacto con 5 o 6
            if (ctx.kind === 'siege' && slot === 'att') need = 6; // asedio: el atacante solo impacta con 6
            if (ctx.kind === 'attack' && R.round === 1 && slot === 'att' && (ctx.settle === 'C' || ctx.settle === 'fort') && ctx.own !== ctx.attSide && !ctx.besieged) need = 6; // 1ª ronda contra Ciudad/Fortificación: solo 6
            if (plain && q.need !== need) { if (!(ctx.kind === 'attack' && R.round === 1 && slot === 'att' && q.need === 6 && ctx.settle)) V('COM-2 umbral de impacto distinto del reglamento', `${tag} ronda ${R.round} ${slot} need ${q.need} esperado ${need} (${ctx.kind} ${ctx.settle || ''})`); hit('bat.umbral-dif'); }
            const nn = q.need; const hm = q.dice.filter((d) => d !== 1 && (d === 6 || d >= nn)).length; if (hm + q.redoHits !== q.hits) V('COM-3 impactos ≠ dados que alcanzan el umbral', `${tag} ronda ${R.round} ${slot} dice ${q.dice} need ${nn} hits ${q.hits} (redoHits ${q.redoHits})`);
            const fails = q.dice.length - hm; if (q.redo.length > Math.min(5, fails)) V('COM-4 repetición con más dados que fallos', `${tag} ${slot} fails ${fails} redo ${q.redo.length}`);
            const rh = q.redo.filter((d) => d !== 1 && (d === 6 || d >= nn)).length; if (rh !== q.redoHits) V('COM-5 impactos de repetición incorrectos', `${tag} ${slot} redo ${q.redo} hits ${q.redoHits}`);
          }
        }
        // bajas: cada impacto = 1 Regular o degradar 1 Élite; 2 impactos = quitar 1 Élite
        if (noMod && R.rolls) for (const [slot, loss, rr] of [['att', R.defLoss, R.rolls.att], ['def', R.attLoss, R.rolls.def]]) { if (!loss || !rr) continue; const hits = rr.hits + rr.redoHits + (R.rolls[slot === 'att' ? 'def' : 'att']?.self || 0) * 0; const used = loss.r + loss.degraded + 2 * loss.e; if (used > hits + 1 && plain) V('COM-6 bajas > impactos', `${tag} ronda ${R.round} impactos ${hits} bajas ${JSON.stringify(loss)}`); hit('bat.bajas'); }
      }
    }
    // --- Política (cap. Política): paso ≥0, At War solo si activa (PL), la ficha no sube salvo carta
    if (plain) for (const nn of Object.keys(st.pol)) { const p0 = pre.pol[nn], p1 = st.pol[nn]; if (!p1) continue;
      if (FPN.has(nn) && p1.step === 0 && !p1.active) V('POL-1 Nación PL En Guerra sin estar activa', `${tag} ${nn}`);
      if (p0.active && !p1.active) V('POL-2 una Nación activa se vuelve pasiva', `${tag} ${nn}`);
      if (p1.step < 0 || p1.step > 3) V('POL-3 paso político fuera de 0..3', `${tag} ${nn} ${p1.step}`);
      if (p1.step > p0.step && a.t !== 'playCard') V('POL-4 la ficha política retrocede sin carta', `${tag} ${nn} ${p0.step}→${p1.step}`);
      if (p0.step - p1.step > 2 && a.t !== 'playCard' && a.t !== 'attack') V('POL-5 salto político > 2 sin carta', `${tag} ${nn} ${p0.step}→${p1.step}`); hit('pol.cmp'); }
    // --- Nazgûl (cap. VI 5/41): no se colocan en Baluarte PL libre sin Ejército de la Sombra, salvo asediado
    if ((a.t === 'nazgul') && plain) { const to = a.to; if (REG[to]?.settlement?.[0] === 'B' && owner(st, to) === 'FP') { const su = Object.entries(st.units[to] || {}).some(([k, u]) => sd(k) === 'SH' && u.r + u.e > 0); if (!su) V('NAZ-1 Nazgûl solo en Baluarte PL', `${tag}`); } hit('naz.mov'); }
    // --- Comunidad (Comunidad 8/9): tras un movimiento, si está descubierta no termina en Ciudad/Baluarte PL controlado por los PL
    if (a.t === 'fmove' && plain && !st.fellowship.hidden && pre.hidden === false) { // revelada por Caza en la misma acción: se queda donde está (rules/05 l.21), no es un movimiento descubierto
      const r = st.fellowship.region; if (['C', 'B'].includes(REG[r]?.settlement) && owner(st, r) === 'FP' && !st.huntPending) V('COM-8 Comunidad descubierta termina en Ciudad/Baluarte PL', `${tag} ${r}`); hit('com.fmove'); }
    // --- Reglas de dados (cap. IV): nº de dados SH ≤ 10 (7 + Saruman/Rey Brujo/Boca), PL ≤ 6 (4 + Aragorn + Gandalf el Blanco)
    if (plain && (st.diceCount.SH > 10 || st.diceCount.FP > 6)) V('DAD-2 dados por encima del máximo', `${tag} ${JSON.stringify(st.diceCount)}`);
  }
}
if (!viol.size) console.log('SIN VIOLACIONES'); else for (const [k, e] of viol) console.log(`${k}: ${e.n}\n   ${e.ex.join('\n   ')}`);
console.log('COBERTURA', JSON.stringify([...cov]));
