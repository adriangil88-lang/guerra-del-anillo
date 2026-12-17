# Auditoría de reglas (oráculo) — Guerra del Anillo

Fuentes: libro base Devir (rules/ + app/rulesbook.json), Dized/Ares (consultado en línea), FAQ. Orden: FAQ > libro.
Herramientas: `node tools/oracle.mjs <partidas> [semilla]` (oráculo independiente: recalcula desde el texto, no usa funciones de reglas del motor),
`node tools/audit.mjs` (invariantes + cobertura), `node tools/cardtest.mjs` (pruebas dirigidas).

## Errores reales encontrados y corregidos (2026-12-14)
1. **Fortificación** (Osgiliath, Vados del Isen) no es asentamiento: el motor la capturaba, daba avance político, permitía reclutar, activaba naciones con Comunidad/Compañero y bonificaba Rohan Horses. Corregido. Además **no daba la 1ª ronda de «atacante sólo con 6»** (libro: Ciudad/Fortificación). Corregido.
2. Recapturar un asentamiento propio ponía un indicador de control del propio dueño y avanzaba la pista política otra vez. Ahora quita el indicador, sin avance.
3. Si los defensores de un Baluarte morían por una carta (o al terminar el asedio) el sitiador no capturaba. Ahora captura.
4. **Retirada del defensor**: el motor elegía la región solo y podía retirarse a un asentamiento enemigo vacío. Ahora la elige el jugador (la IA por autoaprendizaje `rdest`) y las regiones con asentamiento controlado por el enemigo no son «libres».
5. **Bajas por daño de Búsqueda**: no existían (todo el daño iba a Corrupción). Ahora, tras cartas y habilidad del Guía, el PL elige entre Corrupción, eliminar al Guía o un Compañero al azar (exceso de daño sobre el nivel → Corrupción). La IA decide por `hcas`.
6. **Naciones Pasivas**: no podían avanzar con dado de Alistar. Regla: avanzan hasta la penúltima casilla; nunca a «En Guerra» sin activarse. Corregido.
7. La Comunidad declarada en una Villa/Fortificación activaba la nación; solo Ciudad/Baluarte. Corregido.

## Comprobado por el oráculo (sin violaciones, 100+ partidas con semillas variadas)
BAT-0..4 (d6, máx 5 dados, 5-6 impacta, 1 falla/6 acierta con modificadores, repetición ≤ min(5, fallos), bajas ≤ impactos),
DADO-1/2 (reserva inicial 4/7, caras válidas), CAP-1/2 (captura e indicador de control), VIC-1..4 (corrupción 12, anillo, PV 10/4, prevalece el nº bajo).
Prueba de mutación hecha: romper «5-6 impacta» salta BAT-2.

## Revisado a mano contra el texto (sin discrepancias)
Búsqueda: nivel, +1 por dados PL, repeticiones (Baluarte/ejército/Nazgûl), orden dado-PL tras mover; asignación (mín. 1 si hubo dado, máx. Compañeros, ≥1);
pasar (menos dados sin usar), Mordor (+1 corrupción si no actúa), siege/sally/relief.

8. Cartas «Poder de Tom Bombadil», «Un poder demasiado grande» y «La Flecha Roja» solo avanzan (no activan); «Amenazas y promesas» ahora solo bloquea avanzar Pasivas con dado y se descarta cuando una Nación PL avanza por ataque o habilidad de Compañero (antes se descartaba con dado). Guía hobbit (separarse) + baja en la misma loseta ya es posible.

## Pendiente / no verificado
- `turno > 60 → victoria Sombra por tiempo` es una regla de la casa (no está en el libro); se mantiene como red de seguridad.
- Sin reglas en los materiales entregados (no se pueden implementar con exactitud): Capturing Gollum / Gollum Spying (dados de Gollum como Servidor), cartas de «dado de Fortificación» (Siege Engines, Defense Expert, Minion's Power) y Covered by Bats (figuras Murciélago). Hacen falta sus reglas del mod.

## Oráculo 2 (`node tools/oracle2.mjs <partidas> [semilla0]`, `MODE=altEvents,lome,wome,huntCards`, `MUT=1..5`)
Segundo oráculo, independiente del 1 y del motor: no lee logs de combate; comprueba INVARIANTES y DIFERENCIAS entre estados antes/después de cada acción.
- INV-1 conservación de unidades (PL: nunca aumentan, bajas fuera del juego; Sombra: constante, las bajas vuelven a refuerzos). INV-2 sin negativos. INV-3 apilamiento ≤10 por bando. INV-4 enemigos no conviven sin asedio. INV-5 Caudillos PL no aumentan / Nazgûl constantes. INV-6 PV recalculados desde el control de asentamientos (C=1, B=2). INV-7 pista política 0..3, paso 0 ⇒ guerra, ≤1 paso por dado. INV-8 dados. INV-9 Comunidad (corrupción, guía ∈ Compañeros o Gollum). MOV-1/2 movimiento adyacente. REC-1/2 reclutar en la nación propia y ≤1 unidad por resultado (≤3 con alternativos: «Burn the Forest!» +2). INV-13 mano ≤6 (descarte inmediato).
- Resultado: 0 violaciones reales (12+30+24 partidas base; 10 por modo alt/LoME/WoME/todo). Falsos positivos corregidos en el oráculo: las bajas PL no vuelven a refuerzos (libro), mano >6 transitoria con popup de descarte pendiente, REC-2 con «Burn the Forest!».
- Mutaciones 1–5 (unidad de la nada, PV falsos, apilamiento 9, avance político doble, guía inválido): todas detectadas.
- Pendiente de cubrir: cartas sin reglas (Gollum Servidor, dado de Fortificación, Murciélagos).

## Oráculo 3 (`node tools/oracle3.mjs <partidas> [semilla0]`, `MODE=…`, `MUT=1..8`)
Tercer oráculo independiente: reglas de turno, dados, Comunidad, política, movimiento y Búsqueda recalculadas desde rules/01,02,04,05,06 + contrastes estadísticos.
- DADO-3 cada acción solo con la cara que la permite (PL/Sombra; Voluntad vale todo; excepciones documentadas: Boca de Sauron/Mensajero, Voz de Saruman, Legolas Príncipe de Mirkwood). DADO-4/5 no reutilizar dado ni gastar >1. DADO-6 el Ojo nunca queda como dado de acción. DADO-7/8/9 dados tirados = reserva − Casilla; reserva PL 4–6, Sombra 7–10 y **= 7 + Servidores en juego**.
- TURNO-1 pasar solo con ≤ dados sin usar que el rival; TURNO-2 alternancia; ASIGNA-1 Casilla ≤ Compañeros (mín. 1).
- COM-1..17 avance +1 por movimiento, dado a la Casilla, ocultar (sin búsqueda ni avance), declarar (ficha a 0, distancia ≤ avance, curación −1 en Ciudad/Baluarte PL, activa la nación), Guía = mayor nivel / Gollum, entrada en Mordor solo desde Minas Morgul/Morannon en Fase de Comunidad. MORDOR-1 +1 Corrupción si no se movió/ocultó. VICT-1 10 PV Sombra / 4 PV PL al final del turno.
- POL-1..6 Alistar mueve 1 casilla, pasivas nunca a En Guerra, atacar activa y avanza a la nación; ejército enemigo en región de una nación la activa. REC-3..7 reclutar solo En Guerra, en asentamiento propio libre, 1 pieza por resultado. MOV-1..5 adyacencia, destino sin enemigos, naciones no En Guerra no cruzan fronteras, Compañeros ≤ su nivel.
- ESTAD-1 caras de los dados uniformes (χ²); ESTAD-2 tasa de éxito de la Búsqueda vs. teórica (nivel, bonus de dados PL, repeticiones).
- **Fallos reales encontrados y corregidos**: (1) **la IA veía los dados futuros** (simulaba cada acción en un clon con la misma semilla; Búsqueda z=−5.4 → ahora +1.1); `fastClone` da a cada clon su propia semilla. (2) Servidor eliminado (Ents/Saruman, Mortal/Deadly en batalla) **no perdía su dado** (la Sombra llegó a 11 dados); ahora −1 dado al eliminarlo.
- Falsos positivos del oráculo corregidos: Compañeros pueden seguir en la Comunidad en Mordor; reclutar con la región llena (límite 10) no cambia nada; la Casilla se vacía al cambiar el turno; cartas que cambian la Corrupción; salidas (sally) no usan el límite 6 de la 1ª ronda (oráculo 1).
- Mutaciones 1–4,6–8 detectadas.

## Oráculo 4 (`tools/oracle4.mjs`) — independiente de los tres anteriores
Uso: `node tools/oracle4.mjs <n> [semilla0]` (`MODE=altEvents|lome|wome|huntCards`, `MUT=1..7`).
Cubre: CARTA-1..4 (unicidad/zonas/total de cartas), ANILLO-1..3, ASEDIO-1..3, LIDER-1, CAP-3..5, RET-1..3, BAT-6..9 (por diferencia de estado), NAZ-1, BUSQ-1..7 (losetas, daño, baja), MORDOR-2..5, VICT-2..4 (victoria militar solo en fase 6; prioridad corrupción > anillo > militar SH > militar PL), ESTAD-3/4 (uniformidad de dados de combate y tasa de impactos atacante/defensor ≈1/3 para detectar IA que "ve" los dados).
Fallos reales hallados y corregidos: victoria militar a mitad de turno (y antes del +1 de Mordor); líderes PL que quedaban solos al mover el ejército; retirada del defensor a la región de origen del atacante; `vp`/victoria por corrupción 12 obsoletos tras efectos de carta (wrapper en `apply`); sirvientes eliminados conservaban su dado (SH llegaba a 11); IA con `rngState` clonado (veía el futuro); `playCard` metía una carta `undefined` en el descarte cuando el efecto ya la había retirado de la mano.
Dato corregido: `data/characters.json` (solo lo lee el oráculo) tenía Boromir/Legolas/Gimli nivel 3; el reglamento (3 Compañeros de nivel 2, liderazgo 1) coincide con el motor.
Falsos positivos ajustados: BAT-9, CARTA-3 con selección pendiente, ANILLO en LoME, BUSQ-2/5 con cartas persistentes de ruta.
Mutaciones MUT=3..7 detectadas. Sin verificar: cartas del set no oficial (Gollum sirviente, dado de fortificación, murciélagos).

## Más técnicas de verificación (sesión 2026-12-16)
- `tools/coverage.mjs <dir>` — cobertura V8 por línea (usar con `NODE_V8_COVERAGE=<dir> node tools/oracleN.mjs …`). Reveló que las partidas IA vs IA nunca ejercitan las rutas de «jugador humano» (popups de batalla, cartas, retiradas).
- `tools/fuzzhuman.mjs` — ambos bandos «humanos» eligen acciones legales al azar: detecta excepciones, interbloqueos (sin acciones legales), bucles y estados corruptos. 150 partidas en 5 modos: 0 violaciones.
- `tools/cardfuzz.mjs` — ejecuta el efecto de CADA carta (198) en estados reales muestreados: sin excepciones, sin negativos, conservación de piezas, apilamiento ≤10, Comunidad válida y juego reanudable. Fallo real: «Corsarios de Umbar» (ePL1) dejaba 11 unidades en Pelargir.
- `tools/oracle5.mjs` — COMPLETITUD de jugadas: recalcula desde el estado crudo los movimientos/ataques/asedios/salidas/avances políticos/reclutamientos permitidos por cada dado y los compara con `legalActions` (LEG-1 falta una jugada legal, LEG-2 sobra una no permitida). Fallo real: el dado «Voluntad del Oeste» usado como Ejército exigía Caudillo.
- `tools/mutate.mjs <fichero> <n> <semilla>` — mutación automática: cambia un operador por mutante y exige que alguna batería falle. Los supervivientes marcan reglas sin vigilar. Medición inicial → tras añadir tests: engine2 43 % → 83 %.
- Tests dirigidos nacidos de los mutantes: `enginetest.mjs` (movimiento, captura, reclutamiento, líderes), `combattest.mjs` (combate con dados forzados), `hunttest.mjs` (Búsqueda, Mordor, dados).
Corrección de datos: `data/characters.json` (solo oráculo) alineado con el reglamento (Boromir/Legolas/Gimli nivel 2).

## Auditoría palabra por palabra (2026-12-16)
- Cap. IV/V: carta de evento jugable también con dado cuyo icono coincide con el símbolo de la carta (Ejército/Reclutamiento/Personaje; mazos de personaje = espada). Mapa `cardSym` en src/cards.js leído de las imágenes del mod.
- Reclutamiento: hasta 2 piezas por dado y Caudillos; Nazgûl: movimientos parciales; Anillo Élfico de la Sombra: cualquier cara.
- Cap. VI y Comunidad/Búsqueda/Victoria cotejados con el PDF oficial (checklists de 33 + 61 reglas): sin discrepancias nuevas salvo «Líder reclutado necesita ejército propio en la región» (corregido: solo se ofrece reclutar Caudillo donde hay Regulares/Élites propios; oracle5 actualizado). Cubierto por combattest/hunttest/enginetest y oráculos 1-5.

## Oráculo 6 (2026-12-16, independiente)
Invariantes recalculados desde el reglamento oficial EN, sin usar funciones del motor: corrupción 0–12 y victoria, Mordor 0–5, guía (nivel máx. o Gollum), losetas, dados de caja, cartas (sin duplicados, mano), ≤10 unidades por región y ≤5 de ejército asediado (def), Caudillos PL sin ejército, reservas no negativas/no inventadas, Nazgûl ≤9, PV por control (Ciudad 1, Fortaleza 2; Sombra 10 / PL 4). `node tools/oracle6.mjs <n> <semilla>` (MODE=plain|alt|lome|wome): 24 partidas plain + 8 por modo sin violaciones; mutación de umbral PV detectada.
- tools/rulebooktest.mjs: 20 pruebas dirigidas (mano, mazos agotados, símbolos de cartas, victoria, Nazgûl, reclutamiento).
- Socorro de asedio (cap. VI): la guarnición del Baluarte no participa en la batalla del ejército de socorro y este no avanza si quedan sitiadores (antes se unían y avanzaban; hallado por el oráculo 6, seed 9203). Prueba en rulebooktest.
- Preparación (fuerzas iniciales de las 34 regiones, reservas, Nazgûl, Política, anillos, dados) cotejada con el reglamento oficial: sin diferencias; añadida a rulebooktest (26 pruebas). Gollum Guía (sin Revelar de loseta numerada; revela para -1 daño) verificado.
- Cartas (pasada carta a carta, texto vs código, 96 base): ePL4 y cPL1 ahora son un asedio real de 3 rondas (sin carta de combate PL en la 1ª sin Compañero); ePL1/ePL2 sin condiciones no escritas en la carta; el jugador elige en ePL19, ePL22, eSH6 y cSH1 (Gollum Guía: ocultar/mover). Socorro de asedio corregido.

## Oráculo 7 (2026-12-16, otra familia: ramificación exhaustiva)
`node tools/oracle7.mjs <n> <semilla>` (MODE=plain|altEvents|lome|wome, EVERY=n). Sobre estados reales muestreados: legalActions no modifica el estado (PUR-1/2), clonar JSON es transparente y la misma acción en dos clones da estados idénticos (DET-1, con el azar de la IA fijado), y TODA acción legal (hasta 40 por estado, no solo la de la IA) se aplica sin excepción y deja un estado consistente (RAM-*). Resultado: ~1500 estados y ~35 000 ramas en los 4 modos, sin violaciones; mutación (legalActions que escribe en el estado) detectada.
- FAQ oficial (warofthering.eu, 22 puntos) cotejada: corregidos FAQ 12 (Muertos de El Sagrario toma el control) y FAQ 6 (Asentamiento PL en cartas = dueño original; cPL11/13/16/20). Mutación con oráculos 6/7 en engine3: supervivientes solo en ramas de elección humana/heurística IA.

## Oráculo 8 (literal del reglamento)
Cubre: umbral de combate (5; asedio atacante 6; ronda 1 contra Ciudad/Fortaleza 6), impactos = dados ≥ umbral (+ repeticiones; 6 siempre, 1 nunca), bajas, caras de dado por bando, pista política POL-1..5, Nazgûl solos en plaza FP, movimiento revelado de la Comunidad, máx. dados. COM-3: `hits` registrado incluye `redoHits` (falso positivo del oráculo corregido). Pendiente de verificar sin fuente: Capturar a Gollum, Gollum espiando, cartas de dado de fortificación, Cubiertos de murciélagos; texto literal Devir.

## Oráculo 9 (literal del reglamento)
Cubre: conservación de piezas por nación (UNI-1/2), reservas ≥0, movimiento de ejército adyacente/sin enemigos/sin crear unidades (MOV-1..3), Nazgûl (conteo ≤9, movimiento conserva), Comunidad: avance +1 al mover oculta, ocultar no mueve (COM-9..14), corrupción 0..12 y curación solo al declarar en Ciudad/Baluarte PL (COR-1..3), Mordor (MOR-1..3), dados en casilla de Búsqueda, valores de losetas. Mutación (curar −2) detectada.
Pendiente de verificar sin fuente: dificultad exacta de losetas especiales y cartas de Gollum/murciélagos/dados de fortificación.
- Oráculo 9 UNV-1/UNV-2: guarda de reglas SIN FUENTE (Capturing Gollum, Gollum Spying, Siege Engines, Defense Expert, Minion's Power, Covered by Bats, dado de Fortificación). El texto de carta existe en data/lords_events.md, pero NO la regla del dado de Fortificación ni el funcionamiento de los «dados de Gollum» (PrintSheets rulebook, no disponible; no está en el FAQ oficial). El oráculo exige que el motor no las resuelva con efectos inventados; en cuanto se aporte la fuente, sustituir por verificación literal.

## Búsqueda en los mods de TTS (16-dic)
Revisados: JSON de los mods WotR (479 y 646 objetos; TabStates «Rules» vacío, sin texto de reglas en Lua/descripciones), 210 imágenes de la carpeta imgur/dropbox (OCR «fortif|gollum»: solo cartas LoME de Gollum/Sméagol), los PDFs extraídos (ninguno trata de WotR/dado de Fortificación) y las hojas de PrintSheets. Resultado: el texto de Gollum (Servidor), Capturing Gollum, Gollum Spying y Sméagol SÍ está en las imágenes (data/gollum_printsheets.md); la regla del DADO DE FORTIFICACIÓN no figura en ningún fichero → Siege Engines / Defense Expert / Minion's Power / Fire-Drake «Fire Breath» / Saruman «Explosive» siguen sin implementar (UNV-1/2 las vigila). «Covered by Bats» sigue sin regla de Murciélagos (solo «+1 escudo por unidad Murciélago»).

## Oráculo 10 (modelo de referencia independiente)
Reescrito desde rules/02, 04, 06 sin reutilizar lógica del motor: RECLUTAR (REC-1..10: nación En Guerra, asentamiento propio/no capturado/sin enemigos/no asediado, composición 2 reg | 2 líd/naz | reg+líd | 1 élite, salida de reservas, tope 10 tras reclutar), POLÍTICA con dado (POL-6..9), recuento independiente de PV por asentamientos capturados (Ciudad 1, Baluarte 2; PV-1, todos los modos) y validez de cada victoria (VIC-1..3). Mutación (quitar «En Guerra» al reclutar) detectada: 314 violaciones. Nota: al reclutar en región llena (10), el motor retira automáticamente un Regular propio (reglamento: «el exceso se retira»); la elección de cuál retirar es del jugador → pendiente de popup (libertad de elección).

## Sieges of Middle-earth (Ares, v1.0 2026.08.10) — opción `sieges:true`
Fuente: PDF oficial adjuntado por el usuario, transcrito literalmente en `rules/07_sieges.md` + `data/sieges_rulebook_raw.txt`.
Implementado (src/sieges.js + ganchos en engine3.js / game.js / cards.js / rivendell.js):
- Ingenios (Torre/Catapulta): colocación con dado de Reclutar (1 ó 2 piezas, también combinable con un Regular), sólo en Ejércitos de la Sombra que asedian un Baluarte PL, máx. 3 por Ejército, 6+6 figuras (se retiran de otro asedio si no quedan), retirada al acabar el asedio.
- Torre: 1 repetición extra por Torre en la repetición de Líder (máx. 5, sin necesitar Liderazgo); al final de ronda se retira 1 Torre para prolongar el asedio en vez de reducir una Élite.
- Catapulta: Desesperación = nº de Catapultas (máx. 5) al final de la batalla de asedio; uso en batalla de asedio/salida tras tiradas y repeticiones (cada ficha convierte un «1» final en «6»; pausa determinista si decide un humano); ataque de Catapulta con cualquier dado estándar (dados = fichas, 5+ impacta, 1 Catapulta retirada, repetible, avance político, captura del Baluarte).
- Hazaña heroica: carta ofrecida en «Jugar carta de Combate», Líderes/Personajes colocados en la carta (sin Liderazgo ni habilidades), dados de Hazaña (Liderazgo total, máx. 3), resolución por iniciativa (Impacto, Impacto/Fallo, Moral, Sacrificio, Escudo), devolución al ejército, fin de batalla por Sacrificio, restauración/eliminación al acabar la batalla, bloqueo en la 1.ª ronda de Grond / Los Combatientes Uruk-hai.
- Cartas Grond y Los Combatientes Uruk-hai (versión Sieges): hasta 2 Ingenios (elección), asedio sin 3 rondas.
- Fichas Comunidad/Palantír (no con LoME): +1 ficha al entrar Aragorn Heredero / Gandalf el Blanco; separar Compañeros tras un dado de Personaje; Palantír: robo tras un Evento PL.
- LoME: Gandalf el Gris (Guardián de Narya) muerto en asedio/salida → +1 Desesperación.
**SIN FUENTE (marcado):** la distribución de las 6 caras del dado de Hazaña heroica no figura en el reglamento ni en las webs (sólo se ven 3 caras en la imagen); se usa [Impacto, Impacto, Impacto/Fallo, Moral, Sacrificio, Escudo] (`HF_FACES` en src/sieges.js).
**KoME:** ver sección «Kings of Middle-earth» más abajo. **No implementado:** Guardianes Elrond/Galadriel en LoME no mueren en batalla en este motor.
Verificación: `tools/siegetest.mjs` (24 pruebas dirigidas, incl. humano con pausas/reanudación), `tools/oracle11.mjs` (SIE-1..21, modelo independiente; SCEN=0 desactiva el asedio inyectado), oráculos 8/9/10 con `MODE=sieges`, `tools/siegesmoke.mjs`, fuzzhuman `MODE=sieges`. Mutación de sieges.js incluida en tools/mutate.mjs (BAT).

## The Fate of Erebor (oficial, PDF del mod DevKev: Cap. XIII del libro «Battle of Five Armies»)
- Opción `opts.erebor` (botón del menú). Tablero (`setErebor`, engine1): Erebor = Fortaleza de Sauron (nación S; sin PV para la Sombra, +2 PV al PL si la captura), Colinas de Hierro = Ciudad enana (1 PV), Valle = Fortificación sin Nación; despliegue: 2 Reg. de Sauron en Erebor, Carroca 2 Reg+1 Líder N, Colinas de Hierro 2 Reg+1 Líder D, Ered Luin 2 Reg D; Enanos activos al inicio. Reservas conservan el total de fichas (verificado por test).
- Cartas sustituidas (solo EVENTO; el COMBATE no cambia): Bardings, Libro de Mazarbul, Enanos de las Colinas de Hierro, Historia de una ida y de una vuelta, El Despertar de los Monstruos, Los Orcos se multiplican de nuevo. Gimli «Hijo de Glóin»: el avance de Enanos se hace en Colinas de Hierro/Ered Luin.
- Verificado: `tools/ereborTest.mjs` (33), oráculos 1–11 y fuzzhuman (plain/altEvents/lome/wome/sieges) con `WOTR_EREBOR=1`.
- Hallazgos corregidos: Colinas de Hierro es Poblado en el juego base (FE + mod; el motor lo tenía sin asentamiento); «La Furia de los Dunlendinos» no capturaba el asentamiento enemigo vacío; ataque a Fortificación sin Nación (Valle FE) no aplicaba el «6» de la 1.ª ronda (oracle8 COM-2).
- Pendiente FE: Gimli «Dwarven Lord» (LoME Council of Rivendell: empieza en Colinas de Hierro o Ered Luin); «Nuevas Ciudades» opcional (Ered Luin PL ciudad, Rhûn del Sur Sombra ciudad).


## Kings of Middle-earth (KoME, mod DevKev + reglamento oficial)
Activación: botón del menú (`opts.kome`) o `WOTR_KOME=1` en herramientas de auditoría. Código: `src/kome.js` + ganchos en game/engine2/3/4/cards/rivendell/ai.
- Soberanos (Brand, Dáin, Denethor, Théoden, Thranduil): estados idle/awake/corrupt/gone, losetas de Reyes (2 en la reserva de Búsqueda), intento de Corrupción (dado Ojo de la Casilla), elección de loseta (kPick), Despertar con Alistar/dado Gobernante, retirada de losetas al avanzar la nación (kRemoveTile/kKeepTiles), retirada de Soberano corrupto (dado de Personaje).
- Dados Gobernante (PL/Sombra) con descarte de un dado al final de la tirada; fichas Gobernante; segundas habilidades (Brand/Théoden/Dáin reclutan, Denethor roba extra, Thranduil Rey Elfo, Far-sighted, Uglúk «día y noche» +1 repetición de Caza).
- Caudillos Oscuros (Serpiente Negra, Sombra de Mirkwood, Uglúk) como Lacayos terrestres; habilidades de combate (Ira Roja, Señor de los Murciélagos, Yo mando, Heredero de Bardo, Sombras en el Norte); debilidades de Soberano corrupto (reclutar); Mark of the White Hand (Abismo de Helm como fortaleza de Isengard).
- Cartas: 11 sustituidas, 10 nuevas (ids 300–314), 5 cartas de combate nuevas. Corrección de base: descartes forzados de cartas persistentes (Locura de Denethor, Tom Bombadil, Un Poder Demasiado Grande, Palantír de Orthanc).
- Sieges + KoME: Soberano corrupto en la región impide Hazaña heroica; Soberano despierto muerto en asedio/salida → +1 Desesperación; sin fichas Comunidad/Palantír.
- Verificación: `kometest`(6) `komecards`(12) `komecombat`(4) `komefar`(5) `forcetest`(8) `kome2test`(partidas aleatorias), oráculos 1–5 con `WOTR_KOME=1` (sin violaciones tras adaptar oráculo 3/5 a los estados multi-paso KoME), cardfuzz y fuzzhuman con `WOTR_KOME=1` limpios.
- Pendiente: variante de 3–4 jugadores (Corruptor), fichas de Desánimo opcionales, tablas de reemplazo de cartas LoME/WoME con KoME, FE+KoME (Brand/Dáin no se usan con FE).

## The Treason of Isengard (TToI, Rafamir v2.86b) — estado
Activación: `WOTR_TOI=1` / opción `toi:true` (botón #toiBtn). Tests: `tools/toitest.mjs` (32). Oráculos 3, 5, 7, 8, 9, fuzzhuman y cardfuzz limpios con `WOTR_TOI=1`.
**Implementado**: dado de Orthanc (Saruman), Many Eyes (mín. caza 2), Saruman entra reclutando Regular de Isengard por asentamiento, Great Wolves (Voice of Saruman), sustituciones de mazo, cartas PL: Ambition, Argonath, Longbottom, Samwise, Mighty Shot, Baruk, Grey Ships; Sombra: Ill News, Gathering, Laid Bare, Fool of a Took, Orcs with Strange Badges, Misty Passes Shut; 4 cartas de combate nuevas; Gríma (Unwholesome Whispering: Meduseld/Edoras/Orthanc, Wormtongue, Promised Price / Westu Théoden hál).
**Interpretaciones** (texto ambiguo → filosofía del diseño): Westu Théoden hál: elige el PL entre reclutar 1 Regular + 1 Líder de Rohan en Edoras o que la Sombra descarte 1 carta al azar; Éowyn solo como marcador; Wormtongue: solo ataque/declaración en Edoras o Abismo de Helm activan Rohan (Compañeros apropiados sin cubrir).
**Hecho también**: Gollum Gangrel (loseta, Stinker, Slinker, Nice master), Slinker and Stinker, We Could Help Ourselfs (descartes por popup al bando que roba; sin retirada permanente con Sméagol de LoME).
**Hecho también**: Éowyn: Hold of Dunharrow (+1 fuerza y atacante solo con 6 en rondas 1-2 al defender Edoras con unidad de Rohan; Éowyn como marcador: Compañera nivel 1 para cartas de Combate en Edoras; cae si Edoras es conquistada y vuelve al recuperarla).
**Hecho también**: Faramir y Treebeard como Compañeros (entrada con dado de Alistar; Rangers de Ithilien, Earthborn, Henneth Annûn como curación 1 con Faramir y la Comunidad en Ithilien). Guía Faramir (dado de Evento oculta) y Henneth Annûn: añadir a Faramir si solo hay Hobbits. Roused (Treebeard nivel 2 tras Ents despiertan o La furia de los Ents). Falta: Ra-hoom-rah, One That Goes Seeking Death.
**Pendiente**: Treebeard, Faramir, Éowyn (personajes), I Walked in This Land, A Veiling Shadow, KoME flip de Gríma, aprendizaje de IA para la casilla de Gríma, .
Mutación TToI: desactivar el bloqueo de Meduseld o de Edoras de Gríma → oráculo 5 (`WOTR_TOI=1`) marca LEG-2 (detectado).
**Pendiente TToI (requieren mecánicas nuevas de motor con decisión interactiva del jugador)**: *One That Goes Seeking Death* (carta de mesa; durante la repetición de Líder, descartar para volver a tirar 1–2 dados fallidos de repetición y luego eliminar a Éowyn: necesita un punto de decisión dentro de la ronda de combate), *Ra-hoom-rah!* (repetir 1 dado y dados extra por cada 6 al jugar «Los Ents despiertan»), *I Walked in This Land* (coste de camino: dos regiones adyacentes de Rohan como una), *A Veiling Shadow* (ataque combinado de dos Ejércitos adyacentes), Éowyn/Gríma con KoME (versión girada), popups para el movimiento opcional de *Orcos con extrañas insignias* con humano.
