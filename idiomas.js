// El castellano está en el HTML. Cada fila añade catalán e inglés.
const idiomas = {
  keepScrolling: ["Fes scroll", "Scroll down"],
  swipeUp: ["Llisca cap amunt", "Swipe up"],
  returnHome: ["Torna al web", "Back to site"],
  pressKit: ["Kit de premsa", "Press kit"],
  aboutGame: ["A Boira, un joc d’acció en 3D de MnLabs, el Pelegrí recorre els carrers de Vic per esbrinar per què han callat les campanes.", "In Boira, a 3D action game by MnLabs, the Pelegrí walks the streets of Vic to find out why the bells have fallen silent."],
  studioName: ["Estudi", "Studio"],
  platform: ["Plataforma", "Platform"],
  browser: ["Navegador en mòbil i ordinador", "Mobile and desktop browsers"],
  gameLanguages: ["Idiomes", "Languages"],
  languages: ["Català, castellà i anglès", "Catalan, Spanish and English"],
  pressSoon: ["Estem preparant el kit. El podràs descarregar aquí.", "We’re preparing the press kit. You’ll be able to download it here."],
  pressDownload: ["Descarrega el kit", "Download press kit"],
  menu: ["Menú", "Menu"],
  nav: ["Recorregut", "Explore Boira"],
  legend: ["La llegenda", "The legend"],
  map: ["El mapa", "The map"],
  visit: ["Descobreix Vic", "Discover Vic"],
  gameplay: ["El joc", "The game"],
  compareVic: ["Vic a Boira.", "Vic in Boira."],
  drag: ["Arrossega la línia per comparar la ciutat real amb el joc.", "Drag the line to compare the city with the game."],
  locations: ["Llocs de Vic", "Places in Vic"],
  slider: ["Compara la foto i el joc", "Compare the photo and the game"],
  allReal: ["Mostra la foto sencera", "Show the full photo"],
  allGame: ["Mostra la captura sencera", "Show the full game view"],
  photo: ["Vic real", "Real Vic"],
  game: ["Al joc", "In the game"],
  prev: ["Lloc anterior", "Previous place"],
  next: ["Lloc següent", "Next place"],
  large: ["Comparació ampliada", "Expanded comparison"],
  cross: ["Travessa el Mèder.", "Cross the Mèder."],
  pilgrim: ["Ets el Pelegrí. Per entrar a Vic, segueix la riba fins que vegis el Pont de Queralt entre la boira.", "You are the Pelegrí. To enter Vic, follow the riverbank until you spot the Pont de Queralt through the mist."],
  battle: ["En guàrdia.", "On guard."],
  market: ["La Plaça Major.", "Plaça Major."],
  square: ["Entre les parades del mercat, la boira s’obre. Travessa la plaça i busca l’Escrivà davant de la Casa de la Ciutat.", "The mist lifts among the market stalls. Cross the square and look for the scribe outside the town hall."],
  way: ["Traça la ruta.", "Find your way."],
  mapTip: ["Obre el mapa per situar-te. El segell de la campana marca el pròxim destí i les flames indiquen les capelletes que has encès.", "Open the map to get your bearings. The bell seal marks your next destination. The flames show which shrines you’ve lit."],
  nave: ["Sota la volta.", "Under the vault."],
  ambush: ["La llum entra pels finestrals de Sant Pere. Dos enemics et flanquegen i una figura daurada avança per la nau.", "Light streams through the windows of Sant Pere. Two enemies flank you as a golden figure strides down the nave."],
  rest: ["Un respir.", "Catch your breath."],
  chapel: ["Abans de pujar al campanar, descansa a la capelleta. Recuperaràs la vida i reposaràs les racions de llonganissa.", "Rest at the shrine before climbing to the belfry. You’ll recover your health and replenish your supply of llonganissa."],
  bells: ["Ressona el bronze.", "Ring the bells."],
  dragon: ["La Boira treu el cap entre els arcs. Pica una campana quan brilli per atordir-la. Cadascuna només funciona un cop.", "Boira peers through the arches. Strike a glowing bell to stun her. Each bell works only once."],
  captain: ["El Capità del Portal et barra el pas. Esquiva la seva estocada i ataca abans que aixequi l’escut.", "The Capità del Portal blocks your way. Dodge his thrust and strike before he raises his shield."],
  bookshop: ["Entra a la Kritik.", "Step into Kritik."],
  talk: ["En Ramon té un consell per a qui es perd per Vic. Parla amb ell a la llibreria i emporta’t la seva guia de comerços.", "Ramon has a tip for anyone who gets lost in Vic. Talk to him at the bookshop and pick up his guide to local shops."],
  seeShot: ["Amplia la captura", "Enlarge screenshot"],
  screenshots: ["Captures del joc", "Game screenshots"],
  explore: ["Explora el Pont de Queralt", "Explore the Pont de Queralt"],
  duel: ["Combat amb el Capità", "Fight the Capità"],
  books: ["Visita a la Llibreria Kritik", "Visit Llibreria Kritik"],
  marketShot: ["Mercat de la Plaça Major", "Market in Plaça Major"],
  mapShot: ["Mapa de Vic", "Map of Vic"],
  naveShot: ["Enemics a la Catedral de Sant Pere", "Enemies in Sant Pere Cathedral"],
  towerShot: ["Descans a la torre", "Resting in the tower"],
  bossShot: ["La Boira al campanar", "Boira at the belfry"],
  expand: ["Amplia", "Enlarge"],
  previousShot: ["Captura anterior", "Previous screenshot"],
  nextShot: ["Captura següent", "Next screenshot"],
  made: ["Com s’ha fet", "Making of"],
  business: ["El teu negoci", "Your business"],
  lang: ["Idioma", "Language"],
  play: ["Jugar", "Play"],
  tag1: ["La nit de la Candelera,", "On the night of Candlemas,"],
  tag2: ["a Vic van callar les campanes.", "the bells of Vic fell silent."],
  mist1: ["La boira", "The mist"],
  mist2: ["és el seu alè.", "is her breath."],
  myth: ["Sota Vic dorm una víbria que es diu Boira. Des que van callar les campanes, el seu alè cobreix els carrers. Qui el respira massa temps oblida qui és.", "A dragon called Boira sleeps beneath Vic. Ever since the bells fell silent, her breath has filled the streets. Breathe it for too long and you forget who you are."],
  building: ["Com vam fer Vic", "Building Vic"],
  streets: ["Els carrers.", "The streets."],
  osm: ["Vam prendre la Plaça Major com a referència. Amb les dades d’OpenStreetMap vam traçar els carrers del nucli antic.", "We started at Plaça Major. Using data from OpenStreetMap, we traced the streets of the old town."],
  houses: ["Els edificis.", "The buildings."],
  land: ["El Cadastre ens va donar la forma de les cases. Amb el relleu de l’ICGC vam ajustar cada porta a l’altura del carrer.", "Cadastral records gave us the outline of each house. We used ICGC elevation data to match every doorway to street level."],
  lights: ["Vic pren vida.", "Vic comes alive."],
  design: ["Hi vam afegir teulades, façanes i fanals. Veus els punts de llum? Cadascun marca un indret de Vic que vam portar al joc.", "We added roofs, façades and lanterns. See the lights? Each one marks a place in Vic we brought into the game."],
  layers: ["Capes de Vic", "Map layers"],
  road: ["Carrers", "Streets"],
  buildingTab: ["Edificis", "Buildings"],
  city: ["Ciutat", "City"],
  sources: ["Dades i crèdits", "Data and credits"],
  places: ["Indrets de Vic", "Places in Vic"],
  first: ["El nostre primer joc.", "Our first game."],
  week: ["A MnLabs ens vam abocar a Boira durant una setmana intensiva. Érem tres. La IA va escriure el codi amb Claude Code i Codex. Nosaltres vam dissenyar l’aventura i vam provar els canvis jugant.", "Three of us at MnLabs spent an intensive week working on Boira. We used Claude Code and Codex to generate the code with AI. We designed the adventure and played through the changes."],
  ivan: ["Direcció, llum i so", "Direction, lighting and sound"],
  cris: ["Jugabilitat i sistemes", "Gameplay and systems"],
  alex: ["Ciutat i personatges", "City and characters"],
  wall1: ["Per aquí no", "We couldn’t"],
  wall2: ["es podia passar.", "get through."],
  test: ["Quan vam provar el joc, el Pelegrí va topar amb un mur sota els arcs. A les fotos de l’Iván vam veure com s’unien les voltes.", "On our first playtest the Pelegrí hit a wall under the arches. Iván’s photos showed us how the arcades connected."],
  compare: ["Compara les dues versions", "Compare both versions"],
  progress: ["Evolució de la plaça", "Evolution of the square"],
  performance: ["Rendiment", "Performance"],
  trick1: ["El truc de", "The trick"],
  trick2: ["la boira.", "behind the mist."],
  perf: ["Quan la boira amaga tot un carrer, el mòbil deixa de dibuixar-ne els edificis. Així, l’alè de la víbria ens ajuda a mantenir la fluïdesa del joc.", "When the mist hides an entire street, your phone stops drawing its buildings. The dragon’s breath helps the game run smoothly."],
  shops: ["Comerços de Vic", "Shops in Vic"],
  store1: ["El teu negoci", "Your shop"],
  store2: ["a Boira?", "in Boira?"],
  ramon: ["A la Llibreria Kritik, en Ramon et regala una guia de comerços. Explica a l’Iván què hi trobaria el Pelegrí si entrés al teu local de Vic.", "At Llibreria Kritik, Ramon gives you a guide to local shops. Tell Iván what the Pelegrí would find inside your business in Vic."],
  write: ["Escriu a l’Iván", "Email Iván"],
  ready: ["La ciutat t’espera.", "The city awaits."],
  install: ["De franc al navegador. Sense instal·lar res.", "Free in your browser. No download needed."],
  by: ["Fet per", "Made by"],
  sound: ["So", "Sound"],
  close: ["Tanca", "Close"],
  before: ["Abans", "Before"],
  after: ["Després", "After"],
  distance1: ["1,66 m de fondària al model", "1.66 m deep in the model"],
  distance2: ["4,59 m de fondària al model", "4.59 m deep in the model"],
  cookiesText: ["Fem servir Google Analytics per saber quantes persones visiten el web i quines parts llegeixen. Només s’activa si ho acceptes.", "We use Google Analytics to see how many people visit the site and which parts they read. It only runs if you accept."],
  accept: ["Accepta", "Accept"],
  reject: ["Rebutja", "Reject"],
  cookies: ["Galetes", "Cookies"],
}

// Textos que cambian durante el desplazamiento.
const mensajes = {
  passage: ["De 1,66 a 4,59 m.", "D’1,66 a 4,59 m.", "From 1.66 to 4.59 m."],
  deeper: ["Ampliamos el fondo del porche en el modelo y volvimos a probar el paso.", "Vam ampliar la fondària de la porxada al model i vam tornar a provar el pas.", "We made the arcade deeper in the model and walked the route again."],
  through: ["Esta vez sí.", "Aquest cop sí.", "This time we made it."],
  walk: ["El Pelegrí ya podía caminar de un extremo al otro sin salir a la plaza.", "El Pelegrí ja podia caminar d’un extrem a l’altre sense sortir a la plaça.", "The Pelegrí could now walk from one end to the other without stepping into the square."],
  subject: ["Mi negocio en Boira", "El meu negoci a Boira", "My business in Boira"],
  prompt: ["Hola, Iván. Me gustaría que mi negocio formara parte de Boira.", "Hola, Iván. M’agradaria que el meu negoci formés part de Boira.", "Hi Iván, I’d like my business to be part of Boira."],
  evidence: ["Abrimos el paso en Casa Costa.", "Vam obrir el pas a Casa Costa.", "Opening up Casa Costa."],
  proof: ["Dos pruebas del juego desde el mismo punto. Fíjate en la puerta iluminada.", "Dues proves del joc des del mateix punt. Fixa’t en la porta il·luminada.", "Two playtests from the same spot. Look at the glowing doorway."],
}

const domain = location.hostname.replace(/^www\./, '')
export const urlJuego = ['boiravic.cat','boiragame.com'].includes(domain) ? 'https://game.' + domain + '/' : 'https://game.boiravic.cat/'

const key = 'boira.web.idioma'
const locales = ['es', 'ca', 'en']
let idioma
const elementos = [...document.querySelectorAll('[data-t],[data-a]')].map(el => {
  const prop = el.dataset.a ? 'ariaLabel' : 'textContent'
  const id = el.dataset.t || el.dataset.a
  const texto = el.dataset.a ? el.getAttribute('aria-label') : el.textContent
  return {el, id, prop, opciones:[texto, ...idiomas[id]]}
})

export function traduce(key) {
  const index = locales.indexOf(idioma)
  return (mensajes[key] ?? elementos.find(item => item.id === key)?.opciones)?.[index] ?? key
}

export function inicial() {
  let pref
  try { pref = localStorage.getItem(key) } catch {}
  if (locales.includes(pref)) return pref
  const browser = navigator.language.slice(0, 2)
  return locales.includes(browser) ? browser : 'ca'
}

export function traducirPagina(locale) {
  idioma = locale
  document.documentElement.lang = idioma
  const index = locales.indexOf(idioma)
  for (const {el, prop, opciones} of elementos) {
    if (prop === 'ariaLabel') el.setAttribute('aria-label', opciones[index])
    else el.textContent = opciones[index]
  }
}
export function cambiar(locale) {
  traducirPagina(locale)
  document.querySelector('#sonido').title = traduce('sound')
  document.querySelector('#idioma span').textContent = idioma.toUpperCase()
  for (const item of document.querySelectorAll('[data-lang]')) {
    item.setAttribute('aria-pressed', item.dataset.lang === idioma)
  }
  const link = 'mailto:ivan@MnLabs.ai?subject=' + encodeURIComponent(traduce('subject')) +
    '&body=' + encodeURIComponent(traduce('prompt') + '\n\n')
  for (const a of document.querySelectorAll('.contact a')) a.href = link
  const lema = traduce('tag1') + ' ' + traduce('tag2')
  document.querySelector('[name="description"]').content = lema + ' ' + traduce('install')
  try { localStorage.setItem(key, idioma) } catch {}
}
