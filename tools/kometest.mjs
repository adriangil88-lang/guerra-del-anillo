import { newMatch } from '../src/game.js';
import * as K from '../src/kome.js';
let ok = 0, bad = 0; const T = (n, c, x = '') => { if (c) ok++; else { bad++; console.log('FALLO', n, x); } };
const st = newMatch({ seed: 3 }); K.init(st);
T('5 Soberanos en reposo en sus regiones', Object.entries(K.SOV).every(([n, s]) => st.kome.sov[n].st === 'idle' && st.kome.sov[n].region === s.home));
T('2 losetas de Reyes en la reserva (valor 1 y 2)', st.hunt.pool.filter((t) => t.king).map((t) => t.v).sort().join() === '1,2');
st.huntBox.SH = 3; const r = K.beginCorruption(st, 'Brand');
T('Intento: se retira 1 Ojo y se roban hasta 2 losetas (3-1)', st.huntBox.SH === 2 && (r.king || r.drawn.length === 2), JSON.stringify(r));
if (!r.king) { K.finishCorruption(st, 'Brand', r.drawn, 0); T('Una loseta queda en Brand y las demás vuelven', st.kome.sov.Brand.tiles.length === 1 || st.kome.sov.Brand.st === 'corrupt'); }
// Corrupción por nivel: Resistencia de Brand 2
const s2 = newMatch({ seed: 4 }); K.init(s2); s2.kome.sov.Brand.tiles = [{ v: 1 }, { v: 1 }]; const pool0 = s2.hunt.pool.length; K.corrupt(s2, 'Brand');
T('Corrupción: Brand corrupto en Valle; losetas devueltas salvo la más alta', s2.kome.sov.Brand.st === 'corrupt' && s2.kome.sov.Brand.region === 'Valle' && s2.hunt.pool.length === pool0 + 1);
const s3 = newMatch({ seed: 5 }); K.init(s3); s3.kome.sov['Dáin'].tiles = [{ v: 3 }, { v: 1 }]; T('Nivel de corrupción suma valores y Reyes cuentan 0', K.level(s3, 'Dáin') === 4 && (s3.kome.sov['Dáin'].tiles.push({ v: 2, king: true }), K.level(s3, 'Dáin') === 4));
const s4 = newMatch({ seed: 6 }); K.init(s4); s4.kome.sov.Denethor.tiles = [{ v: 2 }]; K.awaken(s4, 'Denethor'); T('Despertar devuelve losetas y concede ficha Ruler', s4.kome.sov.Denethor.st === 'awake' && s4.kome.sov.Denethor.tiles.length === 0 && s4.kome.tokens.Denethor && K.awake(s4).length === 1);
console.log(`${ok} ok, ${bad} fallos`); process.exit(bad ? 1 : 0);
