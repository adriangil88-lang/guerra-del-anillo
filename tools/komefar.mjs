import { newMatch, legalActions, apply } from '../src/game.js';
import * as KM from '../src/kome.js';
import * as F from '../src/engine4.js';
let ok=0,bad=0; const T=(n,c)=>{console.log((c?'ok    ':'FALLO ')+n);c?ok++:bad++;};
{ const st=newMatch({seed:3,humans:[],kome:true}); KM.awaken(st,'Thranduil'); st.comp.Thranduil={region:'Reino del Bosque'};
  st.phase='actions'; st.toAct='FP'; st.dice.FP=[{f:'char',used:false,ruler:true},{f:'char',used:false}];
  const la=legalActions(st,'FP');
  T('Far-sighted ofrece cmove far con dado Gobernante', la.some(a=>a.far&&a.t==='cmove'&&a.die===0));
  T('no con dado normal', !la.some(a=>a.far&&a.die===1)); }
{ const st=newMatch({seed:5,humans:[],kome:true}); st.ugTest=1; st.minions={...(st.minions||{}),ugl:'Rhudaur'}; st.fellowship.region='Rhudaur'; st.fellowship.hidden=true; st.huntBox.SH=3;
  const h=F.huntRoll(st,{}); T('huntRoll con Uglúk no falla', Array.isArray(h.dice)); }
{ const st=newMatch({seed:6,humans:[],kome:true}); st.huntBox.SH=3; st.kome.farHunt=true; const h=F.huntRoll(st,{}); T('Far-sighted reduce dados de Caza en 1', h.dice.length===2); st.huntBox.SH=1; T('mínimo 1', F.huntRoll(st,{}).dice.length===1); }
console.log(ok+' ok, '+bad+' fallos');
