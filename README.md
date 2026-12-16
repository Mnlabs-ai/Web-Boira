# Web de Boira

Portada de Boira, el juego de MnLabs ambientado en el casco antiguo de Vic: logo, lema y un botón **Jugar** que lleva al juego. En catalán, castellano e inglés.

Se publica con IONOS Deploy Now. Es una web estática: no se compila, se sirven los archivos tal cual.

| Archivo | Qué es |
|---|---|
| `index.html` | La página, con los estilos y los textos de los tres idiomas dentro |
| `logo.svg` | Logo para fondo oscuro. Copia de `arte/marca/boira-completo-noche.svg` del juego |
| `fondo.webp` | Ilustración de la pantalla de título. Copia de `game/public/assets/imagenes/img_titulo.webp` |
| `favicon.svg`, `icono-180.png` | Iconos del juego |

## Cambiar a dónde lleva el botón Jugar

Ahora lleva a la IP del VPS del juego, `http://31.70.89.40`. Cuando el juego tenga dominio, cambia el `href` del enlace con la clase `jugar` en `index.html`.

## Cambiar los textos

Están al final de `index.html`, en `TEXTOS`, uno por idioma (`ca`, `es`, `en`). El lema es el del prólogo del juego.

Juego: [Mnlabs-ai/proyecto-juego-mnlabs](https://github.com/Mnlabs-ai/proyecto-juego-mnlabs).
