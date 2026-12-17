import { newMatch, legalActions, apply } from '../src/game.js';
import * as C from '../src/cards.js';
let ok=0,bad=0; const T=(n,c)=>{console.log((c?'ok    ':'FALLO ')+n);c?ok++:bad++;};
const mk=(o={})=>newMatch({seed:7,humans:[],toi:true,...o});
{ const st=mk(); const all=[...st.cards.FP.strat,...st.cards.FP.char,...st.cards.SH.strat,...st.cards.SH.char];
  const inAny=(s,d,i)=>st.cards[s][d].includes(i)||st.cards[s].hand.some(h=>h.d===d&&h.i===i);
  T('Sombra strat: Reunión(413) y Al descubierto(414) en lugar de Nuevo Poder(17) y Valinor(5)', inAny('SH','strat',413)&&inAny('SH','strat',414)&&!inAny('SH','strat',17)&&!inAny('SH','strat',5));
  T('PL char conserva Espejo/Hacha mientras sus sustitutas no estén implementadas', inAny('FP','char',2)&&inAny('FP','char',12));
  T('Longbottom (404) y Disparo (406) en el mazo PL', inAny('FP','char',404)&&inAny('FP','char',406)); }
{ const st=mk(); st.fellowship.members=['Gandalf el Gris','Meriadoc','Peregrin','Legolas']; st.fellowship.corruption=3; const c0=st.fellowship.corruption;
  const e=C.EFFECTS.aFP404; T('Hoja de Longbottom juega', e.ok(st,'FP')); const h0=st.cards.FP.hand.length; e.run(st,'FP'); T('cura 1', st.fellowship.corruption===c0-1); T('dado a la Casilla', st.huntBox.FP>=1); }
{ const st=mk(); st.fellowship.members=['Legolas']; st.nazgul[st.fellowship.region]=1; T('Disparo certero jugable', C.EFFECTS.aFP406.ok(st,'FP')); }
{ const st=mk(); st.minions={saruman:'Orthanc'}; T('Reunión jugable con Saruman', C.EFFECTS.aSH413.ok(st,'SH')); const st2=mk(); T('no sin Saruman', !C.EFFECTS.aSH413.ok(st2,'SH')); }
{ const st=mk({toi:false}); T('sin opción no jugable', !C.EFFECTS.aFP404.ok(st,'FP')); }
{ const st=mk(); st.minions={saruman:'Orthanc'}; st.diceCount.SH=8; st.phase='assign'; st.huntBox.SH=0;
  let seen=0; for (let g=0; g<30; g++) { const c=structuredClone(st); c.seed=g+11; c.rng=undefined; const F="import"; }
  T('assign no deja asignar el dado Orthanc', legalActions(st,'SH').every(a=>a.n<=7)); st.fellowship.members=['Gandalf el Gris','Aragorn','Legolas','Gimli','Boromir','Merry','Pippin','Sam']; T('assign hasta diceCount-1', Math.max(...legalActions(st,'SH').map(a=>a.n))===7); }
console.log(ok+' ok, '+bad+' fallos');
