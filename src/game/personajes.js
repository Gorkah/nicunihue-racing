// La gente de Nicunihue: qué coche lleva cada uno, de qué color sale y qué dice en carrera. Frases inventadas para el juego.
// salida, adelanta (te pasa), pasado (lo pasas), choque, spm, gana, pierde. `foto`: retrato en assets/personajes/, cuando lo haya
export const GENTE = {
  pico: { n: 'Pico', bio: 'Aparece, se toma un café y desaparece sin avisar. Nadie sabe nunca a dónde va, y casi siempre es a por otro café.', coche: 'focus', color: '#6d7a86', f: {
    salida: ['Dale, yo voy tirando y ya me diréis.', 'Venga, que luego tengo gym.'], adelanta: ['Es que vais muy chill, ¿eh?', 'Yo tiro, ya me pilláis.'], pasado: ['¿Eing? Bueno, dale, pasa.'], choque: ['Ya está, ya me lo habéis tocado…', 'Heavy. Heavy, ¿eh?'],
    spm: ['Yo no he hecho nada, ósea, nada.'], gana: ['Perfe. Me ducho y salgo.'], pierde: ['Bueno, heavy. Otra y ya.'] } },
  polikeo: { n: 'Polikeo', bio: 'El Major. Convoca las quedadas, pasa lista y abre investigaciones oficiales cuando falta algo.', coche: 'focus', pintura: '#7d858b', color: '#c58b3a', f: {
    salida: ['Convocatòria oficial: tothom a la línia.'], adelanta: ['Amb tot el respecte del món, passo.', 'El Major té preferència.'], pasado: ['COM?? No entenc res.'], choque: ['COM?? Una altra ratllada, no!', 'Ploro. És que ploro.'],
    spm: ['Agent, això té una explicació.'], gana: ['El Major mai descansa.'], pierde: ['Algún día contarán esta carrera de otra manera.'] } },
  gorka: { n: 'Gorka', bio: 'Su Abarth va soltando muelles por el campus. El primero que perdió está bañado en oro: es el Moll d’Or.', coche: 'abarth', color: '#e8b923', f: {
    salida: ['Bua, bua, prepareu-vos, eh.'], adelanta: ['És que aquest cotxe és viu, us ho juro!', 'Sisi, molt bé, però passo.'], pasado: ['Bua, tranquil, que ara torno.'], choque: ['No passa res, demà al taller.', 'Bua, un altre moll per terra.'],
    spm: ['Sisi, molt bé, però no m’agafeu!'], gana: ['Geni. El millor cotxe del grup.'], pierde: ['És que m’ha saltat un moll!'] } },
  briet: { n: 'Briet', bio: 'Reclama todas las carreras que no gana. Tiene una Giulietta con la avería de motor siempre encendida.', coche: 'giulietta', color: '#d8433a', f: {
    salida: ['Va, sortim YA!', 'Primer YA!'], adelanta: ['Fals! Aquesta posició és meva.', 'Aparta YA!'], pasado: ['Kieh?? Torna aquí YA!'], choque: ['Kieh?? Però què fas?', 'La Giulietta estava impecable!'],
    spm: ['DIOS, gas, gas, gas!'], gana: ['100 %. Ho sabia.'], pierde: ['Fals. Revisió de la cursa YA.'] } },
  nordi: { n: 'Nordi', bio: 'El más pureta. Hace pasteles de tres pisos y los reparte en un i20 que va siempre a fondo.', coche: 'i20', color: '#5aa9e6', f: {
    salida: ['Dalee, a veure què surt!'], adelanta: ['Perdó, bro, jajaj, passo!', 'Topp, topp, topp!'], pasado: ['Dalee, bro, vas volant.'], choque: ['Ostres, jajaj… estic plorant.', 'Boff, bro, el retrovisor!'],
    spm: ['Bro, a veure, que és un i20!'], gana: ['Topp! Amb el més pureta!'], pierde: ['Bueno, suposo que tocava. Una altra?'] } },
  rami: { n: 'Rami', bio: 'Capaz de dormirse en la parrilla. Si buscas un Vitara aparcado a la sombra, dentro está él.', coche: 'suzu', color: '#8bc34a', f: {
    salida: ['Què? Ja hem començat?'], adelanta: ['Bon dia! Ja estic despert.', 'Cunde, eh, cunde!'], pasado: ['Ostiaa, que ràpid.'], choque: ['Si home! Això no val.', 'Hevy, eh. Hevy.'],
    spm: ['Que tranquils, que és un Vitara…'], gana: ['Geni de genis!'], pierde: ['M’he adormit a la recta.'] } },
  ivan: { n: 'Ivan', bio: 'No suelta una noticia gratis: primero hay que demostrarle que vas en serio.', coche: 'i30n', color: '#4f8fe8', f: {
    salida: ['Nois, avui es crema gasolina.'], adelanta: ['Kiaia! Fins ara.', 'La verdad, ibas lento.'], pasado: ['Es que, tío… ahora vuelvo.'], choque: ['It’s fine. It’s fine…', 'Pero, tío, ¡el paragolpes!'],
    spm: ['Es que, tío, siempre a mí.'], gana: ['La verdad, fácil.'], pierde: ['Pero ¿qué ha pasado aquí?'] } },
  lasus: { n: 'Lasus', bio: 'Su Golf es el 1 of 1. Lo explica poco porque, según él, no hace falta.', coche: 'golf', color: '#3fbf6b', f: {
    salida: ['Pelea ya.'], adelanta: ['Mira, no. Aparta.', 'Explica això.'], pasado: ['Fals. No m’has passat.'], choque: ['Mala mía. O no.', 'Més fort, va.'],
    spm: ['Fals. Jo no era.'], gana: ['1 of 1. Explica-ho.'], pierde: ['Fals.'] } },
  puma: { n: 'Puma', bio: 'Conduce en mode eficient. Su Tesla lo graba todo y él siempre tenía preferencia.', coche: 'tesla', color: '#e6e6e6', f: {
    salida: ['Haviam, amb calma i bé.'], adelanta: ['Òbviament, per l’interior.', 'Només era qüestió de traçada.'], pasado: ['Haviam, això no era legal.'], choque: ['Però si jo tenia preferència!', 'És heavy, eee, és heavy.'],
    spm: ['Haviam, parlem-ho amb calma.'], gana: ['Només era qüestió d’eficiència.'], pierde: ['Haviam, fake news.'] } },
  vendrell: { n: 'Vendrell', bio: 'De 0 a 70 no hay quien lo alcance. Cada viaje acaba en foto para LinkedIn.', coche: 'golfito', color: '#b07cf0', f: {
    salida: ['¡Hasta la primera curva soy el mejor!'], adelanta: ['JAJAJA, ¡de locos!'], pasado: ['Que no, que no. ¡Vuelve!', '¿KHEEE? ¡Si iba ganando!'], choque: ['¿KHEEE?', '¡Que el Golfito es mayor!'],
    spm: ['Que no, que no, que no era yo.'], gana: ['Esto va directo a LinkedIn.'], pierde: ['Fora conyes, a 70 iba ganando.'] } },
  guixu: { n: 'Guixu', bio: 'No sale de casa sin café y guarda medio A3 en piezas en el polígono.', coche: 'a3', color: '#3b5fc0', f: {
    salida: ['Surto en res!'], adelanta: ['Exacte. Per aquí.', 'Compte amb el fum!'], pasado: ['Bufff… va, passa.'], choque: ['Bufff…', 'Brutal. Molt brutal.'],
    spm: ['Algú em fa un resum?'], gana: ['Brutal! Fem un cafè?'], pierde: ['Bufff… Cafè i tornem-hi.'] } },
  roca: { n: 'Roca', bio: 'La Càpsula se oye antes de verse. Por eso la SPM siempre sabe por dónde anda.', coche: 'leon', color: '#e0402a', f: {
    salida: ['Bros, tub a fondo.'], adelanta: ['Magic.', 'PÓLVORA!'], pasado: ['Ah, sí?'], choque: ['Quina locura.', 'Jo igual, eh. Jo igual.'],
    spm: ['Ah, sí? A veure si m’agafen.'], gana: ['BRUTAL!'], pierde: ['Bueno, jo ja he complert aquest mes.'] } },
  tom: { n: 'Tom', bio: 'Dueño del Battle Bus, que arregla con lo que encuentra. Aunque lo que encuentre sea un trofeo.', coche: 'espace', color: '#f0a33a', f: {
    salida: ['A veure si aguanta fins a la Vila.'], adelanta: ['Drippy.', 'Perdó, que no freno!'], pasado: ['Dale, passa, passa.'], choque: ['Ou shit.', 'Boff… un altre cop al taller.'],
    spm: ['Va dur, això…'], gana: ['Molt clean. GGs.'], pierde: ['Boff… el pròxim dia, en bus.'] } }
}
export const frase = (id, tipo, n = Math.random()) => { const l = GENTE[id]?.f[tipo] || []; return l[Math.floor(n * l.length)] || '' }
// tres rivales al azar, sin repetir coche ni coger el tuyo
// (Tom no corre: su Battle Bus está averiado)
export function parrilla(mio, n = 3, azar = Math.random) {
  const out = [], usados = new Set([mio]), l = Object.keys(GENTE).filter((q) => q !== 'tom'); while (out.length < n && l.length) { const [id] = l.splice(Math.floor(azar() * l.length), 1); if (usados.has(GENTE[id].coche)) continue; usados.add(GENTE[id].coche); out.push(id) } return out
}
// retrato: la foto cuando exista; mientras tanto, la inicial con su color
export const cara = (id) => { const g = GENTE[id]; return g ? `<em class="cara" style="--c:${g.color}">${g.foto ? `<img src="assets/personajes/${g.foto}" alt="">` : g.n.slice(0, 2)}</em>` : '' }
let reloj
// lo que va diciendo cada uno mientras conduces
export function habla(id, texto, s = 3.2) {
  const el = document.getElementById('dice'); clearTimeout(reloj); if (!el) return; if (!texto) { el.hidden = true; return } el.innerHTML = cara(id) + '<p><b></b><span></span></p>'; el.querySelector('b').textContent = GENTE[id].n; el.querySelector('span').textContent = texto; el.hidden = false; el.classList.remove('on'); void el.offsetWidth; el.classList.add('on'); reloj = setTimeout(() => (el.hidden = true), s * 1000)
}
