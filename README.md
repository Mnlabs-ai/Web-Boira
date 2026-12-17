# Web de Boira

La web de Boira, el juego de MnLabs ambientado en el casco antiguo de Vic. Es una sola página con una escena 3D detrás que se mueve con el scroll:

| Sección | Qué se ve |
|---|---|
| Portada | La campana del juego en la niebla. Se puede tocar y suena |
| Tres frases | Bajada a través de las nubes |
| La ciudad | El mapa de pergamino del juego; se dibujan las calles, suben las casas, llegan la piedra y la noche, y cinco lugares con su primer plano |
| La historia | El prólogo del juego, ilustración a ilustración |
| Cómo está hecho | Datos, herramientas y equipo |
| Tu negocio | Por 50 €, el negocio dentro del juego. El botón abre un correo a Ivan |
| Cierre | Vuelta a la campana y botón Jugar |

En castellano e inglés: castellano si el navegador está en castellano o en otra lengua de España, inglés en lo demás. Se puede cambiar arriba.

Está en **https://boiravic.cat**, servida desde el VPS del juego: cada 3 minutos el VPS descarga los cambios de la rama `main` de este repositorio y se ven al momento (ver `deploy/poner-dominios.sh` y `deploy/vigilar.sh` en el repositorio del juego). Es una web estática: no se compila, se sirven los archivos tal cual.

La carpeta `.github` la añadió IONOS Deploy Now, con el que se publicó al principio en una dirección provisional.

## Archivos

| Archivo | Qué es |
|---|---|
| `index.html` | La página |
| `estilos.css` | Estilos, con los colores y letras del sistema de diseño del juego |
| `js/principal.js` | Idioma, sonido, scroll y arranque de la escena |
| `js/escena.js` | La escena 3D, con Three.js |
| `js/textos.js` | Los textos de los dos idiomas |
| `vendor/three.js` | Three.js 0.187, empaquetado y reducido a lo que usa la escena (ver abajo) |
| `datos/vic.json` | Calles, edificios, relieve, río y lugares. Lo genera `herramientas/preparar_mapa.py` |
| `modelos/campana.glb` | `obj_campana.glb` del juego, sin la textura KTX2 |
| `imagenes/` | Prólogo, pergamino, rosa y sello del mapa, y cinco vistas del juego (de `arte/revision/`) |
| `sonidos/` | Campanas y ambiente del juego |
| `logo.svg`, `inicial.svg`, `fondo.webp`, `favicon.svg`, `icono-180.png` | Marca e ilustración del título, copiadas del juego |

## A dónde lleva Jugar

Al juego, en **https://game.boiravic.cat**. Si cambia, cambia el `href` de los enlaces con `data-jugar` en `index.html` (son tres: la barra de arriba, la portada y el cierre).

## Cambiar los textos

En `js/textos.js`, uno por idioma (`es`, `en`). El prólogo es el del juego. Los topónimos van en catalán.

## Volver a generar el mapa

Con el repositorio del juego al lado:

```bash
python3 herramientas/preparar_mapa.py ../proyecto-juego-mnlabs
```

Necesita `numpy`, `pillow` y `pyproj`.

## Volver a empaquetar Three.js

Solo si `js/escena.js` importa algo nuevo de Three.js. En una carpeta aparte:

```bash
npm install three esbuild
```

Crea `entrada.js` con lo que importa la escena y empaqueta:

```bash
npx esbuild entrada.js --bundle --format=esm --minify --legal-comments=eof --outfile=../Web-Boira/vendor/three.js
```

`entrada.js` reexporta los nombres de `three` que aparecen en el `import` de `js/escena.js`, más `GLTFLoader` y `RoomEnvironment` de `three/addons`.

## Datos y licencias

Mapa: © OpenStreetMap contributors (ODbL), Dirección General del Catastro, ICGC e IGN (CC BY 4.0). El crédito va en el pie de la página.

Juego: [Mnlabs-ai/proyecto-juego-mnlabs](https://github.com/Mnlabs-ai/proyecto-juego-mnlabs).
