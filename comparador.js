// El visor se comparte entre la escena y la ampliación. Cada lugar conserva
// la pareja de imágenes descargada, también al cambiar el idioma.
const section = document.querySelector('#vic-real')
const places = [...section.querySelectorAll('[data-place]')]
const slot = section.querySelector('#alojamiento')
const frame = slot.querySelector('#visor')
const stage = frame.querySelector('.view')
const line = frame.querySelector('#linea')
const edges = [...frame.querySelectorAll('[data-edge]')]
const modal = document.querySelector('#ampliacion')
const expand = frame.querySelector('.enlarge')
const name = frame.querySelector('.here')
const count = section.querySelector('.counter')
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const pairs = new Map()
let selected = 0
let visible
let animation
let hint
let interacted = false

function loadPair(index) {
  const key = places[index].dataset.place
  if (!pairs.has(key)) {
    const pair = document.createElement('div')
    pair.className = 'pair'
    pair.dataset.view = key
    const game = new Image(1920,1440)
    const photo = new Image(1280,960)
    game.alt = photo.alt = ''
    game.src = 'imagenes/boira-' + key + '.webp'
    photo.src = 'imagenes/real-' + key + '.jpg'
    pair.append(game, photo)
    // Se mantiene la imagen anterior hasta poder mostrar las dos caras juntas.
    pairs.set(key, Promise.all([game.decode(),photo.decode()]).then(() => pair))
  }
  return pairs.get(key)
}

async function reveal(index) {
  stage.setAttribute('aria-busy','true')
  try {
    const pair = await loadPair(index)
    if (selected !== index || visible === pair) return
    if (!pair.isConnected) stage.prepend(pair)
    visible?.classList.remove('show-pair')
    visible = pair
    pair.classList.add('show-pair')
  } catch {
    // Conserva el lugar anterior si falla la red. Otro toque reintenta la carga.
    pairs.delete(places[index].dataset.place)
    if (selected === index && visible) {
      choose(places.findIndex(place => place.dataset.place === visible.dataset.view))
    }
  } finally {
    if (selected === index) stage.removeAttribute('aria-busy')
  }
}

function home() {
  return Number(places[selected].dataset.split ?? 50)
}
export function describeComparison() {
  const pct = line.valueAsNumber
  line.setAttribute('aria-valuetext', name.textContent + ', ' +
    pct + '% ' + edges[0].textContent.trim() + ', ' + (100-pct) + '% ' + edges[1].textContent.trim())
}
function split(value) {
  frame.style.setProperty('--split', value + '%')
  const pct = Math.round(value)
  if (line.valueAsNumber !== pct) line.value = pct
  for (const edge of edges) edge.setAttribute('aria-pressed', Number(edge.dataset.edge) === value)
  describeComparison()
}
function cancel() {
  clearTimeout(hint)
  cancelAnimationFrame(animation)
}
function animate(duration, position) {
  cancel()
  const start = performance.now()
  function tick(now) {
    const t = Math.max(0, Math.min(1, (now-start)/duration))
    split(position(t))
    if (t < 1) animation = requestAnimationFrame(tick)
  }
  animation = requestAnimationFrame(tick)
}
function glide(to) {
  cancel()
  const from = line.valueAsNumber
  if (reduced.matches || from === to) return split(to)
  animate(340, t => from + (to-from) * (1-Math.cos(Math.PI*t)) / 2)
}

export function prepareComparison() {
  if (!visible && !stage.hasAttribute('aria-busy')) reveal(selected)
}
export function enterComparison() {
  if (interacted || reduced.matches) return
  hint = setTimeout(() => {
    if (visible && !interacted && !section.inert && !document.hidden) {
      interacted = true
      animate(1850, t => 50 + 11 * Math.sin(Math.PI*t*2) * Math.sin(Math.PI*t))
    }
  }, 760)
}

function choose(index) {
  selected = (index + places.length) % places.length
  places.forEach((place,i) => place.setAttribute('aria-pressed',i === selected))
  name.textContent = places[selected].querySelector('span').textContent
  count.textContent = [selected+1,places.length].map(n => String(n).padStart(2,'0')).join(' / ')
  glide(home())
  reveal(selected)
}
for (const [i,place] of places.entries()) {
  place.addEventListener('click', () => choose(i))
  place.addEventListener('keydown', e => {
    const next = {ArrowUp:i-1,ArrowDown:i+1,ArrowLeft:i-1,ArrowRight:i+1,Home:0,End:places.length-1}[e.key]
    if (next === undefined) return
    e.preventDefault()
    choose(next)
    places[selected].focus({preventScroll:true})
  })
}
for (const button of frame.querySelectorAll('[data-step]')) {
  button.addEventListener('click', () => choose(selected + Number(button.dataset.step)))
}
for (const edge of edges) {
  edge.addEventListener('click', () => {
    const target = Number(edge.dataset.edge)
    glide(line.valueAsNumber === target ? home() : target)
  })
}
function interact() {
  interacted = true
  cancel()
}
for (const type of ['pointerdown','keydown']) section.addEventListener(type, interact, true)
line.addEventListener('pointerdown', interact)
line.addEventListener('input', () => {
  interact()
  split(line.valueAsNumber)
})
line.addEventListener('keydown', e => {
  interact()
  if (e.key === ' ' || e.key === 'Enter') {
    e.preventDefault()
    glide(home())
  }
})

expand.addEventListener('click', () => {
  modal.append(frame)
  modal.showModal()
  line.focus({preventScroll:true})
})
frame.querySelector('.shrink').addEventListener('click', () => modal.close())
modal.addEventListener('click', e => {
  if (e.target === modal) modal.close()
})
modal.addEventListener('close', () => {
  slot.append(frame)
  expand.focus({preventScroll:true})
})
