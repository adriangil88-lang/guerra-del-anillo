**Jugar online:** https://adriangil88-lang.github.io/guerra-del-anillo/ (abre `app/`)

# La Guerra del Anillo — versión digital (prototipo jugable)

PWA (instalable en el móvil) en `app/`. Servir con cualquier servidor estático (`cd app && python3 -m http.server`) y abrir en el navegador; "Añadir a pantalla de inicio" en iPhone.

## Qué incluye
- Tablero real (mod de Tabletop Simulator, ES) con zoom/arrastre/pellizco; fichas por región; modo móvil, tablet y PC.
- Humano vs IA (fácil / media / difícil, elegir bando) y dos jugadores en el mismo dispositivo (con pantalla de relevo).
- Registro de acciones y resaltado de lo que ha hecho el rival (flechas, brillos).
- Motor de reglas: turno de 6 fases, dados de acción, reclutar, mover/atacar, batallas con rondas, asedios (retirada al Baluarte, asedio, salida), política, Comunidad con posición secreta, Caza con losetas, Mordor, victoria militar/Anillo, ~40 cartas de evento con efecto, ~13 cartas de combate, Compañeros que se separan.
- IA: evaluación con pesos entrenados por self-play + búsqueda 1-ply con rollouts (difícil).

## Pendiente / limitaciones conocidas
- Implementado: los 96 eventos (algunos simplificados: Corsarios, Uruk-Hai, Grond, Ayuda Inesperada resuelven con tiradas de impactos), todas las cartas de combate, Servidores (Saruman, Rey Brujo, Boca de Sauron), Aragorn Heredero, Gandalf el Blanco y modo opcional Lords (Misiones de Saruman/Boca, Luz de los Istari). Sin implementar (requieren reglas de la expansión): Misión del Rey Brujo, As del combate de Aragorn, Gollum Servidor/Sméagol, Explosivo de Saruman.
- Niveles/liderazgo de Compañeros y naciones/asentamientos dudosos están marcados "a verificar" (data/characters.json, data/regions.json).
- No se dispuso del reglamento en PDF ni del .vmod: reglas tomadas de Dized (ES) y mod de TTS.
- Adyacencias del mapa escritas a mano (~10-15 % dudosas).

## Estructura
`src/` motor (engine1-4, game, cards, combatcards, ai), `data/` datos y transcripciones, `rules/` reglas descargadas, `app/` PWA (se genera con `./build_app.sh`).

## Estado actualizado (cartas)
- Cartas de combate: todas implementadas (Hoja del Oesternesse elimina un Servidor tras impacto en la Repetición).

- Decisiones automáticas (heurística) para eventos de movimiento múltiple y costes de cartas de combate.
