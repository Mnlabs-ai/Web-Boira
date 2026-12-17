# Web de Boira

Portada de Boira, el juego de MnLabs ambientado en el casco antiguo de Vic: logo, lema y un botón **Jugar** que lleva al juego. En catalán, castellano e inglés.

Está en **https://boiragame.com** y **https://boiravic.cat**, servida desde el VPS del juego: cada pocos minutos el VPS descarga los cambios de este repositorio y se ven al momento (ver `deploy/poner-dominios.sh` y `deploy/vigilar.sh` en el repositorio del juego). Es una web estática: no se compila, se sirven los archivos tal cual.

La carpeta `.github` la añadió IONOS Deploy Now, con el que se publicó al principio en una dirección provisional.

| Archivo | Qué es |
|---|---|
| `index.html` | La página, con los estilos y los textos de los tres idiomas dentro |
| `logo.svg` | Logo para fondo oscuro. Copia de `arte/marca/boira-completo-noche.svg` del juego |
| `fondo.webp` | Ilustración de la pantalla de título. Copia de `game/public/assets/imagenes/img_titulo.webp` |
| `favicon.svg`, `icono-180.png` | Iconos del juego |

## A dónde lleva el botón Jugar

Al juego en `game.` del mismo dominio: desde boiragame.com a **https://game.boiragame.com** y desde boiravic.cat a **https://game.boiravic.cat**. Lo decide un pequeño script al final de `index.html`. Desde otra dirección (la provisional de Deploy Now o la IP), lleva a la IP del VPS, `http://31.70.89.40`.

## Cambiar los textos

Están al final de `index.html`, en `TEXTOS`, uno por idioma (`ca`, `es`, `en`). El lema es el del prólogo del juego.

Juego: [Mnlabs-ai/proyecto-juego-mnlabs](https://github.com/Mnlabs-ai/proyecto-juego-mnlabs).
