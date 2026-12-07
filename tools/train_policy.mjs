// Autojuego de la política aprendida (decisiones opcionales de la IA). Uso: node train_policy.mjs <partidas> [niveles] [semilla]
// Cada partida enfrenta a la IA contra sí misma (ambos bandos aprenden por REINFORCE) y vuelca src/ai_policy.js.
import fs from 'fs';
import { chooseAction, chooseAssign, chooseCommunity } from '../src/ai.js';
import { newMatch, apply, actorOf } from '../src/game.js';
import * as PL from '../src/policy.js';
import TRAINED from '../src/ai_policy.js';
const F = new URL('../src/ai_policy.js', import.meta.url).pathname;
const games = +process.argv[2] || 20, levels = (process.argv[3] || 'easy,medium,hard').split(','), seed0 = +process.argv[4] || 1;
PL.load(TRAINED);
let tot = 0;
for (const lv of levels) {
  let w = { FP: 0, SH: 0, none: 0 }, dec = 0;
  for (let g = 0; g < games; g++) {
    const st = newMatch({ seed: seed0 + g * 7919, humans: [] }); PL.begin(); let n = 0;
    while (!st.winner && n++ < 2500) { const s = actorOf(st);
      if (st.phase === 'assign') { apply(st, { t: 'assign', n: chooseAssign(st, lv) }); continue; }
      if (st.phase === 'community') { apply(st, chooseCommunity(st, s)); continue; }
      const a = chooseAction(st, s, lv); if (!a) break; apply(st, a); }
    if (st.winner) { dec += PL.end(st.winner.side); w[st.winner.side]++; } else { PL.POL.rec = null; w.none++; }
  }
  tot += dec; console.log(lv, 'partidas', games, 'victorias', JSON.stringify(w), 'decisiones aprendidas', dec);
}
const out = PL.dump(); fs.writeFileSync(F, 'export default ' + JSON.stringify(out) + ';\n'); console.log('claves', Object.keys(out).length, 'decisiones', tot);
