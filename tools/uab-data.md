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

Si vuelves a ejecutar `tools/uab.py`, ejecuta después `tools/uab_detall.py`. Los trenes, los puentes y las columnas se construyen en `src/world/campusDetail.js`, los coches aparcados en `src/world/campusCars.js` y las fachadas en `src/world/campusBuildings.js`.

La posición de vías, puentes, escaleras y pistas procede de OpenStreetMap. Un campo de fútbol y una piscina se han desplazado 18 y 12 m porque el circuito dibujado pasaba por encima. Son recreaciones la forma exacta de los puentes, el dibujo de las fachadas, los trenes, las matrículas y los modelos de coches aparcados.

## Gente y tráfico

Después de `tools/uab_detall.py`, ejecuta `python3 tools/uab_vida.py CARPETA` con las mismas descargas. Tarda un par de segundos y genera `data/uab/vida.json`, con los recorridos a pie, los sitios donde hay gente parada, las colas ante las salidas cerradas y los autobuses estacionados.

- `src/world/campusLife.js` coloca a la gente, los autobuses y las colas. Recorta una cola donde la calle tiene un escalón o demasiada pendiente.
- `src/world/campusPeople.js` contiene el modelo de persona, sus animaciones y la forma en que se aparta del coche. Nadie es un obstáculo ni puede ser atropellado.
- Los vehículos parados chocan con un contorno cerrado (`box` en `src/world/scenery.js`), también los aparcados.

Los caminos y las calles proceden de OpenStreetMap. Las personas y las colas son inventadas.

- `src/world/campusBus.js` modela el autobús L3 de Sarbus (Moventis) sobre una foto del usuario. La matrícula y el anuncio del lateral son inventados.

## La patrulla de la SPM

`src/game/patrol.js` aparca el coche de seguridad en el metro 1.140, delante del Eureka, en los dos sentidos. Cuando lo pasas, te persigue. En las curvas y en las frenadas va a rebufo; solo intenta el toque en recta y con tu coche estable. Al primer contacto su coche se rompe (morro hundido, una rueda fuera, humo) y el tuyo recibe como mucho 0,75 m/s, sin abolladuras. Si se estrella sola o pasan 50 s, se acaba.

El coche es un Nissan Qashqai J11: `CARS['spm']` en `tools/coches.py`, `PATROL` en `src/cars/specs.js` y el vinilo en `src/cars/hatch.js`. Se genera con `python3 tools/bodies.py assets/cars spm`. El logotipo sigue la foto del usuario; los textos pequeños de la puerta no se leían y son inventados.

Para probarlo desde la consola, `caza('abarth', { dir: 1, push: 0.8 })` de `tools/pruebas.js` corre la persecución sin dibujar, y con `con: false` repite el tramo sin patrulla.
