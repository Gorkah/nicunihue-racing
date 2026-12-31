# Nicunihue Racing

**Jugar: https://gorkah.github.io/nicunihue-racing/**

Rally para navegador por las carreteras de Collserola y el campus de la UAB, reconstruidos con datos reales. No necesita compilación.

## Mapas y tramos

| Mapa | Tramos |
| --- | --- |
| La Rabassada (BP-1417) | la subida entera de Barcelona a Sant Cugat (11,3 km) y tres tramos |
| [Carretera d’Horta](./?map=horta) (BV-1415) | Horta a Cerdanyola (5,5 km) y Valldaura a Cerdanyola (4,4 km) |
| [Tibidabo i Vallvidrera](./?map=tibidabo) (BV-1418) | del cruce de la Rabassada a les Planes pasando por el templo y el pueblo de Vallvidrera (8,0 km) y tres tramos |
| [Campus de la UAB](./?map=uab) | doce circuitos de 1,0 a 5,3 km y Exploración libre |

Todos se corren en los dos sentidos. El garaje enseña el dibujo del circuito, los kilómetros, las curvas y el desnivel.

## Modos

| Modo | Qué hay que hacer |
| --- | --- |
| Historia | todas las misiones del juego en 30 capítulos y cuatro actos: reunir al grupo en Stradi, encontrar el Moll d’Or, correr por él y organizar tu propia quedada. Cada capítulo se abre al superar el anterior y se puede repetir para mejorar la medalla |
| Carrera | sales el último de cuatro y ganas si llegas primero. Tres rivales del grupo, cada uno con su coche y con tu mismo ritmo, y tres niveles, sin tráfico. **Poderes** y **SPM** se ponen o se quitan en el menú; con los dos en «No» es una carrera limpia |
| Contrarreloj | bajar tu mejor tiempo, con o sin tráfico |
| Explorar | conducir sin meta por el campus y el Parc de l’Alba |
| Con amigos | [sala con enlace](tools/multijugador.md), hasta diez pilotos |
| Reto del día | tres salidas al día, solo con invitación |

En el campus, las vallas cierran las salidas ajenas a cada circuito. Se puede pasar por debajo de la Plaça Cívica y por encima, cruzar el puente de la Vila y subir la rampa del Pere Calders. Exploración libre no tiene crono ni vallas interiores.

## Luz

Día, Atardecer o Noche, en el menú y en las salas con amigos. De noche alumbran los faros de todos los coches, las farolas, las ventanas, los rotativos de la SPM y las llamas del escape. Las luces se suman en un pase aparte (`src/fx/noche.js`) con las 26 más cercanas, así que cuesta casi lo mismo que de día; solo los faros propios proyectan sombra. Derribar una farola la apaga.

## Radio

Seis emisoras inventadas (Stradi FM, Ràdio Cívica, Vila Nit, Biblio Lofi, Demonio FM y Rabassada Rock) y «Tu música», con archivos del propio aparato que se guardan en el navegador y no se envían a ningún sitio. Un toque en la M pasa a la siguiente; manteniéndola se abre la rueda y se elige con el ratón, su rueda o los números. La N cambia de canción. Con mando, cruceta izquierda y derecha; en el móvil, el botón Radio. Las emisoras siguen emitiendo aunque no se escuchen: al volver, la canción va por donde le toca.

El dial está en `src/audio/dial.js`; el sintonizador, en `src/audio/radio.js`; la rueda, en `src/game/rueda.js`. La música es de Kevin MacLeod (incompetech.com), CC BY 4.0, salvo tres piezas propias de `tools/emisoras.js` y `src/audio/juerga.js`. `node tools/radio.mjs` prepara los archivos de `assets/radio` y la lista completa está en `credits.html`.

## Historia y misiones

La historia está en `src/game/historia.js`: actos, capítulos, diálogos, pistas y medallas. Un capítulo es un duelo en un circuito o un encargo por el campus, por el camino que se quiera. Hay estos encargos:

- llegar a un sitio y dejar el coche parado dentro del círculo (`misiones.js`, con la ruta y los sitios);
- recoger muelles, hablar con gente en varias paradas, pasar por puntos a más de una velocidad, llevar una carga que admite pocos golpes o llegar con la batería justa (`encargo.js`);
- recoger a Tom y llevarlo sin golpes (`recoge.js`), y seguir a Pico o a Vendrell sin que te vean (`segueix.js`);
- avisar a varias personas en el orden que se quiera, hacer fotos del coche mirando hacia una flecha, sumar puntos derrapando, cruzar el campus sin hacer ruido o entretener a la SPM un minuto antes de llegar (`encargo.js`);
- escoltar al Battle Bus sin separarse de él y ganar a Lasus por el camino que se prefiera (`segueix.js`, con `modo`).

La medalla de cada capítulo se guarda en el navegador. Recolocarse suma 5 s y reparar, 20 s. Algunos capítulos sacan patrullas de la SPM o se juegan con un coche concreto; al salir vuelve el tuyo.

En dos capítulos Pico propone el plan en una escena de unos diez segundos (`src/game/cine.js` y `guion.js`; se salta con Intro o con el botón, y no sale al repetir). La figura, su casco y su moto se esculpen con `python tools/pico.py`, que escribe `assets/pico.bin`; la ropa y los tatuajes se dibujan en `src/game/pico.js`.

En «On va en Pico?», Pico coge su Focus en plena quedada, se va sin decir nada y hay que seguirlo hasta descubrir a dónde va (unas veces al bar de la Vila y otras a las máquinas). A menos de 14 m acaba viéndote y a más de 170 se escapa. Puntúa el tanto por ciento del camino que pasas entre 14 y 85 m: oro desde el 90 %, plata desde el 75 % y bronce desde el 55 %. El Focus va guiado por la ruta, frena en las curvas, respeta y adelanta al tráfico y se para una vez por sorpresa. Está en `src/game/segueix.js` y la escena de entrada en `src/game/huida.js`; Polikeo se esculpe con `python tools/polikeo.py`, que escribe `assets/polikeo.bin`, y sus frases en catalán son los `assets/audio/poli-*.mp3`. `tools/prueba-segueix.js` lo sigue solo, para probar.

Los 13 personajes hablan con voz: es sintética, hecha a partir de notas de voz suyas y con el permiso de cada uno (`src/game/veus.js`, ficheros `assets/audio/veu-*.mp3`). Solo dicen frases del guion. Nadie recibe voz sin dar antes su sí y `tools/test-veus.mjs` lleva la lista; si alguien lo retira, se le quita de ahí y se borran sus ficheros.

En contrarreloj y explorando circulan coches y autobuses que cambian en cada salida; se quitan con Tráfico en el menú, y las marcas con y sin tráfico se guardan aparte. En los tramos de montaña hay público en las curvas cerradas, en la salida y en la meta. En Tibidabo i Vallvidrera pasa además el tren de los FGC, con parada en Baixador de Vallvidrera y en les Planes.

El cambio entre mapas recarga la página para liberar los recursos de la escena anterior. Datos y elaboración: [campus de la UAB](tools/uab-data.md) y [carreteras de Collserola](tools/collserola-data.md).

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

También funciona con mando (gatillos, palanca izquierda).

### En el móvil

Apoya el pulgar en cualquier punto de la mitad izquierda y deslízalo para girar. En Ajustes, desde el garaje o la pausa, se elige cuánto haces tú:

| Mandos | Qué haces |
| --- | --- |
| Fácil: solo girar | girar; el coche acelera, frena antes de las curvas y no embiste al de delante. Es lo que sale puesto |
| Gas automático | girar y frenar |
| Gas y freno | todo |

Con cualquiera de los tres, el volante acompaña la curva y empuja un poco hacia dentro si vas a salirte; con Ayudas en «Solo ABS», no. «Volante» cambia deslizar por dos flechas. Freno mantenido da marcha atrás, y se puede frenar y girar a la vez. Con cambio manual aparecen − y +.

En iPhone, abierto desde el icono se ve a pantalla completa (`app.webmanifest`). En Safari: «···» → Compartir → Ver más → Añadir a pantalla de inicio. El icono guarda sus datos aparte, así que el enlace del reto hay que pegarlo una vez ahí. En Android la pantalla completa se pone sola al salir.

## Reto del día

Tramo, coche, sentido y asfalto iguales para todos, tres salidas y una clasificación que cambia a medianoche de Madrid. Se entra con un enlace personal que queda guardado en el navegador; si se abre desde otro sitio, se puede pegar. Recolocarse o salirse del recorrido anula la vuelta, y el juego dice por qué. Si se corta la conexión al llegar a meta, el tiempo se guarda y se envía al volver.

El cliente es `src/game/daily.js`. El servidor (`supabase/`, fuera de la web publicada) sortea el reto y comprueba los tiempos: doce controles, distancia, reloj y tres salidas.

## Estructura

- `src/phys`: física a 600 Hz. Suspensión, neumáticos, motor con turbo, diferencial, ABS y carrocería deformable (`lattice.js`).
- `src/world`: carretera, terreno, vegetación y edificios a partir de `data/`.
- `src/cars`: especificaciones (`specs.js`), carrocerías e interiores.
- `src/audio`: reproductor de ciclos de motor, petardeos y efectos grabados (`synth.js`) y mezcla interior/exterior (`audio.js`). Los bancos de `assets/audio` salen de grabaciones reales con `tools/motor.py` (motores) y `tools/efectos.py` (derrapes, grava, rodadura, chapa, cristal, muelle y motor eléctrico); `node tools/oye.mjs abarth salida.wav` genera una prueba.
- `src/fx`: postproceso (`post.js`: GTAO, sombras de contacto, reflejos en mojado, rayos de sol, bruma, resplandor, ACES) y reflejos en vivo de la carrocería (`reflect.js`).
- `src/game`: entrada, notas del copiloto, marcador, garaje (`menu.js`), carrera contra rivales (`carrera.js`, `rivals.js`), clasificación (`puestos.js`), tráfico (`traffic.js`), partículas.
- `tools`: generación de datos y pruebas. `node tools/flat.mjs` mide aceleración y frenada; `node tools/crash.mjs`, los choques; `node tools/salida.mjs`, el caballito de la Battle Bus. `tools/pruebas.js` avanza el juego desde la consola sin depender de la animación: `partida(19, 1)` juega un tramo entero sin dibujarlo, `vueltas()` y `tramo()` recorren los circuitos de la UAB y las carreteras de montaña, `atasco()` vigila que el tráfico no se bloquee, y `estorbos()`, `copas()`, `carriles()` y `laterales()` buscan objetos, ramas y muros metidos en la calzada o en las calles que salen de ella. `garaje()` busca lo que tape el coche en el garaje. `node tools/golfito.mjs` mide el arranque del Golfito. `node --test tools/test-uab.mjs tools/test-spm.mjs tools/test-brakes.mjs tools/test-touch.mjs tools/test-daily.mjs` comprueba el mapa del campus, las patrullas, los frenos, los mandos táctiles y el reto. `python tools/bodies.py assets/cars focus` genera una carrocería a partir de `tools/coches.py` (perfiles, zonas y líneas trazadas sobre fotos) y `tools/camaras.json` (cámaras de esas fotos); `tools/visor.html?car=focus&v=g0,g3` la muestra.
- Menú: `data/tramos.json` guarda el dibujo, las curvas y el desnivel de cada circuito. Al añadir o cambiar uno, se saca con `tools/siluetas.js`; `node tools/ficha.mjs` mide el 0 a 100 y la punta de los coches, y `node tools/test-menu.mjs` avisa si falta algo.
- Móvil: `tools/dedo.js` juega un tramo con un dedo simulado y `tools/torpe.js` hace de persona que reacciona tarde. `tools/telefono.html` es el juego con un cartel que enseña lo que llega de los dedos, para un teléfono sin consola.
- Reto: `tools/reto-local.mjs` levanta en casa el servidor de verdad sobre una base de usar y tirar, y `tools/reto.html` es el juego hablando con él. `tools/test-reto-sql.mjs` prueba las reglas. Los dos necesitan [PGlite](https://pglite.dev) y la carpeta `supabase/`; ninguno toca el servidor publicado.

## Personalidad de los coches

Hay once coches. El León FR (1.8 TSI, 180 CV) es «La Cápsula» y el Golf GTI Mk6 (2.0 TSI, 210 CV, zaga del R20 con doble escape central) es el «1 of 1». Los dos se midieron en fotos de los coches reales; las matrículas son inventadas.

- **León FR «La Cápsula»**: lleva un escape de 21 cm de boca que echa llamaradas al levantar el pie y al cambiar, y suena mucho más fuerte que los demás (`fire` y `sound.loud` en `specs.js`, `blaze` en `main.js`). En el garaje, «Dar gas» gira la cámara para ver el fuego.
- **Modo Demonio de Tasmania** (La Cápsula): grita «¡Pólvora!», levanta un remolino y entra el hard techno. El coche pasa a 0-100 en unos 2,4 s y 300 km/h, con mucho más agarre, freno y dirección, y el escape se queda encendido como un soplete. Tiempos aparte.
- **Modo loro** (1 of 1): un guacamayo de energía abraza el coche y lanza por los aires a coches, autobuses y patrullas de la SPM antes de que lo toquen (`src/game/loro.js`). No protege de muros ni árboles. Tiempos aparte.
- **Golf GT «Golfito»**: un Golf Mk5 GT negro de 140 CV. Sale disparado, 0-70 en menos de un segundo, y después tarda unos 4,8 segundos en pasar de 70 a 100 km/h en llano (`kick` en `specs.js`). Lleva siempre encendida una llama pequeña en el escape (`pilot`).
- **Giulietta**: entre 400 m y 1 km después de salir salta el aviso de avería de motor en pantalla y en el cuadro. Es solo el aviso: el coche corre igual. «Reparar» en la pausa lo apaga hasta la siguiente vez.
- **Audi A3 2.0 TDI de 2004**: con F, o desde el garaje, entra en modo bufada: humo negro, silbido de turbo y muchísimo empuje. Sus tiempos se guardan aparte.
- **Battle Bus** (Renault Espace de 2010): con el launch control puesto, mantén el gas durante la cuenta atrás y sale haciendo un caballito. En carrera, para, pisa freno y gas a la vez y suelta el freno. Su V6 biturbo de 420 CV es inventado. Los tiempos con launch control se guardan aparte.
- **Tesla Model 3**: eléctrico, una marcha, par inmediato y retención al levantar el pie.
- **i30 N**: va soltando billetes. **Abarth**: va soltando muelles.
- **Focus ST**: sale con el lado izquierdo abollado; «Reparar» lo deja igual de abollado.
- **Superpoderes en carrera y con amigos** (`src/game/poderes.js`): cada coche tiene uno, con una barra que se carga en 18 segundos (antes si vas atrás) y que también usan los rivales y tus amigos. Los muelles del Abarth hacen trompear a quien los pisa, los billetes del i30 N frenan, el escudo del 1 of 1 aparta y los demás corren más. En el reto del día no hay.
- **SPM en carrera y con amigos** (UAB): cada patrulla elige a uno de los que corren, y el derribo se apunta a quien la embiste.
- **SPM** (UAB): las patrullas del campus aparecen en sitios distintos cada vez: aparcadas, de ronda o en un control. Te persiguen, se te ponen al lado y te cortan el paso. Ciérrales la puerta contra una farola o embístelas para derribarlas.

## Qué es real y qué es aproximado

El «¡Pólvora!» es una nota de voz real, recortada y limpiada con `tools/grito.py`. El hard techno y el graznido están sintetizados en `src/audio/juerga.js`: no hay canciones de nadie. La abolladura y el daño mecánico están rebajados a propósito, más o menos a la mitad de lo que saldría.

El trazado, el relieve, la posición de los árboles y los edificios, los quitamiedos y las señales salen de datos del IGN y OpenStreetMap. Las fachadas, el peralte fino y las especies vegetales son aproximados. El templo, la torre de las aguas, las atracciones y la torre de Collserola están modelados a mano, simplificados. Los muros de jardín y los setos de las calles de Vallvidrera son inventados, igual que el público. Los trenes no siguen un horario, y las estaciones, los puentes y los paneles de la C-16 son aproximados. Las prestaciones se han ajustado a cifras de catálogo, no a telemetría.

Fuentes y licencias en [credits.html](credits.html).
