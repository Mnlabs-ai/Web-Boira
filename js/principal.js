// Web de Boira: idioma, sonido, scroll y la escena 3D.
import { TEXTOS, idiomaDelNavegador } from './textos.js';

const raiz = document.documentElement;
const CORREO = 'ivan@mnlabs.ai';

// ---------- Idioma ----------
let idioma = 'es';
function idiomaInicial() {
  try {
    const guardado = localStorage.getItem('boira.web.idioma');
    if (guardado && TEXTOS[guardado]) return guardado;
  } catch {}
  return idiomaDelNavegador();
}
function ponerIdioma(nuevo) {
  idioma = nuevo;
  const t = TEXTOS[idioma];
  raiz.lang = idioma;
  for (const el of document.querySelectorAll('[data-t]')) {
    const texto = t[el.dataset.t];
    if (texto !== undefined) el.innerHTML = texto;
  }
  for (const b of document.querySelectorAll('[data-idioma]')) {
    b.setAttribute('aria-pressed', String(b.dataset.idioma === idioma));
  }
  for (const el of document.querySelectorAll('[data-t-titulo]')) {
    el.title = t[el.dataset.tTitulo];
  }
  for (const a of document.querySelectorAll('[data-correo]')) {
    a.href = `mailto:${CORREO}?subject=${encodeURIComponent(t['correo.asunto'])}&body=${encodeURIComponent(t['correo.cuerpo'])}`;
  }
  crearEtiquetas();
  try {
    localStorage.setItem('boira.web.idioma', idioma);
  } catch {}
}
for (const b of document.querySelectorAll('[data-idioma]')) {
  b.addEventListener('click', () => ponerIdioma(b.dataset.idioma));
}

// ---------- Sonido ----------
// Apagado al entrar. Se enciende con el botón o al tocar la campana.
const sonido = { activo: false, ctx: null, buffers: {}, ambiente: null, gananciaAmbiente: null };
const botonSonido = document.querySelector('.sonido');
async function prepararAudio() {
  if (sonido.ctx) return;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return;
  sonido.ctx = new Ctx();
  const cargar = async (nombre) => {
    try {
      const r = await fetch(`/sonidos/${nombre}.mp3`);
      sonido.buffers[nombre] = await sonido.ctx.decodeAudioData(await r.arrayBuffer());
    } catch {}
  };
  await Promise.all(['campana_sala_1', 'campana_sala_2', 'campana_lejana', 'amb_niebla_densa', 'amb_viento_bajo'].map(cargar));
}
function sonar(nombre, volumen = 1) {
  const b = sonido.buffers[nombre];
  if (!sonido.ctx || !b) return;
  const fuente = sonido.ctx.createBufferSource();
  const g = sonido.ctx.createGain();
  g.gain.value = volumen;
  fuente.buffer = b;
  fuente.connect(g).connect(sonido.ctx.destination);
  fuente.start();
}
function arrancarAmbiente() {
  if (!sonido.ctx || sonido.ambiente) return;
  const g = sonido.ctx.createGain();
  g.gain.value = 0;
  g.connect(sonido.ctx.destination);
  const fuentes = ['amb_niebla_densa', 'amb_viento_bajo'].map((n, i) => {
    const b = sonido.buffers[n];
    if (!b) return null;
    const f = sonido.ctx.createBufferSource();
    f.buffer = b;
    f.loop = true;
    const gi = sonido.ctx.createGain();
    gi.gain.value = i === 0 ? 0.9 : 0.35;
    f.connect(gi).connect(g);
    f.start();
    return f;
  });
  sonido.ambiente = fuentes;
  sonido.gananciaAmbiente = g;
}
async function ponerSonido(activo) {
  sonido.activo = activo;
  botonSonido.setAttribute('aria-pressed', String(activo));
  if (activo) {
    await prepararAudio();
    if (!sonido.ctx) return;
    await sonido.ctx.resume();
    arrancarAmbiente();
    sonido.gananciaAmbiente?.gain.setTargetAtTime(0.5, sonido.ctx.currentTime, 0.8);
  } else if (sonido.ctx) {
    sonido.gananciaAmbiente?.gain.setTargetAtTime(0, sonido.ctx.currentTime, 0.3);
  }
}
botonSonido.addEventListener('click', () => ponerSonido(!sonido.activo));

// ---------- Scroll: de la posición de la página a la línea de tiempo T de la escena ----------
const secciones = [...document.querySelectorAll('[data-escena]')];
const fijadas = [...document.querySelectorAll('.fijada')];
const rotulos = fijadas.map((s) => ({ s, els: [...s.querySelectorAll('[data-de]')] }));
// Cada sección suma 1 a T. En las fijadas, T avanza mientras están fijas y se queda quieto mientras
// salen de pantalla, así los rótulos y la escena van a la par.
let puntos = [];
let alto = window.innerHeight;
function medir() {
  alto = window.innerHeight;
  puntos = [];
  secciones.forEach((s, i) => {
    const top = s.getBoundingClientRect().top + window.scrollY;
    puntos.push([top, i]);
    if (s.classList.contains('fijada')) puntos.push([top + s.offsetHeight - alto, i + 1]);
  });
  puntos.push([document.documentElement.scrollHeight - alto, secciones.length]);
}
function tiempoEn(y) {
  if (y <= puntos[0][0]) return puntos[0][1];
  for (let i = 1; i < puntos.length; i++) {
    const [y0, t0] = puntos[i - 1], [y1, t1] = puntos[i];
    if (y < y1) return y1 > y0 ? t0 + ((y - y0) / (y1 - y0)) * (t1 - t0) : t1;
  }
  return puntos[puntos.length - 1][1];
}
const estado = { T: 0, puntero: { x: 0.4, y: 0 } };

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
function progreso(s, y) {
  const top = s.offsetTop;
  return clamp((y - top) / Math.max(1, s.offsetHeight - alto));
}

const barra = document.querySelector('.barra');
const enlacesMenu = [...document.querySelectorAll('.menu a')];

function alDesplazar() {
  const y = window.scrollY;
  estado.T = tiempoEn(y);
  barra.classList.toggle('opaca', y > 40);
  // Rótulos de las secciones fijadas: aparecen y se van según el avance de su sección.
  if (!raiz.classList.contains('sin-3d')) {
    for (const { s, els } of rotulos) {
      const p = progreso(s, y);
      for (const el of els) {
        const de = parseFloat(el.dataset.de), a = parseFloat(el.dataset.a);
        const borde = 0.022;
        const v = clamp((p - de) / borde) * clamp((a - p) / borde);
        el.style.opacity = v.toFixed(3);
        const dy = (1 - v) * (p < (de + a) / 2 ? 26 : -26);
        el.style.translate = `0 ${dy.toFixed(1)}px`;
        el.style.visibility = v > 0.001 ? 'visible' : 'hidden';
      }
    }
  }
  // Enlace activo del menú
  const centro = y + alto / 2;
  for (const a of enlacesMenu) {
    const s = document.querySelector(a.getAttribute('href'));
    a.classList.toggle('activa', !!s && centro >= s.offsetTop && centro < s.offsetTop + s.offsetHeight);
  }
}
window.addEventListener('scroll', alDesplazar, { passive: true });
window.addEventListener('resize', () => { medir(); alDesplazar(); });

window.addEventListener('pointermove', (e) => {
  estado.puntero.x = (e.clientX / window.innerWidth) * 2 - 1;
  estado.puntero.y = -(e.clientY / window.innerHeight) * 2 + 1;
}, { passive: true });

// ---------- Etiquetas de los lugares ----------
const capaEtiquetas = document.querySelector('.etiquetas');
let etiquetas = [];
const NOMBRES = ['Pont de Queralt', 'Catedral de Sant Pere', 'Plaça Major', 'Casa de la Ciutat', 'Temple Romà'];
function crearEtiquetas() {
  if (!capaEtiquetas) return;
  capaEtiquetas.innerHTML = '';
  etiquetas = NOMBRES.map((n, i) => {
    const el = document.createElement('div');
    el.className = 'etiqueta';
    el.innerHTML = `<b>0${i + 1}</b>${n}`;
    capaEtiquetas.append(el);
    return el;
  });
}
function colocarEtiquetas(lista) {
  lista.forEach((e, i) => {
    const el = etiquetas[i];
    if (!el) return;
    // Si no cabe a la derecha del pin, va a su izquierda.
    if (!el._ancho) el._ancho = el.offsetWidth;
    const x = e.x + 22 + el._ancho > window.innerWidth - 8 ? e.x - 22 - el._ancho : e.x + 22;
    el.style.transform = `translate(${x.toFixed(1)}px, ${(e.y - 16).toFixed(1)}px)`;
    el.style.opacity = e.visible ? '1' : '0';
    el.classList.toggle('activa', e.activa);
  });
}

// ---------- La escena 3D ----------
function hayWebGL() {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

let escena = null;
async function arrancarEscena() {
  const canvas = document.getElementById('escena');
  try {
    const { crearEscena } = await import('./escena.js');
    escena = await crearEscena(canvas, {
      estado: () => estado,
      etiquetas: colocarEtiquetas,
    });
  } catch (e) {
    console.error('Boira: sin escena 3D', e);
    raiz.classList.remove('con-3d');
    raiz.classList.add('sin-3d');
    medir();
    alDesplazar();
  }
}

function tocarCampana() {
  if (!escena) return;
  escena.golpear();
  if (!sonido.activo) {
    ponerSonido(true).then(() => sonar('campana_sala_1', 0.9));
  } else {
    sonar(Math.random() < 0.5 ? 'campana_sala_1' : 'campana_sala_2', 0.9);
  }
}
document.querySelector('[data-campana]')?.addEventListener('click', tocarCampana);
window.addEventListener('pointerdown', (e) => {
  if (!escena || estado.T > 1 && estado.T < 6.5) return;
  if (e.target.closest('a, button')) return;
  if (escena.tocaCampana(e.clientX, e.clientY)) tocarCampana();
});
window.addEventListener('pointermove', (e) => {
  if (!escena || (estado.T > 1 && estado.T < 6.5)) {
    document.body.style.cursor = '';
    return;
  }
  document.body.style.cursor = escena.tocaCampana(e.clientX, e.clientY) ? 'pointer' : '';
}, { passive: true });

// ---------- Arranque ----------
ponerIdioma(idiomaInicial());
if (hayWebGL()) {
  raiz.classList.add('con-3d');
  arrancarEscena();
} else {
  raiz.classList.add('sin-3d');
}
medir();
alDesplazar();
window.addEventListener('load', () => { medir(); alDesplazar(); });
