import { inicial, traducirPagina, urlJuego } from '../idiomas.js'
import { evento } from '../analitica.js'

// Cuando esté publicado, indicar aquí el archivo relativo a /press/ o su URL.
const archivo = ''

traducirPagina(inicial())
document.title = 'Boira · ' + document.querySelector('h1').textContent
document.querySelector('.play').href = urlJuego
document.querySelector('.play').addEventListener('click', () => evento('jugar', {ubicacion: 'prensa'}))
if (archivo) {
  const link = document.querySelector('[download]')
  link.href = archivo
  link.hidden = false
  document.querySelector('.status').hidden = true
}
