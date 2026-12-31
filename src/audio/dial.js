// El dial: qué emisoras hay, qué canciones pone cada una y qué dice quien las presenta.
// La música es de Kevin MacLeod (incompetech.com), con licencia CC BY 4.0, salvo tres piezas propias. Los archivos se preparan con tools/radio.mjs.
export const KM = 'Kevin MacLeod', NOSOTROS = 'Nicunihue Racing'
// t: título, a: autor, s: segundos, f: archivo en assets/radio
export const EMISORAS = [
  {
    id: 'stradi', n: 'Stradi FM', f: '98.3', d: 'Urbano de aparcamiento', temas: [
      { t: 'Latin Industries', a: KM, s: 198.7, f: 'latin-industries' },
      { t: 'Aparcamiento', a: NOSOTROS, s: 160, f: 'aparcamiento' },
      { t: 'MTA', a: KM, s: 173.7, f: 'mta' },
      { t: 'Vicious', a: KM, s: 221.1, f: 'vicious' },
      { t: 'Griphop', a: KM, s: 204.1, f: 'griphop' }
    ],
    voz: ['Stradi FM. Si oyes esto, es que hay quedada.', 'Estás en Stradi FM. El que aparque torcido paga los cafés.', 'Stradi FM, noventa y ocho punto tres. Baja las ventanillas, que se entere la Vila.']
  },
  {
    id: 'civica', n: 'Ràdio Cívica', f: '101.5', d: 'Funk para la plaza', temas: [
      { t: 'Disco con Tutti', a: KM, s: 234.9, f: 'disco-con-tutti' },
      { t: 'Funky Chunk', a: KM, s: 235.7, f: 'funky-chunk' },
      { t: 'Electro Cabello', a: KM, s: 188.3, f: 'electro-cabello' },
      { t: 'Got Funk', a: KM, s: 278.6, f: 'got-funk' }
    ],
    voz: ['Ràdio Cívica. Por debajo de la plaza se oye mejor.', 'Ràdio Cívica, ciento uno punto cinco. Saludos a los que llegan tarde a clase de ocho.', 'Aquí Ràdio Cívica. Aviso: la SPM está patrullando con muchas ganas.']
  },
  {
    id: 'vila', n: 'Vila Nit', f: '97.2', d: 'Sintetizadores de noche', temas: [
      { t: 'Neon Laser Horizon', a: KM, s: 174.9, f: 'neon-laser-horizon' },
      { t: 'Carretera vacía', a: NOSOTROS, s: 137.1, f: 'carretera-vacia' },
      { t: 'Miami Nights', a: KM, s: 197.4, f: 'miami-nights-extended-theme' },
      { t: 'Newer Wave', a: KM, s: 171.8, f: 'newer-wave' },
      { t: 'Voltaic', a: KM, s: 193.3, f: 'voltaic' }
    ],
    voz: ['Vila Nit. Para los que vuelven a casa por el camino largo.', 'Vila Nit, noventa y siete punto dos. En el bar de la Vila siguen poniendo cafés.', 'Estás en Vila Nit. Luces cortas en las rotondas, por favor.']
  },
  {
    id: 'biblio', n: 'Biblio Lofi', f: '90.6', d: 'Para estudiar, o no', temas: [
      { t: 'Study And Relax', a: KM, s: 217.0, f: 'study-and-relax' },
      { t: 'Late Night Radio', a: KM, s: 259.6, f: 'late-night-radio' },
      { t: 'Chillin Hard', a: KM, s: 230.4, f: 'chillin-hard' },
      { t: 'Slow Jam', a: KM, s: 258.1, f: 'slow-jam' }
    ],
    voz: ['Biblio Lofi. Shh.', 'Biblio Lofi, noventa punto seis. La máquina de café está entre la biblioteca y la cafetería.', 'Biblio Lofi. Ese examen era mañana, ¿no?']
  },
  {
    id: 'demonio', n: 'Demonio FM', f: '66.6', d: 'Techno a toda castaña', temas: [
      { t: 'Ouroboros', a: KM, s: 161.5, f: 'ouroboros' },
      { t: 'Pólvora', a: NOSOTROS, s: 123.1, f: 'polvora' },
      { t: 'Blown Away', a: KM, s: 217.1, f: 'blown-away' },
      { t: 'Exit the Premises', a: KM, s: 208.7, f: 'exit-the-premises' }
    ],
    voz: ['Demonio FM. ¡Pólvora!', 'Demonio FM. Si te adelanta una cápsula echando fuego, no la sigas.', 'Estás en Demonio FM. El motor también es un instrumento.']
  },
  {
    id: 'rock', n: 'Rabassada Rock', f: '104.2', d: 'Guitarras para subir el puerto', temas: [
      { t: 'Metalmania', a: KM, s: 186.8, f: 'metalmania' },
      { t: 'Exhilarate', a: KM, s: 140.2, f: 'exhilarate' },
      { t: 'Summon the Rawk', a: KM, s: 206.3, f: 'summon-the-rawk' },
      { t: 'Take the Lead', a: KM, s: 221.9, f: 'take-the-lead' }
    ],
    voz: ['Rabassada Rock. Curva a curva hasta Sant Cugat.', 'Rabassada Rock, ciento cuatro punto dos. Segunda, gas y a cantar.', 'Esto es Rabassada Rock. Los frenos, para luego.']
  },
  { id: 'mia', n: 'Tu música', d: 'Archivos de este aparato' },
  { id: 'off', n: 'Apagada', d: '' }
]
// Nombres de versiones anteriores que puede haber guardados
export const ANTES = { tema: 'stradi', perreo: 'stradi', nocturna: 'vila', techno: 'demonio' }
export const siguiente = (id, hay, paso = 1) => { const l = EMISORAS.filter((e) => e.id !== 'mia' || hay), i = Math.max(0, l.findIndex((e) => e.id === id)); return l[(i + paso + l.length) % l.length].id }
// Las emisoras emiten siempre, se escuchen o no: qué canción suena y por qué segundo va a una hora dada
export function enAntena(e, hora) { const total = e.temas.reduce((a, t) => a + t.s, 0); let p = ((hora % total) + total) % total, i = 0; while (i < e.temas.length - 1 && p >= e.temas[i].s) p -= e.temas[i++].s; return { i, seg: p } }
export const empieza = (e, i) => e.temas.slice(0, i).reduce((a, t) => a + t.s, 0)
