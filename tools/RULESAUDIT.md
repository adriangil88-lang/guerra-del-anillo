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
