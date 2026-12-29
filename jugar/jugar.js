import { inicial, traducirPagina, urlJuego } from '../idiomas.js'
import { evento } from '../analitica.js'

traducirPagina(inicial())
const play = document.querySelector('.play')
document.title = 'Boira · ' + document.querySelector('h1').textContent
play.href = urlJuego
play.addEventListener('click', () => evento('jugar', {ubicacion: 'pantalla_jugar'}))
document.querySelector('.watch').addEventListener('click', () => evento('ver_gameplay', {ubicacion: 'pantalla_jugar'}))

// El instalador para Windows está en el VPS, fuera de este repositorio:
// /home/boira/descargas/InstalarBoira.exe, que el servidor sirve en /descargas/ (ver README.md).
// Mientras no está, sigue el botón desactivado con «Próximamente».
const instalador = '/descargas/InstalarBoira.exe'
fetch(instalador, {method: 'HEAD', cache: 'no-store'})
  .then(respuesta => {
    if (!respuesta.ok) return
    const descarga = document.querySelector('.download.disponible')
    descarga.href = instalador
    descarga.hidden = false
    descarga.addEventListener('click', () => evento('descargar_pc', {ubicacion: 'pantalla_jugar'}))
    document.querySelector('button.download').hidden = true
    document.querySelector('.soon').hidden = true
    document.querySelector('[data-t="pcVersion"]').hidden = true
    document.querySelector('[data-t="pcReady"]').hidden = false
    // Sin firma digital, Control Inteligente de Aplicaciones de Windows 11 la bloquea.
    document.querySelector('.sin-firma').hidden = false
  })
  .catch(() => {})
