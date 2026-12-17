import { inicial, traducirPagina, urlJuego } from '../idiomas.js'

// Kit de prensa, relativo a /press/ o como URL. Vacío, la página muestra el aviso de preparación.
const archivo = 'boira-press-kit.zip'

traducirPagina(inicial())
document.title = 'Boira · ' + document.querySelector('h1').textContent
document.querySelector('.play').href = urlJuego
if (archivo) {
  const link = document.querySelector('[download]')
  link.href = archivo
  link.hidden = false
  document.querySelector('.status').hidden = true
}
