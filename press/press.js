import { inicial, traducirPagina, urlJuego } from '../idiomas.js'
import { evento } from '../analitica.js'

// El kit está en el VPS, fuera de este repositorio: /home/boira/descargas/boira-press.zip, que
// el servidor sirve en /descargas/ (ver README.md). El botón solo sale si el archivo existe.
const archivo = '/descargas/boira-press.zip'
// Nombre con el que se guarda en el ordenador de quien lo descarga.
const nombreDescarga = 'PressKIT - Boiravic.cat.zip'

traducirPagina(inicial())
document.title = 'Boira · ' + document.querySelector('h1').textContent
document.querySelector('.play').href = urlJuego
document.querySelector('.play').addEventListener('click', () => evento('jugar', {ubicacion: 'prensa'}))
fetch(archivo, {method: 'HEAD', cache: 'no-store'})
  .then(respuesta => {
    if (!respuesta.ok) return
    const link = document.querySelector('[download]')
    link.href = archivo
    link.download = nombreDescarga
    link.hidden = false
    link.addEventListener('click', () => evento('descargar_kit', {ubicacion: 'prensa'}))
    document.querySelector('.status').hidden = true
  })
  .catch(() => {})
