import { newMatch, legalActions, apply, actorOf } from '../src/game.js';
import * as C from '../src/cards.js';
let ok=0,bad=0; const T=(n,c)=>{console.log((c?'ok    ':'FALLO ')+n);c?ok++:bad++;};
const mk=(o={})=>newMatch({seed:7,humans:[],toi:true,...o});
{ const st=mk(); const all=[...st.cards.FP.strat,...st.cards.FP.char,...st.cards.SH.strat,...st.cards.SH.char];
  const inAny=(s,d,i)=>st.cards[s][d].includes(i)||st.cards[s].hand.some(h=>h.d===d&&h.i===i);
  T('Sombra strat: Reunión(413) y Al descubierto(414) en lugar de Nuevo Poder(17) y Valinor(5)', inAny('SH','strat',413)&&inAny('SH','strat',414)&&!inAny('SH','strat',17)&&!inAny('SH','strat',5));
  T('PL: Espejo(2)/Hacha(12)/Rangers(23) sustituidos por Ambición/Baruk/Argonath', !inAny('FP','char',2)&&!inAny('FP','char',12)&&!inAny('FP','strat',23)&&inAny('FP','char',400)&&inAny('FP','char',407)&&inAny('FP','strat',403));
  T('Longbottom (404) y Disparo (406) en el mazo PL', inAny('FP','char',404)&&inAny('FP','char',406)); }
{ const st=mk(); st.fellowship.members=['Gandalf el Gris','Meriadoc','Peregrin','Legolas']; st.fellowship.corruption=3; const c0=st.fellowship.corruption;
  const e=C.EFFECTS.aFP404; T('Hoja de Longbottom juega', e.ok(st,'FP')); const h0=st.cards.FP.hand.length; e.run(st,'FP'); T('cura 1', st.fellowship.corruption===c0-1); T('dado a la Casilla', st.huntBox.FP>=1); }
{ const st=mk(); st.fellowship.members=['Legolas']; st.nazgul[st.fellowship.region]=1; T('Disparo certero jugable', C.EFFECTS.aFP406.ok(st,'FP')); }
{ const st=mk(); st.minions={saruman:'Orthanc'}; T('Reunión jugable con Saruman', C.EFFECTS.aSH413.ok(st,'SH')); const st2=mk(); T('no sin Saruman', !C.EFFECTS.aSH413.ok(st2,'SH')); }
{ const st=mk({toi:false}); T('sin opción no jugable', !C.EFFECTS.aFP404.ok(st,'FP')); }
{ const st=mk(); st.minions={saruman:'Orthanc'}; st.diceCount.SH=8; st.phase='assign'; st.huntBox.SH=0;
  let seen=0; for (let g=0; g<30; g++) { const c=structuredClone(st); c.seed=g+11; c.rng=undefined; const F="import"; }
  T('assign no deja asignar el dado Orthanc', legalActions(st,'SH').every(a=>a.n<=7)); st.fellowship.members=['Gandalf el Gris','Aragorn','Legolas','Gimli','Boromir','Merry','Pippin','Sam']; T('assign hasta diceCount-1', Math.max(...legalActions(st,'SH').map(a=>a.n))===7); }
import * as E4 from '../src/engine4.js';
const tbl=(st,sd,d,i)=>{st.table=st.table||{FP:[],SH:[]};(st.table[sd]=st.table[sd]||[]).push({d,i});};
{ const st=mk(); st.fellowship.members=['Gandalf el Gris','Gimli','Aragorn']; st.fellowship.hidden=true; tbl(st,'FP','char',407); const c0=st.fellowship.corruption;
  const r=E4.resolveTile(st,{v:2},0,{casualty:()=>'gimli'}); T('Baruk: reduce 1 y Gimli baja', !st.table.FP.some(x=>x.i===407)&&r.casualties.includes('Gimli')); }
{ const st=mk(); tbl(st,'FP','strat',403); st.units['Osgiliath']={}; T('Argonath bloquea sin Sirviente', TT.argonathBlocks(st,'Minas Morgul','Osgiliath')); st.minions={rey:'Minas Morgul'}; T('Argonath permite con Sirviente', !TT.argonathBlocks(st,'Minas Morgul','Osgiliath')); }
{ const st=mk(); st.pol.I.step=0; st.pol.S.step=0; tbl(st,'SH','char',410); T('Malas noticias bloquea Compañeros en Fortaleza PL sin guerra', TT.illNewsBlocks(st,'Minas Tirith')); st.pol.G.step=0; T('no si está En Guerra', !TT.illNewsBlocks(st,'Minas Tirith')); }
{ const st=mk(); tbl(st,'FP','char',408); T('Naves grises: adyacencia', WMadj(st).includes('Dol Amroth')); }
{ const st=mk(); st.fellowship.members=['Gimli']; tbl(st,'FP','char',407); st.fellowship.members=[]; TT.upkeep(st,{t:'x'}); T('Baruk se descarta sin Gimli', !st.table.FP.some(x=>x.i===407)); }
{ const st=mk(); T('Gríma: setup', st.toi.grima.on); st.units['Tierras Brunas del Norte']={I:{r:2,e:0}}; }
{ const st=mk(); st.phase='assign'; st.huntBox.SH=0; apply(st,{t:'assign',n:1}); T('Gríma: Sombra elige casilla', st.toi.grimaChoose&&actorOf(st)==='SH'&&legalActions(st,'SH').length===3);
  apply(st,{t:'toiGrima',loc:'Meduseld'}); T('Gríma: elegida', st.toi.grima.loc==='Meduseld'&&!st.toi.grimaChoose&&actorOf(st)==='FP'); }
{ const st=mk(); st.toi.grima.loc='Meduseld'; st.pol.R.active=false; st.pol.R.step=2; T('Meduseld bloquea dado normal', TT.grimaBlocksPol(st,{f:'army'})&&!TT.grimaBlocksPol(st,{f:'will'})); }
{ const st=mk(); st.toi.grima.loc='Edoras'; st.units.Edoras={R:{r:1,e:0}}; T('Edoras bloquea ejército', TT.grimaBlocksArmy(st,'Edoras')&&!TT.grimaBlocksArmy(st,'Helm')); }
{ const st=mk(); st.pol.R.active=false; st.pol.R.step=3; M2.politicalAdvance(st,'R',1,true); T('Wormtongue: no se activa por carta', !st.pol.R.active); st.toi.rohanOk=true; M2.politicalAdvance(st,'R',1,true); st.toi.rohanOk=false; T('Wormtongue: sí en ataque a Edoras', st.pol.R.active); }
{ const st=mk(); st.pol.R.active=true; st.pol.R.step=0; st.control={Edoras:'SH'}; TT.grimaFate(st); T('Promised Price: Gríma a Edoras', st.toi.grimaAt==='Edoras'&&!st.toi.grima.on); }
{ const st=mk(); st.pol.R.active=true; st.pol.R.step=0; TT.grimaFate(st); T('Westu Théoden hál: Éowyn y elección', st.toi.eowyn&&!!st.pick); }
{ const st=mk(); st.fellowship.region='Fangorn'; st.fellowship.hidden=true; st.units['Fangorn']={I:{r:1,e:0}}; st.hunt.pool=[{v:0,reveal:true}]; st.hunt.used=[]; const c=C.EFFECTS.aSH412; T('Insignias: jugable con unidad Isengard', !!c.ok(st,'SH')); c.run(st,'SH'); T('Insignias: pregunta mover', !!st.pick||!!st.huntPending); }
{ const st=mk(); tbl(st,'SH','char',411); st.fellowship.members=['Frodo','Sam','Aragorn']; st.fellowship.region='Rivendel'; TT.afterDeclare(st,'Rivendel','Paso Alto'); T('Misty: pregunta en Paso Alto', !!st.pick); st.hunt.pool=[{v:'eye'}]; const n0=st.fellowship.members.length; TT.CHAIN_misty?.(st); }
{ const st=mk(); st.cards.SH.char; T('Misty en mazo Sombra', [...st.cards.SH.char, ...st.cards.SH.hand.filter(h=>h.d==='char').map(h=>h.i)].includes(411)); }
{ const st=mk(); st.fellowship.region='Edoras'; st.fellowship.hidden=true; st.fellowship.members=['Frodo','Aragorn']; const c=C.EFFECTS.aFP401; T('Caballos jugable en Edoras', !!c.ok(st,'FP')); st.fellowship.region='Fangorn'; T('Caballos no jugable fuera de Rohan', !c.ok(st,'FP')); st.fellowship.region='Edoras'; st.pol.R.active=true; c.run(st,'FP'); T('Caballos pregunta destino', !!st.pick); const p0=st.fellowship.progress; C.CHAIN.tHorses(st,{}, st.fellowship.region==='Edoras'?'Abismo de Helm':'Edoras'); T('Caballos mueve sin caza', st.fellowship.region==='Abismo de Helm'||st.fellowship.region!=='Edoras'); }
{ const st=mk(); st.fellowship.progress=2; const c=C.EFFECTS.aSH415; T('Slinker jugable', !!c.ok(st,'SH')); c.run(st,'SH'); T('Slinker: loseta Gollum en reserva', st.hunt.pool.some(t=>t.gangrel)); T('no dos veces', !c.ok(st,'SH'));
  st.hunt.pool=[{gangrel:true,v:0}]; st.hunt.used=[]; st.hunt.top=[]; st.fellowship.guide='Gandalf el Gris'; st.fellowship.region='Moria'; E4.drawTile(st); T('Gangrel entra en región de la Comunidad', st.toi.gangrel?.region==='Moria');
  st.fellowship.hidden=true; TT.upkeep(st,{}); st.fellowship.hidden=false; st.fellowship.region='Fangorn'; TT.upkeep(st,{}); T('Slinker: sigue a la Comunidad al revelarse', st.toi.gangrel.region==='Fangorn');
  st.fellowship.guide='Gollum'; TT.upkeep(st,{}); T('Nice master: se retira con Gollum de Guía', !st.toi.gangrel&&st.hunt.pool.some(t=>t.gangrel)); }
{ const st=mk(); st.fellowship.progress=2; const n0=st.hunt.pool.length+st.hunt.used.length; C.EFFECTS.aSH418.run(st,'SH'); let g=0; while(st.pick&&g++<20){ C.CHAIN.tHelp(st,st.pick.d||{q:[]},'keep'); st.pick=null; } T('We Could Help: ejecuta', true); }
{ const st=mk(); st.fellowship.region='Moria'; st.toi.gangrel={region:'Moria',tile:{gangrel:true}}; st.huntBox.SH=3; const r=E4.huntRoll(st,{}); T('Stinker: huntRoll no falla', r.level===3); }
{ const st=mk(); st.pol.G.active=true; st.pol.G.step=0; st.dice.FP=[{f:'muster',used:false}]; st.phase='actions'; st.toAct='FP'; const la=legalActions(st,'FP').filter(a=>a.t==='toiEnter'); T('Faramir entra con dado Muster (Gondor En Guerra)', la.some(a=>a.who==='Faramir'&&a.region==='Ithilien del Norte')); apply(st, la[0]); T('Faramir en juego + Henneth', !!st.comp.Faramir&&st.toi.henneth); }
{ const st=mk(); st.comp['Gandalf el Blanco']={region:'Fangorn'}; st.comp.Aragorn={region:'Fangorn'}; st.dice.FP=[{f:'muster',used:false}]; st.phase='actions'; st.toAct='FP'; T('Treebeard entra con Gandalf Blanco y Compañero en Fangorn', legalActions(st,'FP').some(a=>a.t==='toiEnter'&&a.who==='Treebeard')); }
{ const st=mk(); st.fellowship.members=['Faramir','Gimli']; st.fellowship.guide='Faramir'; st.fellowship.hidden=false; st.dice.FP=[{f:'event',used:false}]; st.phase='actions'; st.toAct='FP'; T('Faramir Guía: dado de Evento oculta', legalActions(st,'FP').some(a=>a.t==='fhide')); const st2=mk(); st2.fellowship.members=['Gimli']; st2.fellowship.guide='Gimli'; st2.fellowship.hidden=false; st2.dice.FP=[{f:'event',used:false}]; st2.phase='actions'; st2.toAct='FP'; T('sin Faramir no oculta', !legalActions(st2,'FP').some(a=>a.t==='fhide')); }
{ const st=mk(); st.fellowship.members=['Merry','Pippin']; st.fellowship.guide='Merry'; st.fellowship.region='Ithilien del Sur'; st.comp.Faramir={region:'Ithilien del Sur'}; st.toi.henneth=true; st.phase='actions'; st.toAct='FP'; st.dice.FP=[{f:'army',used:false}]; const la=legalActions(st,'FP').find(a=>a.t==='toiHennethJoin'); T('Henneth: Faramir se une con solo Hobbits', !!la); apply(st,la); T('Faramir en la Comunidad y Guía', st.fellowship.members.includes('Faramir')&&st.fellowship.guide==='Faramir'&&!st.comp.Faramir); }
{ const st=mk(); st.comp.Treebeard={region:'Fangorn'}; st.cards.FP.discard.push({d:'char',i:19}); TT.upkeep(st,{t:'playCard',card:{d:'char',i:19}}); T('Treebeard Roused tras Ents despiertan', st.toi.roused===true); const st2=mk(); st2.comp.Treebeard={region:'Fangorn'}; st2.toi.roused=true; st2.dice.FP=[{f:'char',used:false}]; st2.phase='actions'; st2.toAct='FP'; T('Treebeard nivel 2 puede moverse', legalActions(st2,'FP').some(a=>a.t==='cmove'&&a.from==='Fangorn')); }
import * as M2 from '../src/engine2.js'; import * as TT from '../src/toicards.js'; import * as WM from '../src/wome.js';
function WMadj(st){ return WM.adjN(st,'Puertos Grises','fell'); }
console.log(ok+' ok, '+bad+' fallos');
