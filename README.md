# Boira · Vic

Web del [juego de MnLabs](https://github.com/Mnlabs-ai/proyecto-juego-mnlabs) ambientado en el casco antiguo de Vic. El recorrido adapta materiales de «Cómo se ha hecho Boira · Vic» v4.5.1. Está disponible en catalán, castellano e inglés.

## Probar la web

Desde la raíz del repositorio, inicia un servidor estático y abre [localhost en el puerto 4173](http://127.0.0.1:4173/).

```sh
python3 -m http.server 4173 --bind 127.0.0.1
```

La web usa módulos de JavaScript y carga recursos por HTTP. Todos los archivos necesarios están en el repositorio. Se puede desplegar sin instalar dependencias y sin compilar.

El servidor de [boiravic.cat](https://boiravic.cat/) recoge los cambios de la rama principal periódicamente. Los scripts de despliegue están en `deploy/poner-dominios.sh` y `deploy/vigilar.sh` en el repositorio del juego. La configuración de IONOS en `.github` corresponde al despliegue provisional.

## Recorrido

| Enlace | Contenido |
| --- | --- |
| `#inicio` · `#leyenda` | El Pont de Queralt, el botón Jugar y la leyenda de la víbria. Al bajar, la niebla se abre sobre las calles de Vic |
| `#mapa` | Calles de OpenStreetMap, edificios del Catastro sobre el relieve del ICGC y acabado de Vic |
| `#vic` | Paseo por el Pont de Queralt, la Catedral de Sant Pere, el Temple Romà y la Plaça Major |
| `#vic-real` | Comparación de las fotos reales del Temple Romà, la Catedral de Sant Pere y el Pont de Queralt con el juego desde el mismo ángulo |
| `#juego` | Ocho capturas de la partida. El puente, el duelo con el Capità, la Plaça Major, el mapa, la Llibreria Kritik, la nave de la catedral, el descanso en la torre y Boira en el campanario |
| `#pc` · `#novedades` | La nueva versión para PC, con «Próximamente», cinco vistas de la ciudad y el alta en la lista de novedades |
| `#proyecto` · `#presentacion` · `#niebla` | El equipo, la [presentación interactiva de Boira](https://boira-vic.rea-de-traba-8679.chatgpt.site/?v=4.5.1) y el rendimiento en el móvil |
| `#comercio` · `#jugar` | La Llibreria Kritik, el contacto con Iván, el cierre animado, el juego y MnLabs |
| `/privacidad/` | Qué se hace con el correo de quien se apunta a las novedades, en los tres idiomas |
| `/press/` | Ficha de prensa en página independiente y acceso al kit cuando esté disponible |

El botón **Jugar** aparece en la portada bajo la frase de la Candelera, en la cabecera y en el cierre. Los enlaces de juego usan `https://game.boiravic.cat/` o `https://game.boiragame.com/` según el dominio. En local y en direcciones provisionales se usa la primera dirección. La invitación a comercios abre el cliente de correo con el asunto y el mensaje en el idioma seleccionado. El visitante decide si envía el mensaje.

## Primera visita

La imagen del puente, los textos y la cabecera se muestran antes de iniciar WebGL2. El gesto de desplazamiento se oculta al bajar. Tras siete segundos de pausa reaparece con una indicación para ratón o pantalla táctil. Permanece oculto al abrir menús o diálogos y en el cierre.

La leyenda y el mapa se preparan durante el recorrido. Los modelos del río se descargan con la ciudad. El menú «El juego» lleva a `#vic-real`. Al acercarse, el comparador carga la foto y la captura del templo. Los otros dos pares se descargan al elegir cada lugar. A continuación, la galería carga las ocho miniaturas de `imagenes/mini-*.webp` y la captura seleccionada de `imagenes/partida-*.webp` en 1920 × 1080. También anticipa las capturas contiguas si el navegador permite usar datos. El visor reutiliza las imágenes grandes. La clave `data-shot` identifica cada pareja de archivos. La sección de la presentación reutiliza la imagen de Vic del mapa. La presentación solo se carga al abrir el enlace en otra pestaña.

Para verificar la carga, abre la pestaña Red del navegador con la caché desactivada, recarga la raíz sin ancla y espera en el puente hasta que el personaje se mueva. Comprueba que aún no se han solicitado la galería, el sonido, la víbria, la ciudad ni los modelos de las orillas. Con ahorro de datos o movimiento reducido tampoco se deben descargar los modelos de portada.

## Edición

- `index.html` contiene las secciones, los textos en castellano y los controles. `idiomas.js` contiene las traducciones, los textos dinámicos y el correo. Las claves `data-t` se aplican al texto y las claves `data-a` a las etiquetas accesibles.
- La ficha de prensa vive en `press/`. El kit no está en este repositorio, porque pesa demasiado para GitHub: está en el VPS, en `/home/boira/descargas/boira-press.zip`, y se descarga en `https://boiravic.cat/descargas/boira-press.zip`. Para subirlo o sustituirlo, desde el ordenador: `scp boira-press.zip root@31.70.89.40:/home/boira/descargas/`. Quien lo descarga lo recibe como `PressKIT - Boiravic.cat.zip` (constante `nombreDescarga` de `press/press.js`). `press/press.js` comprueba si el archivo existe: si está, el botón de descarga sustituye al aviso de preparación en los tres idiomas; si no, sigue el aviso. El clic en el botón se cuenta en Analytics como `descargar_kit`.
- `boira.css` define las vistas, la niebla, el recorrido por Vic y el modo de movimiento reducido. `data-length` en cada sección indica la distancia de desplazamiento en alturas de pantalla.
- `boira.js` coordina el desplazamiento nativo, la carga de recursos, el diálogo y el sonido. Se guardan las preferencias en `boira.web.idioma` y `boira.web.sonido`. La música está desactivada por defecto. Los antiguos enlaces a `#esquila` llevan al mapa y los de `#plaza` a la presentación.
- `escena.js` comparte un lienzo Three.js entre el puente, la leyenda, el mapa, el paseo y el cierre. El avance y el retroceso controlan la apertura de la niebla. Las tres fases del mapa usan geometría 3D. Si falta WebGL2, el visitante prefiere reducir el movimiento o tiene activado el ahorro de datos, el mapa conserva las tres vistas en imágenes.
- `comparador.js` y `comparador.css` controlan el visor «Vic en Boira». Cada botón `data-place` identifica una pareja de imágenes en `imagenes/real-*.jpg` e `imagenes/boira-*.webp`. El valor `data-split` fija el punto de partida del deslizador en porcentaje. Las fotos y sus licencias figuran en `creditos.txt`.
- `vic.js` coloca la cámara en la vista general, en los cuatro lugares y sobre los tejados al anochecer. `modelos/ciudad.bin` contiene la geometría simplificada del casco antiguo. `modelos/rincones.bin` añade el detalle de las cuatro paradas y solo se dibuja el que corresponde al lugar cercano. Ambos se decodifican con meshoptimizer. `modelos/cuello.bin` contiene los vértices del cuello, con sus normales y coordenadas de textura.
- `pc.css` define `#pc` y `#novedades`. El avance por `#pc` cambia la foto de la catedral por la captura (`--wipe`) y recorre `imagenes/pc-*.webp`. La lógica está en `boira.js`, en `browsePC`.
- `novedades.js` envía el alta a un formulario de Brevo. Ver «Lista de novedades».
- `analitica.js` carga Google Analytics 4 en la web y en Press. El ID de medición va en la constante `medicion` y es el mismo que en el juego. Mientras esté vacía no se contacta con Google. Eventos propios: `jugar` (con `ubicacion`), `descargar_kit`, `contacto_comercio`, `seccion_vista` (con `seccion`), `cambio_idioma` (con `idioma`) y `suscripcion` (con `method`, sin el correo).
- `imagenes/`, `fuentes/` y `sonido/` contienen los medios. `creditos.txt` recoge las fuentes de datos y licencias.

## Lista de novedades

Los correos se guardan en Brevo, no en este repositorio ni en el VPS. Mientras la constante `alta` de `novedades.js` esté vacía, en lugar del formulario sale un botón que abre el correo del visitante. Para activar el formulario:

1. En Brevo, crea una lista «Boira · Novedades» y un formulario de alta incrustado con el campo EMAIL y el campo de consentimiento (OPT_IN), los dos obligatorios. Sin captcha, porque la web usa su propio formulario.
2. Elige la confirmación doble: solo entra en la lista quien abre el enlace del correo.
3. En el código HTML que da Brevo, copia la dirección de `action` (`https://XXXX.sibforms.com/serve/XXXX`) en `alta`. Es pública.
4. Haz un alta de prueba y comprueba que el correo llega y el contacto aparece en la lista. Brevo puede responder que todo ha ido bien aunque falte un campo obligatorio.

Brevo pone el enlace de baja en cada envío. El campo oculto `email_address_check` es su trampa contra robots.

## Comprobar un cambio

Espera siete segundos en la portada y en el mapa. Comprueba que el aviso se retire al continuar. En El juego, arrastra la línea en los tres lugares, comprueba los dos extremos y prueba la ampliación. Después recorre las ocho capturas en ambos sentidos, usa las miniaturas, abre el visor, prueba el zoom y cambia de captura con las flechas o con un gesto horizontal. Cierra con Escape. Comprueba que Press conserve el idioma y que el enlace de descarga solo aparezca cuando haya archivo.

Prueba la portada y los enlaces directos en horizontal y vertical. Desde la leyenda, baja despacio y comprueba que la niebla se abra directamente sobre el plano y vuelva a cubrirlo al subir. Recorre el mapa con el desplazamiento y los tres botones. Comprueba el paseo en ambas direcciones y salta entre las cuatro paradas con los controles bajo cada nombre. Comprueba que el botón de portada se vea sin desplazar la página y que «Ver la presentación» abra el inicio de la presentación desde `#presentacion` y `#plaza`. Repite con movimiento reducido y comprueba el idioma después de recargar. Verifica los enlaces del juego, el correo y MnLabs antes de publicar.

## Actualizar los modelos

La web está lista para servir. Para reconstruir los modelos de portada y los tres archivos binarios con los originales de la presentación 4.5.1, usa la carpeta de recursos de edición que contiene `puente.glb`, `peregrino.glb`, `vila.bin`, `cuerpo.glb` y las texturas. Desde la raíz de la web, con Node.js 22 o superior, ejecuta lo siguiente sustituyendo la ruta de ejemplo.

```sh
directorio=$(mktemp -d)
npm install --prefix "$directorio" three@0.175.0 meshoptimizer@0.25.0 @gltf-transform/core@4.5.1 @gltf-transform/extensions@4.5.1 @gltf-transform/functions@4.5.1
cp scripts/preparar-portada.mjs scripts/preparar-vic.mjs "$directorio/"
node "$directorio/preparar-portada.mjs" /ruta/a/la/presentacion/src/recursos
node "$directorio/preparar-vic.mjs" /ruta/a/la/presentacion/src/recursos
```

## Regenerar Three.js

Solo hace falta al actualizar la dependencia. Este comando genera el módulo incluido en `vendor/three.js` desde la raíz de la web. Si cambia la versión, revisa también la licencia en `creditos.txt`.

```sh
directorio=$(mktemp -d)
npm install --prefix "$directorio" three@0.175.0 esbuild@0.28.2
cat > "$directorio/motor.js" <<'JS'
export {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
export {
  WebGLRenderer, WebGLRenderTarget, BufferAttribute, DynamicDrawUsage, CubicBezierCurve3, PCFSoftShadowMap, Scene, Group, BufferGeometry, Float32BufferAttribute, Vector2, Vector3, Color,
  PerspectiveCamera, OrthographicCamera, HemisphereLight, DirectionalLight, PointLight, Mesh, MeshBasicMaterial, MeshStandardMaterial, MeshLambertMaterial, Shape, ShapeGeometry, RepeatWrapping, CylinderGeometry,
  ShaderMaterial, CircleGeometry, PlaneGeometry, SphereGeometry, BoxGeometry, LineSegments, LineBasicMaterial, ShapeUtils, Points, PointsMaterial,
  AdditiveBlending, DoubleSide, CanvasTexture, SRGBColorSpace, ACESFilmicToneMapping, NoToneMapping,
  AnimationMixer, FogExp2, TextureLoader, SpriteMaterial, Sprite, Raycaster
} from 'three'
export {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
export {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
JS
"$directorio/node_modules/.bin/esbuild" "$directorio/motor.js" --bundle --format=esm --minify --legal-comments=inline --outfile=vendor/three.js
sed -i 's/[[:blank:]]\+$//' vendor/three.js
```
