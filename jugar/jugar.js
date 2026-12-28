import { inicial, traducirPagina, urlJuego } from '../idiomas.js'
import { evento } from '../analitica.js'

traducirPagina(inicial())
const play = document.querySelector('.play')
document.title = 'Boira · ' + document.querySelector('h1').textContent
play.href = urlJuego
play.addEventListener('click', () => evento('jugar', {ubicacion: 'pantalla_jugar'}))
