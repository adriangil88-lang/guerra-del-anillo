import { newMatch, legalActions, apply } from '../src/game.js';
import * as K from '../src/kome.js';
let ok = 0, bad = 0; const T = (n, c, x = '') => { if (c) ok++; else { bad++; console.log('FALLO', n, x); } };
const st = newMatch({ seed: 11, kome: true });
T('KoME activo con 5 Soberanos y 2 losetas de Reyes', st.kome?.on && K.idle(st).length === 5 && st.hunt.pool.filter((t) => t.king).length === 2);
// partida aleatoria hasta ver dados de Gobernante
let rng = 1; const R = () => (rng = (rng * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
let sawAw = 0, sawCor = 0, sawDis = 0, steps = 0;
for (const seed of [1, 2, 3, 4, 5, 6]) { const g = newMatch({ seed, kome: true }); steps = 0;
  while (!g.winner && steps++ < 6000) { const { actorOf } = await import('../src/game.js'); const a = actorOf(g); const L = legalActions(g, a); if (!L.length) { T('sin acciones ' + seed, false, g.phase); break; }
    const pri = L.filter((x) => x.t === 'kAwaken' || x.t === 'kCorrupt'); const A = pri.length && R() < 0.7 ? pri[Math.floor(R() * pri.length)] : L[Math.floor(R() * L.length)];
    if (A.t === 'kAwaken') sawAw++; if (A.t === 'kCorrupt') sawCor++; if (A.t === 'kdiscard') sawDis++; apply(g, A); }
  T('partida ' + seed + ' termina', !!g.winner || steps >= 6000);
}
T('se vieron despertares, corrupciones y descartes', sawAw > 0 && sawCor > 0 && sawDis > 0, `${sawAw} ${sawCor} ${sawDis}`);
console.log(`${ok} ok, ${bad} fallos`); process.exit(bad ? 1 : 0);
