import { inicial, traducirPagina, urlJuego } from '../idiomas.js'
import { evento } from '../analitica.js'

const idioma = inicial()
traducirPagina(idioma)
for (const article of document.querySelectorAll('article')) {
  article.hidden = article.lang !== idioma
  if (!article.hidden) document.title = 'Boira · ' + article.querySelector('h1').textContent
}
document.querySelector('.play').href = urlJuego
document.querySelector('.play').addEventListener('click', () => evento('jugar', {ubicacion: 'privacidad'}))
