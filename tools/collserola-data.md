# Carreteras de Collserola

La Rabassada (`data/`), la carretera de Horta (`data/horta`) y Tibidabo i Vallvidrera (`data/tibidabo`) comparten el origen de coordenadas (41,42 N, 2,14 E), la extensión, la ortofoto (`orto_*.webp`) y el horizonte (`far.bin`). Cada carretera añade solo su calzada, su terreno, sus árboles y sus objetos: unos 3 MB.

## Datos de partida

Hacen falta NumPy, SciPy, Pillow y tifffile. `GEO` es una carpeta de trabajo fuera del juego.

1. `python3 tools/fetch.py GEO/raw` descarga relieve, alturas LiDAR y ortofoto del IGN/CNIG (CC BY 4.0 scne.es).
2. `python3 tools/rasters.py GEO/raw GEO/r.npz` los une y los pasa a la rejilla local de 2 m.
3. `GEO/osm.pkl` guarda OpenStreetMap (© colaboradores, ODbL 1.0) como dos diccionarios de Python: nodos `{id: (lat, lon, etiquetas)}` y vías `{id: ([nodos], etiquetas)}`. Salen de los `.osm` de la API oficial para el mismo rectángulo.
4. `GEO/orto.npy` es la ortofoto unida, a medio metro por píxel (12160 × 10624 × 3, `uint8`).

## De los datos al juego

La Rabassada: `road.py GEO GUIA.json` y `build.py GEO data`. Los ficheros actuales salen de ahí salvo tres cosas: `trees.bin`, los objetos y los avisos de cruce siguen siendo los de la primera generación, y en `world.json` se quitaron a mano los túneles que figuraban como calles. Con el mismo eje, el relieve (`near.bin`, `terrain.bin`) y los arcenes (columnas 8 a 13 de `road.bin`) se reproducen exactos. Si se regenera entera cambian también los árboles, así que hay que volver a revisarla de punta a punta.

Las otras dos, por ejemplo Horta:

    python3 tools/ruta.py GEO horta
    python3 tools/road.py GEO GEO/ruta_horta.json
    python3 tools/build.py GEO data/horta horta

- `ruta.py` encadena las vías reales que forman la carretera. Para cada una hay una ficha en `RUTES` con los puntos de paso, la anchura medida sobre la ortofoto, los tramos con casas y las horquillas que en OpenStreetMap hacen un pico y necesitan un arco de radio fijo.
- `road.py` saca eje, anchura, cota y peralte. En estas dos carreteras el relieve disponible (2 m) no deja medir el peralte: se calcula a partir del radio de cada curva con la relación que se midió en la Rabassada.
- `build.py` talla el terreno y coloca árboles, edificios, muros, quitamiedos y señales. Las calles laterales llevan una rasante suave, con un 20 % de pendiente como mucho y a la misma cota que la carretera en el cruce. Donde se cruzan dos calles laterales también se iguala la cota.
- `via.py` añade lo que acompaña a la carretera sin ser calle: las vías y los andenes de los FGC, los puentes que pasan por encima, la C-16 y las bocas de túnel. Vacía el relieve dentro de cada boca, lo afina a 2 m a lo largo de la autopista y cierra con una valla el paso entre la calzada y la vía. Un túnel de OpenStreetMap no se dibuja nunca en superficie: solo se ve su boca.

Para añadir otra carretera dentro de esa extensión: una ficha en `RUTES`, los tres pasos de arriba, una entrada en `MAPS` y sus tramos al final de `STAGES`, en `src/main.js`. Los números de tramo no se cambian nunca: las marcas guardadas y el reto diario dependen de ellos.

## En el juego

- `src/world/tibidabo.js` modela la cima: templo, torre de las aguas, noria, montaña rusa, carrusel y torre de Collserola. Las plantas vienen de OpenStreetMap y las alturas, del LiDAR.
- `src/world/tren.js` dibuja la vía, los andenes, los trenes, los puentes, la C-16 con sus pórticos y las bocas de túnel. El campus de la UAB usa las mismas piezas. Los trenes paran en Baixador de Vallvidrera y en les Planes, sin horario real.
- `src/world/public.js` coloca al público y a los comisarios detrás de una cinta en las curvas más cerradas, la salida y la meta. Busca sitios llanos, fuera de la calzada y con vista a la curva.
- `src/world/celdas.js` reparte la geometría fija en celdas de 320 m para que la cámara, las sombras y los reflejos solo procesen lo próximo.
- `shave()`, en `src/world/terrain.js`, baja al cargar los vértices del relieve que asomarían en pico por delante de un muro o un corte de roca: la malla mide 2 m y ahí el terreno sube en menos. Solo cambia el dibujo; la física usa el relieve original.
- `under()`, en `terrain.js`, y `tuck()`, en `scenery.js`, hacen lo mismo con el asfalto de las calles laterales: ni la tierra ni el arcén de la carretera asoman a través. `banked()` cierra con un talud el borde que queda en el aire en una ladera.
- Las señales (`signMat()`, en `util.js`) enseñan chapa gris por detrás; las de parada de autobús se leen por los dos lados.
- `src/world/laterales.js` sabe qué puntos caen en el firme de las calles y pistas que salen de la carretera. Con eso, farolas y troncos se corren al borde, las señales se deslizan hasta salir de la bocacalle, las vallas se abren, no crece hierba en el asfalto y las ruedas tienen ahí el agarre que toca.
- `src/world/vegetation.js` aparta de la calzada, hasta 2,8 m, los árboles cuya copa entraría en el carril a la altura del coche, y recorta los que no caben. No los mueve si el sitio nuevo cae en un camino o detrás de la fachada de una casa. Un pino alto puede cubrir el carril por encima, salvo si nace por debajo de la calzada.
- Donde una carretera pasa cerca de sí misma (las horquillas del Tibidabo), atajar por el monte devuelve el coche al punto por el que se salió, con cinco segundos de penalización.

## Pruebas

Con el juego abierto en `http://localhost:8224/?dbg&map=tibidabo`, en la consola:

    const P = await import('/tools/pruebas.js')
    await P.partida(19, 1)                 // la partida entera, de la cuenta atrás a la meta, sin dibujar
    await P.tramo('i20', { traf: true })   // la carretera entera en los dos sentidos, con tráfico
    P.atasco({ dir: -1, seed: 3 })         // cuatro minutos de tráfico solo
    P.estorbos()                           // geometría fija dentro de la calzada: cables, letreros, esquinas de muro
    P.copas()                              // ramas dentro del carril a la altura del coche
    P.carriles()                           // muros y postes que atravesaría un coche o un autobús del tráfico
    P.laterales()                          // farolas, muros y troncos sobre el firme de las calles laterales

Las cuatro últimas deben salir vacías, o casi, después de tocar un mapa (en Tibidabo queda una farola que roza el autobús, en s 4300; en la Rabassada, dos esquinas de muro que entran un metro en una calle lateral); en `estorbos()`, las líneas con «(inst.)» son hierba cercana a la cámara y no cuentan. `partida` devuelve en `rescates` los metros donde el piloto automático se ha quedado clavado y ha usado la tecla de volver a la pista: si son siempre los mismos, hay algo en medio; si cambian, se ha pasado de frenada.
