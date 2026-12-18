// Google Analytics 4. Indica aquí el ID de medición del flujo web (G-XXXXXXXXXX), el mismo que en el
// juego (game/src/core/analitica.ts). Mientras esté vacío no se descarga nada de Google.
export const medicion = 'G-NPK4D9P7YR'

window.dataLayer = window.dataLayer || []
function gtag() { dataLayer.push(arguments) }

if (medicion) {
  gtag('js', new Date())
  gtag('config', medicion, {allow_google_signals: false, allow_ad_personalization_signals: false})
  const script = document.createElement('script')
  script.async = true
  script.src = 'https://www.googletagmanager.com/gtag/js?id=' + medicion
  document.head.append(script)
}

export function evento(nombre, datos = {}) {
  if (medicion) gtag('event', nombre, datos)
  return Boolean(medicion)
}
