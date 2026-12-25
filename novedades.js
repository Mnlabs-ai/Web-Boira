// Lista de novedades de la versión para PC. Los correos se guardan en Brevo, nunca en este repositorio.
// Brevo pide confirmar cada alta con un enlace y pone el enlace de baja en todos los envíos.
import { traduce } from './idiomas.js'
import { evento } from './analitica.js'

// Dirección del formulario de Brevo (https://XXXX.sibforms.com/serve/XXXX, ver README.md). No es secreta.
// Mientras esté vacía, en lugar del formulario sale un botón para pedir el aviso por correo.
const alta = ''

const form = document.querySelector('#suscripcion')
const mail = document.querySelector('.mail-me')
const status = document.querySelector('.form-status')
const button = form.querySelector('button')
let state = ''

export function describeSubscription() {
  status.textContent = state && traduce(state)
}
function show(next) {
  state = next
  status.dataset.state = next
  describeSubscription()
}

form.hidden = !alta
mail.hidden = Boolean(alta)
mail.addEventListener('click', () => evento('suscripcion', {method: 'email'}))

form.addEventListener('submit', async e => {
  e.preventDefault()
  if (button.disabled) return
  const data = new FormData(form)
  data.set('locale', document.documentElement.lang)
  button.disabled = true
  show('sending')
  try {
    // El campo trampa viaja con el alta: Brevo descarta los envíos que lo traen relleno.
    const response = await fetch(alta + '?isAjax=1', {method: 'POST', body: data})
    const reply = await response.json()
    if (!response.ok || !reply.success) throw new Error(response.status)
    form.hidden = true
    show('subscribed')
    evento('suscripcion', {method: 'formulario'})
  } catch {
    show('notSent')
  } finally {
    button.disabled = false
  }
})
