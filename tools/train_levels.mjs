// Entrena pesos por nivel por autojuego (hill climbing frente al mejor actual, ambos bandos). Uso: node train_levels.mjs <iter> [niveles]
import fs from 'fs';
import { DEFAULT_W, chooseAction, chooseAssign } from '../src/ai.js';
import { newMatch, apply, actorOf } from '../src/game.js';
import TRAINED from '../src/ai_weights.js';
const F = new URL('../src/ai_weights_lv.js', import.meta.url).pathname;
const iters = +process.argv[2] || 20, levels = (process.argv[3] || 'easy,medium,hard').split(',');
const cur = JSON.parse(fs.readFileSync(F, 'utf8').replace(/^export default /, '').replace(/;\s*$/, ''));
const play = (lv, Wa, Wb, sideA, seed) => { const st = newMatch({ seed, humans: [] }); let n = 0;
  while (!st.winner && n++ < 2500) { const s = actorOf(st); if (st.phase === 'assign') { apply(st, { t: 'assign', n: chooseAssign(st, lv) }); continue; }
    const a = chooseAction(st, s, lv, s === sideA ? Wa : Wb); if (!a) break; apply(st, a); }
  return st.winner ? (st.winner.side === sideA ? 1 : 0) : 0.5; };
for (const lv of levels) {
  let best = { ...DEFAULT_W, ...TRAINED, ...(cur[lv] || {}) }, wins = 0;
  for (let it = 0; it < iters; it++) {
    const cand = {}; for (const k in best) cand[k] = best[k] * (1 + (Math.random() - 0.5) * 0.3);
    let sc = 0; for (const side of ['SH', 'FP']) sc += play(lv, cand, best, side, (Math.random() * 2 ** 31) | 0);
    if (sc >= 1.5) { best = cand; wins++; cur[lv] = Object.fromEntries(Object.entries(best).map(([k, v]) => [k, +v.toFixed(4)])); fs.writeFileSync(F, 'export default ' + JSON.stringify(cur) + ';\n'); }
    console.log(lv, it + 1, '/', iters, 'score', sc, 'aceptados', wins);
  }
}
