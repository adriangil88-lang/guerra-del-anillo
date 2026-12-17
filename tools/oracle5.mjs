// Oráculo 5: COMPLETITUD de acciones legales (¿falta alguna jugada que el reglamento permite? ¿sobra alguna?).
// Recalcula, para cada dado sin usar del bando activo, el conjunto esperado de movimientos/ataques/asedios/salidas/avances políticos/reclutamientos
// desde el estado crudo y lo compara con legalActions. Solo partidas "plain" (sin mods) — con 'MODE' se omiten las comprobaciones de mods.
// Uso: node tools/oracle5.mjs <partidas> [semilla0]   (MUT=1..3 mutaciones)
import { newMatch, legalActions, apply, actorOf } from '../src/game.js';
import { REG, NATIONS } from '../src/engine1.js';
import { chooseAction, chooseAssign } from '../src/ai.js';
const N = +process.argv[2] || 10, S0 = +process.argv[3] || 1, MUT = +process.env.MUT || 0;
const FPN = new Set(['E', 'D', 'N', 'R', 'G']); const sd = (n) => (FPN.has(n) ? 'FP' : 'SH'); const opp = (s) => (s === 'FP' ? 'SH' : 'FP');
const viol = new Map(), cov = new Map(); const V = (id, m) => { const e = viol.get(id) || { n: 0, ex: [] }; e.n++; if (e.ex.length < 4) e.ex.push(m); viol.set(id, e); }; const hit = (k) => cov.set(k, (cov.get(k) || 0) + 1);
const nat = (st, r, s) => Object.entries(st.units[r] || {}).filter(([n, x]) => sd(n) === s && x.r + x.e > 0).map(([n]) => n);
const cnt = (st, r, s) => nat(st, r, s).reduce((a, n) => a + st.units[r][n].r + st.units[r][n].e, 0);
const atWar = (st, n) => st.pol[n].step === 0;
const key = (a) => [a.t, a.die, a.from ?? a.region ?? a.nation ?? '', a.to ?? a.kind ?? ''].join('|');
for (let g = 0; g < N; g++) {
  const seed = S0 + g; let x = (seed * 40503 + 7) >>> 0;
  Math.random = () => { x = (x + 0x9E3779B9) >>> 0; let t = x; t = Math.imul(t ^ (t >>> 16), 0x85ebca6b); t = Math.imul(t ^ (t >>> 13), 0xc2b2ae35); return ((t ^ (t >>> 16)) >>> 0) / 4294967296; };
  const st = newMatch({ seed, humans: [] }); const lvl = ['easy', 'medium', 'hard'][g % 3];
  let n = 0;
  while (!st.winner && n++ < 3000) {
    const who = actorOf(st); let a;
    if (st.phase === 'assign') a = { t: 'assign', n: chooseAssign(st, lvl) };
    else { const la = legalActions(st, who); if (!la.length) { if (st.phase === 'community') a = { t: 'endCommunity' }; else break; }
      else {
        const clean = st.phase === 'actions' && !st.toi?.grimaChoose && !st.kome?.discarding && !st.kome?.pending && !st.kome?.offers && !st.kome?.power && !st.kome?.extraDraw && !st.battle && !st.pick && !st.fmv && !st.forgoil && !st.huntPending && !st.imm && !st.second && !st.rec && !st.nm && !(st.table?.FP?.length) && !(st.table?.SH?.length) && !st.lome?.on && !st.wome?.on && !st.lords && !st.riv?.on;
        if (clean) { const s = who; const eng = new Set(la.filter((q) => ['move', 'attack', 'siege', 'sally', 'pol', 'recruit'].includes(q.t)).map(key)); const exp = new Set();
          const dice = st.dice[s].map((d, i) => ({ ...d, i })).filter((d) => !d.used && !d.sp);
          for (const d of dice) { const f = d.f; const W = f === 'will'; const msgr = s === 'SH' && f === 'muster' && st.minions?.boca && st.msgrTurn !== st.turn; const wh = d.orthanc && f === 'wh'; const asArmy = W || wh || f === 'army' || f === 'muster_army' || msgr, asChar = f === 'char' || W, asMuster = W || f === 'muster' || f === 'muster_army';
            if (asArmy || asChar) for (const r of Object.keys(st.units)) { const c = cnt(st, r, s); if (!c) continue; if (wh && !((st.units[r]?.I?.r || 0) + (st.units[r]?.I?.e || 0) > 0)) continue;
              const lead = Object.entries(st.leaders[r] || {}).some(([k, q]) => sd(k) === s && q > 0) || (s === 'SH' && ((st.nazgul[r] || 0) > 0 || (st.minions?.saruman && (st.units[r]?.I?.e || 0) > 0)));
              const charOnly = f === 'char'; if (charOnly && !lead) continue; if (s === 'FP' && st.toi?.grima?.on && st.toi.grima.loc === 'Edoras' && r === 'Edoras' && asArmy && (st.units.Edoras?.R?.r || st.units.Edoras?.R?.e)) continue; // dado Personaje: solo ejércitos con Caudillo/Nazgûl; Ejército/Voluntad: cualquiera
              const bs = st.besieged[r];
              if (bs) { exp.add(key(s === bs.def ? { t: 'sally', die: d.i, region: r } : { t: 'siege', die: d.i, region: r })); if (s === bs.def) continue; }
              const ns = nat(st, r, s);
              for (const to of REG[r].adj) { const dn = REG[to].nation; if (ns.some((q) => !atWar(st, q) && dn && dn !== q)) continue;
                if (cnt(st, to, opp(s)) > 0) { if (ns.some((q) => atWar(st, q))) exp.add(key({ t: 'attack', die: d.i, from: r, to })); } else exp.add(key({ t: 'move', die: d.i, from: r, to })); } }
            if (asMuster) for (const q of Object.keys(NATIONS)) { if (sd(q) !== s) continue;
              if (!atWar(st, q)) { if (q === 'R' && s === 'FP' && st.toi?.grima?.on && st.toi.grima.loc === 'Meduseld' && !st.pol.R.active && f !== 'will') continue; if (s === 'SH' || st.pol[q].active || st.pol[q].step > 1) exp.add(key({ t: 'pol', die: d.i, nation: q })); continue; }
              for (const rg of Object.values(REG)) if (rg.nation === q && rg.settlement && rg.settlement !== 'fort') { const own = st.control?.[rg.name] || sd(q); if (own !== s || cnt(st, rg.name, opp(s)) > 0 || st.besieged[rg.name]) continue; const rs = st.reserves[q]; if (rs.r > 0) exp.add(key({ t: 'recruit', die: d.i, nation: q, region: rg.name, kind: 'r' })); if (rs.e > 0) exp.add(key({ t: 'recruit', die: d.i, nation: q, region: rg.name, kind: 'e' })); if (rs.l > 0 && Object.entries(st.units[rg.name] || {}).some(([un, qq]) => sd(un) === s && qq.r + qq.e > 0)) exp.add(key({ t: 'recruit', die: d.i, nation: q, region: rg.name, kind: 'l' })); } } }
          hit('comparaciones'); const miss = [...exp].filter((k) => !eng.has(k)), extra = [...eng].filter((k) => !exp.has(k));
          if (miss.length) V('LEG-1 jugada legal que el motor NO ofrece', `g${g} t${st.turn} #${n} ${s}: ${miss.slice(0, 3).join(' ; ')} | dados=${dice.map((d) => d.i + ':' + d.f).join(',')}`);
          if (extra.length && process.env.DBG) { const r0 = extra[0].split('|')[2]; console.error('DBG', r0, JSON.stringify(st.units[r0]), JSON.stringify(st.leaders[r0]), JSON.stringify(st.besieged[r0]), JSON.stringify(Object.keys(st.comp)), extra[0]); }
          if (extra.length) V('LEG-2 el motor ofrece una jugada que el reglamento no permite', `g${g} t${st.turn} #${n} ${s}: ${extra.slice(0, 3).join(' ; ')} | dados=${dice.map((d) => d.i + ':' + d.f).join(',')}`); }
        a = chooseAction(st, who, lvl); } }
    apply(st, a);
  }
}
console.log(`Oráculo 5 — ${N} partidas (semilla0 ${S0}) · comparaciones: ${cov.get('comparaciones') || 0}`);
if (!viol.size) console.log('SIN VIOLACIONES'); else for (const [id, e] of viol) { console.log(`✗ ${id}: ${e.n}`); for (const m of e.ex) console.log('     ' + m.slice(0, 400)); }
