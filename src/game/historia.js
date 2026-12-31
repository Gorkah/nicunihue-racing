// Modo historia: un día entero reuniendo a la gente para la quedada de Stradi. Cada capítulo es una misión o un duelo, y se abre al superar el anterior.
import { MISIONES } from './misiones.js'
export const LIBRE = 9
const ir = (id, de, a, m, mas) => ({ id: 'h.' + id, t: '', d: '', de: [de], a, m, ...mas })
// m: misión sobre el campus abierto · duelo: rivales, en el orden de la parrilla · pasa: último puesto que vale
// charla: lo que se dicen antes de salir · medio: a mitad de camino · fin: al superarlo · mal: si no lo superas
export const CAPITULOS = [
  { id: 'convocatoria', t: 'Convocatòria', quien: 'polikeo', hora: 0, d: 'Polikeo ha convocado quedada en Stradi. Llega desde las máquinas de la Cívica.',
    m: ir('convocatoria', 'maquina', 'stradi', [87, 105, 130]),
    charla: [['polikeo', 'Convocatòria oficial: avui, quedada a Stradi.'], ['polikeo', 'Vull tothom. I quan dic tothom, vull dir tothom.'], ['polikeo', 'Tira cap allà, que el Major no espera.']],
    medio: ['polikeo', 'Vas bé de temps? Ho pregunto per tu, eh.'], fin: [['polikeo', 'Ja en tinc un. Ara, els altres.']] },
  { id: 'tom', t: 'Al rescate de Tom', quien: 'tom', hora: 0, sin: 'espace', d: 'El Battle Bus ha reventado. Recoge a Tom y llévalo a la Vila: al tercer golpe se baja.', o: 'Ve a buscarlo y para a su lado.',
    m: ir('tom', 'stradi', 'tom', [0, 1, 2], { recoge: 'bar' }),
    charla: [['tom', 'Ou shit. El Battle Bus ha petat.'], ['tom', 'Em véns a buscar? Sóc a Serragalliners, no té pèrdua: surt fum.'], ['polikeo', 'Recull-lo i porta’l a la Vila. Sencer, si pot ser.']],
    fin: [['tom', 'Drippy. GGs.'], ['tom', 'Aquesta nit vinc a Stradi. Amb qui sigui, però vinc.']], mal: [['tom', 'Boff… el pròxim dia, en bus.']] },
  { id: 'nordi', t: 'El més pureta', quien: 'nordi', hora: 0, stage: 5, pasa: 2, duelo: ['nordi', 'rami'], d: 'Nordi y Rami vendrán si les das guerra en la Font del Carme.', o: 'Queda entre los dos primeros.',
    charla: [['nordi', 'Bro, jo vinc. Però primer una curseta, no?'], ['rami', 'Què? Ara? Si m’acabo de llevar.'], ['nordi', 'Dalee, Rami, que el Vitara també corre!']],
    fin: [['nordi', 'Topp! Ens veiem a Stradi.'], ['rami', 'Hevy. Hi seré… si no m’adormo.']], mal: [['nordi', 'Una altra, va! Que jo no tinc pressa.']] },
  { id: 'cafe', t: 'Cafè i tornem-hi', quien: 'guixu', hora: 0, d: 'Guixu no se mueve sin café. Ve de Stradi a la máquina de la biblioteca.',
    m: ir('cafe', 'stradi', 'maquina', [88, 106, 132]),
    charla: [['guixu', 'Bufff… jo sense cafè no surto.'], ['guixu', 'Em portes un de la màquina? Surto en res, t’ho juro.']],
    medio: ['guixu', 'Ja estic sortint, eh. Gairebé.'], fin: [['guixu', 'Brutal! Ara sí. Agafo l’A3 i vinc.']] },
  { id: 'pico', t: 'On va en Pico?', quien: 'pico', hora: 1, d: 'Pico se ha ido de Stradi sin decir nada. Síguelo de lejos y descubre a dónde va.', m: { ...MISIONES.find((m) => m.sigue), id: 'h.pico' },
    fin: [['pico', '¿Me has seguido? Heavy.'], ['pico', 'Dale, me tomo el café y voy para allá.']], mal: [['polikeo', 'Torna-hi, que vull saber on va!']] },
  { id: 'briet', t: 'Revisió de la cursa', quien: 'briet', hora: 1, stage: 11, pasa: 2, poder: 1, duelo: ['ivan', 'puma', 'briet'], d: 'Briet dice que la última carrera no valió. Repetición en la Anella Nord, con superpoderes.', o: 'Queda entre los dos primeros.',
    charla: [['briet', 'Fals. L’última cursa no compta. Repetició YA!'], ['puma', 'Haviam, amb calma. Mirem-ho bé.'], ['ivan', 'Es que, tío, siempre igual. Salgo y ya está.']],
    fin: [['briet', 'Val. Aquesta sí que compta.'], ['ivan', 'La verdad, bien corrido.'], ['puma', 'Òbviament, jo anava en mode eficient.']], mal: [['briet', '100 %. Ho sabia. Una altra YA?']] },
  { id: 'vendrell', t: 'Hasta 70, el mejor', quien: 'vendrell', hora: 1, stage: 6, pasa: 1, duelo: ['vendrell'], ritmo: { vendrell: { acc: 2.6, pace: 0.8 } }, d: 'Mano a mano con el Golfito en la Vila. Sale como un cohete; después, ya veremos.', o: 'Gánale: solo vale llegar primero.',
    charla: [['vendrell', '¿Tú y yo? JAJAJA. No sabes dónde te metes.'], ['vendrell', 'De 0 a 70, el Golfito no tiene rival. Lo demás no importa.']],
    fin: [['vendrell', 'Fora conyes, a 70 iba ganando.'], ['vendrell', 'Venga, voy a Stradi. Tardaré un rato.']], mal: [['vendrell', 'Esto va directo a LinkedIn.']] },
  { id: 'roca', t: 'Pólvora!', quien: 'roca', hora: 2, spm: 1, derribos: 1, d: 'La SPM vigila el camino a Stradi. Despeja la ruta desde la Vila para que pase La Cápsula.', o: 'Derriba una patrulla y para en Stradi.',
    m: ir('roca', 'bar', 'stradi', [115, 145, 190]),
    charla: [['roca', 'Bros, la Càpsula fa massa soroll. La SPM em busca.'], ['roca', 'Neteja’m el camí i jo poso la banda sonora.']],
    medio: ['roca', 'Magic. Ja sento les sirenes des d’aquí.'], fin: [['roca', 'BRUTAL! Escalfo el tub i vinc.']] },
  { id: 'lasus', t: '1 of 1', quien: 'lasus', hora: 2, stage: 10, pasa: 1, poder: 1, duelo: ['roca', 'guixu', 'lasus'], d: 'Lasus solo irá a la quedada si le ganas por debajo de la Cívica, de noche.', o: 'Solo vale llegar primero.',
    charla: [['lasus', '1 of 1 vol dir que només n’hi ha un. Explica això als altres.'], ['guixu', 'Algú em fa un resum?'], ['lasus', 'Pelea ya.']],
    fin: [['lasus', 'Fals. T’he deixat guanyar.'], ['lasus', 'Mala mía. Ens veiem allà.']], mal: [['lasus', '1 of 1. Explica-ho.']] },
  { id: 'final', t: 'La gran quedada', quien: 'polikeo', hora: 2, stage: 4, pasa: 1, poder: 1, spm: 1, duelo: ['pico', 'gorka', 'polikeo'], d: 'Ya están todos. Última carrera: el Circuit UAB, de noche, con la SPM despierta.', o: 'Gana la carrera que cierra la noche.',
    charla: [['polikeo', 'Hi som tots. Ploro. És que ploro.'], ['gorka', 'Bua, bua, prepareu-vos, eh. L’Abarth avui està viu!'], ['pico', 'Dale, yo voy tirando y ya me diréis.'], ['polikeo', 'Aquest cop no marxis sense avisar, Pico!']],
    fin: [['polikeo', 'Algún día contarán esta noche. I diran que hi érem tots.'], ['pico', 'Bueno, heavy. ¿Mañana otra?'], ['tom', 'Drippy. Algú em porta a casa?']], mal: [['gorka', 'Geni. El millor cotxe del grup. Una altra?']] }
]
export const NOTA = ['Oro', 'Plata', 'Bronce', 'Hecho']
// lo guardado: { capítulo: medalla (0 oro, 1 plata, 2 bronce, 3 superado sin medalla) }
export const abierto = (i, h) => i === 0 || h[CAPITULOS[i - 1]?.id] !== undefined
export const toca = (h) => { const i = CAPITULOS.findIndex((c) => h[c.id] === undefined); return i < 0 ? CAPITULOS.length - 1 : i }
// lo que cada capítulo impone mientras se juega; al salir de la historia vuelven los ajustes de antes
export const reglas = (c) => ({ stage: c.stage ?? LIBRE, dir: 1, wet: 0, hora: c.hora, spm: c.spm ? 1 : 0, poder: c.poder ? 1 : 0, traffic: 1, desde: 0 })
export const GUARDA = ['stage', 'dir', 'wet', 'hora', 'spm', 'poder', 'traffic', 'desde']
