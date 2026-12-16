// Oráculo 11 (independiente): Sieges of Middle-earth — reglas de rules/07_sieges.md. Sólo usa newMatch/legalActions/apply/REG.
// Uso: node tools/oracle11.mjs <partidas> [semilla0]  (siempre con sieges:true; MODE=plain|lome)
import { newMatch, legalActions, apply, actorOf } from '../src/game.js';
import { REG } from '../src/engine1.js';
import { chooseAction, chooseAssign } from '../src/ai.js';
const N = +process.argv[2] || 6, S0 = +process.argv[3] || 1, MODE = process.env.MODE || 'plain';
const viol = new Map(), cov = new Map(); const V = (id, m) => { const e = viol.get(id) || { n: 0, ex: [] }; e.n++; if (e.ex.length < 4) e.ex.push(m); viol.set(id, e); }; const hit = (k) => cov.set(k, (cov.get(k) || 0) + 1);
const FPN = ['E', 'D', 'N', 'R', 'G']; const isFP = (n) => FPN.includes(n);
const clone = (o) => JSON.parse(JSON.stringify(o));
const eng = (st) => st.sg.eng, tot = (st, k) => Object.values(st.sg.eng).reduce((a, e) => a + e[k], 0);
for (let g = 0; g < N; g++) {
  const seed = S0 + g; let x = (seed * 15485863 + 5) >>> 0;
  Math.random = () => { x = (x + 0x9E3779B9) >>> 0; let t = x; t = Math.imul(t ^ (t >>> 16), 0x85ebca6b); t = Math.imul(t ^ (t >>> 13), 0xc2b2ae35); return ((t ^ (t >>> 16)) >>> 0) / 4294967296; };
  const st = newMatch({ seed, humans: [], sieges: true, ...(MODE === 'alt' ? { altEvents: true } : {}), ...(MODE === 'lome' ? { lome: true } : {}) }); const lvl = ['easy', 'medium', 'hard'][g % 3]; let n = 0;
  if (process.env.SCEN !== '0') { const R1 = ['Abismo de Helm', 'Erebor', 'Minas Tirith'][g % 3]; st.units[R1] = { R: { r: 3, e: 0 }, S: { r: 6, e: 1 } }; st.leaders[R1] = { R: 1 }; st.besieged[R1] = { def: 'FP' }; st.sg.eng[R1] = { T: 1, C: 1 }; st.sg.desp[R1] = 2; }
  while (!st.winner && n++ < 2500) {
    const who = actorOf(st); let a;
    if (st.phase === 'assign') a = { t: 'assign', n: chooseAssign(st, lvl) };
    else { const la = legalActions(st, who); if (!la.length) { if (st.phase === 'community') a = { t: 'endCommunity' }; else break; } else a = chooseAction(st, who, la, lvl) || la[0]; }
    const tag = `g${g} t${st.turn} #${n} ${who} ${a.t}${a.region ? '@' + a.region : ''}`;
    const P = { gol: st.gol ? clone(st.gol) : null, guide: st.fellowship.guide, sg: clone(st.sg), pol: clone(st.pol), dFP: st.dice?.FP?.length, hand: st.cards.SH.hand.length, E: st.events.length };
    try { apply(st, a); } catch (e) { V('EXC', `${tag} ${e.message}`); break; }
    const sg = st.sg;
    // SIE-1/2: invariantes
    if (tot(st, 'T') > 6 || tot(st, 'C') > 6) V('SIE-1 más de 6 Torres o 6 Catapultas en el tablero', `${tag} T${tot(st, 'T')} C${tot(st, 'C')}`);
    for (const [r, e] of Object.entries(sg.eng)) { hit('eng.chk');
      if (e.T + e.C > 3) V('SIE-2 más de 3 Ingenios en un Ejército', `${tag} ${r}`);
      if (e.T < 0 || e.C < 0) V('SIE-3 número negativo de Ingenios', `${tag} ${r}`);
      if (!st.besieged[r] || st.besieged[r].def !== 'FP') V('SIE-4 Ingenios fuera de un Baluarte PL asediado', `${tag} ${r}`);
      else if (!Object.entries(st.units[r] || {}).some(([k, u]) => !isFP(k) && u.r + u.e > 0) && !st.battle) V('SIE-5 Ingenios sin Ejército de la Sombra', `${tag} ${r}`); }
    for (const [r, d] of Object.entries(sg.desp)) { hit('desp.chk'); if (d > 5 || d < 1) V('SIE-6 Desesperación fuera de 1..5', `${tag} ${r} ${d}`); if (!st.besieged[r] || st.besieged[r].def !== 'FP') V('SIE-7 Desesperación sin asedio PL', `${tag} ${r}`); }
    // SIE-8: colocar Ingenios
    if (a.t === 'engine') { hit('eng.place'); const dT = tot(st, 'T') - (Object.values(P.sg.eng).reduce((q, e) => q + e.T, 0)), dC = tot(st, 'C') - (Object.values(P.sg.eng).reduce((q, e) => q + e.C, 0));
      if (a.from ? (dT + dC) !== 0 : dT + dC !== 1) V('SIE-8 colocar Ingenio: variación incorrecta del total', `${tag} ${dT} ${dC}`);
      if (who !== 'SH') V('SIE-9 el Ingenio lo coloca el PL', tag); }
    // SIE-10: ataque de Catapulta (reglas: dados = fichas; 5+ impacta; cada impacto descarta ficha; -1 Catapulta)
    if (a.t === 'catapult' || a.t === 'catapult2') { hit('cat.atk'); const r = a.region, dp = P.sg.desp[r] || 0; const e = st.events.slice(P.E).find((q) => q.kind === 'catapult');
      if (!e) V('SIE-10 ataque de Catapulta sin evento', tag); else {
        if (e.dice.length !== dp) V('SIE-11 dados de Catapulta ≠ fichas de Desesperación', `${tag} ${e.dice.length}/${dp}`);
        const h = e.dice.filter((d) => d >= 5).length; if (h !== e.hits) V('SIE-12 impactos de Catapulta mal contados', `${tag} ${h}/${e.hits}`);
        if ((sg.desp[r] || 0) !== Math.max(0, dp - h)) V('SIE-13 la Catapulta no descarta una ficha por impacto', `${tag} ${sg.desp[r] || 0} vs ${dp - h}`); }
      const c0 = P.sg.eng[r]?.C || 0, c1 = sg.eng[r]?.C || 0; if (c0 - c1 !== 1 && st.besieged[r]) V('SIE-14 la Catapulta no se retira tras atacar', `${tag} ${c0}→${c1}`);
      if (a.t === 'catapult' && P.sg.eng[r] && !(st.dice.SH[a.die]?.used)) V('SIE-15 ataque de Catapulta no gasta el dado', tag); }
    // SIE-16: tras una batalla de asedio con Catapultas, Desesperación ≤ min(5, previas + Catapultas)
    if (a.t === 'siege' && !st.battle) { const r = a.region, c = P.sg.eng[r]?.C || 0; if ((sg.desp[r] || 0) > Math.min(5, (P.sg.desp[r] || 0) + c)) V('SIE-16 Desesperación creada por encima de las Catapultas', `${tag}`); hit('siege.end'); }
    // SIE-17: fichas Comunidad/Palantír: sólo aumentan con enterFP; total no negativo
    if (sg.ftok + sg.ptok > P.sg.ftok + P.sg.ptok + (a.t === 'enterFP' ? 1 : 0)) V('SIE-17 ficha Comunidad ganada sin entrar Aragorn/Gandalf Blanco', tag);
    if (sg.ftok < 0 || sg.ptok < 0) V('SIE-18 fichas negativas', tag);
    if (MODE === 'lome' && (sg.ftok || sg.ptok)) V('SIE-19 fichas Comunidad/Palantír con LoME', tag);
    // SIE-20: tras acabar la batalla nadie queda «en la carta» de Hazaña
    if (!st.battle) for (const [nm, c] of Object.entries(st.comp || {})) if (c.hf) V('SIE-20 Compañero retenido en la carta de Hazaña tras la batalla', `${tag} ${nm}`);
    // GOL: Gollum (data/gollum_printsheets.md)
    if (st.gol) { hit('gol.chk');
      if (!st.gol.pos && st.gol.dice.length) V('GOL-1 dados en Gollum sin estar en juego', tag);
      if (a.t === 'gPlace') { hit('gol.place'); if (P.gol?.pos || st.fellowship.guide === 'Gollum' && P.guide === 'Gollum') V('GOL-2 Gollum colocado con Gollum en juego o Sméagol de Guía', tag); if (st.gol.pos !== st.fellowship.region) V('GOL-3 Gollum no se coloca en la región de la Comunidad', tag); }
      if (a.t === 'gWander') { hit('gol.wander'); const d = (x, y) => { if (x === y) return 0; const seen = new Set([x]); let fr = [x]; for (let k = 1; k <= 2; k++) { const nx = []; for (const r of fr) for (const q of REG[r].adj) if (!seen.has(q)) { seen.add(q); nx.push(q); if (q === y) return k; } fr = nx; } return 9; }; if (d(P.gol?.pos, st.gol.pos) > 2) V('GOL-4 Gollum se mueve más de 2 regiones', tag); }
      if (a.t === 'gEye') hit('gol.eye'); }
    if (a.t === 'ftokSep') { hit('ftok.use'); if (sg.ftok !== P.sg.ftok - 1 || sg.ptok !== P.sg.ptok + 1) V('SIE-21 la ficha Comunidad no pasa a Palantír', tag); }
    if (st.lastBattle?.log?.some((q) => q.hf)) hit('hf.round');
  }
}
console.log('COBERTURA', JSON.stringify([...cov])); if (!viol.size) console.log('SIN VIOLACIONES'); else { for (const [k, e] of viol) console.log(`${k}: ${e.n}\n   ${e.ex.join('\n   ')}`); process.exitCode = 1; }
