// La escena 3D de la web: una sola, detrás de toda la página. El scroll la recorre:
//   T 0-1  la campana en la niebla (portada)
//   T 1-2  bajada a través de las nubes hasta el mapa de pergamino
//   T 2-3  la ciudad: calles, casas, piedra, lugares y primeros planos
//   T 3-4  el prólogo del juego, ilustración a ilustración
//   T 4-6  la ciudad de noche, de fondo, mientras se lee
//   T 6-7  subida de vuelta a la campana
// Coordenadas: x al este, y arriba, z al sur (z = -norte del sistema local del juego).

import {
  WebGLRenderer, Scene, PerspectiveCamera, OrthographicCamera, Vector2, Vector3, Quaternion, Matrix4,
  Group, Mesh, BufferGeometry, BufferAttribute, ShaderMaterial, MeshStandardMaterial, PlaneGeometry,
  BoxGeometry, ExtrudeGeometry, Shape, ShapeUtils, PMREMGenerator, ACESFilmicToneMapping, SRGBColorSpace,
  TextureLoader, CanvasTexture, Raycaster, DoubleSide, Sprite, SpriteMaterial, DirectionalLight,
  PointLight, Line, LineBasicMaterial, GLTFLoader, RoomEnvironment,
} from '../vendor/three.js';

const CIELO = 2600; // altura de la campana sobre la ciudad
const CENTRO = new Vector3(120, 0, 155); // centro del mapa
const FOV = 38;
const ARRIBA = new Vector3(0, 1, 0);

// ---------- utilidades ----------
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const suave = (t) => t * t * (3 - 2 * t);
const tramo = (x, a, b) => clamp((x - a) / (b - a));
const lerp = (a, b, t) => a + (b - a) * t;
const rad = (g) => (g * Math.PI) / 180;
let semilla = 7;
const azar = () => ((semilla = (semilla * 16807) % 2147483647) - 1) / 2147483646;

const RUIDO = /* glsl */ `
  float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float ruido(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y); }
  float fbm(vec2 p){ float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++){ v += a * ruido(p); p = p * 2.03 + vec2(1.7, 9.2); a *= 0.5; } return v; }
`;

// Niebla de distancia, común a la ciudad. Los colores se escriben ya en sRGB.
const NIEBLA = /* glsl */ `
  uniform vec3 uNiebla; uniform float uDensidad; uniform vec3 uCamara; uniform float uBrillo;
  vec3 conNiebla(vec3 c, vec3 pos){ float d = distance(pos, uCamara) * uDensidad; return mix(c, uNiebla, 1.0 - exp(-d * d)); }
`;

export async function crearEscena(canvas, api) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  const movil = matchMedia('(max-width: 820px)').matches;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, movil ? 1.5 : 1.75));
  renderer.setClearColor(0x0d0e10, 1);
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.autoClear = false;

  const escena = new Scene();
  const camara = new PerspectiveCamera(FOV, 1, 0.1, 9000);
  const pantalla = new Scene();
  const camPantalla = new OrthographicCamera(-1, 1, 1, -1, 0, 1);

  const pmrem = new PMREMGenerator(renderer);
  escena.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

  const carga = new TextureLoader();
  const textura = (url) =>
    new Promise((ok) => carga.load(url, (t) => { t.colorSpace = SRGBColorSpace; ok(t); }, undefined, () => ok(null)));

  const [datos, campanaGltf, pergamino, rosa, sello, titulo] = await Promise.all([
    fetch('/datos/vic.json').then((r) => r.json()),
    new GLTFLoader().loadAsync('/modelos/campana.glb'),
    cargarImagen('/imagenes/pergamino.webp'),
    cargarImagen('/imagenes/rosa.webp'),
    textura('/imagenes/sello.webp'),
    textura('/fondo.webp'),
  ]);

  // Uniformes compartidos por la ciudad
  const comun = {
    uNiebla: { value: new Vector3(0.105, 0.12, 0.145) },
    uDensidad: { value: 0.0 },
    uCamara: { value: new Vector3() },
    uBrillo: { value: 1 },
    uRelieve: { value: 0 },
    uTextura: { value: 0 },
    uLuzDir: { value: new Vector3(-0.5, 0.75, -0.42).normalize() },
    uTiempo: { value: 0 },
  };

  const relieve = crearRelieve(datos);

  // ---------- la ciudad ----------
  const ciudad = new Group();
  escena.add(ciudad);

  const suelo = crearSuelo(datos, relieve, crearPapel(pergamino, rosa), comun);
  ciudad.add(suelo.malla);

  const calles = crearCalles(datos, relieve, comun);
  ciudad.add(calles.calles, calles.rio);

  const edificios = crearEdificios(datos, comun);
  ciudad.add(edificios.malla);

  const puente = crearPuente(datos, relieve, comun);
  if (puente) ciudad.add(puente.malla);

  const lugares = crearLugares(datos, sello);
  ciudad.add(lugares.grupo);

  // ---------- la campana ----------
  const campana = crearCampana(campanaGltf);
  campana.grupo.position.set(CENTRO.x, CIELO, CENTRO.z);
  if (titulo) campana.grupo.add(crearFondo(titulo));
  escena.add(campana.grupo);

  // ---------- la niebla ----------
  const niebla = crearNiebla(campana.grupo.position);
  escena.add(niebla.grupo);

  // ---------- capas de pantalla: velo de niebla e ilustraciones del prólogo ----------
  const velo = crearVelo();
  const historia = crearHistoria(carga);
  pantalla.add(historia.malla, velo.malla);

  // ---------- estado ----------
  const tam = new Vector2();
  const puntero = new Vector2(0.4, 0);
  const punteroSuave = new Vector2(0.4, 0);
  let T = api.estado().T;
  let disipar = 0;
  let reloj = performance.now();
  let tiempo = 0;
  const raycaster = new Raycaster();
  const reducido = matchMedia('(prefers-reduced-motion: reduce)').matches;

  function medir() {
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    renderer.setSize(w, h, false);
    camara.aspect = w / h;
    camara.updateProjectionMatrix();
    renderer.getDrawingBufferSize(tam);
    niebla.uniformes.uResol.value.copy(tam);
    velo.malla.material.uniforms.uResol.value.copy(tam);
    historia.malla.material.uniforms.uPantalla.value.set(w, h);
  }
  window.addEventListener('resize', medir);
  medir();

  // ---------- la cámara a lo largo de T ----------
  const tmpM = new Matrix4();
  function mirando(pos, objetivo) {
    tmpM.lookAt(pos, objetivo, ARRIBA);
    return { pos: pos.clone(), rot: new Quaternion().setFromRotationMatrix(tmpM) };
  }
  function orbita(objetivo, dist, elev, azim) {
    const e = rad(elev), a = rad(azim);
    const pos = new Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e))
      .multiplyScalar(dist).add(objetivo);
    return mirando(pos, objetivo);
  }
  function mezclar(a, b, tPos, tRot = tPos) {
    return { pos: a.pos.clone().lerp(b.pos, tPos), rot: a.rot.clone().slerp(b.rot, tRot) };
  }
  // Distancia a la que el mapa entero cabe en pantalla.
  function distanciaMapa() {
    const mitad = Math.tan(rad(FOV / 2));
    return 330 / (mitad * Math.min(1, camara.aspect * 1.05));
  }
  function planoCampana(extra = 0) {
    const retrato = camara.aspect < 0.9;
    const dist = retrato ? 9.5 : 6.2;
    const alto = dist * Math.tan(rad(FOV / 2));
    const sx = retrato ? 0 : 0.4, sy = retrato ? 0.4 : 0.02;
    const c = campana.grupo.position.clone().add(new Vector3(0, -0.85, 0));
    const pos = c.clone().add(new Vector3(-sx * alto * camara.aspect + punteroSuave.x * 0.25, -sy * alto + punteroSuave.y * 0.15 + extra, dist));
    return mirando(pos, pos.clone().add(new Vector3(0, 0, -dist)));
  }

  // Los cinco primeros planos, en el orden de la ruta.
  const PLANOS = [
    { dist: 95, elev: 20, azim: 100 }, // Pont de Queralt, desde aguas abajo
    { dist: 185, elev: 28, azim: -80 }, // Catedral, por la fachada oeste
    { dist: 175, elev: 32, azim: 25 }, // Plaça Major
    { dist: 140, elev: 30, azim: -140 }, // Casa de la Ciutat, desde la plaza
    { dist: 140, elev: 32, azim: 55 }, // Temple Romà
  ];
  function objetivoLugar(i) {
    const l = datos.lugares[i];
    return new Vector3(l.x, lerp(l.suelo, l.alto, 0.35), -l.z);
  }

  function estadoCiudad(p) {
    const D = distanciaMapa();
    const obl = Math.min(D * 0.7, 760);
    const claves = [
      [0.0, orbita(CENTRO, D, 89.5, 0)],
      [0.22, orbita(CENTRO, D * 0.94, 89.5, 0)],
      [0.4, orbita(CENTRO, obl, 44, -24)],
      [0.52, orbita(CENTRO, obl * 0.86, 36, 4)],
      [0.6, orbita(CENTRO, obl * 0.92, 40, 14)],
    ];
    if (p <= 0.6) {
      for (let i = 0; i < claves.length - 1; i++) {
        const [pa, a] = claves[i], [pb, b] = claves[i + 1];
        if (p <= pb) return mezclar(a, b, suave(tramo(p, pa, pb)));
      }
    }
    // Primeros planos: 0,6 a 1, en cinco tramos de 0,08.
    const k = Math.min(4, Math.floor((p - 0.6) / 0.08));
    const inicio = 0.6 + k * 0.08;
    const t = suave(tramo(p, inicio, inicio + 0.035));
    const deriva = tramo(p, inicio + 0.035, inicio + 0.08) * 10;
    const pl = PLANOS[k];
    const destino = orbita(objetivoLugar(k), pl.dist, pl.elev, pl.azim + deriva);
    const origen = k === 0 ? claves[claves.length - 1][1] : (() => {
      const q = PLANOS[k - 1];
      return orbita(objetivoLugar(k - 1), q.dist, q.elev, q.azim + 10);
    })();
    const m = mezclar(origen, destino, t);
    // Salto: sube un poco a mitad de camino para pasar por encima de los tejados.
    m.pos.y += Math.sin(Math.PI * t) * (k === 0 ? 60 : 90);
    if (t > 0 && t < 1) {
      const objetivo = (k === 0 ? CENTRO : objetivoLugar(k - 1)).clone().lerp(objetivoLugar(k), t);
      m.rot = mirando(m.pos, objetivo).rot;
    }
    return m;
  }

  function estadoNoche(t) {
    const D = Math.min(distanciaMapa() * 0.78, 820);
    return orbita(CENTRO, D, 34, -40 + t * 34);
  }

  function estadoCamara(T) {
    if (T < 1) return planoCampana(T * 0.4);
    if (T < 2) {
      const t = T - 1;
      return mezclar(planoCampana(0.4), estadoCiudad(0), suave(tramo(t, 0.05, 1)), suave(tramo(t, 0.0, 0.55)));
    }
    if (T < 3) return estadoCiudad(T - 2);
    if (T < 6) {
      const n = estadoNoche(T - 3);
      return T < 3.4 ? mezclar(estadoCiudad(1), n, suave(tramo(T, 3.05, 3.4))) : n;
    }
    const t = T - 6;
    return mezclar(estadoNoche(3), planoCampana(0), suave(tramo(t, 0.0, 0.95)), suave(tramo(t, 0.45, 1)));
  }

  // ---------- interacción con la campana ----------
  function tocaCampana(x, y) {
    if (!campana.grupo.visible) return false;
    const ndc = new Vector2((x / window.innerWidth) * 2 - 1, -(y / window.innerHeight) * 2 + 1);
    raycaster.setFromCamera(ndc, camara);
    return raycaster.intersectObject(campana.cuerpo, true).length > 0;
  }
  function golpear() {
    campana.velocidad += 1.4 * (campana.angulo >= 0 ? 1 : -1) + 0.6;
    disipar = 1;
  }

  // ---------- bucle ----------
  let enMarcha = true;
  document.addEventListener('visibilitychange', () => {
    enMarcha = !document.hidden;
    if (enMarcha) { reloj = performance.now(); requestAnimationFrame(pintar); }
  });

  function pintar(ahora) {
    if (!enMarcha) return;
    const dt = Math.min(0.05, (ahora - reloj) / 1000 || 0.016);
    reloj = ahora;
    tiempo += reducido ? dt * 0.2 : dt;

    const est = api.estado();
    T += (est.T - T) * (1 - Math.exp(-dt * 7));
    if (Math.abs(est.T - T) < 0.0005) T = est.T;
    puntero.copy(est.puntero);
    punteroSuave.lerp(puntero, 1 - Math.exp(-dt * 3));

    const pC = clamp(T - 2); // progreso de la ciudad
    const u = comun;
    u.uTiempo.value = tiempo;
    u.uRelieve.value = suave(tramo(pC, 0.3, 0.45));
    u.uTextura.value = suave(tramo(pC, 0.41, 0.5));
    u.uDensidad.value = lerp(0.0, 0.0011, u.uTextura.value) + 0.0009 * tramo(pC, 0.6, 0.66);
    u.uBrillo.value = 1 - 0.42 * tramo(T, 3.9, 4.2) + 0.42 * tramo(T, 6.0, 6.3);
    suelo.uniformes.uAparece.value = suave(tramo(T, 1.72, 2.0));
    calles.uniformes.uDibujo.value = tramo(pC, 0.08, 0.22) * 1.02;
    edificios.uniformes.uHuella.value = tramo(pC, 0.19, 0.25);
    edificios.uniformes.uSubida.value = tramo(pC, 0.25, 0.4);
    edificios.uniformes.uNoche.value = suave(tramo(pC, 0.46, 0.55));
    const resalte = pC >= 0.6 && T < 3.05 ? Math.min(4, Math.floor((pC - 0.6) / 0.08)) : -1;
    edificios.uniformes.uResalte.value = resalte + 1;
    if (puente) {
      puente.malla.visible = pC > 0.4;
      puente.uniformes.uSubida.value = suave(tramo(pC, 0.4, 0.47));
    }
    ciudad.visible = T > 1.3 && T < 6.85;

    // Campana: oscila sola y responde a los golpes.
    campana.grupo.visible = T < 1.75 || T > 6.2;
    const k = 9, c = 0.9;
    campana.velocidad += (-k * campana.angulo - c * campana.velocidad) * dt;
    campana.angulo += campana.velocidad * dt;
    const reposo = reducido ? 0 : Math.sin(tiempo * 0.9) * 0.035;
    campana.pivote.rotation.z = campana.angulo * 0.35 + reposo;
    campana.pivote.rotation.x = Math.sin(tiempo * 0.6) * 0.01;
    disipar *= Math.exp(-dt * 0.9);

    // Niebla
    const enCampana = 1 - tramo(T, 0.9, 1.5) + tramo(T, 6.4, 6.9);
    niebla.actualizar({
      tiempo, puntero: punteroSuave, disipar,
      cerca: clamp(enCampana),
      capas: tramo(T, 1.0, 1.25) * (1 - tramo(T, 1.85, 2.0)) + tramo(T, 6.0, 6.15) * (1 - tramo(T, 6.8, 6.95)),
      camara: camara.position,
    });
    velo.malla.material.uniforms.uOpacidad.value =
      Math.sin(Math.PI * tramo(T, 1.15, 1.85)) * 0.85 + Math.sin(Math.PI * tramo(T, 6.15, 6.85)) * 0.85;
    velo.malla.material.uniforms.uTiempo.value = tiempo;

    // Ilustraciones del prólogo
    historia.actualizar(T, tiempo);

    // Cámara. Cerca de la campana, plano de corte muy próximo; en la ciudad, más lejos para no perder precisión.
    const cercaCampana = T < 1.05 || T > 6.95;
    const near = cercaCampana ? 0.1 : 2, far = cercaCampana ? 400 : 7000;
    if (camara.near !== near) {
      camara.near = near;
      camara.far = far;
      camara.updateProjectionMatrix();
    }
    const ec = estadoCamara(T);
    camara.position.copy(ec.pos);
    camara.quaternion.copy(ec.rot);
    camara.updateMatrixWorld();
    u.uCamara.value.copy(camara.position);

    // Lugares: sellos, mástiles y etiquetas
    const aparecen = tramo(pC, 0.53, 0.59) * (T < 3.04 ? 1 : 0);
    lugares.actualizar(aparecen, resalte, camara);
    if (api.etiquetas) {
      api.etiquetas(lugares.enPantalla(camara, aparecen, resalte));
    }

    renderer.clear();
    renderer.render(escena, camara);
    renderer.clearDepth();
    renderer.render(pantalla, camPantalla);
    requestAnimationFrame(pintar);
  }
  requestAnimationFrame(pintar);
  canvas.classList.add('lista');

  return { tocaCampana, golpear };
}

// ---------------------------------------------------------------------------
// Datos y relieve

function cargarImagen(url) {
  return new Promise((ok) => {
    const img = new Image();
    img.onload = () => ok(img);
    img.onerror = () => ok(null);
    img.src = url;
  });
}

function crearRelieve(datos) {
  const t = datos.terreno;
  const bin = atob(t.datos);
  const alturas = new Float32Array(bin.length);
  for (let i = 0; i < bin.length; i++) alturas[i] = bin.charCodeAt(i) / t.escala;
  const [x0, , , z1] = datos.limites;
  // (x, norte) del sistema local a altura sobre la cota 472.
  function en(x, n) {
    const c = clamp((x - x0) / t.paso, 0, t.nx - 1.001);
    const f = clamp((z1 - n) / t.paso, 0, t.nz - 1.001);
    const ci = Math.floor(c), fi = Math.floor(f), tc = c - ci, tf = f - fi;
    const a = alturas[fi * t.nx + ci], b = alturas[fi * t.nx + ci + 1];
    const d = alturas[(fi + 1) * t.nx + ci], e = alturas[(fi + 1) * t.nx + ci + 1];
    return (a * (1 - tc) + b * tc) * (1 - tf) + (d * (1 - tc) + e * tc) * tf;
  }
  return { en, alturas, t };
}

// ---------------------------------------------------------------------------
// El mapa de pergamino, como el del juego

function crearPapel(pergamino, rosa) {
  const lado = 2048;
  const lienzo = document.createElement('canvas');
  lienzo.width = lienzo.height = lado;
  const ctx = lienzo.getContext('2d');
  ctx.fillStyle = '#e6d6b4';
  ctx.fillRect(0, 0, lado, lado);
  if (pergamino) {
    const lc = Math.min(pergamino.width, pergamino.height);
    ctx.drawImage(pergamino, (pergamino.width - lc) / 2, (pergamino.height - lc) / 2, lc, lc, 0, 0, lado, lado);
  }
  // Doble marco a pluma
  ctx.strokeStyle = 'rgb(58 36 18 / 70%)';
  ctx.lineWidth = 5;
  ctx.strokeRect(60, 60, lado - 120, lado - 120);
  ctx.lineWidth = 2;
  ctx.strokeRect(80, 80, lado - 160, lado - 160);
  // Rosa de los vientos y rótulo
  if (rosa) ctx.drawImage(rosa, lado - 420, 120, 300, 300);
  ctx.fillStyle = 'rgb(52 32 16 / 88%)';
  ctx.font = 'italic 120px Georgia, serif';
  ctx.fillText('Vic', 150, 250);
  ctx.font = '38px Georgia, serif';
  ctx.fillText('· Plana de Vic ·', 154, 320);
  // Escala: 100 m (el mapa mide 580 m de ancho)
  const cien = (100 / 580) * lado;
  ctx.fillRect(150, lado - 170, cien, 6);
  ctx.fillRect(150, lado - 185, 4, 36);
  ctx.fillRect(150 + cien - 4, lado - 185, 4, 36);
  ctx.font = '34px Georgia, serif';
  ctx.fillText('100 m', 150 + cien + 20, lado - 155);
  const tex = new CanvasTexture(lienzo);
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function crearSuelo(datos, relieve, papel, comun) {
  const { t } = relieve;
  const [x0, x1, z0, z1] = datos.limites;
  const n = t.nx * t.nz;
  const pos = new Float32Array(n * 3), alt = new Float32Array(n), uv = new Float32Array(n * 2), nor = new Float32Array(n * 3);
  const A = (i, j) => relieve.alturas[clamp(j, 0, t.nz - 1) * t.nx + clamp(i, 0, t.nx - 1)];
  for (let j = 0; j < t.nz; j++) {
    for (let i = 0; i < t.nx; i++) {
      const k = j * t.nx + i;
      const x = x0 + i * t.paso, norte = z1 - j * t.paso;
      pos.set([x, 0, -norte], k * 3);
      alt[k] = A(i, j);
      uv.set([(x - x0) / (x1 - x0), (norte - z0) / (z1 - z0)], k * 2);
      const dx = (A(i + 1, j) - A(i - 1, j)) / (2 * t.paso);
      const dz = (A(i, j + 1) - A(i, j - 1)) / (2 * t.paso); // j crece hacia el sur (+z)
      const v = new Vector3(-dx, 1, -dz).normalize();
      nor.set([v.x, v.y, v.z], k * 3);
    }
  }
  const idx = new Uint32Array((t.nx - 1) * (t.nz - 1) * 6);
  let q = 0;
  for (let j = 0; j < t.nz - 1; j++) {
    for (let i = 0; i < t.nx - 1; i++) {
      const a = j * t.nx + i, b = a + 1, c = a + t.nx, d = c + 1;
      idx.set([a, c, b, b, c, d], q);
      q += 6;
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(pos, 3));
  g.setAttribute('aAltura', new BufferAttribute(alt, 1));
  g.setAttribute('aNormal', new BufferAttribute(nor, 3));
  g.setAttribute('uv', new BufferAttribute(uv, 2));
  g.setIndex(new BufferAttribute(idx, 1));
  const uniformes = { ...comun, uMapa: { value: papel }, uAparece: { value: 0 } };
  const material = new ShaderMaterial({
    uniforms: uniformes,
    vertexShader: /* glsl */ `
      attribute float aAltura; attribute vec3 aNormal; uniform float uRelieve;
      varying vec2 vUv; varying vec3 vPos; varying vec3 vNor;
      void main(){
        vec3 p = position; p.y = aAltura * uRelieve;
        vUv = uv; vNor = normalize(mix(vec3(0.0, 1.0, 0.0), aNormal, uRelieve));
        vec4 w = modelMatrix * vec4(p, 1.0); vPos = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMapa; uniform float uTextura, uAparece, uTiempo; uniform vec3 uLuzDir;
      varying vec2 vUv; varying vec3 vPos; varying vec3 vNor;
      ${RUIDO} ${NIEBLA}
      void main(){
        vec3 papel = texture2D(uMapa, vUv).rgb;
        float n = fbm(vPos.xz * 0.09);
        vec3 tierra = mix(vec3(0.11, 0.105, 0.1), vec3(0.19, 0.18, 0.165), n);
        float luz = 0.5 + 0.5 * max(dot(normalize(vNor), uLuzDir), 0.0);
        vec3 c = mix(papel, tierra * luz * vec3(0.85, 0.9, 1.0), uTextura);
        float borde = smoothstep(0.0, 0.12, vUv.x) * smoothstep(1.0, 0.88, vUv.x) * smoothstep(0.0, 0.12, vUv.y) * smoothstep(1.0, 0.88, vUv.y);
        c = conNiebla(c, vPos);
        c = mix(uNiebla, c, mix(1.0, borde, uTextura));
        c = mix(vec3(0.051, 0.055, 0.063), c, uAparece);
        gl_FragColor = vec4(c * uBrillo, 1.0);
      }`,
    polygonOffset: true,
    polygonOffsetFactor: 2,
    polygonOffsetUnits: 4,
  });
  return { malla: new Mesh(g, material), uniformes };
}

// ---------------------------------------------------------------------------
// Calles y río: cintas que se dibujan a pluma

function aPuntos(plano) {
  const r = [];
  for (let i = 0; i < plano.length; i += 2) r.push([plano[i] / 10, plano[i + 1] / 10]);
  return r;
}

function densificar(puntos, paso) {
  const r = [puntos[0]];
  for (let i = 1; i < puntos.length; i++) {
    const [ax, az] = puntos[i - 1], [bx, bz] = puntos[i];
    const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / paso));
    for (let k = 1; k <= n; k++) r.push([lerp(ax, bx, k / n), lerp(az, bz, k / n)]);
  }
  return r;
}

function cintas(lineas, relieve, alzado) {
  // lineas: [{ puntos: [[x, norte]], ancho, inicio, largo }]
  const pos = [], alt = [], lado = [], revela = [], idx = [];
  for (const l of lineas) {
    const p = densificar(l.puntos, 4);
    if (p.length < 2) continue;
    const acum = [0];
    for (let i = 1; i < p.length; i++) acum.push(acum[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
    const total = acum[acum.length - 1] || 1;
    const base = pos.length / 3;
    for (let i = 0; i < p.length; i++) {
      const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)];
      let dx = b[0] - a[0], dz = b[1] - a[1];
      const len = Math.hypot(dx, dz) || 1;
      dx /= len; dz /= len;
      // normal a la izquierda en el plano (x, norte)
      const nx = -dz, nz = dx;
      const w = l.ancho / 2;
      const h = relieve.en(p[i][0], p[i][1]) + alzado;
      for (const s of [-1, 1]) {
        pos.push(p[i][0] + nx * w * s, 0, -(p[i][1] + nz * w * s));
        alt.push(h);
        lado.push(s);
        revela.push(l.inicio + l.largo * (acum[i] / total));
      }
      if (i > 0) {
        const k = base + i * 2;
        idx.push(k - 2, k - 1, k, k - 1, k + 1, k);
      }
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('aAltura', new BufferAttribute(new Float32Array(alt), 1));
  g.setAttribute('aLado', new BufferAttribute(new Float32Array(lado), 1));
  g.setAttribute('aRevela', new BufferAttribute(new Float32Array(revela), 1));
  g.setIndex(new BufferAttribute(new Uint32Array(idx), 1));
  return g;
}

function materialCinta(comun, uniformes, colores) {
  return new ShaderMaterial({
    uniforms: { ...comun, ...uniformes, uPapelA: { value: colores.papelA }, uPapelB: { value: colores.papelB },
      uPiedraA: { value: colores.piedraA }, uPiedraB: { value: colores.piedraB } },
    side: DoubleSide,
    vertexShader: /* glsl */ `
      attribute float aAltura; attribute float aLado; attribute float aRevela; uniform float uRelieve;
      varying float vLado; varying float vRevela; varying vec3 vPos;
      void main(){
        vec3 p = position; p.y = aAltura * uRelieve + 0.12;
        vLado = aLado; vRevela = aRevela;
        vec4 w = modelMatrix * vec4(p, 1.0); vPos = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uDibujo, uTextura, uTiempo; uniform vec3 uPapelA, uPapelB, uPiedraA, uPiedraB;
      varying float vLado; varying float vRevela; varying vec3 vPos;
      ${RUIDO} ${NIEBLA}
      void main(){
        if (vRevela > uDibujo) discard;
        float borde = smoothstep(0.5, 0.85, abs(vLado));
        vec3 papel = mix(uPapelA, uPapelB, borde);
        float n = ruido(vPos.xz * 1.3) * 0.2 + ruido(vPos.xz * 0.2) * 0.15;
        vec3 piedra = mix(uPiedraA, uPiedraB, borde) * (0.88 + n);
        vec3 c = mix(papel, piedra, uTextura);
        float punta = 1.0 - smoothstep(0.0, 0.012, uDibujo - vRevela);
        c = mix(c, vec3(0.91, 0.65, 0.28), punta * (1.0 - uTextura));
        gl_FragColor = vec4(conNiebla(c, vPos) * uBrillo, 1.0);
      }`,
  });
}

function crearCalles(datos, relieve, comun) {
  const lista = datos.calles.map(([ancho, plano]) => {
    const puntos = aPuntos(plano);
    const m = puntos[Math.floor(puntos.length / 2)];
    return { puntos, ancho: (ancho / 10) * 0.8, d: Math.hypot(m[0], m[1]) };
  });
  lista.sort((a, b) => a.d - b.d);
  lista.forEach((l, i) => { l.inicio = (i / lista.length) * 0.72; l.largo = 0.26; });
  const uniformes = { uDibujo: { value: 0 } };
  const calles = new Mesh(
    cintas(lista, relieve, 0.25),
    materialCinta(comun, uniformes, {
      papelA: new Vector3(0.985, 0.955, 0.885), papelB: new Vector3(0.24, 0.15, 0.08),
      piedraA: new Vector3(0.43, 0.41, 0.38), piedraB: new Vector3(0.25, 0.24, 0.22),
    }),
  );
  const rios = datos.rio.map((plano) => ({ puntos: aPuntos(plano), ancho: 13, inicio: 0, largo: 1 }));
  const rio = new Mesh(
    cintas(rios, relieve, -0.6),
    materialCinta(comun, uniformes, {
      papelA: new Vector3(0.55, 0.62, 0.64), papelB: new Vector3(0.36, 0.45, 0.5),
      piedraA: new Vector3(0.1, 0.15, 0.19), piedraB: new Vector3(0.08, 0.11, 0.13),
    }),
  );
  return { calles, rio, uniformes };
}

// ---------------------------------------------------------------------------
// Edificios: huella del Catastro y altura del LiDAR

const PALETA = [
  [0.8, 0.68, 0.5], [0.78, 0.58, 0.47], [0.86, 0.79, 0.65], [0.67, 0.62, 0.55],
  [0.74, 0.5, 0.4], [0.83, 0.73, 0.57], [0.71, 0.66, 0.6],
];

function area(anillo) {
  let s = 0;
  for (let i = 0; i < anillo.length; i++) {
    const a = anillo[i], b = anillo[(i + 1) % anillo.length];
    s += a[0] * b[1] - b[0] * a[1];
  }
  return s / 2;
}

function sinCierre(anillo) {
  const a = anillo[0], b = anillo[anillo.length - 1];
  if (anillo.length > 1 && Math.abs(a[0] - b[0]) < 0.01 && Math.abs(a[1] - b[1]) < 0.01) anillo.pop();
  return anillo;
}

function crearEdificios(datos, comun) {
  const v = { pos: [], base: [], techo: [], arriba: [], u: [], esTecho: [], retraso: [], lugar: [], color: [], normal: [], semilla: [] };
  const idx = [];
  let dMax = 1;
  for (const e of datos.edificios) {
    const p = aPuntos(e[3]);
    dMax = Math.max(dMax, Math.hypot(p[0][0], p[0][1]));
  }
  const vertice = (x, n, d) => {
    v.pos.push(x, 0, -n);
    v.base.push(d.base); v.techo.push(d.techo); v.arriba.push(d.arriba); v.u.push(d.u); v.esTecho.push(d.esTecho);
    v.retraso.push(d.retraso); v.lugar.push(d.lugar); v.color.push(...d.color); v.normal.push(...d.normal); v.semilla.push(d.semilla);
  };
  for (const e of datos.edificios) {
    const [b, t, marcas, ext, patios] = e;
    const anillo = sinCierre(aPuntos(ext));
    const huecos = (patios || []).map((h) => sinCierre(aPuntos(h))).filter((h) => h.length >= 3);
    if (anillo.length < 3) continue;
    if (area(anillo) < 0) anillo.reverse();
    for (const h of huecos) if (area(h) > 0) h.reverse();
    const cx = anillo.reduce((s, q) => s + q[0], 0) / anillo.length;
    const cz = anillo.reduce((s, q) => s + q[1], 0) / anillo.length;
    const comunes = {
      base: b / 10, techo: t / 10,
      retraso: (Math.hypot(cx, cz) / dMax) * 0.68 + azar() * 0.06,
      lugar: marcas >> 1,
      color: PALETA[Math.floor(azar() * PALETA.length)],
      semilla: azar() * 100,
    };
    // Paredes
    for (const r of [anillo, ...huecos]) {
      let acum = 0;
      for (let i = 0; i < r.length; i++) {
        const a = r[i], c = r[(i + 1) % r.length];
        const len = Math.hypot(c[0] - a[0], c[1] - a[1]);
        if (len < 0.05) continue;
        const nx = (c[1] - a[1]) / len, nn = -(c[0] - a[0]) / len;
        const normal = [nx, 0, -nn];
        const k = v.pos.length / 3;
        const d = { ...comunes, esTecho: 0, normal };
        vertice(a[0], a[1], { ...d, arriba: 0, u: acum });
        vertice(c[0], c[1], { ...d, arriba: 0, u: acum + len });
        vertice(c[0], c[1], { ...d, arriba: 1, u: acum + len });
        vertice(a[0], a[1], { ...d, arriba: 1, u: acum });
        idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
        acum += len;
      }
    }
    // Tejado
    const contorno = anillo.map((q) => new Vector2(q[0], q[1]));
    const agujeros = huecos.map((h) => h.map((q) => new Vector2(q[0], q[1])));
    let caras;
    try {
      caras = ShapeUtils.triangulateShape(contorno, agujeros);
    } catch {
      continue;
    }
    const todos = [contorno, ...agujeros].flat();
    const k = v.pos.length / 3;
    for (const q of todos) vertice(q.x, q.y, { ...comunes, arriba: 1, u: 0, esTecho: 1, normal: [0, 1, 0] });
    for (const f of caras) idx.push(k + f[0], k + f[1], k + f[2]);
  }
  const g = new BufferGeometry();
  const f32 = (a) => new Float32Array(a);
  g.setAttribute('position', new BufferAttribute(f32(v.pos), 3));
  g.setAttribute('aBase', new BufferAttribute(f32(v.base), 1));
  g.setAttribute('aTecho', new BufferAttribute(f32(v.techo), 1));
  g.setAttribute('aArriba', new BufferAttribute(f32(v.arriba), 1));
  g.setAttribute('aU', new BufferAttribute(f32(v.u), 1));
  g.setAttribute('aEsTecho', new BufferAttribute(f32(v.esTecho), 1));
  g.setAttribute('aRetraso', new BufferAttribute(f32(v.retraso), 1));
  g.setAttribute('aLugar', new BufferAttribute(f32(v.lugar), 1));
  g.setAttribute('aColor', new BufferAttribute(f32(v.color), 3));
  g.setAttribute('aNormal', new BufferAttribute(f32(v.normal), 3));
  g.setAttribute('aSemilla', new BufferAttribute(f32(v.semilla), 1));
  g.setIndex(new BufferAttribute(new Uint32Array(idx), 1));

  const uniformes = { ...comun, uSubida: { value: 0 }, uHuella: { value: 0 }, uNoche: { value: 0 }, uResalte: { value: 0 } };
  const material = new ShaderMaterial({
    uniforms: uniformes,
    side: DoubleSide,
    vertexShader: /* glsl */ `
      attribute float aBase, aTecho, aArriba, aU, aEsTecho, aRetraso, aLugar, aSemilla;
      attribute vec3 aColor, aNormal;
      uniform float uSubida, uRelieve;
      varying float vU, vV, vAlto, vEsTecho, vLugar, vSemilla, vSube;
      varying vec3 vColor, vNor, vPos;
      void main(){
        float s = smoothstep(aRetraso, aRetraso + 0.3, uSubida);
        float base = aBase * uRelieve;
        float alto = (aTecho - aBase) * s;
        vec3 p = vec3(position.x, base + 0.18 + alto * aArriba, position.z);
        vU = aU; vV = alto * aArriba; vAlto = max(alto, 0.01); vEsTecho = aEsTecho; vLugar = aLugar;
        vSemilla = aSemilla; vSube = s; vColor = aColor; vNor = aNormal;
        vec4 w = modelMatrix * vec4(p, 1.0); vPos = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uHuella, uTextura, uNoche, uResalte, uTiempo; uniform vec3 uLuzDir;
      varying float vU, vV, vAlto, vEsTecho, vLugar, vSemilla, vSube;
      varying vec3 vColor, vNor, vPos;
      ${RUIDO} ${NIEBLA}
      void main(){
        if (uHuella < 0.01) discard;
        vec3 n = normalize(vNor);
        if (!gl_FrontFacing && vEsTecho < 0.5) n = -n;
        float dif = max(dot(n, uLuzDir), 0.0);
        // Maqueta de papel
        vec3 aguada = vec3(0.66, 0.55, 0.42);
        vec3 papel = vec3(0.95, 0.9, 0.8) * (0.6 + 0.4 * dif);
        vec3 cPapel = mix(aguada, papel, smoothstep(0.0, 0.25, vSube));
        cPapel = mix(vec3(0.9, 0.84, 0.7), cPapel, uHuella);
        // Piedra, cal y teja
        vec3 pared = vColor * (0.9 + ruido(vPos.xz * 0.8 + vPos.y * 0.6) * 0.16);
        float ventana = 0.0, encendida = 0.0;
        float monumento = step(0.5, vLugar);
        if (monumento > 0.5) pared = vec3(0.7, 0.62, 0.5) * (0.88 + ruido(vPos.xz * 0.5 + vPos.y * 0.9) * 0.2);
        if (vEsTecho < 0.5 && monumento < 0.5) {
          vec2 celda = vec2(vU / 3.4, (vV - 0.3) / 3.1);
          vec2 f = fract(celda), id = floor(celda);
          float planta = step(0.5, id.y) * step(vV, vAlto - 1.4);
          float hueco = step(0.33, f.x) * step(f.x, 0.67) * step(0.22, f.y) * step(f.y, 0.8);
          float bajo = 1.0 - step(0.5, id.y);
          float puerta = bajo * step(0.28, f.x) * step(f.x, 0.72) * step(f.y, 0.78) * step(0.45, hash(id + vSemilla));
          ventana = max(hueco * planta, puerta);
          encendida = step(0.8, hash(id * 1.37 + vSemilla * 3.1)) * hueco * planta;
          pared *= 1.0 - 0.18 * (1.0 - smoothstep(0.0, 2.2, vV));
        }
        vec3 teja = vec3(0.44, 0.27, 0.2) * (0.8 + 0.22 * ruido(vPos.xz * 0.35 + vSemilla) + 0.06 * ruido(vPos.xz * 3.0));
        vec3 cTex = vEsTecho > 0.5 ? teja : mix(pared, vec3(0.05, 0.05, 0.06), ventana);
        cTex *= (0.34 + 0.66 * dif) * vec3(0.8, 0.86, 0.97);
        cTex += encendida * vec3(1.0, 0.64, 0.27) * 1.25 * uNoche;
        float res = step(0.5, uResalte) * (1.0 - step(0.5, abs(vLugar - uResalte)));
        cTex += res * vec3(0.91, 0.65, 0.28) * (0.12 + 0.1 * sin(uTiempo * 2.2)) * (0.6 + 0.4 * vV / vAlto);
        vec3 c = mix(cPapel, cTex, uTextura);
        gl_FragColor = vec4(conNiebla(c, vPos) * uBrillo, 1.0);
      }`,
  });
  return { malla: new Mesh(g, material), uniformes };
}

// ---------------------------------------------------------------------------
// El Pont de Queralt: cuatro arcos de piedra sobre el Mèder

function crearPuente(datos, relieve, comun) {
  if (!datos.puente || datos.puente.length < 4) return null;
  const [[ax, an], [bx, bn]] = aPuntos(datos.puente);
  const L = Math.hypot(bx - ax, bn - an);
  const alto = Math.max(relieve.en(ax, an), relieve.en(bx, bn)) + 0.6;
  const fondo = Math.min(relieve.en((ax + bx) / 2, (an + bn) / 2) - 1.5, alto - 6);
  const forma = new Shape();
  const arcos = 4, r = (L * 0.78) / arcos / 2, arranque = fondo + 1.2;
  forma.moveTo(0, fondo);
  for (let i = 0; i < arcos; i++) {
    const c = L * 0.11 + r + i * 2 * r;
    forma.lineTo(c - r, fondo);
    forma.lineTo(c - r, arranque);
    for (let s = 1; s <= 12; s++) {
      const a = Math.PI - (Math.PI * s) / 12;
      forma.lineTo(c + r * Math.cos(a), arranque + Math.min(r, (alto - arranque) * 0.8) * Math.sin(a));
    }
    forma.lineTo(c + r, fondo);
  }
  forma.lineTo(L, fondo);
  forma.lineTo(L, alto);
  forma.lineTo(0, alto);
  const ancho = 4.4;
  const g = new ExtrudeGeometry(forma, { depth: ancho, bevelEnabled: false });
  g.translate(0, 0, -ancho / 2);
  // Del plano (largo, alto, ancho) al mundo, a lo largo del puente
  const dir = new Vector3(bx - ax, 0, -(bn - an)).normalize();
  const m = new Matrix4().makeBasis(dir, ARRIBA, new Vector3().crossVectors(dir, ARRIBA)).setPosition(ax, 0, -an);
  g.applyMatrix4(m);
  const uniformes = { ...comun, uSubida: { value: 0 }, uFondo: { value: fondo } };
  const material = new ShaderMaterial({
    uniforms: uniformes,
    vertexShader: /* glsl */ `
      uniform float uSubida, uFondo; varying vec3 vNor; varying vec3 vPos;
      void main(){
        vec3 p = position; p.y = uFondo + (p.y - uFondo) * uSubida;
        vNor = normalize(normal); vec4 w = modelMatrix * vec4(p, 1.0); vPos = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTextura; uniform vec3 uLuzDir; varying vec3 vNor; varying vec3 vPos;
      ${RUIDO} ${NIEBLA}
      void main(){
        float dif = max(dot(normalize(vNor), uLuzDir), 0.0);
        vec2 q = vec2(vPos.x + vPos.z, vPos.y);
        float junta = smoothstep(0.9, 0.97, fract(q.y / 0.45)) + smoothstep(0.93, 0.98, fract(q.x / 0.9 + floor(q.y / 0.45) * 0.5));
        vec3 piedra = vec3(0.62, 0.56, 0.47) * (0.85 + 0.2 * ruido(q * 2.0)) * (1.0 - 0.35 * clamp(junta, 0.0, 1.0));
        vec3 c = mix(vec3(0.95, 0.9, 0.8), piedra * vec3(0.8, 0.86, 0.97), uTextura) * (0.36 + 0.64 * dif);
        gl_FragColor = vec4(conNiebla(c, vPos) * uBrillo, 1.0);
      }`,
  });
  const malla = new Mesh(g, material);
  malla.visible = false;
  return { malla, uniformes };
}

// ---------------------------------------------------------------------------
// Los cinco lugares: sello de lacre, mástil y etiqueta

function crearLugares(datos, sello) {
  const grupo = new Group();
  const items = datos.lugares.map((l) => {
    const sprite = new Sprite(new SpriteMaterial({ map: sello, transparent: true, depthWrite: false, sizeAttenuation: false }));
    sprite.renderOrder = 5;
    const mastil = new Line(
      new BufferGeometry().setFromPoints([new Vector3(0, 0, 0), new Vector3(0, 1, 0)]),
      new LineBasicMaterial({ color: 0xe8a548, transparent: true }),
    );
    grupo.add(sprite, mastil);
    return { l, sprite, mastil, punto: new Vector3() };
  });
  const tmp = new Vector3();
  function actualizar(aparecen, activo) {
    items.forEach((it, i) => {
      const a = suave(tramo(aparecen, i * 0.12, i * 0.12 + 0.52));
      const caida = (1 - a) * 40;
      const alto = it.l.alto + 14;
      it.punto.set(it.l.x, alto, -it.l.z);
      it.sprite.position.set(it.l.x, alto + caida, -it.l.z);
      const s = (activo === i ? 0.05 : 0.038) * a;
      it.sprite.scale.set(s, s, 1);
      it.sprite.visible = a > 0.01;
      it.mastil.position.set(it.l.x, it.l.alto, -it.l.z);
      it.mastil.scale.set(1, 14 * a, 1);
      it.mastil.visible = a > 0.01;
      it.mastil.material.opacity = a * 0.8;
    });
  }
  function enPantalla(camara, aparecen, activo) {
    return items.map((it, i) => {
      const a = suave(tramo(aparecen, i * 0.12, i * 0.12 + 0.52));
      tmp.copy(it.punto).project(camara);
      const delante = tmp.z < 1;
      return {
        x: (tmp.x * 0.5 + 0.5) * window.innerWidth,
        y: (-tmp.y * 0.5 + 0.5) * window.innerHeight,
        visible: delante && a > 0.5 && (activo < 0 || activo === i),
        activa: activo === i,
      };
    });
  }
  return { grupo, actualizar, enPantalla };
}

// ---------------------------------------------------------------------------
// La campana del juego, de bronce

function crearCampana(gltf) {
  const grupo = new Group();
  const pivote = new Group();
  grupo.add(pivote);
  let cuerpo = null;
  gltf.scene.traverse((o) => { if (o.isMesh && !cuerpo) cuerpo = o; });
  const bronce = new MeshStandardMaterial({ color: 0x6f5535, metalness: 0.9, roughness: 0.42, envMapIntensity: 0.85 });
  cuerpo.material = bronce;
  cuerpo.geometry.computeVertexNormals();
  cuerpo.geometry.computeBoundingBox();
  const caja = cuerpo.geometry.boundingBox;
  const escala = 1.7 / (caja.max.y - caja.min.y);
  cuerpo.scale.setScalar(escala);
  cuerpo.position.y = -caja.max.y * escala;
  cuerpo.position.x = -((caja.max.x + caja.min.x) / 2) * escala;
  cuerpo.position.z = -((caja.max.z + caja.min.z) / 2) * escala;
  pivote.add(cuerpo);
  // Yugo de madera y eje
  const madera = new MeshStandardMaterial({ color: 0x2a1d14, roughness: 0.85, metalness: 0 });
  const yugo = new Mesh(new BoxGeometry(1.45, 0.24, 0.32), madera);
  yugo.position.y = 0.12;
  pivote.add(yugo);
  const hierro = new MeshStandardMaterial({ color: 0x1c1915, metalness: 0.7, roughness: 0.6 });
  for (const x of [-0.62, 0.62]) {
    const tirante = new Mesh(new BoxGeometry(0.06, 14, 0.06), hierro);
    tirante.position.set(x, 7.2, 0);
    pivote.add(tirante);
  }
  // Luz: fría desde arriba y una llama ámbar abajo, como la de una capelleta
  const fria = new DirectionalLight(0xbfd0e6, 1.3);
  fria.position.set(-3, 6, 4);
  const llama = new PointLight(0xe8a548, 14, 9, 1.6);
  llama.position.set(1.2, -2.6, 1.6);
  grupo.add(fria, fria.target, llama);
  return { grupo, pivote, cuerpo, angulo: 0, velocidad: 0 };
}

// La ilustración del título del juego, lejos y apagada, detrás de la campana.
function crearFondo(textura) {
  const material = new ShaderMaterial({
    uniforms: { uMapa: { value: textura } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMapa; varying vec2 vUv;
      void main(){
        vec3 c = texture2D(uMapa, vUv).rgb * 0.42;
        float borde = smoothstep(0.0, 0.18, vUv.x) * smoothstep(1.0, 0.82, vUv.x) * smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.75, vUv.y);
        gl_FragColor = vec4(mix(vec3(0.051, 0.055, 0.063), c, borde), 1.0);
      }`,
    depthWrite: false,
  });
  const malla = new Mesh(new PlaneGeometry(110, 50.4), material);
  malla.position.set(-6, -3, -46);
  malla.renderOrder = -1;
  return malla;
}

// ---------------------------------------------------------------------------
// Niebla: jirones alrededor de la campana y capas de nubes en la bajada

const FRAG_NIEBLA = /* glsl */ `
  uniform float uTiempo, uOpacidad, uDisipar, uSemilla, uEscala, uHueco, uCerca;
  uniform vec2 uPuntero, uResol; uniform vec3 uColor, uCamara;
  varying vec2 vUv; varying vec3 vPos;
  ${RUIDO}
  void main(){
    vec2 p = vUv * uEscala + vec2(uSemilla * 13.1, uSemilla * 7.7);
    float t = uTiempo * 0.035;
    vec2 q = vec2(fbm(p + vec2(t, 0.0)), fbm(p + vec2(5.2, 1.3) - vec2(0.0, t)));
    float n = fbm(p + 1.7 * q + vec2(t * 0.6, 0.0));
    float borde = smoothstep(0.0, 0.3, vUv.x) * smoothstep(1.0, 0.7, vUv.x) * smoothstep(0.0, 0.3, vUv.y) * smoothstep(1.0, 0.7, vUv.y);
    vec2 sc = gl_FragCoord.xy / uResol * 2.0 - 1.0; sc.x *= uResol.x / uResol.y;
    vec2 pp = uPuntero * vec2(uResol.x / uResol.y, 1.0);
    float hueco = mix(1.0, smoothstep(0.1, 0.65, distance(sc, pp)), uHueco);
    float cerca = smoothstep(0.0, uCerca, distance(vPos, uCamara));
    float a = smoothstep(0.32, 0.86, n) * borde * uOpacidad * hueco * (1.0 - 0.8 * uDisipar) * cerca;
    gl_FragColor = vec4(uColor * (0.75 + 0.35 * n), a);
  }`;

const VERT_NIEBLA = /* glsl */ `
  varying vec2 vUv; varying vec3 vPos;
  void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vPos = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;

function crearNiebla(centro) {
  const grupo = new Group();
  const uniformes = { uResol: { value: new Vector2(1, 1) }, uPuntero: { value: new Vector2() } };
  const jirones = [];
  const capas = [];
  const material = (extra) =>
    new ShaderMaterial({
      uniforms: {
        uResol: uniformes.uResol, uPuntero: uniformes.uPuntero,
        uTiempo: { value: 0 }, uOpacidad: { value: 0 }, uDisipar: { value: 0 }, uSemilla: { value: azar() * 10 },
        uEscala: { value: 2.4 }, uHueco: { value: 1 }, uCerca: { value: 0.5 },
        uColor: { value: new Vector3(0.4, 0.45, 0.52) }, uCamara: { value: new Vector3() }, ...extra,
      },
      vertexShader: VERT_NIEBLA,
      fragmentShader: FRAG_NIEBLA,
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
    });
  // Jirones verticales alrededor de la campana
  const posiciones = [[-6, -9, 0.34], [5, -7, 0.4], [-2, -4.5, 0.34], [3, -2.5, 0.26], [-4, 1.8, 0.2], [2.5, 3.4, 0.16], [-1, -12, 0.45]];
  for (const [x, z, op] of posiciones) {
    const m = new Mesh(new PlaneGeometry(26, 14), material({ uEscala: { value: 2.2 } }));
    m.position.set(centro.x + x, centro.y - 1.2 + (azar() - 0.5) * 3, centro.z + z);
    m.userData.op = op;
    grupo.add(m);
    jirones.push(m);
  }
  // Capas horizontales entre la campana y la ciudad
  for (let i = 0; i < 7; i++) {
    const m = new Mesh(new PlaneGeometry(5200, 5200), material({ uEscala: { value: 7 + i }, uHueco: { value: 0 }, uCerca: { value: 260 } }));
    m.rotation.x = -Math.PI / 2;
    m.position.set(CENTRO.x, CIELO - 300 - i * 230, CENTRO.z);
    m.userData.op = 0.85;
    grupo.add(m);
    capas.push(m);
  }
  function actualizar({ tiempo, puntero, disipar, cerca, capas: opCapas, camara }) {
    uniformes.uPuntero.value.copy(puntero);
    for (const m of jirones) {
      const u = m.material.uniforms;
      u.uTiempo.value = tiempo;
      u.uDisipar.value = disipar;
      u.uOpacidad.value = m.userData.op * cerca;
      u.uCamara.value.copy(camara);
      m.visible = cerca > 0.01;
    }
    for (const m of capas) {
      const u = m.material.uniforms;
      u.uTiempo.value = tiempo;
      u.uOpacidad.value = m.userData.op * opCapas;
      u.uCamara.value.copy(camara);
      m.visible = opCapas > 0.01;
    }
  }
  return { grupo, uniformes, actualizar };
}

// Velo de niebla a pantalla completa, para atravesar las nubes
function crearVelo() {
  const material = new ShaderMaterial({
    uniforms: { uTiempo: { value: 0 }, uOpacidad: { value: 0 }, uResol: { value: new Vector2(1, 1) } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform float uTiempo, uOpacidad; uniform vec2 uResol; varying vec2 vUv;
      ${RUIDO}
      void main(){
        vec2 p = vUv * vec2(uResol.x / uResol.y, 1.0) * 2.2;
        float n = fbm(p + vec2(uTiempo * 0.05, uTiempo * 0.02) + fbm(p * 0.8 - uTiempo * 0.03));
        float a = uOpacidad * (0.55 + 0.45 * smoothstep(0.25, 0.85, n));
        gl_FragColor = vec4(vec3(0.36, 0.4, 0.47) * (0.75 + 0.35 * n), a);
      }`,
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });
  const malla = new Mesh(new PlaneGeometry(2, 2), material);
  malla.frustumCulled = false;
  malla.renderOrder = 2;
  return { malla };
}

// Las siete ilustraciones del prólogo, una tras otra
function crearHistoria(carga) {
  const N = 7;
  const texturas = new Array(N).fill(null);
  let pedidas = false;
  function pedir() {
    if (pedidas) return;
    pedidas = true;
    for (let i = 0; i < N; i++) {
      carga.load(`/imagenes/prologo-${i + 1}.webp`, (t) => { t.colorSpace = SRGBColorSpace; texturas[i] = t; });
    }
  }
  const material = new ShaderMaterial({
    uniforms: {
      uA: { value: null }, uB: { value: null }, uMezcla: { value: 0 }, uOpacidad: { value: 0 },
      uZoomA: { value: 1 }, uZoomB: { value: 1 }, uTiempo: { value: 0 },
      uPantalla: { value: new Vector2(1, 1) }, uAspecto: { value: 1920 / 880 },
    },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D uA, uB; uniform float uMezcla, uOpacidad, uZoomA, uZoomB, uTiempo, uAspecto; uniform vec2 uPantalla;
      varying vec2 vUv;
      ${RUIDO}
      vec2 cubrir(vec2 uv, float zoom){
        float ap = uPantalla.x / uPantalla.y;
        vec2 s = ap > uAspecto ? vec2(1.0, uAspecto / ap) : vec2(ap / uAspecto, 1.0);
        return (uv - 0.5) * s / zoom + 0.5;
      }
      void main(){
        vec3 a = texture2D(uA, cubrir(vUv, uZoomA)).rgb;
        vec3 b = texture2D(uB, cubrir(vUv, uZoomB)).rgb;
        vec3 c = mix(a, b, uMezcla);
        float vig = smoothstep(1.25, 0.35, length((vUv - 0.5) * vec2(1.0, 1.25)));
        c *= mix(0.4, 1.0, vig);
        c *= mix(0.45, 1.0, smoothstep(0.0, 0.5, vUv.y));
        float n = fbm(vUv * vec2(3.0, 2.0) + vec2(uTiempo * 0.02, 0.0));
        c = mix(c, vec3(0.62, 0.66, 0.72), smoothstep(0.5, 1.0, n) * 0.22);
        gl_FragColor = vec4(c, uOpacidad);
      }`,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
  });
  const malla = new Mesh(new PlaneGeometry(2, 2), material);
  malla.frustumCulled = false;
  malla.renderOrder = 1;
  function actualizar(T, tiempo) {
    if (T > 2.6) pedir();
    const u = material.uniforms;
    const op = suave(tramo(T, 3.0, 3.045)) * (1 - suave(tramo(T, 3.95, 4.0)));
    const p = clamp(T - 3);
    const f = Math.min(p / 0.14, N - 0.001);
    const k = Math.floor(f), local = f - k;
    const sig = Math.min(N - 1, k + 1);
    const a = texturas[k], b = texturas[sig];
    u.uA.value = a || b;
    u.uB.value = b || a;
    u.uMezcla.value = sig === k ? 0 : suave(tramo(local, 0.88, 1));
    u.uZoomA.value = 1.02 + local * 0.06;
    u.uZoomB.value = 1.02;
    u.uTiempo.value = tiempo;
    u.uOpacidad.value = u.uA.value ? op : 0;
    malla.visible = op > 0.001;
  }
  return { malla, actualizar };
}
