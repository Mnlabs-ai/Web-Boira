import { cambiar, inicial, urlJuego } from './idiomas.js'
import { prepareComparison, enterComparison, describeComparison } from './comparador.js'
import { evento } from './analitica.js'

const $ = selector => document.querySelector(selector)
const all = selector => [...document.querySelectorAll(selector)]
const root = document.documentElement
const chapters = all('main > section')
const small = matchMedia('(max-width:760px) and (orientation:portrait),(max-aspect-ratio:9/10)')
const reduced = matchMedia('(prefers-reduced-motion:reduce)')
const clamp = x => Math.max(0, Math.min(1, x))
function smooth(a, b, x) {
  const u = clamp((x-a)/(b-a))
  return u*u*(3-2*u)
}
for (const a of all('.play')) {
  a.href = urlJuego
  const ubicacion = a.closest('header') ? 'cabecera' : a.closest('#inicio') ? 'portada' : 'cierre'
  a.addEventListener('click', () => evento('jugar', {ubicacion}))
}
document.querySelector('.follow').addEventListener('click', () => evento('seguir_instagram'))
for (const a of all('.contact a')) a.addEventListener('click', () => evento('contacto_comercio', {method: 'email'}))
cambiar(inicial())
describeComparison()

// Los enlaces de sección funcionan también con el historial y un enlace directo.
const popups = [[$('.toggle'), $('#capitulos')], [$('#idioma'), $('#lenguas')]]
function dismiss(focus = false) {
  for (const [btn, panel] of popups) {
    if (btn.getAttribute('aria-expanded') === 'true' && focus) btn.focus({preventScroll:true})
    btn.setAttribute('aria-expanded', 'false')
    if (panel.id === 'lenguas') panel.hidden = true
  }
}
for (const [btn,panel] of popups) {
  btn.addEventListener('click', () => {
    const open = btn.getAttribute('aria-expanded') === 'false'
    dismiss()
    btn.setAttribute('aria-expanded', open)
    if (panel.id === 'lenguas') panel.hidden = !open
  })
}
document.addEventListener('click', e => {
  if (!e.target.closest('header') || e.target.closest('a')) dismiss()
})
document.addEventListener('focusin', e => { if (!e.target.closest('header')) dismiss() })
document.addEventListener('keydown', e => { if (e.key === 'Escape') dismiss(true) })
for (const button of all('[data-lang]')) button.addEventListener('click', () => {
  cambiar(button.dataset.lang)
  evento('cambio_idioma', {idioma: button.dataset.lang})
  describeComparison()
  dismiss(true)
  measure()
})

// La banda sonora se descarga al activarla.
const music = new Audio()
music.preload = 'none'
music.loop = true
music.volume = .35
const sound = $('#sonido')
const soundKey = 'boira.web.sonido'
let audioOn = false
function effect(name) {
  const fx = new Audio('sonido/' + name + '.mp3')
  fx.volume = .65
  fx.play().catch(() => {})
}
async function setAudio(on, save = true) {
  audioOn = on
  if (save) {
    try { localStorage.setItem(soundKey, on ? '1' : '0') } catch {}
  }
  if (on) {
    if (!music.src) music.src = 'sonido/plaza.mp3'
    try { await music.play() } catch { audioOn = false }
  } else music.pause()
  sound.setAttribute('aria-pressed', audioOn)
}
sound.addEventListener('click', () => setAudio(!audioOn))
try {
  if (localStorage.getItem(soundKey) === '1') {
    // Safari requiere un gesto para reanudar la preferencia del usuario.
    const resume = e => {
      if (!e.target.closest('#sonido')) setAudio(true, false)
      document.removeEventListener('pointerdown', resume)
      document.removeEventListener('keydown', resume)
    }
    document.addEventListener('pointerdown', resume)
    document.addEventListener('keydown', resume)
  }
} catch {}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) music.pause()
  else if (audioOn) setAudio(true, false)
})

let current = -1
const vistas = new Set()
let layer = -1
let animated = false
let positions = []
let heights = []
let crosses = []
let ticking = false
let engine
let loading = false
const hint = $('.scroll-hint')
const steps = all('#mapa .steps button')
const places = all('.stops button')
const stops = [.04,.35,.65,.96]
const mapLayers = all('#mapa .layers > div')
const posters = all('.atlas img')
const legend = $('#leyenda')
const map = $('#mapa')
const tour = $('#vic')
const comparison = $('#vic-real')
const routeImages = all('.route img')
const placeName = $('#descubre')
let wasY = -1
let stop = -1

function updateNavigation() {
  const chapter = chapters[current]
  const section = ({leyenda:'leyenda',mapa:'mapa',vic:'vic','vic-real':'vic-real',juego:'vic-real',pc:'pc',novedades:'pc',proyecto:'proyecto',presentacion:'proyecto',niebla:'proyecto',comercio:'comercio'})[chapter.id]
  for (const a of all('#capitulos a')) {
    if (a.hash === '#' + section) a.setAttribute('aria-current','location')
    else a.removeAttribute('aria-current')
  }
}
function selectLayer(index) {
  if (index === layer) return
  layer = index
  mapLayers.forEach((text, i) => {
    text.setAttribute('aria-hidden',i !== index)
    steps[i].setAttribute('aria-pressed', i === index)
    posters[i].style.opacity = i === index ? 1 : 0
  })
}
function locationMark(i) {
  if (stop === i) return
  stop = i
  placeName.textContent = places[i].title
  places.forEach((b,j) => {
    b.setAttribute('aria-pressed', i === j)
    routeImages[j].style.opacity = i === j ? 1 : 0
  })
}
function walk(p) {
  // La cámara visita los cuatro hitos. El nombre cambia por encima de los tejados.
  const leg = p < stops[1] ? 0 : p < stops[2] ? 1 : 2
  const x = clamp((p-stops[leg]) / (stops[leg+1]-stops[leg]))
  const index = leg + Number(x >= .5)
  locationMark(index)
  tour.style.setProperty('--travel', ((leg+x)/3)*100+'%')
  tour.style.setProperty('--title', smooth(.015,.23,Math.abs(.5-x)))
  if (!engine?.live()) {
    const mix = smooth(.32,.68,x)
    routeImages[leg].style.opacity = 1-mix
    routeImages[leg+1].style.opacity = mix
  }
}
function gotoPoint(el, progress) {
  const index = chapters.indexOf(el)
  window.scrollTo({top:positions[index] + progress * (heights[index]-crosses[index]), behavior:'smooth'})
}
steps.forEach((b,i) => b.addEventListener('click', () => {
  if (!animated) return selectLayer(i)
  gotoPoint(map, [.23,.61,.955][i])
}))
places.forEach((b,i) => b.addEventListener('click', () => {
  if (animated) gotoPoint(tour,stops[i])
  else walk(stops[i])
}))

// La versión para PC. En la primera captura, el avance cambia la foto real por el juego.
const pc = $('#pc')
const pcSteps = all('#pc .steps button')
const pcCaptions = all('#pc .layers > div')
const pcShots = all('.pc-shots > *')
let pcShot = -1
function selectPC(index) {
  if (index === pcShot) return
  pcShot = index
  pc.dataset.shot = index
  pcCaptions.forEach((text,i) => {
    text.setAttribute('aria-hidden', i !== index)
    pcSteps[i].setAttribute('aria-pressed', i === index)
    pcShots[i].classList.toggle('on', i === index)
  })
}
function browsePC(p) {
  pc.style.setProperty('--wipe', smooth(.05,.26,p))
  // Una banda de margen evita alternar rótulos al frenar justo entre dos capturas.
  const limits = [.34,.52,.69,.85].map((limit,i) => limit + (pcShot > i ? -.01 : .01))
  selectPC(limits.filter(limit => p >= limit).length)
}
pcSteps.forEach((b,i) => b.addEventListener('click', () => {
  if (animated) gotoPoint(pc, [.155,.43,.605,.77,.94][i])
  else selectPC(i)
}))

// La rueda mueve la galería. Elegir una miniatura sitúa el recorrido en
// esa captura, de modo que el siguiente gesto continúa desde la misma imagen.
const gallery = $('#juego')
const strip = $('.thumbnails')
const captions = all('.shot-copy > div')
const thumbs = all('.thumbnails button')
const shots = thumbs.map(button => {
  const preview = new Image(256,144)
  preview.alt = ''
  preview.dataset.src = 'mini-' + button.dataset.shot
  button.append(preview)
  const img = preview.cloneNode()
  img.width = 1920
  img.height = 1080
  $('.screen').append(img)
  return img
})
const viewer = $('#captura')
const enlarged = viewer.querySelector('img')
const viewport = $('.full-shot')
const zoom = $('#captura .zoom')
let selected = -1

// Las ocho miniaturas dan una vista inmediata. Solo la captura elegida y
// sus vecinas se sustituyen por la versión Full HD durante el recorrido.
function loadShot(i) {
  const img = shots[i]
  if (!img || img.dataset.full) return
  img.dataset.full = 'true'
  img.fetchPriority = i === selected ? 'auto' : 'low'
  img.src = 'imagenes/partida-' + thumbs[i].dataset.shot + '.webp'
}

function centerThumb() {
  const button = thumbs[selected]
  if (!button || strip.scrollWidth <= strip.clientWidth) return
  const left = button.offsetLeft + (button.offsetWidth - strip.clientWidth) / 2
  strip.scrollTo({left,behavior:reduced.matches ? 'instant' : 'smooth'})
}

function selectShot(i) {
  if (selected === i) return
  selected = i
  loadShot(i)
  if (!navigator.connection?.saveData) {
    loadShot(i + 1)
    loadShot(i - 1)
  }
  $('.shot-number').textContent = (i + 1) + ' / ' + shots.length
  shots.forEach((img,j) => {
    img.setAttribute('aria-hidden', i !== j)
    captions[j].setAttribute('aria-hidden', i !== j)
    thumbs[j].setAttribute('aria-pressed', i === j)
  })
  centerThumb()
}
function positionShot() {
  const index = chapters.indexOf(gallery)
  const p = (selected + .5) / shots.length
  const top = positions[index] + p * (heights[index] - crosses[index])
  window.scrollTo({top,behavior:'instant'})
  displayY = scrollY
  draw()
}
function setZoom(on, x = Number(thumbs[selected].dataset.focus ?? .5), y = .6) {
  zoom.setAttribute('aria-pressed', on)
  viewport.classList.toggle('zoomed', on)
  if (on) {
    viewport.scrollLeft = viewport.scrollWidth * x - viewport.clientWidth / 2
    viewport.scrollTop = viewport.scrollHeight * y - viewport.clientHeight / 2
  }
}
zoom.addEventListener('click', () => setZoom(!viewport.classList.contains('zoomed')))
enlarged.addEventListener('click', e => {
  setZoom(!viewport.classList.contains('zoomed'), e.offsetX / enlarged.width, e.offsetY / enlarged.height)
})
function showShot(i) {
  const next = (i + shots.length) % shots.length
  const changed = selected !== next
  selectShot(next)
  if (viewer.open) {
    setZoom(false)
    enlarged.src = shots[selected].src
    enlarged.alt = thumbs[selected].getAttribute('aria-label')
    $('.viewer-controls span').textContent = (selected + 1) + ' / ' + shots.length
  }
  if (animated && changed) positionShot()
}
function browseShots(p) {
  if (selected < 0) return
  const pos = p * shots.length
  if (pos < selected - .025 || pos > selected + 1.025) {
    selectShot(Math.min(shots.length - 1, Math.floor(pos)))
  }
}
thumbs.forEach((button,i) => button.addEventListener('click', () => showShot(i)))
for (const button of all('.screen,.expand')) button.addEventListener('click', () => {
  viewer.showModal()
  showShot(selected)
})
$('#captura .prev').addEventListener('click', () => showShot(selected - 1))
$('#captura .next').addEventListener('click', () => showShot(selected + 1))
viewer.addEventListener('click', e => {
  if (e.target.closest('.dismiss') || e.target === viewer) viewer.close()
})
document.addEventListener('keydown', e => {
  if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return
  if (viewer.open ? e.target === viewport : !gallery.contains(e.target)) return
  if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
  e.preventDefault()
  showShot(selected + (e.key === 'ArrowLeft' ? -1 : 1))
  if (e.target.closest('.thumbnails')) thumbs[selected].focus({preventScroll:true})
})
for (const surface of [$('.screen'), enlarged]) {
  let start
  surface.addEventListener('touchstart', e => {
    start = e.touches.length === 1 && !surface.closest('.zoomed') ? e.touches[0] : null
  }, {passive:true})
  surface.addEventListener('touchend', e => {
    if (!start) return
    const dx = e.changedTouches[0].clientX - start.clientX
    const dy = e.changedTouches[0].clientY - start.clientY
    start = null
    if (Math.abs(dx) > Math.max(38,Math.abs(dy)*1.6)) showShot(selected + (dx < 0 ? 1 : -1))
  }, {passive:true})
}

function prepare(chapter) {
  if (chapter === comparison) prepareComparison()
  for (const img of chapter.querySelectorAll('img[data-src]')) {
    img.src = 'imagenes/' + img.dataset.src + '.webp'
    img.removeAttribute('data-src')
  }
  if (chapter === gallery && selected < 0) {
    const index = chapters.indexOf(gallery)
    const p = clamp((scrollY - positions[index]) / (heights[index] - crosses[index]))
    selectShot(animated ? Math.min(shots.length - 1, Math.floor(p * shots.length)) : 0)
  }
}
async function load3D() {
  if (loading || !animated || navigator.connection?.saveData) return
  loading = true
  try {
    // Pintar la portada y habilitar el menú antes de iniciar la GPU.
    if (!scrollY) {
      await $('#inicio .back').decode().catch(() => {})
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    }
    $('#inicio .mist').classList.add('ready')
    const canvas = document.createElement('canvas')
    const context = canvas.getContext('webgl2',{alpha:false,antialias:true,powerPreference:'low-power'})
    if (!context) return
    const {createRenderer} = await import('./escena.js')
    engine = createRenderer(draw,stops,canvas,context)
    draw()
  } catch (error) {
    console.info('Boira · Vista en imágenes', error.message)
  }
}
const near = new IntersectionObserver(entries => {
  for (const {target, isIntersecting} of entries) if (isIntersecting) {
    prepare(target)
    near.unobserve(target)
  }
}, {rootMargin:Math.round(innerHeight*.85)+'px 0px'})
// En reposo en el puente solo hace falta la portada. Las visitas por ancla
// también pasan por prepare() al cambiar de capítulo.
chapters.forEach(el => { if (el !== legend) near.observe(el) })

function measure() {
  animated = !reduced.matches && innerHeight >= 340 && innerWidth >= 310
  root.classList.toggle('motion',animated)
  for (const el of chapters) {
    const length = el.dataset.length || 1
    el.style.setProperty('--length', length)
  }
  positions = chapters.map(el => el.offsetTop)
  heights = chapters.map(el => el.offsetHeight)
  const screenHeight = legend.offsetHeight
  crosses = heights.map((h,i) => {
    if (chapters[i] === legend) return h
    if (chapters[i] === map) return 1.58 * screenHeight
    return Math.min(screenHeight * .63,h * .46)
  })
  if (!animated) {
    for (const section of chapters) {
      section.inert = false
      section.classList.remove('entering')
    }
    selectLayer(Math.max(0,layer))
    walk(stops[Math.max(0,stop)])
    selectPC(Math.max(0,pcShot))
    pc.style.removeProperty('--wipe')
  } else {
    for (const [i,section] of chapters.entries()) section.inert = i !== current
  }
  if (!animated || current < 0) displayY = Math.max(0,scrollY)
  if (animated && viewer.open) positionShot()
  centerThumb()
  draw()
}

// Un reloj para el texto y la geometría. El navegador conserva la rueda, el
// desplazamiento táctil, las anclas, el teclado y el historial de la página.
let displayY = 0
let previous = 0
let dirty = true
const touch = matchMedia('(pointer:coarse)')
function draw() {
  dirty = true
  schedule()
}
function schedule(){
  if (ticking || document.hidden) return
  ticking = true
  requestAnimationFrame(tick)
}
function tick(time) {
  ticking = false
  if (document.hidden) return
  const target = Math.max(0,scrollY)
  const diff = target-displayY
  const delta = previous ? Math.min(500,Math.max(1,time-previous)) : 16.67
  previous = time
  const moving = Math.abs(diff) > .25
  const ease = touch.matches ? 38 : 86
  if (!animated || !moving || Math.abs(diff) > innerHeight*1.6) displayY = target
  else displayY += diff * -Math.expm1(-delta/ease)
  const changed = dirty || displayY !== wasY
  dirty = false
  if (changed) update(displayY)
  const live = engine?.render(time,changed)
  if (displayY !== target || live) schedule()
  else previous = 0
}
document.addEventListener('visibilitychange',()=>{
  if (!document.hidden) {previous=0;draw()}
})

function chapterAt(y) {
  let index = positions.length - 1
  while (index > 0 && positions[index] > y) index--
  return index
}
function update(y) {
  if (hint.classList.contains('initial') && y > 3) {
    hint.classList.remove('initial')
    near.observe(legend)
  }
  const vh = innerHeight
  const pos = chapterAt(y)
  const length = heights[pos] - crosses[pos]
  const inCross = pos < chapters.length-1 ? clamp((y - positions[pos] - length) / crosses[pos]) : 0
  // Desde la leyenda el primer píxel de scroll ya empieza a apartar la niebla.
  const enter = chapters[pos] === legend ? inCross : smooth(0,1,inCross)
  const active = animated ? pos + Number(enter >= .52) : chapterAt(y + .45 * vh)
  const moved = active !== current
  if (moved) {
    current = active
    prepare(chapters[current])
    if (chapters[current] === comparison) enterComparison()
    if (chapters[current] === gallery) prepare($('#proyecto'))
    if (audioOn && chapters[current].id === 'leyenda') effect('campana')
    const seccion = chapters[current].id
    if (!vistas.has(seccion) && evento('seccion_vista', {seccion})) vistas.add(seccion)
    dismiss()
    updateNavigation()
  }
  wasY = y
  let progress = 0
  let render = null
  for (const [i,chapter] of chapters.entries()) {
    const visible = i === pos || (i === pos+1 && inCross > 0)
    if (animated) {
      if (moved) chapter.inert = i !== current
      chapter.classList.toggle('show',visible)
      chapter.classList.toggle('current',i === current)
      if (!visible) continue
      chapter.classList.toggle('entering',i !== pos)
    } else if (i !== active) continue
    const p = i === pos && animated ? (chapter === legend ? enter : clamp((y - positions[pos])/length)) : 0
    const hide = i === pos && animated ? enter : 0
    const style = chapter.style
    style.setProperty('--exit', hide)
    style.setProperty('--enter', i === pos || !animated ? 1 : enter)
    style.setProperty('--pan', p + hide * .8)
    if (chapter === legend) {
      style.setProperty('--clear',hide)
    }
    if (chapter === map && animated) {
      // Una banda de margen evita alternar rótulos al frenar justo entre dos fases.
      const buildings = layer >= 1 ? .35 : .37
      const city = layer === 2 ? .736 : .756
      selectLayer(p < buildings ? 0 : p < city ? 1 : 2)
    }
    if (i === pos && ['inicio','leyenda','mapa','vic','jugar'].includes(chapter.id)) {
      render = chapter.id
      progress = p
    } else if (chapter.id === 'jugar' && i === pos+1) {
      render = 'jugar'
    }
    if (chapter === tour && animated) walk(p)
    if (chapter === gallery && animated) browseShots(p)
    if (chapter === pc && animated) browsePC(p)
    if (chapter.id === 'niebla') style.setProperty('--fog', animated ? .18 + .82*smooth(.05,.81,p) : 1)
  }
  if (render && animated) load3D()
  engine?.display(animated ? render : null, progress, small.matches, enter)
}

// El primer gesto queda a la vista. Después de cada pausa solo hay un aviso,
// incluso si se deja la página abierta. No se animan relojes entre fotogramas.
const hintDelay = 7000
let hintTimer
function resetHint() {
  clearTimeout(hintTimer)
  hint.classList.remove('remind')
  if (document.hidden || document.querySelector('dialog[open], header [aria-expanded=true]')) return
  hintTimer = setTimeout(() => {
    if (chapters[current]?.id === 'jugar' || scrollY + innerHeight >= root.scrollHeight - 2) return
    hint.classList.add('remind')
  }, hintDelay)
}
window.addEventListener('scroll', () => { resetHint(); draw() }, {passive:true})
window.addEventListener('pageshow', resetHint)
document.addEventListener('visibilitychange', resetHint)
document.addEventListener('click', resetHint)
comparison.addEventListener('input', resetHint)
document.addEventListener('keydown', resetHint)
document.addEventListener('close', resetHint, true)
resetHint()
window.addEventListener('resize', measure, {passive:true})
window.addEventListener('pageshow', measure)
reduced.addEventListener('change', measure)
small.addEventListener('change', measure)
measure()
// Conserva los enlaces a secciones anteriores del recorrido.
if (location.hash === '#esquila') history.replaceState(null,'','#mapa')
if (location.hash === '#plaza') history.replaceState(null,'','#presentacion')
if (location.hash) {
  document.getElementById(location.hash.slice(1))?.scrollIntoView()
  displayY = Math.max(0,scrollY)
}
document.fonts.ready.then(measure)
