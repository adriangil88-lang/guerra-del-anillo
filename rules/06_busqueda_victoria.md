# 06 Búsqueda del Anillo, Mordor, victoria, preparación, FAQ (Dized ES; verificado)

## Reserva de Búsqueda (losetas de caza)
- Losetas Normales (marrón) en un contenedor opaco; cada Búsqueda exitosa roba 1 al azar. Si se agotan, vuelven todas las Normales (no las Especiales azul/roja ni las retiradas permanentemente por cartas).
- Normal: valor 0-3 = Daño de Búsqueda; icono Ojo = valor variable; icono Descubrir = Sauron descubre la Comunidad. Cada loseta: Descubrir?, Daño, Parada? (azul=Comunidad, rojo=Sombra, marrón=normal).
- Especiales: apartadas al inicio; entran por cartas; al jugar la carta la loseta se aparta hasta que la Comunidad entre en Mordor (entonces pasan a la reserva; si ya está en Mordor, directo). Valor negativo (-2/-1): no hace daño; RESTA corrupción (mín 0). Icono Dado: daño = 1d de combate (cuenta como numerada para cartas). Todas las especiales de la Sombra llevan icono Parada.
- Mod TTS (bolsa "Reserva fichas de caza", 16 losetas): "2"x3, "1"x4, "Ojo"x4, "3"x3, "sin nombre"x1 (verificar: Descubrir/Reveal), "0"x1. Sueltas (especiales): Ojo, Dado, 3, 1, 0, 0, -1, -2. (Verificar iconos Descubrir en las imágenes.)

## Buscar a la Comunidad (tras cada movimiento)
- Nivel de búsqueda = nº de dados de la Sombra en la Casilla de Búsqueda (asignados + Ojos tirados). Tira tantos dados de combate (máx 5). Éxito = 6 (con +1 por cada dado de acción PL en la casilla: se coloca tras cada movimiento de la Comunidad; el 1 siempre falla; 6+ tras sumar es éxito, o sea 5 con +1, etc.).
- Repeticiones (una de dado fallido por cada condición): Baluarte controlado por la Sombra; unidades de ejército de la Sombra; uno o más Nazgûl (en la región de los Portadores). Las repeticiones también llevan el +1.
- >=1 éxito: se roba loseta. Número = daño; Ojo = nº de éxitos (0 si se roba por entrar/salir de Baluarte de la Sombra o por carta); Descubrir: queda descubierta tras resolver el resto.
- Resolución (orden): 1) PL puede usar carta "sobre la mesa" que cancele/reduzca daño; 2) habilidad del Guía; si queda daño >=1, elegir entre sufrir una baja (eliminar un Compañero) o aceptar lucha; 3) el daño restante se resuelve con el Anillo: +Corrupción = daño. Nuevo Guía designado durante la resolución puede usar su habilidad al momento.
- Baja: eliminar al Guía o un Compañero al azar (la Sombra saca ficha boca abajo; Portadores excluidos). Si daño > Nivel del Compañero, el exceso va a Corrupción; si menor, igual se elimina (no se "hiere").
- Declarar Comunidad: si habilidades/eventos obligan a robar loseta y la Comunidad se declaró en Baluarte/Ciudad PL, se ignora su icono Descubrir. Si al descubrirla hay varias losetas (Baluarte de la Sombra, eventos), cada efecto se resuelve completo en orden: 1) la que descubrió, 2) las de eventos/habilidades, 3) la del Baluarte de la Sombra.

## Corrupción
- Se añade al usar el Anillo contra daño de búsqueda, por cartas; se reduce descansando en Ciudad/Baluarte PL, habilidades o cartas. 12 = Sombra gana al instante.

## Mordor
- Entrar: en Fase de Comunidad, si está en Minas Morgul o Morannon (se puede declarar antes en la misma fase para llegar allí): figura de Portadores a casilla 0 del Marcador de Mordor; la Ficha de Avance deja de avanzar pero sigue marcando Oculta/Descubierta; se crea nueva Reserva con losetas de Ojo robadas antes + restantes + Especiales en juego (no las retiradas).
- En Mordor: Compañeros no pueden separarse (se retiran del juego si un efecto los separaría). Mover la Comunidad (dado Personaje, estando Oculta): NO se tira búsqueda; se roba loseta automáticamente: efectos como búsqueda exitosa, salvo Ojo = nº de dados en la Casilla de Búsqueda (incl. dados PL usados ese turno); normalmente avanza 1 casilla; con icono Parada no avanza. Para avanzar debe estar Oculta (ocultar con dado Personaje).
- Si al final de la Resolución el PL no intentó mover ni ocultar la Comunidad en Mordor: +1 Corrupción automático.
- Recorrer las 5 casillas hasta la Grieta del Destino con <12 corrupción: gana el PL. (El Marcador de Mordor no es parte de Gorgoroth.)

## Victoria (4 formas; si varias a la vez, prevalece la de número más bajo)
1. Corrupción >=12: gana la Sombra (instantánea). 2. Anillo destruido (Portadores en la Grieta con <12): gana PL (instantánea).
3. Militar Sombra: controla asentamientos PL por >=10 PV. 4. Militar PL: controla asentamientos de la Sombra por >=4 PV. Se comprueban al final del turno (fase 6). Ciudad 1 PV, Baluarte 2 PV.

## Preparación (resumen)
- Portadores en Rivendel; Ficha de Avance y Corrupción en 0 (Oculta). Compañeros todos en la Comunidad, Gandalf el Gris Guía; aparte Aragorn(Heredero), Gandalf el Blanco, Gollum. 3 Anillos Élficos (lado Anillo). Servidores (Rey Brujo, Saruman, Boca de Sauron) aparte. Mazos: Estrategia y Personaje por bando, barajados. Losetas Normales en bolsa; especiales aparte. Sombra 7 dados, PL 4. Marcador político: ver data/political_start.md. Despliegue: data/regions.json (init).

## FAQ relevantes
- Ríos entre dos líneas blancas son fronteras normales (se cruzan). Parada cancela el avance en Mordor. Dado de loseta = 1 dado de combate. El dado PL va a la Casilla de Búsqueda tras el movimiento (no afecta esa búsqueda). Puede declararse para ir a Morannon/Minas Morgul y entrar en Mordor en la misma fase. Líderes/personajes no se eligen como bajas. Una carta de combate por bando y ronda. Élite resiste 2 impactos. Líderes/personajes no añaden dados pero dan repeticiones. 2-4 jugadores admitidos en el juego físico (aquí: 2).
