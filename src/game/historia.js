// La historia: todas las misiones del juego, en cuatro actos. Cada capítulo es un encargo por el campus o un duelo, y se abre al superar el anterior.
// El hilo: el Moll d'Or es el primer muelle que perdió el Abarth de Gorka, bañado en oro. Quien lo guarda convoca la siguiente quedada, y desaparece.
import { FRASES } from './guion.js'
export const LIBRE = 9
const ir = (id, de, a, m, mas) => ({ id: 'h.' + id, t: '', d: '', de: [de], a, m, ...mas })
// aquí no cuenta el crono: `m` es el tanto por ciento del camino que puedes pasarte fuera de la distancia buena
const SEGUEIX = { id: 'h.pico', t: '', d: '', sigue: 'pico', icono: 'ull', de: ['stradi'], a: 'maquina', m: [10, 25, 45] }
// m: misión sobre el campus abierto · duelo: rivales, en el orden de la parrilla · pasa: último puesto que vale
// charla: lo que se dicen antes de salir · escena: la de Pico con su moto (cine.js) · medio: a mitad de camino · fin: al superarlo · mal: si no lo superas
// pista: lo que se sabe después · sin/coche: coche que no puedes o que tienes que llevar · vigila: segundos entre patrullas que salen a por ti
// Encargos (encargo.js): libre: las paradas en el orden que quieras · foto: hay que quedar mirando hacia la flecha · fum: puntos derrapando · soroll: que no te oigan · cebo: segundos con la SPM detrás
// Con otro coche en la calle (segueix.js): sigue: de quién es · modo: comboi (ir con él) o cursa (llegar antes)
// Encargos (encargo.js): pasos: paradas en orden · toca: basta con pasar por encima · kmh: hay que pasar así de rápido · aguante: golpes que admite la carga · bateria: carga con la que sales · di: quién habla en cada parada · con: quién espera allí
export const ACTOS = [
  { t: 'La convocatoria', d: 'Polikeo ha convocado quedada en Stradi y los quiere a todos. A ti te toca ir a buscarlos.' },
  { t: 'El Moll d’Or', d: 'El Moll d’Or es el primer muelle que perdió el Abarth de Gorka, bañado en oro. Quien lo guarda convoca la siguiente quedada. Y ha desaparecido.' },
  { t: 'La nit del Moll d’Or', d: 'El muelle ha aparecido donde nadie miraba. Falta poner en marcha el Battle Bus y correr por el trofeo.' },
  { t: 'Et toca convocar', d: 'El Moll d’Or es tuyo, así que la próxima quedada la convocas tú. Y la SPM también se ha enterado.' }
]
export const CAPITULOS = [
  { id: 'convocatoria', t: 'Convocatòria', quien: 'polikeo', hora: 0, d: 'Empieza por ti: llega a Stradi desde las máquinas de la Cívica.',
    m: ir('convocatoria', 'maquina', 'stradi', [87, 105, 130]),
    charla: [['polikeo', 'Convocatòria oficial: avui, quedada a Stradi.'], ['polikeo', 'Vull tothom. I quan dic tothom, vull dir tothom.'], ['polikeo', 'Tira cap allà, que el Major no espera.']],
    medio: ['polikeo', 'Vas bé de temps? Ho pregunto per tu, eh.'], fin: [['polikeo', 'Ja en tinc un. Ara, els altres.']], pista: 'Faltan casi todos: Tom, Nordi, Rami, Guixu, Briet, Vendrell, Roca y Lasus.' },
  { id: 'vila', t: 'Un café en la Vila', quien: 'pico', hora: 0, escena: 'vila', d: 'Pico no arranca sin su café. De Stradi al bar de la Vila: al final hay que subir las escaleras con el coche.',
    m: ir('vila', 'stradi', 'bar', [95, 115, 145]), charla: [], pista: 'Pico siempre desaparece cuando le apetece un café. Tenlo en cuenta.', fin: [['pico', 'Heavy. El mejor café del campus, ¿eh?']] },
  { id: 'tom', t: 'Al rescate de Tom', quien: 'tom', hora: 0, sin: 'espace', pista: 'El Battle Bus se ha hundido por detrás: le falla la suspensión. Tom dice que ya lo arreglará.',
    d: 'El Battle Bus ha reventado. Recoge a Tom y llévalo a la Vila: al tercer golpe se baja.', o: 'Ve a buscarlo y para a su lado.',
    m: ir('tom', 'stradi', 'tom', [0, 1, 2], { recoge: 'bar' }),
    charla: [['tom', 'Ou shit. El Battle Bus ha petat.'], ['tom', 'Em véns a buscar? Sóc a Serragalliners, no té pèrdua: surt fum.'], ['polikeo', 'Recull-lo i porta’l a la Vila. Sencer, si pot ser.']],
    fin: [['tom', 'Drippy. GGs.'], ['tom', 'Aquesta nit vinc a Stradi. Amb qui sigui, però vinc.']], mal: [['tom', 'Boff… el pròxim dia, en bus.']] },
  { id: 'nordi', t: 'El més pureta', quien: 'nordi', hora: 0, stage: 5, pasa: 2, duelo: ['nordi', 'rami'], pista: 'Rami aparca siempre el Vitara donde le da la sombra, y ahí se queda dormido.',
    d: 'Nordi y Rami vendrán si les das guerra en la Font del Carme.', o: 'Queda entre los dos primeros.',
    charla: [['nordi', 'Bro, jo vinc. Però primer una curseta, no?'], ['rami', 'Què? Ara? Si m’acabo de llevar.'], ['nordi', 'Dalee, Rami, que el Vitara també corre!']],
    fin: [['nordi', 'Topp! Ens veiem a Stradi.'], ['rami', 'Hevy. Hi seré… si no m’adormo.']], mal: [['nordi', 'Una altra, va! Que jo no tinc pressa.']] },
  { id: 'cafe', t: 'Cafè i tornem-hi', quien: 'guixu', hora: 0, pista: 'Guixu guarda en el polígono medio A3 en piezas, por si acaso.',
    d: 'Guixu no se mueve sin café. Ve de Stradi a la máquina de la biblioteca.',
    m: ir('cafe', 'stradi', 'maquina', [88, 106, 132]),
    charla: [['guixu', 'Bufff… jo sense cafè no surto.'], ['guixu', 'Em portes un de la màquina? Surto en res, t’ho juro.']],
    medio: ['guixu', 'Ja estic sortint, eh. Gairebé.'], fin: [['guixu', 'Brutal! Ara sí. Agafo l’A3 i vinc.']] },
  { id: 'pico', t: 'On va en Pico?', quien: 'pico', hora: 1, pista: 'Pico no guardaba ningún secreto. Era otro café.',
    d: 'Pico se ha ido de Stradi sin decir nada. Síguelo de lejos y descubre a dónde va.', m: SEGUEIX,
    fin: [['pico', '¿Me has seguido? Heavy.'], ['pico', 'Dale, me tomo el café y voy para allá.']], mal: [['polikeo', 'Torna-hi, que vull saber on va!']] },
  { id: 'briet', t: 'Revisió de la cursa', quien: 'briet', hora: 1, stage: 11, pasa: 2, poder: 1, duelo: ['ivan', 'puma', 'briet'], pista: 'Briet, Ivan y Puma confirman. Puma avisa de que su coche lo graba todo.',
    d: 'Briet dice que la última carrera no valió. Repetición en la Anella Nord, con superpoderes.', o: 'Queda entre los dos primeros.',
    charla: [['briet', 'Fals. L’última cursa no compta. Repetició YA!'], ['puma', 'Haviam, amb calma. Mirem-ho bé.'], ['ivan', 'Es que, tío, siempre igual. Salgo y ya está.']],
    fin: [['briet', 'Val. Aquesta sí que compta.'], ['ivan', 'La verdad, bien corrido.'], ['puma', 'Òbviament, jo anava en mode eficient.']], mal: [['briet', '100 %. Ho sabia. Una altra YA?']] },
  { id: 'vendrell', t: 'Hasta 70, el mejor', quien: 'vendrell', hora: 1, stage: 6, pasa: 1, duelo: ['vendrell'], ritmo: { vendrell: { acc: 2.6, pace: 0.8 } }, pista: 'El Golfito sale el primero de todas partes y llega el último a casi todas.',
    d: 'Mano a mano con el Golfito en la Vila. Sale como un cohete; después, ya veremos.', o: 'Gánale: solo vale llegar primero.',
    charla: [['vendrell', '¿Tú y yo? JAJAJA. No sabes dónde te metes.'], ['vendrell', 'De 0 a 70, el Golfito no tiene rival. Lo demás no importa.']],
    fin: [['vendrell', 'Fora conyes, a 70 iba ganando.'], ['vendrell', 'Venga, voy a Stradi. Tardaré un rato.']], mal: [['vendrell', 'Esto va directo a LinkedIn.']] },
  { id: 'roca', t: 'Pólvora!', quien: 'roca', hora: 2, spm: 1, derribos: 1, pista: 'La SPM ha apuntado la matrícula de media quedada. Volverá.',
    d: 'La SPM vigila el camino a Stradi. Despeja la ruta desde la Vila para que pase La Cápsula.', o: 'Derriba una patrulla y para en Stradi.',
    m: ir('roca', 'bar', 'stradi', [115, 145, 190]),
    charla: [['roca', 'Bros, la Càpsula fa massa soroll. La SPM em busca.'], ['roca', 'Neteja’m el camí i jo poso la banda sonora.']],
    medio: ['roca', 'Magic. Ja sento les sirenes des d’aquí.'], fin: [['roca', 'BRUTAL! Escalfo el tub i vinc.']] },
  { id: 'lasus', t: '1 of 1', quien: 'lasus', hora: 2, stage: 10, pasa: 1, poder: 1, duelo: ['roca', 'guixu', 'lasus'], pista: 'Ya están todos avisados. Gorka promete traer «el trofeo».',
    d: 'Lasus solo irá a la quedada si le ganas por debajo de la Cívica, de noche.', o: 'Solo vale llegar primero.',
    charla: [['lasus', '1 of 1 vol dir que només n’hi ha un. Explica això als altres.'], ['guixu', 'Algú em fa un resum?'], ['lasus', 'Pelea ya.']],
    fin: [['lasus', 'Fals. T’he deixat guanyar.'], ['lasus', 'Mala mía. Ens veiem allà.']], mal: [['lasus', '1 of 1. Explica-ho.']] },
  { id: 'final', t: 'La gran quedada', quien: 'polikeo', hora: 2, stage: 4, pasa: 1, poder: 1, spm: 1, duelo: ['pico', 'gorka', 'polikeo'], d: 'Ya están todos. Última carrera: el Circuit UAB, de noche, con la SPM despierta.', o: 'Gana la carrera que cierra la noche.',
    charla: [['polikeo', 'Hi som tots. Ploro. És que ploro.'], ['gorka', 'Bua, bua, prepareu-vos, eh. L’Abarth avui està viu!'], ['pico', 'Dale, yo voy tirando y ya me diréis.'], ['polikeo', 'Aquest cop no marxis sense avisar, Pico!']],
    fin: [['polikeo', 'Algún día contarán esta noche. I diran que hi érem tots.'], ['pico', 'Bueno, heavy. ¿Mañana otra?'], ['tom', 'Drippy. Algú em porta a casa?']], mal: [['gorka', 'Geni. El millor cotxe del grup. Una altra?']], pista: 'Gorka enseña el Moll d’Or a todo el mundo y lo deja sobre el capó del Abarth. A la mañana siguiente ya no está.' },

  // ---- acto 2
  { id: 'molls', acto: 1, t: 'Cinc molls i cap d’or', quien: 'gorka', hora: 0, d: 'El Abarth ha ido soltando muelles toda la noche y uno podría ser el bueno. Recoge los cinco.', o: 'Pasa por encima de cada muelle.',
    m: ir('molls', 'stradi', 'recta4', [100, 125, 165], { pasos: ['ciencia', 'recta1', 'recta2', 'recta3', 'recta4'], toca: 1, icono: 'moll', cosa: 'muelle' }),
    charla: [['gorka', 'Nois, tenim un problema. El Moll d’Or ha desaparegut.'], ['polikeo', 'COM?? El trofeu? El de tota la vida?'], ['gorka', 'Anit l’Abarth en va perdre uns quants. Potser és un d’aquests!']],
    fin: [['gorka', 'Cinc molls i cap és d’or. Doncs algú el té.']], pista: 'Ninguno de los cinco es el bueno. Alguien se lo ha llevado.' },
  { id: 'testimonis', acto: 1, t: 'Tres testimonis', quien: 'polikeo', hora: 0, d: 'Rami, Ivan y Nordi fueron los últimos en irse. Habla con los tres.', o: 'Para al lado de cada uno.',
    m: ir('testimonis', 'maquina', 'sert', [175, 215, 280], { pasos: ['serra', 'turons', 'sert'], con: { serra: 'rami', turons: 'ivan', sert: 'nordi' }, icono: 'persona',
      di: { serra: ['rami', 'Jo dormia. Però m’ha despertat un cotxe petit.'], turons: ['ivan', 'La verdad, vi uno salir sin luces. Salía como un cohete.'], sert: ['nordi', 'Bro, sortia molt ràpid i després… res, anava lentíssim.'] } }),
    charla: [['polikeo', 'El Major obre una investigació oficial.'], ['polikeo', 'Primer, els testimonis. Que ningú surti del campus!']],
    fin: [['polikeo', 'Petit, ràpid de sortida i lent després. Mmm…']], pista: 'Un coche pequeño, sin luces, que sale como un cohete y luego no corre. A alguien le suena.' },
  { id: 'bateria', acto: 1, t: 'Mode eficient', quien: 'puma', hora: 0, coche: 'tesla', d: 'Las cámaras del Tesla grabaron la noche, pero casi no le queda batería. Llévalo al polígono a cargar.', o: 'Acelera con suavidad: si se agota, te quedas tirado.',
    m: ir('bateria', 'maquina', 'pol2', [55, 75, 100], { pasos: ['pol2'], bateria: 9, icono: 'raig' }),
    charla: [['puma', 'Haviam. El meu cotxe ho grava tot. Òbviament.'], ['puma', 'Però li queda un nou per cent. Condueix en mode eficient.']],
    medio: ['puma', 'Suau amb el gas, que això no és una cursa.'], fin: [['puma', 'Haviam el vídeo… Això que surt a les tres és un Golfito!']], mal: [['puma', 'Tant de gas, tant de gas… Haviam, una altra.']],
    pista: 'En el vídeo se ve el Golfito de Vendrell saliendo de Stradi a las tres de la mañana.' },
  { id: 'golfito', acto: 1, t: 'Operación Golfito', quien: 'vendrell', hora: 1, d: 'Vendrell no contesta y acaba de salir de Stradi. Síguelo de lejos hasta donde vaya.', o: 'Ni tan cerca que te vea ni tan lejos que se escape.',
    m: { ...SEGUEIX, id: 'h.golfito', sigue: 'vendrell', a: 'bar' },
    charla: [['polikeo', 'És ell! Segueix-lo, però amb discreció. Discreció, eh.'], ['vendrell', 'Nada, nada, voy a hacer un recado. Un recado normal.']],
    fin: [['vendrell', '¿KHEEE? ¡Si yo venía a hacerme la foto para LinkedIn!'], ['vendrell', 'El muelle no lo tengo. Pero Ivan estaba despierto a esa hora.']], mal: [['polikeo', 'Torna-hi, que vull saber on va!']],
    pista: 'Vendrell solo buscaba buena luz para una foto. Dice que Ivan sabe más de lo que cuenta.' },
  { id: 'radars', acto: 1, t: 'A fondo o nada', quien: 'ivan', hora: 1, d: 'Ivan solo habla con quien va deprisa. Pasa por los tres puntos a más de 90 por hora.', o: 'Cada punto cuenta si pasas a más de 90 km/h.',
    m: ir('radars', 'stradi', 'recta3', [82, 105, 140], { pasos: ['recta1', 'recta2', 'recta3'], toca: 1, kmh: 90, icono: 'radar', cosa: 'punto' }),
    charla: [['ivan', 'Es que, tío, yo vi algo. Pero la información se gana.'], ['ivan', 'Tres puntos, a más de noventa. Si no, no hay trato.']],
    medio: ['ivan', 'Eso es. Gasolina, gasolina.'], fin: [['ivan', 'La verdad, bien. Vi una linterna en Serragalliners, muy tarde.']],
    pista: 'Aquella noche había alguien con una linterna en Serragalliners.' },
  { id: 'pastis', acto: 1, t: 'El pastís de la pau', quien: 'nordi', hora: 0, d: 'Todos sospechan de todos. Nordi ha hecho un pastel para calmar los ánimos: llévalo entero de la Vila a Stradi.', o: 'Al tercer golpe se queda sin pastel.',
    m: ir('pastis', 'bar', 'stradi', [0, 1, 2], { pasos: ['stradi'], aguante: 3, icono: 'caixa', carga: 'El pastel' }),
    charla: [['nordi', 'Bro, estan tots enfadats. He fet un pastís.'], ['nordi', 'Tres pisos! Porta’l a Stradi sense cops, sisplau.']],
    medio: ['nordi', 'Com va el pis de dalt? Digue’m que bé.'], fin: [['nordi', 'Ostres, sencer! Bé, sencer sencer…'], ['guixu', 'Brutal. Amb un cafè, ja seria perfecte.']], mal: [['nordi', 'Boff, bro… això ja no és un pastís. És una crema.']],
    pista: 'Con el pastel delante, Briet, Roca y Lasus se acusan unos a otros. Se arregla en la pista.' },
  { id: 'judici', acto: 1, t: 'El judici', quien: 'briet', hora: 1, stage: 15, pasa: 1, poder: 1, duelo: ['roca', 'lasus', 'briet'], d: 'Briet, Roca y Lasus se acusan. El que gane decide a quién se registra primero.', o: 'Gana tú y decides por dónde se sigue buscando.',
    charla: [['briet', 'Fals! Jo no he agafat res. Mireu el Lleó YA!'], ['roca', 'Ah, sí? I el Golf verd, què?'], ['lasus', 'Explica-m’ho a la pista.']],
    fin: [['briet', 'Fals… però accepto el resultat.'], ['roca', 'Bros, i si anem a Serragalliners d’una vegada?']], mal: [['lasus', 'Mira, no. Repetim i calles.']],
    pista: 'Ninguno de los tres lo tiene. Solo queda la linterna de Serragalliners.' },
  { id: 'llanterna', acto: 1, t: 'La llanterna', quien: 'tom', hora: 2, spm: 1, vigila: 9, d: 'De noche a Serragalliners, con la SPM detrás. Alguien está escondiendo algo junto al Battle Bus.', o: 'Al sexto golpe no llegas.',
    m: ir('llanterna', 'stradi', 'tom', [100, 130, 175], { pasos: ['tom'], aguante: 6, con: { tom: 'tom' }, icono: 'persona', carga: 'Tu coche' }),
    charla: [['roca', 'Llums apagats, bros. Que no ens vegin.'], ['polikeo', 'La SPM sí que ens ha vist. Corre!']],
    medio: ['roca', 'Magic. Es veu una llum al costat del bus.'], fin: [['tom', 'Ou shit. M’heu enxampat.'], ['tom', 'El Battle Bus no s’aguantava. I aquell moll… hi encaixava perfecte.']], mal: [['polikeo', 'Ens han enxampat! Una altra vegada, i més fi.']],
    pista: 'El Moll d’Or llevaba días sujetando el Battle Bus de Tom. No era un robo: era una reparación.' },

  // ---- acto 3
  { id: 'recanvis', acto: 2, t: 'Recanvis per al Battle Bus', quien: 'tom', hora: 0, d: 'Para devolver el muelle hay que cambiarlo por otro. Recoge las piezas en el polígono y llévaselas a Tom.', o: 'Para en cada círculo.',
    m: ir('recanvis', 'bar', 'tom', [215, 265, 340], { pasos: ['pol2', 'pol11', 'tom'], con: { pol2: 'guixu', pol11: 'gorka', tom: 'tom' }, icono: 'caixa',
      di: { pol2: ['guixu', 'Una corretja, un filtre i un cafè. El cafè és per a mi.'], pol11: ['gorka', 'Un moll de l’Abarth. En tinc de sobres, bua.'] } }),
    charla: [['tom', 'Si trobem peces, us torno el moll. Paraula.'], ['guixu', 'Tinc coses de l’A3. Fan fum, però funcionen.']],
    fin: [['tom', 'Escolta… escolta com sona. Drippy!'], ['tom', 'El Battle Bus torna a la carretera, gent.']],
    pista: 'El Battle Bus arranca con un muelle del Abarth, una correa del A3 y mucha fe.' },
  { id: 'escolta', acto: 2, t: '¡Hay quedada en Stradi!', quien: 'pico', hora: 2, escena: 'quedada', spm: 1, vigila: 7, d: 'Llevas el Moll d’Or en el coche y la SPM lo sabe. De la máquina de café a Stradi, sin perderlo.', o: 'Al sexto golpe el muelle sale volando.',
    m: ir('escolta', 'maquina', 'stradi', [95, 120, 160], { pasos: ['stradi'], aguante: 6, icono: 'moll', carga: 'El Moll d’Or' }), charla: [],
    medio: ['polikeo', 'Porta’l com si fos de vidre. Que és d’or!'], fin: [['pico', 'Buah, loco. El muelle brilla más que mi moto.'], ['polikeo', 'Ara sí. Tots a la línia. Correm per ell.']], mal: [['pico', '¿Eing? ¿Dónde está el muelle?']],
    pista: 'El Moll d’Or está en Stradi. Esta noche se corre por él.' },
  { id: 'trofeu', acto: 2, t: 'Trofeu Moll d’Or', quien: 'polikeo', hora: 2, stage: 12, pasa: 1, poder: 1, spm: 1, duelo: ['gorka', 'polikeo', 'tom'], d: 'La Doble Cívica, de noche, con la SPM y con Tom de vuelta en el Battle Bus. El primero se lleva el Moll d’Or.', o: 'Solo vale llegar primero.',
    charla: [['tom', 'He tornat. I aquest cop no peta res. Crec.'], ['gorka', 'Aquell moll va sortir del meu cotxe, us ho recordo!'], ['polikeo', 'Senyors, pel Moll d’Or. Que guanyi el millor.']],
    fin: [['polikeo', 'El Moll d’Or és teu. Ara et toca convocar a tu.'], ['gorka', 'Bua… cuida’l bé. És com de la família.'], ['tom', 'Drippy. I jo ja torno a casa amb el meu cotxe.']], mal: [['tom', 'Ou shit, he guanyat jo? Ah, no? Una altra!']],
    pista: 'El Moll d’Or ya es tuyo. La próxima quedada la convocas tú.' },

  // ---- acto 4
  { id: 'enma', acto: 3, t: 'Convocatòria en mà', quien: 'polikeo', hora: 0, d: 'La SPM se entera de todo lo que se dice en el grupo, así que esta vez se avisa en persona. Son cuatro y el orden lo eliges tú.', o: 'Para al lado de cada uno, en el orden que quieras.',
    m: ir('enma', 'maquina', 'domenech', [205, 250, 330], { pasos: ['serra', 'turons', 'sert', 'domenech'], libre: 1, con: { serra: 'puma', turons: 'briet', sert: 'lasus', domenech: 'nordi' }, icono: 'persona', cosa: 'aviso',
      di: { serra: ['puma', 'Haviam l’hora… D’acord. Ho apunto al cotxe.'], turons: ['briet', '100 %. Hi seré el primer. El primer YA!'], sert: ['lasus', 'Una quedada? Explica-m’ho. Va, vinc.'], domenech: ['nordi', 'Dalee, bro! Porto pastís. Aquest cop, de dos pisos.'] } }),
    charla: [['polikeo', 'Ara mana qui té el Moll d’Or. I el tens tu!'], ['polikeo', 'Res d’escriure-ho al grup. Convocatòria en mà, com abans.']],
    fin: [['polikeo', 'Tots avisats i ni una paraula al grup. Quin nivell.']], pista: 'Están todos avisados. Falta un cartel, y Vendrell ya se ha ofrecido.' },
  { id: 'cartell', acto: 3, t: 'El cartell', quien: 'vendrell', hora: 1, d: 'Vendrell quiere un cartel a la altura. Lleva el coche a tres sitios y colócalo como él dice para la foto.', o: 'Para dentro del círculo, mirando hacia donde marca la flecha.',
    m: ir('cartell', 'stradi', 'foto3', [140, 175, 245], { pasos: ['foto1', 'foto2', 'foto3'], foto: 1, icono: 'foto', cosa: 'foto' }),
    charla: [['vendrell', '¿Un cartel? Eso es lo mío. Tengo buen ojo, de locos.'], ['vendrell', 'Tú pones el coche y yo la luz. Mirando a la flecha, ¿eh?']],
    medio: ['vendrell', 'Esa es buena. Esa es de portada.'], fin: [['vendrell', 'JAJAJA, de locos. Esto va al cartel y a LinkedIn.']], pista: 'El cartel queda tan bien que lo ve todo el campus. La SPM también.' },
  { id: 'fum', acto: 3, t: 'Fum, fum, fum', quien: 'guixu', hora: 1, d: 'Guixu quiere espectáculo. Junta 1200 puntos derrapando por donde quieras y ven a Stradi.', o: 'Freno de mano, volante y gas. Cuanto más de lado y más rápido, más puntos.',
    m: ir('fum', 'maquina', 'stradi', [115, 155, 225], { pasos: ['stradi'], fum: 1200, icono: 'fum' }),
    charla: [['guixu', 'Una quedada sense fum és un aparcament.'], ['gorka', 'Bua! Fre de mà, gas i a veure què surt.']],
    medio: ['guixu', 'Més angle, més! Que quasi no et veig de tant fum.'], fin: [['guixu', 'Brutal. Molt brutal. Ja tenim espectacle.']], pista: 'Guixu pone el humo y Roca la música. Pero La Cápsula está en la Vila, y de noche se oye desde Sabadell.' },
  { id: 'soroll', acto: 3, t: 'Ni un soroll', quien: 'roca', hora: 2, coche: 'leon', d: 'Lleva La Cápsula de la Vila a Stradi de noche sin que la SPM la oiga. Justo lo que peor se le da.', o: 'Gas suave y marchas largas. Si el ruido llega al tope, te oyen.',
    m: ir('soroll', 'bar', 'stradi', [110, 135, 180], { pasos: ['stradi'], soroll: 1, icono: 'orella' }),
    charla: [['roca', 'Bros, la Càpsula en silenci. Sona a broma, ja ho sé.'], ['roca', 'Amb el gas molt suau, com si dormís algú a dins.'], ['rami', 'Ei, que hi dormo jo, a dins.']],
    medio: ['roca', 'Suau, suau… que ja som a mig camí.'], fin: [['rami', 'Què? Ja hem arribat? Ni me n’he adonat.'], ['roca', 'Magic. Ni jo sabia que podia anar tan callada.']], mal: [['roca', 'Ens han sentit fins a Sabadell. Una altra.']],
    pista: 'La música ya está en Stradi. Pero la SPM ha visto el cartel y vigila las entradas.' },
  { id: 'drecera', acto: 3, t: 'Tots els carrers valen', quien: 'lasus', hora: 2, d: 'Hay que encontrar un camino que la SPM no vigile, y Lasus dice que conoce uno. El primero en llegar a la Vila decide.', o: 'Llega al bar antes que el 1 of 1, por donde quieras.',
    m: { ...ir('drecera', 'stradi', 'bar', [90, 105, 145]), sigue: 'lasus', modo: 'cursa', icono: 'taza' },
    charla: [['lasus', 'Conec una drecera. Només la conec jo. 1 of 1.'], ['ivan', 'La verdad, esto se arregla corriendo.'], ['lasus', 'Primer a la Vila. Tots els carrers valen.']],
    fin: [['lasus', 'Fals. M’he parat a mirar el mapa.'], ['ivan', 'La verdad, buen camino. Entraremos por ahí.']], mal: [['lasus', 'Drecera, en diuen. Torna-hi quan vulguis.']],
    pista: 'Ya hay camino. Solo falta que la SPM mire hacia otro lado.' },
  { id: 'esquer', acto: 3, t: 'L’esquer', quien: 'pico', hora: 2, spm: 1, vigila: 3, d: 'La caravana necesita un minuto sin patrullas. Haz que te persigan a ti y luego ve a Stradi.', o: 'Suma 60 segundos con la SPM detrás. Al sexto golpe se acabó.',
    m: ir('esquer', 'bar', 'stradi', [1, 3, 5], { pasos: ['stradi'], aguante: 6, cebo: 60, icono: 'sirena', carga: 'Tu coche' }),
    charla: [['pico', 'Necesitamos un cebo. Alguien rápido y que no se queje.'], ['polikeo', 'Per què em mireu a mi? Que hi vagi qui convoca!']],
    medio: ['pico', 'Buah, los llevas a todos detrás. Sigue, sigue.'], fin: [['pico', 'Heavy. Ni se han enterado de que íbamos por el otro lado.']], mal: [['polikeo', 'T’han agafat! Torna a sortir, que encara hi som a temps.']],
    pista: 'Mientras la SPM te perseguía, el camino se ha quedado vacío. Es el momento de mover el Battle Bus.' },
  { id: 'comboi', acto: 3, t: 'El comboi', quien: 'tom', hora: 2, spm: 1, vigila: 14, sin: 'espace', d: 'El Battle Bus va cargado hasta el techo. Escóltalo de Serragalliners a Stradi, bien pegado a él.', o: 'No te separes más de 40 metros ni lo toques.',
    m: { ...ir('comboi', 'serra', 'stradi', [5, 15, 30]), sigue: 'tom', modo: 'comboi', icono: 'coche' },
    charla: [['tom', 'Porto les cadires, la música i en Rami, que dorm.'], ['tom', 'Tu, enganxat a mi, eh? Si em quedo sol, m’atrapen.']],
    medio: ['tom', 'De moment no ha petat res. Drippy.'], fin: [['tom', 'Hem arribat! Amb totes les rodes i tot.'], ['polikeo', 'Obriu pas, que arriba el Battle Bus!']], mal: [['tom', 'Ou shit. Així no arribem. Tornem-hi.']],
    pista: 'Están todos, hay música y hasta sillas. Solo falta la carrera.' },
  { id: 'teva', acto: 3, t: 'La teva quedada', quien: 'polikeo', hora: 2, stage: 16, pasa: 1, poder: 1, spm: 1, duelo: ['lasus', 'ivan', 'gorka'], d: 'Tu quedada, tu carrera: La Integral, de noche y con la SPM. El Moll d’Or vuelve a estar en juego.', o: 'Solo vale llegar primero.',
    charla: [['gorka', 'Bua, el moll torna a casa avui. Ho pressento.'], ['ivan', 'La verdad, vengo a ganar. Sin más.'], ['polikeo', 'Senyors, la quedada més ben organitzada de la història.']],
    fin: [['polikeo', 'Torna a ser teu. Què en fem, del Moll d’Or?'], ['tom', 'I si es queda al Battle Bus? Allà fa falta de veritat.'], ['gorka', 'Bua… doncs sí. Que l’aguanti ell.']], mal: [['ivan', 'La verdad, otra vez será. ¿Repetimos?']],
    pista: 'El Moll d’Or vuelve al Battle Bus, esta vez con permiso de todos. Donde pare Tom, hay quedada.' }
]
// todas las frases de un capítulo: [quién, texto]
export const dialogos = (c) => [...(c.charla || []), ...(c.escena ? FRASES[c.escena].map((q) => ['pico', q[0]]) : []), ...Object.values(c.m?.di || {}), ...(c.medio ? [c.medio] : []), ...c.fin, ...(c.mal || [])]
export const acto = (c) => c.acto || 0
export const NOTA = ['Oro', 'Plata', 'Bronce', 'Hecho']
// lo guardado: { capítulo: medalla (0 oro, 1 plata, 2 bronce, 3 superado sin medalla) }
export const abierto = (i, h) => i === 0 || h[CAPITULOS[i]?.id] !== undefined || h[CAPITULOS[i - 1]?.id] !== undefined
export const toca = (h) => { const i = CAPITULOS.findIndex((c) => h[c.id] === undefined); return i < 0 ? CAPITULOS.length - 1 : i }
// lo que cada capítulo impone mientras se juega; al salir de la historia vuelven los ajustes de antes
export const reglas = (c) => ({ stage: c.stage ?? LIBRE, dir: 1, wet: 0, hora: c.hora, spm: c.spm ? 1 : 0, poder: c.poder ? 1 : 0, traffic: 1 })
export const GUARDA = ['stage', 'dir', 'wet', 'hora', 'spm', 'poder', 'traffic']
