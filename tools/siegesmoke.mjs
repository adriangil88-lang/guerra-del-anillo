// Humo de Sieges of Middle-earth: partidas IA vs IA con sieges:true; cuenta usos y excepciones.
import { newMatch, legalActions, apply, actorOf } from '../src/game.js';
import { chooseAction, chooseAssign } from '../src/ai.js';
const N = +process.argv[2] || 6, S0 = +process.argv[3] || 1; const cov = {}; let exc = 0;
for (let g = 0; g < N; g++) {
  const seed = S0 + g; let x = (seed * 15485863 + 5) >>> 0;
  Math.random = () => { x = (x + 0x9E3779B9) >>> 0; let t = x; t = Math.imul(t ^ (t >>> 16), 0x85ebca6b); t = Math.imul(t ^ (t >>> 13), 0xc2b2ae35); return ((t ^ (t >>> 16)) >>> 0) / 4294967296; };
  const st = newMatch({ seed, humans: [], sieges: true, ...(process.env.MODE === 'lome' ? { lome: true } : {}) }); let n = 0; const lvl = ['easy', 'medium', 'hard'][g % 3];
  while (!st.winner && n++ < 2500) {
    const who = actorOf(st); let a;
    if (st.phase === 'assign') a = { t: 'assign', n: chooseAssign(st, lvl) };
    else { const la = legalActions(st, who); if (!la.length) { if (st.phase === 'community') a = { t: 'endCommunity' }; else break; } else a = chooseAction(st, who, la, lvl) || la[0]; }
    cov[a.t] = (cov[a.t] || 0) + 1;
    try { apply(st, a); } catch (e) { exc++; console.log('EXC', seed, a.t, e.stack.split('\n').slice(0, 3).join(' | ')); break; }
    const pe = st.sg && Object.values(st.sg.eng).some((e) => e.T + e.C > 3); if (pe) { exc++; console.log('MAX3', seed); break; }
  }
}
console.log('engine', cov.engine || 0, 'catapult', cov.catapult || 0, 'catapult2', cov.catapult2 || 0, 'EXC', exc);
