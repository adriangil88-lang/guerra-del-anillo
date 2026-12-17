// Ejercita el efecto de CADA carta (run) en muchos estados reales de partida (muestreo): sin excepciones, sin cantidades negativas,
// conservación de piezas, apilamiento, Comunidad válida, y que tras el efecto la partida siga siendo jugable (resolver picks).
// Uso: node tools/cardfuzz.mjs <partidas> [semilla0]   (MODE=altEvents,lome,wome,huntCards)
import { newMatch, legalActions, apply, actorOf, stackSweep } from '../src/game.js';
import * as C from '../src/cards.js';
import '../src/altcards.js';
const N = +process.argv[2] || 10, S0 = +process.argv[3] || 1, EVERY = +process.env.EVERY || 12;
const FPN = new Set(['E', 'D', 'N', 'R', 'G']);
const MODE = process.env.MODE ? Object.fromEntries(process.env.MODE.split(',').map((k) => [k, true])) : {};
const viol = new Map(), runs = new Map();
const V = (id, m) => { const e = viol.get(id) || { n: 0, ex: [] }; e.n++; if (e.ex.length < 3) e.ex.push(m); viol.set(id, e); };
const totals = (st) => { const t = {}; for (const u of Object.values(st.units)) for (const [n, x] of Object.entries(u)) t[n] = (t[n] || 0) + x.r + x.e; for (const [n, x] of Object.entries(st.reserves)) t[n] = (t[n] || 0) + x.r + x.e; return t; };
const boardSide = (st, r, s) => Object.entries(st.units[r] || {}).reduce((a, [n, x]) => a + ((FPN.has(n) ? 'FP' : 'SH') === s ? x.r + x.e : 0), 0);
const clone = (o) => structuredClone(o);
const keys = Object.keys(C.EFFECTS);
for (let g = 0; g < N; g++) {
  const seed = S0 + g; let x = (seed * 2654435761 + 11) >>> 0; const rnd = () => { x = (x + 0x9E3779B9) >>> 0; let t = x; t = Math.imul(t ^ (t >>> 16), 0x85ebca6b); t = Math.imul(t ^ (t >>> 13), 0xc2b2ae35); return ((t ^ (t >>> 16)) >>> 0) / 4294967296; };
  Math.random = rnd; const st = newMatch({ seed, humans: ['FP', 'SH'], ...(g % 2 ? { huntCards: true } : {}), ...MODE }); let n = 0;
  while (!st.winner && n++ < 3000) {
    const who = actorOf(st); let la = legalActions(st, who); let a;
    if (st.phase === 'assign') a = la.length ? la[Math.floor(rnd() * la.length)] : { t: 'assign', n: 0 };
    else if (!la.length) { if (st.phase === 'community') a = { t: 'endCommunity' }; else break; } else { const pass = la.filter((q) => /pass|end/i.test(q.t)); a = (pass.length && rnd() < 0.2) ? pass[Math.floor(rnd() * pass.length)] : la[Math.floor(rnd() * la.length)]; }
    try { apply(st, a); } catch (e) { V('CF-EXC partida base', `g${g} ${a.t} ${String(e.message).slice(0, 120)}`); break; }
    if (n % EVERY || st.battle || st.pick || st.fmv || st.phase !== 'actions') continue;
    for (const key of keys) { const e = C.EFFECTS[key]; const s = key.includes('SH') ? 'SH' : 'FP'; let ok = false;
      try { ok = e.ok(st, s); } catch (er) { V('CF-EXC ok()', `${key} ${String(er.message).slice(0, 120)}`); continue; }
      if (!ok) continue; const opts = e.opts ? (() => { try { return e.opts(st, s); } catch { return []; } })() : [];
      const chs = opts.length ? opts.slice(0, 3).map((o) => o.id) : [undefined];
      for (const ch of chs) { const c = clone(st); const T0 = totals(c); runs.set(key, (runs.get(key) || 0) + 1);
        const W = `${key}${ch !== undefined ? '[' + ch + ']' : ''} g${g}#${n}`;
        try { e.run(c, s, ch); } catch (er) { V('CF-EXC run() lanza excepción', `${W} → ${String(er.stack).split('\n').slice(0, 2).join(' | ').slice(0, 260)}`); continue; }
        for (const [r, u] of Object.entries(c.units)) for (const [k, q] of Object.entries(u)) { if (q.r < 0 || q.e < 0 || !Number.isFinite(q.r)) V('CF-INV unidades negativas/NaN', `${W} ${r} ${k}`); }
        for (const [k, q] of Object.entries(c.reserves)) if (q.r < 0 || q.e < 0 || (q.l || 0) < 0 || (q.z || 0) < 0) V('CF-INV reservas negativas', `${W} ${k} ${JSON.stringify(q)}`);
        const T1 = totals(c); for (const k of Object.keys(T0)) { const fp = FPN.has(k); if (fp ? T1[k] > T0[k] : T1[k] !== T0[k]) V('CF-CONS conservación de piezas ' + (fp ? '(PL aumenta)' : '(Sombra cambia)'), `${W} ${k} ${T0[k]}→${T1[k]}`); }
        stackSweep(c); // el motor aplica el barrido de apilamiento (elección del jugador) al final de cada acción
        if (!c.battle && !c.pick) for (const r of Object.keys(c.units)) for (const sd of ['FP', 'SH']) if (boardSide(c, r, sd) > 10) V('CF-INV apilamiento > 10', `${W} ${r} ${sd}=${boardSide(c, r, sd)}`);
        const f = c.fellowship; if (!Number.isFinite(f.corruption) || f.corruption < 0 || !Number.isFinite(f.progress) || f.progress < 0) V('CF-INV Comunidad NaN/negativa', W);
        if (f.guide && !f.members.includes(f.guide) && f.members.length && f.mordorStep < 0 && f.guide !== 'Gollum') V('CF-INV guía no está en la Comunidad', `${W} guía=${f.guide}`);
        for (const sd of ['FP', 'SH']) { const cd = c.cards[sd]; if ([...cd.hand, ...cd.discard, ...(c.table?.[sd] || [])].some((q) => !q || q.d === undefined)) V('CF-CARTA entrada vacía', `${W} ${sd}`); }
        // jugable tras el efecto: resolver picks pendientes al azar y comprobar que no hay interbloqueo
        c.kome && (c.kome.discarding = null); let m = 0; try { while ((c.pick || c.battle || c.fmv || c.huntPending || c.lome?.choose?.length) && m++ < 40 && !c.winner) { const w = actorOf(c); const l = legalActions(c, w); if (!l.length) { V('CF-DEAD interbloqueo tras el efecto', `${W} pick=${JSON.stringify(c.pick || null).slice(0, 100)} w=${w} bw=${JSON.stringify(c.battle?.wait || null).slice(0, 200)} kp=${JSON.stringify([c.kome?.pending, c.kome?.discarding, !!c.fmv, !!c.huntPending])}`); break; } apply(c, l[Math.floor(rnd() * l.length)]); } } catch (er) { V('CF-EXC resolviendo tras el efecto', `${W} ${String(er.message).slice(0, 140)}`); }
      } } }
}
const never = keys.filter((k) => !runs.has(k));
console.log(`Cartas: ${keys.length} efectos, ${keys.length - never.length} ejercitados; sin ejercitar: ${never.join(' ') || '—'}`);
if (!viol.size) console.log('SIN VIOLACIONES'); else for (const [id, e] of viol) { console.log(`✗ ${id}: ${e.n}`); for (const m of e.ex) console.log('     ' + m); }
