# Nicunihue Racing

**Jugar: https://gorkah.github.io/nicunihue-racing/**

Rally para navegador en la carretera de la Rabassada (BP-1417), de Barcelona a Sant Cugat. Son 11,3 km reconstruidos con datos reales. No necesita compilación.

## Circuit UAB

Selecciona Circuit UAB en Tramo o abre [el campus de Bellaterra](./?map=uab). Una vuelta de 4,6 km en sentido horario o antihorario, con tres parciales. Las vallas cierran las salidas ajenas al circuito en diez rotondas. La de Can Domènech se recorre dos veces.

El campus tiene además cuatro recorridos cerrados (Font del Carme, 1,9 km; Vila Universitària, 1,0 km; Volta de Bellaterra, 1,7 km; Gran Volta UAB, 4,5 km) y Exploración libre, sin crono ni vallas interiores. En los dos mapas circulan coches y autobuses que cambian en cada salida; se quitan con Tráfico en el menú, y las marcas con y sin tráfico se guardan aparte.

El cambio entre mapas recarga la página para liberar los recursos de la escena anterior. [Datos y elaboración](tools/uab-data.md).

## Jugar en local

    python3 -m http.server 8224

Abre http://localhost:8224/ con Chrome, Edge o Safari (WebGL 2). Para GitHub Pages, publica la raíz de la rama.

| Mando | Acción |
| --- | --- |
| Flechas o WASD | conducir |
| Espacio | freno de mano |
| Q / E | bajar y subir marcha |
| C | cámara: persecución, interior, capó y lejana |
| F | modo especial: Demonio de Tasmania (La Cápsula), loro (1 of 1), bufada (Audi A3) o launch control (Battle Bus) |
| B | mirar atrás |
| R | recolocar en la carretera (+5 s) |
| P o Esc | pausa |

También funciona con mando (gatillos, palanca izquierda) y con pantalla táctil.

## Estructura

- `src/phys`: física a 600 Hz. Suspensión, neumáticos, motor con turbo, diferencial, ABS y carrocería deformable (`lattice.js`).
- `src/world`: carretera, terreno, vegetación y edificios a partir de `data/`.
- `src/cars`: especificaciones (`specs.js`), carrocerías e interiores.
- `src/audio`: reproductor de ciclos de motor, petardeos y efectos grabados (`synth.js`) y mezcla interior/exterior (`audio.js`). Los bancos de `assets/audio` salen de grabaciones reales con `tools/motor.py` (motores) y `tools/efectos.py` (derrapes, grava, rodadura, chapa, cristal, muelle y motor eléctrico); `node tools/oye.mjs abarth salida.wav` genera una prueba.
- `src/fx`: postproceso (`post.js`: GTAO, sombras de contacto, reflejos en mojado, rayos de sol, bruma, resplandor, ACES) y reflejos en vivo de la carrocería (`reflect.js`).
- `src/game`: entrada, notas del copiloto, marcador, partículas.
- `tools`: generación de datos y pruebas. `node tools/flat.mjs` mide aceleración y frenada; `node tools/crash.mjs`, los choques; `node tools/salida.mjs`, el caballito de la Battle Bus. `tools/pruebas.js` avanza el juego desde la consola sin depender de la animación. `python tools/bodies.py assets/cars focus` genera una carrocería a partir de `tools/coches.py` (perfiles, zonas y líneas trazadas sobre fotos) y `tools/camaras.json` (cámaras de esas fotos); `tools/visor.html?car=focus&v=g0,g3` la muestra.

## Personalidad de los coches

Hay diez coches. El León FR (1.8 TSI, 180 CV) es «La Cápsula» y el Golf GTI Mk6 (2.0 TSI, 210 CV, zaga del R20 con doble escape central) es el «1 of 1». Los dos se midieron en fotos de los coches reales; las matrículas son inventadas.

- **León FR «La Cápsula»**: lleva un escape de 21 cm de boca que echa llamaradas al levantar el pie y al cambiar, y suena mucho más fuerte que los demás (`fire` y `sound.loud` en `specs.js`, `blaze` en `main.js`). En el garaje, «Dar gas» gira la cámara para ver el fuego.
- **Modo Demonio de Tasmania** (La Cápsula): grita «¡Pólvora!», levanta un remolino y entra el hard techno. El coche pasa a 0-100 en unos 2,4 s y 300 km/h, con mucho más agarre, freno y dirección, y el escape se queda encendido como un soplete. Tiempos aparte.
- **Modo loro** (1 of 1): un guacamayo de energía abraza el coche y lanza por los aires a coches, autobuses y patrullas de la SPM antes de que lo toquen (`src/game/loro.js`). No protege de muros ni árboles. Tiempos aparte.
- **Giulietta**: entre 400 m y 1 km después de salir salta el aviso de avería de motor en pantalla y en el cuadro. Es solo el aviso: el coche corre igual. «Reparar» en la pausa lo apaga hasta la siguiente vez.
- **Audi A3 2.0 TDI de 2004**: con F, o desde el garaje, entra en modo bufada: humo negro, silbido de turbo y muchísimo empuje. Sus tiempos se guardan aparte.
- **Battle Bus** (Renault Espace de 2010): con el launch control puesto, mantén el gas durante la cuenta atrás y sale haciendo un caballito. En carrera, para, pisa freno y gas a la vez y suelta el freno. Su V6 biturbo de 420 CV es inventado. Los tiempos con launch control se guardan aparte.
- **Tesla Model 3**: eléctrico, una marcha, par inmediato y retención al levantar el pie.
- **i30 N**: va soltando billetes. **Abarth**: va soltando muelles.
- **Focus ST**: sale con el lado izquierdo abollado; «Reparar» lo deja igual de abollado.
- **SPM** (UAB): las patrullas del campus aparecen en sitios distintos cada vez: aparcadas, de ronda o en un control. Te persiguen, se te ponen al lado y te cortan el paso. Ciérrales la puerta contra una farola o embístelas para derribarlas.

## Qué es real y qué es aproximado

El «¡Pólvora!» es una nota de voz real, recortada y limpiada con `tools/grito.py`. El hard techno y el graznido están sintetizados en `src/audio/juerga.js`: no hay canciones de nadie. La abolladura y el daño mecánico están rebajados a propósito, más o menos a la mitad de lo que saldría.

El trazado, el relieve, la posición de los árboles y los edificios, los quitamiedos y las señales salen de datos del IGN y OpenStreetMap. Las fachadas, el peralte fino y las especies vegetales son aproximados. Las prestaciones se han ajustado a cifras de catálogo, no a telemetría.

Fuentes y licencias en [credits.html](credits.html).
