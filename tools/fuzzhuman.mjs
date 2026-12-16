// Fuzzer de rutas de JUGADOR HUMANO: ambos bandos "humanos" eligen acciones legales al azar (como si pulsaran popups al azar).
// Detecta: excepciones, interbloqueos (sin acciones legales), bucles, estados corruptos (negativos, apilamiento, mazo/cartas).
// Uso: node tools/fuzzhuman.mjs <partidas> [semilla0]   (MODE=altEvents,lome,wome,huntCards)
import { newMatch, legalActions, apply, actorOf } from '../src/game.js';
import { REG } from '../src/engine1.js';
const N = +process.argv[2] || 20, S0 = +process.argv[3] || 1, MAXS = +process.env.MAXS || 5000;
const FPN = new Set(['E', 'D', 'N', 'R', 'G']); const sd = (n) => (FPN.has(n) ? 'FP' : 'SH');
const viol = new Map(), cov = new Map();
const V = (id, m) => { const e = viol.get(id) || { n: 0, ex: [] }; e.n++; if (e.ex.length < 3) e.ex.push(m); viol.set(id, e); };
const MODE = process.env.MODE ? Object.fromEntries(process.env.MODE.split(',').map((k) => [k, true])) : {};
let games = 0, fin = 0;
for (let g = 0; g < N; g++) {
  const seed = S0 + g; let x = (seed * 69069 + 1) >>> 0; const rnd = () => { x = (x + 0x9E3779B9) >>> 0; let t = x; t = Math.imul(t ^ (t >>> 16), 0x85ebca6b); t = Math.imul(t ^ (t >>> 13), 0xc2b2ae35); return ((t ^ (t >>> 16)) >>> 0) / 4294967296; };
  Math.random = rnd; let st, n = 0, last = '';
  try { st = newMatch({ seed, humans: ['FP', 'SH'], ...(g % 2 ? { huntCards: true } : {}), ...MODE }); games++;
    while (!st.winner && n++ < MAXS) {
      const who = actorOf(st); let a;
      if (st.phase === 'assign') { const la = legalActions(st, who); a = la.length ? la[Math.floor(rnd() * la.length)] : { t: 'assign', n: 0 }; }
      else { const la = legalActions(st, who); if (!la.length) { if (st.phase === 'community') a = { t: 'endCommunity' }; else { V('FUZZ-DEAD interbloqueo: sin acciones legales', `g${g} #${n} t${st.turn} fase=${st.phase} actor=${who} battle=${!!st.battle} wait=${JSON.stringify(st.battle?.wait || null).slice(0, 120)} pick=${!!st.pick}`); break; }
          } else { const pass = la.filter((q) => /pass|end/i.test(q.t)); a = (pass.length && rnd() < 0.25) ? pass[Math.floor(rnd() * pass.length)] : la[Math.floor(rnd() * la.length)]; } }
      last = a.t; cov.set('acc.' + a.t, (cov.get('acc.' + a.t) || 0) + 1);
      try { apply(st, a); } catch (e) { V('FUZZ-EXC excepción en apply', `g${g} #${n} ${a.t} ${JSON.stringify(a).slice(0, 160)} → ${String(e.stack).split('\n').slice(0, 3).join(' | ').slice(0, 300)}`); break; }
      const where = `g${g} t${st.turn} #${n} ${a.t}`;
      for (const [r, u] of Object.entries(st.units)) for (const [k, q] of Object.entries(u)) if (q.r < 0 || q.e < 0 || !Number.isFinite(q.r) || !Number.isFinite(q.e)) V('FUZZ-INV negativos/NaN', `${where} ${r} ${k}`);
      for (const [k, q] of Object.entries(st.reserves)) if (q.r < 0 || q.e < 0 || (q.l || 0) < 0 || (q.z || 0) < 0) V('FUZZ-INV reservas negativas', `${where} ${k}`);
      const f = st.fellowship; if (!Number.isFinite(f.corruption) || f.corruption < 0 || f.progress < 0 || !Number.isFinite(f.progress)) V('FUZZ-INV Comunidad NaN/negativa', `${where}`);
      for (const s of ['FP', 'SH']) { const c = st.cards[s]; if ([...c.hand, ...c.discard].some((q) => !q || q.d === undefined)) V('FUZZ-CARTA entrada vacía', `${where} ${s}`); }
      for (const s of ['FP', 'SH']) if (st.dice[s].some((d) => !d || !d.f)) V('FUZZ-INV dado vacío', `${where} ${s}`);
      if (st.diceCount && (st.diceCount.SH > 10 || st.diceCount.FP > 4 + 3)) V('FUZZ-INV nº de dados fuera de rango', `${where} ${JSON.stringify(st.diceCount)}`);
    }
    if (st.winner) fin++; else if (n >= MAXS) V('FUZZ-LOOP partida sin terminar en ' + MAXS + ' pasos (posible bucle)', `g${g} t${st.turn} fase=${st.phase} última=${last} actor=${actorOf(st)} battle=${!!st.battle} pick=${!!st.pick}`);
  } catch (e) { V('FUZZ-EXC excepción', `g${g} #${n} ${last} → ${String(e.stack).split('\n').slice(0, 3).join(' | ').slice(0, 300)}`); }
}
console.log(`Fuzzer humano — ${games} partidas, ${fin} terminadas (semilla0 ${S0})`);
console.log('Cobertura de acciones:', JSON.stringify(Object.fromEntries([...cov].sort())).slice(0, 700));
if (!viol.size) console.log('SIN VIOLACIONES'); else for (const [id, e] of viol) { console.log(`✗ ${id}: ${e.n}`); for (const m of e.ex) console.log('     ' + m); }
