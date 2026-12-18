// Google Analytics 4 con consentimiento previo.
// Indica aquí el ID de medición del flujo web (G-XXXXXXXXXX). Mientras esté vacío
// no se descarga nada de Google ni aparece el aviso de cookies.
export const medicion = ''

const clave = 'boira.web.cookies'
const aviso = document.querySelector('#cookies')
let activa = false
let cargada = false

window.dataLayer = window.dataLayer || []
function gtag() { dataLayer.push(arguments) }

function leer() { try { return localStorage.getItem(clave) } catch {} }
function guardar(valor) { try { localStorage.setItem(clave, valor) } catch {} }

function activar() {
  activa = true
  window['ga-disable-' + medicion] = false
  gtag('consent', 'update', {analytics_storage: 'granted'})
  if (cargada) return
  cargada = true
  gtag('js', new Date())
  gtag('config', medicion, {allow_google_signals: false, allow_ad_personalization_signals: false})
  const script = document.createElement('script')
  script.async = true
  script.src = 'https://www.googletagmanager.com/gtag/js?id=' + medicion
  document.head.append(script)
}

// Al retirar el consentimiento se detiene la etiqueta y se borran sus cookies.
function desactivar() {
  activa = false
  window['ga-disable-' + medicion] = true
  gtag('consent', 'update', {analytics_storage: 'denied'})
  const partes = location.hostname.split('.')
  const dominios = partes.slice(0, -1).map((_, i) => '.' + partes.slice(i).join('.'))
  for (const cookie of document.cookie.split(';')) {
    const nombre = cookie.split('=')[0].trim()
    if (!nombre.startsWith('_ga')) continue
    document.cookie = nombre + '=; Max-Age=0; path=/'
    for (const dominio of dominios) document.cookie = nombre + '=; Max-Age=0; path=/; domain=' + dominio
  }
}

function decidir(acepta) {
  guardar(acepta ? 'si' : 'no')
  aviso.hidden = true
  if (acepta) activar()
  else if (activa) desactivar()
}

export function evento(nombre, datos = {}) {
  if (activa) gtag('event', nombre, datos)
  return activa
}

if (medicion && aviso) {
  gtag('consent', 'default', {analytics_storage: 'denied', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied'})
  for (const boton of aviso.querySelectorAll('[data-cookies]')) {
    boton.addEventListener('click', () => decidir(boton.dataset.cookies === 'si'))
  }
  for (const boton of document.querySelectorAll('.ajustes-cookies')) {
    boton.hidden = false
    boton.addEventListener('click', () => {
      aviso.hidden = false
      aviso.querySelector('button').focus({preventScroll: true})
    })
  }
  const elegido = leer()
  if (elegido === 'si') activar()
  else if (elegido !== 'no') aviso.hidden = false
}
