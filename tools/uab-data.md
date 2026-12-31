# Circuit UAB

Desde la raíz del proyecto, ejecuta `python3 tools/uab.py CARPETA` con NumPy, SciPy, pyproj y Shapely 2.1 o superior. La carpeta de entrada contiene estas cuatro descargas.

- [uabcat.zip](https://www.catastro.hacienda.gob.es/INSPIRE/Buildings/08/08266-CERDANYOLA%20DEL%20VALLES/A.ES.SDGC.BU.08266.zip) del conjunto Edificios de la Dirección General del Catastro, municipio de Cerdanyola del Vallès. Se procesan los volúmenes sobre rasante en ETRS89 / UTM 31N, se combinan plantas, se simplifican contornos y se adaptan al circuito. El ZIP original queda fuera del juego.
- [uab.osm](https://api.openstreetmap.org/api/0.6/map?bbox=2.094,41.493,2.122,41.510) de © colaboradores de OpenStreetMap, ODbL 1.0.
- [uab.asc](https://servicios.idee.es/wcs-inspire/mdt?SERVICE=WCS&VERSION=2.0.1&REQUEST=GetCoverage&COVERAGEID=Elevacion4258_2&FORMAT=application/asc&SUBSET=long%282.094,2.122%29&SUBSET=lat%2841.493,41.511%29) del MDT02 del IGN.
- [uabfar.asc](https://servicios.idee.es/wcs-inspire/mdt?SERVICE=WCS&VERSION=2.0.1&REQUEST=GetCoverage&COVERAGEID=Elevacion4258_25&FORMAT=application/asc&SUBSET=long%281.938,2.307%29&SUBSET=lat%2841.351,41.629%29) del MDT25 del IGN.

Las ortofotos WebP de data/uab son recortes de PNOA Máxima Actualidad del IGN/CNIG, CC BY 4.0 scne.es, suministrados por el [WMS del IGN](https://www.ign.es/wms-inspire/pnoa-ma?SERVICE=WMS&REQUEST=GetCapabilities). Se conservan al regenerar la geometría. Cada cuadrante mide 2656 × 3040 m a 1 m por píxel. El centro es 41.502 N, 2.108 E. El desplazamiento al marco local del juego es (-2208, -2336) m.

El eje se dibujó sobre una referencia del jugador y se ajustó a la cartografía. Se suavizaron rasante y curvas y se adaptaron anchos e intersecciones para una vuelta cerrada. La posición de los carteles, el mobiliario y los vehículos se ha recreado para el juego.

El archivo `tools/uab_junctions.py` define los arcos de carrera, los ramales cerrados y el perímetro continuo de las aceras. Las distancias de cada arco se refieren al dibujo previo a la corrección. La estimación de alturas se basa en el número de plantas. Los colores y huecos de ventanas se asignan por zonas. Para verificar las vallas y la proyección sobre la pista, ejecuta `node tools/test-uab.mjs`.

## Detalle del campus

Después de `tools/uab.py`, ejecuta `python3 tools/uab_detall.py CARPETA` con las mismas descargas (necesita también Pillow; tarda menos de un minuto). Genera o actualiza estos archivos de `data/uab`.

- `sols.webp` separa asfalto, losa y césped a partir de OpenStreetMap. El juego lo usa para dibujar el suelo y para el agarre fuera de la calzada.
- `trees.bin` coloca unos 40.000 árboles y arbustos donde la ortofoto muestra copas, y conserva las plantas de las rotondas.
- `world.json` recibe el color de cada cubierta, el tipo de fachada y qué tejados son inclinados.
- `near.bin` se corrige bajo la vía del tren. Si ya está corregido, no se vuelve a tocar.
- `detall.json` guarda vías, andenes, puentes, escaleras, vallas, pistas deportivas, plazas de aparcamiento, farolas y mobiliario.

Si vuelves a ejecutar `tools/uab.py`, ejecuta después `tools/uab_detall.py`. Los puentes y las columnas se construyen en `src/world/campusDetail.js`; la vía, los trenes y la boca del túnel, con las piezas de `src/world/tren.js`, que comparte con las carreteras de montaña; los coches aparcados en `src/world/campusCars.js` y las fachadas en `src/world/campusBuildings.js`.

La posición de vías, puentes, escaleras y pistas procede de OpenStreetMap. Un campo de fútbol y una piscina se han desplazado 18 y 12 m porque el circuito dibujado pasaba por encima. Son recreaciones la forma exacta de los puentes, el dibujo de las fachadas, los trenes, las matrículas y los modelos de coches aparcados.

## Gente y tráfico

Después de `tools/uab_detall.py`, ejecuta `python3 tools/uab_vida.py CARPETA` con las mismas descargas. Tarda un par de segundos y genera `data/uab/vida.json`, con los recorridos a pie, los sitios donde hay gente parada, las colas ante las salidas cerradas y los autobuses estacionados.

- `src/world/campusLife.js` coloca a la gente, los autobuses y las colas. Recorta una cola donde la calle tiene un escalón o demasiada pendiente.
- `src/world/campusPeople.js` contiene el modelo de persona, sus animaciones y la forma en que se aparta del coche. Nadie es un obstáculo ni puede ser atropellado.
- Los vehículos parados chocan con una caja orientada (`box` en `src/world/scenery.js`), también los aparcados.

Los caminos y las calles proceden de OpenStreetMap. Las personas y las colas son inventadas.

- `src/world/campusBus.js` modela el autobús L3 de Sarbus (Moventis) sobre una foto del usuario. La matrícula y el anuncio del lateral son inventados.

## Calles, recorridos y exploración libre

Después de `tools/uab_vida.py`, ejecuta `python3 tools/uab_carrers.py CARPETA`, una sola vez sobre datos recién generados. Tarda unos 20 s. Hace transitables 12 km de calles de OpenStreetMap: talla la rasante en el terreno, aparta árboles, farolas y aparcados, y escribe `data/uab/carrers.json` y `carrers.bin` con el firme, los cuatro recorridos, sus vallas y su público. `src/world/streets.js` los carga. `W.mode(k)` elige el recorrido y `W.way` es su eje. La rampa que cierra la Volta de Bellaterra es inventada: en la realidad esas dos calles no se tocan.

## Dos alturas y circuitos nuevos

Después de `tools/uab_carrers.py`, ejecuta estos dos en orden. Tardan unos 25 s entre los dos.

1. `python3 tools/uab_nivells.py CARPETA`, una sola vez sobre datos recién generados, escribe `data/uab/nivells.json`: los tableros y techos por los que se pasa por encima o por debajo (Plaça Cívica, puente de la Vila, rampa del Pere Calders) y los caminos que llegan a ellos. `src/world/nivells.js` da la altura del suelo según a qué nivel está quien pregunta: `terrain.floor`, `terrain.roof` y `terrain.ground(x, z, g, slot, y)`. `Road.project(x, z, o, from, y)` usa la altura para no confundir la calle de arriba con la de abajo.
2. `python3 tools/uab_circuits.py CARPETA` añade siete circuitos (del Túnel de la Cívica a La Integral) con sus vallas y su público. Se puede repetir.

La rampa del Pere Calders sube pegada a la calle, sin sitio para un talud: entre los metros 26 y 108 es un tablero (`kind: 'rampa'`) entre dos muros de contención, y el terreno queda por debajo. `terrain.levels.top(x, z)` da su cota.

Nada debe quedar dentro de la calzada. Los generadores lo evitan así:

- `uab_nivells.py` descarta el mobiliario cuya planta pisa un camino y acorta las escaleras que llegan hasta él.
- `uab_circuits.py` aparta el eje de los recorridos antiguos en las calles de Bellaterra donde una casa estrecha el firme, y saca de la calzada las vallas que hubieran quedado dentro.
- En el juego, `road.busy(x, z)` dice si un punto está sobre el firme de una calle lateral, para no plantar ahí señales ni paneles de curva, y `Vegetation.trim` recorta las copas que invaden las calles y los paseos.

`W.mode(k)` va entonces de 0 a 11 para los circuitos y 12 es exploración libre. En la consola, `camins()` de `tools/pruebas.js` recorre cada camino de dos niveles en los dos sentidos, y `estorbos({ modo: 7 })`, `copas({ modo: 7 })` y `carriles({ modo: 7 })` listan lo que invade la calzada de un recorrido.

## Tráfico en movimiento

`src/game/traffic.js` mueve los coches y los autobuses. En el campus van a 30-40 km/h por su carril, frenan en las curvas y ante lo que tengan delante, y se arriman si viene la patrulla. Al recibir un golpe pasan a ser un cuerpo suelto que resbala, se abolla y se queda con las luces de avería; vuelven a circular cuando el jugador está a más de 260 m. El autobús pone el intermitente cuando te acercas, sale al carril y para en la siguiente parada.

Los coches son los del juego, simplificados en `assets/cars/transit.bin` a 12.000 triángulos. Para rehacerlo: genera las carrocerías con `paso` 0,042, ejecuta `cuina()` de `tools/cuina.js` en un servidor que las sirva y acepte POST en `/save`, y reduce el resultado con `node tools/simplifica.mjs ENTRADA assets/cars/transit.bin`.

El reparto es aleatorio en cada salida (cuántos, cuáles, dónde, sentido y velocidad) y vale también para La Rabassada, con sus paradas reales. Hay hasta 14 coches y 4 autobuses; en recorridos largos se colocan en los 2,2 km de delante, y los que quedan atrás vuelven a salir más adelante, siempre a más de 420 m, fuera de la vista. Los coches se arriman cuando te acercas deprisa, adelantan a los autobuses parados si no viene nadie y, tras un golpe, siguen con las luces de avería si han quedado rectos.

`atasco({ modo: 0, seed: 1 })` simula cuatro minutos de tráfico solo y devuelve los que se quedan parados o se montan uno encima de otro. Pruebas en la consola con `tools/pruebas.js`: `vueltas('i20', { traf: true })` da una vuelta sin dibujar a cada recorrido y `choque('i20', 100, { dir: -1 })` mide un golpe contra el tráfico.

## Las patrullas de la SPM

`src/game/squad.js` reparte hasta tres patrullas en sitios aleatorios, distintos en cada salida, y las vuelve a colocar más adelante cuando las derribas, las despistas o las pasas de largo. Los puestos quedan en recta, lejos de glorietas y paradas, separados al menos 520 m y a más de 300 m de la meta. Persiguen dos a la vez como mucho. Cada una aparece de una de estas formas:

- `acera`: aparcada; arranca cuando la pasas.
- `salida`: aparcada; al verte llegar sale y se te pone delante.
- `control`: cruzada en tu carril con las luces puestas. El juego avisa antes.
- `ronda`: circulando a 40 km/h; cuando la alcanzas te corta el paso.

`src/game/patrol.js` es una patrulla. En la persecución elige maniobra: seguirte (`zaga`), tocarte por detrás (`topar`), emparejarse y embestirte de lado (`lado`), adelantarte (`pasar`), estorbar por delante (`tapar`) o apartarse (`ceder`). Solo ataca en recta y con tu coche estable, y su golpe te mueve como mucho 2,6 m/s. Un golpe lateral tuyo le quita resistencia y la descoloca un segundo; si en los cuatro siguientes choca contra algo, el derribo es tuyo. También se la derriba de una vez embistiendo el control a más de 60 km/h.

En exploración libre hay dos. Solo te persiguen si pasas cerca a más de 45 km/h, y siguen tu rastro por cualquier calle (`Trail`).

El coche es un Nissan Qashqai J11: `CARS['spm']` en `tools/coches.py`, `PATROL` en `src/cars/specs.js` y el vinilo en `src/cars/hatch.js`. Se genera con `python3 tools/bodies.py assets/cars spm`. El logotipo sigue la foto del usuario; los textos pequeños de la puerta no se leían y son inventados.

`node tools/test-spm.mjs` comprueba los golpes, los puestos y el rastro. En la consola, `manada('i30n', { seed: 3 })` de `tools/pruebas.js` corre un recorrido entero con todas las patrullas sin dibujar, `duelo('i30n', { lado: -1 })` mide un cierre de puerta y `caza('abarth', { dir: 1, push: 0.8 })` de `tools/pruebas.js` corre la persecución sin dibujar, y con `con: false` repite el tramo sin patrulla.

## Parc de l’Alba

En exploración libre, selecciona Campus UAB o Stradivarius HQ como salida. El puente sur cruza la AP-7 por encima de la calzada. La carrera del campus mantiene su trazado.

Para reconstruir la extensión desde la raíz con NumPy, SciPy y Shapely, conserva los originales de cada descarga en una carpeta fuera del repositorio.

- Guarda el [extracto de OpenStreetMap](https://api.openstreetmap.org/api/0.6/map?bbox=2.100,41.484,2.117,41.496) como `alba.osm`. Las vías y plantas provienen de © colaboradores de OpenStreetMap, ODbL. Revisa los identificadores en `tools/alba.py` si una vía se ha dividido.
- Guarda la [respuesta WCS del MDT02 del IGN](https://servicios.idee.es/wcs-inspire/mdt?SERVICE=WCS&VERSION=2.0.1&REQUEST=GetCoverage&COVERAGEID=Elevacion4258_2&FORMAT=application/asc&SUBSET=long%282.100,2.117%29&SUBSET=lat%2841.482,41.496%29) como `alba.asc`.
- Ejecuta `python3 tools/alba.py CARPETA`. Lee también `near.bin` y `terrain.bin` del campus y genera `data/uab/alba.json` y `data/uab/alba.bin`.

El relieve se suaviza y ajusta en los accesos del puente y las explanadas. Las alturas y acabados de los edificios, los enlaces cortos, el mobiliario y la vegetación son aproximaciones en `src/world/alba.js`.

Después ejecuta `python3 tools/alba_detall.py CARPETA` con Shapely 2.1 y Pillow. Conserva juntos `alba-detall.json`, `alba-firme.bin` y `alba-sols.webp`. El binario contiene cuatro pares de recuentos de vértices y triángulos, las cuatro mallas y un byte por vértice de asfalto con la distancia al borde.

Para regenerar los tres circuitos y los tres sprints del Parc, ejecuta `python3 tools/alba_routes.py` después de `tools/alba.py`. Los índices de vía corresponden al orden de `alba.json`. Un índice negativo invierte el sentido de la vía. El generador suaviza los giros, muestrea el eje cada dos metros y cierra las salidas laterales. El juego asigna la cota del puente al cargar la ruta. Los recorridos ocupan los puestos 23 a 28 del menú interno y quedan fuera del sorteo diario.

El Gran Circuit · UAB + Alba ocupa el índice 29, enlaza La Integral con el Parc y usa las dos calzadas del puente. Al regenerarlo se necesitan también los datos de carreras del campus en `carrers.json`. Conserva las cotas especiales desplazando sus índices tras insertar el recorrido sur.

## Parc de l'Alba: edificios y ambiente

- `src/world/albaEdificis.js` levanta los edificios (Stradivarius, SENER, Natura Bissé, centro de datos, sincrotrón, castillo, obras y grúas) sobre las huellas de `alba-detall.json`. Las formas y los rótulos se han modelado a partir de fotografías públicas; interiores y cubiertas son aproximados.
- `src/world/albaDetail.js` pone la señalización, el mobiliario, las paradas, los vallados, la maquinaria, la gente, los coches aparcados, la vía del tren y el tráfico de la AP-7 (este último solo decorativo). Las posiciones que no salen de OpenStreetMap son verosímiles, no medidas.
- `streets.albaRoutes` son los tres recorridos del tráfico (avenida, Creu Casas y calle este); vienen de `ways`.
- `tools/alba_detall.py` separa una orla de 0,7 m en el borde del firme para que la línea blanca no haga escalones.
- `tools/alba-pruebas.js` se importa en localhost con `?map=uab`: `libre()` busca obstáculos en los carriles, `tramos([...])` recorre los circuitos y `rueda(s)` busca atascos.

## Plaça Cívica, Vila y misiones

`python3 tools/uab_missions.py` se ejecuta el último, una sola vez, sobre los datos recién generados por los demás (no se puede repetir encima de su propio resultado). Necesita NumPy, SciPy, Shapely 2.1 y Pillow. Hace lo siguiente:

- Amplía la losa y excava el aparcamiento: una calzada a cada lado y las plazas en medio. Añade el segundo carril al firme, abre su boca en la glorieta (`junctions[5].open`, salida sin valla) y deja volada la esquina del edificio que la tapaba.
- Guarda en `nivells.json` las medidas de `civica` (marco, muros, carril y rasantes) y de `vila` (cotas y escalera). El terreno bajo los peldaños queda 16 cm hundido para que no asome; la física lo compensa en `terrain.js`.
- Aparta árboles, farolas, mobiliario y peatones de las zonas nuevas.

La distribución del aparcamiento sale de las páginas de la UAB sobre [cómo aparcar en la Plaça Cívica](https://www.uab.cat/web/means-of-transport/accessibility/how-to-park-in-the-placa-civica-1345796337471.html) y de las fotos del autor. El vuelo del edificio, los acabados, los rótulos y toda la quedada de Stradi son aproximados o inventados.

`tools/prueba-misiones.js` y `tools/prueba-historia.js` recorren los encargos de la historia con la física real desde localhost; de ahí salen los tiempos de las medallas. `node --test tools/test-misiones.mjs` comprueba los datos.

Biblioteca de Ciències Socials y cafetería: el mapa municipal las trae como un anillo alto con un patio. Aquí son un pabellón bajo de hormigón (`bib` en `nivells.json`, marco del porche de la avenida), como en la foto aérea, con dos cajas de vidrio y un paso cubierto en medio donde están las máquinas. Se llega en coche por dos rampas suaves que siguen los caminos existentes. Interpretado a partir de una foto de calle de 2017 y de la foto aérea: medidas interiores, número de máquinas, jardinera, caseta y tienda son aproximados.
