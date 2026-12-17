"""Prepara datos/vic.json, el mapa de la sección «La ciudad» de la web.

Lee los datos reales del repositorio del juego y los deja en el sistema local del juego
(x al este, z al norte, en metros, con origen en el centro de la Plaça Major):

- calles, río y perímetro de juego: OpenStreetMap (data/osm, data/geo)
- edificios: huellas del Catastro con la altura del LiDAR del ICGC (data/edificios)
- relieve: MDT del IGN remuestreado a 2 m (data/terreno)
- lugares emblemáticos: data/poi.json

Uso, desde la raíz de esta web:
    python3 herramientas/preparar_mapa.py ../proyecto-juego-mnlabs
Necesita numpy, pillow y pyproj.
"""

import base64
import json
import math
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from pyproj import Transformer

JUEGO = Path(sys.argv[1] if len(sys.argv) > 1 else '../proyecto-juego-mnlabs')
SALIDA = Path(__file__).resolve().parent.parent / 'datos' / 'vic.json'

ORIGEN_UTM = (438176.1, 4642321.9)  # pipeline/sistema_local.py del juego
COTA_BASE = 472.0
LIMITES = (-170.0, 410.0, -450.0, 140.0)  # xmin, xmax, zmin, zmax
PASO_TERRENO = 4.0
ESCALA_TERRENO = 9  # el relieve se guarda en bytes: y * 9 (0 a 27 m)

ANCHO_CALLE = {
    'tertiary': 9, 'tertiary_link': 7, 'residential': 7, 'living_street': 5.5,
    'pedestrian': 6, 'service': 4.5, 'footway': 3, 'steps': 3, 'cycleway': 2.5, 'path': 2.5,
}

# Lugares con primer plano en la web, en el orden de la ruta del juego.
LUGARES = ['B08', 'A03', 'A01', 'A02', 'A04']

A_UTM = Transformer.from_crs('EPSG:4326', 'EPSG:25831', always_xy=True)


def a_local(lon, lat):
    e, n = A_UTM.transform(lon, lat)
    return e - ORIGEN_UTM[0], n - ORIGEN_UTM[1]


def dentro(x, z, margen=0.0):
    x0, x1, z0, z1 = LIMITES
    return x0 - margen <= x <= x1 + margen and z0 - margen <= z <= z1 + margen


def recortar(linea):
    """Parte una polilínea por el rectángulo de LIMITES (Liang-Barsky por tramo)."""
    x0, x1, z0, z1 = LIMITES
    trozos, actual = [], []
    for (ax, az), (bx, bz) in zip(linea, linea[1:]):
        dx, dz = bx - ax, bz - az
        t0, t1 = 0.0, 1.0
        ok = True
        for p, q in ((-dx, ax - x0), (dx, x1 - ax), (-dz, az - z0), (dz, z1 - az)):
            if p == 0:
                if q < 0:
                    ok = False
                    break
            else:
                r = q / p
                if p < 0:
                    t0 = max(t0, r)
                else:
                    t1 = min(t1, r)
        if not ok or t0 > t1:
            if len(actual) > 1:
                trozos.append(actual)
            actual = []
            continue
        pa = (ax + t0 * dx, az + t0 * dz)
        pb = (ax + t1 * dx, az + t1 * dz)
        if not actual or math.dist(actual[-1], pa) > 0.01:
            if len(actual) > 1:
                trozos.append(actual)
            actual = [pa]
        actual.append(pb)
        if t1 < 1.0:
            trozos.append(actual)
            actual = []
    if len(actual) > 1:
        trozos.append(actual)
    return trozos


def simplificar(puntos, tolerancia=0.4):
    """Douglas-Peucker."""
    if len(puntos) < 3:
        return puntos
    a, b = np.array(puntos[0]), np.array(puntos[-1])
    ab = b - a
    largo = np.hypot(*ab) or 1e-9
    peor, idx = 0.0, 0
    for i in range(1, len(puntos) - 1):
        p = np.array(puntos[i])
        d = abs(ab[0] * (a[1] - p[1]) - ab[1] * (a[0] - p[0])) / largo
        if d > peor:
            peor, idx = d, i
    if peor <= tolerancia:
        return [puntos[0], puntos[-1]]
    return simplificar(puntos[: idx + 1], tolerancia)[:-1] + simplificar(puntos[idx:], tolerancia)


def plano(puntos, escala=10):
    """[(x, z), ...] a [x, z, x, z, ...] en enteros (decímetros por defecto)."""
    return [round(v * escala) for p in puntos for v in p]


def terreno():
    meta = json.loads((JUEGO / 'data/terreno/heightmap_2m.json').read_text())
    img = np.array(Image.open(JUEGO / 'data/terreno/heightmap_2m_16bit.png')).astype(np.float64)
    cotas = meta['cota_min_m'] + img / 65535.0 * (meta['cota_max_m'] - meta['cota_min_m'])
    oeste = meta['esquina_noroeste_utm'][0] - ORIGEN_UTM[0]
    norte = meta['esquina_noroeste_utm'][1] - ORIGEN_UTM[1]
    celda = meta['tamano_celda_m']
    x0, x1, z0, z1 = LIMITES
    nx = int(round((x1 - x0) / PASO_TERRENO)) + 1
    nz = int(round((z1 - z0) / PASO_TERRENO)) + 1
    valores = bytearray()
    for j in range(nz):  # fila 0 = norte
        z = z1 - j * PASO_TERRENO
        for i in range(nx):
            x = x0 + i * PASO_TERRENO
            c = (x - oeste) / celda
            f = (norte - z) / celda
            c = min(max(c, 0), cotas.shape[1] - 1.001)
            f = min(max(f, 0), cotas.shape[0] - 1.001)
            ci, fi = int(c), int(f)
            tc, tf = c - ci, f - fi
            v = (cotas[fi, ci] * (1 - tc) * (1 - tf) + cotas[fi, ci + 1] * tc * (1 - tf)
                 + cotas[fi + 1, ci] * (1 - tc) * tf + cotas[fi + 1, ci + 1] * tc * tf)
            valores.append(max(0, min(255, round((v - COTA_BASE) * ESCALA_TERRENO))))
    return {'nx': nx, 'nz': nz, 'paso': PASO_TERRENO, 'escala': ESCALA_TERRENO,
            'datos': base64.b64encode(bytes(valores)).decode()}


def edificios():
    salida = []
    for nombre in ('casas_ruta.json', 'casas_resto.json'):
        for caja in json.loads((JUEGO / 'data/edificios' / nombre).read_text())['cajas']:
            ext = caja['exterior']
            cx = sum(p[0] for p in ext) / len(ext)
            cz = sum(p[1] for p in ext) / len(ext)
            if not dentro(cx, cz):
                continue
            base = caja['suelo_min_m'] - COTA_BASE - 0.6
            techo = max(caja['techo_m'] - COTA_BASE, base + 3.5)
            # Marcas: 1 si es torre; el resto, el número del lugar de LUGARES al que pertenece (1 a 5).
            lugar = next((i + 1 for i, c in enumerate(LUGARES) if c in caja.get('pois', [])), 0)
            marcas = (1 if caja['tipo'] == 'torre' else 0) | (lugar << 1)
            fila = [round(base * 10), round(techo * 10), marcas, plano(ext),
                    [plano(p) for p in caja.get('patios', [])]]
            salida.append((math.hypot(cx, cz), fila))
    salida.sort(key=lambda t: t[0])  # de la Plaça Major hacia fuera
    return [f for _, f in salida]


def calles():
    salida = []
    datos = json.loads((JUEGO / 'data/osm/calles.geojson').read_text())
    for f in datos['features']:
        tipo = f['properties'].get('highway')
        if f['geometry']['type'] != 'LineString' or tipo not in ANCHO_CALLE:
            continue
        linea = [a_local(lon, lat) for lon, lat in f['geometry']['coordinates']]
        for trozo in recortar(linea):
            trozo = simplificar(trozo)
            if sum(math.dist(a, b) for a, b in zip(trozo, trozo[1:])) < 3:
                continue
            salida.append([round(ANCHO_CALLE[tipo] * 10), plano(trozo)])
    return salida


def rio():
    datos = json.loads((JUEGO / 'data/osm/muralla_puentes_agua.geojson').read_text())
    salida = []
    for f in datos['features']:
        if f['properties'].get('waterway') == 'river':
            linea = [a_local(lon, lat) for lon, lat in f['geometry']['coordinates']]
            salida += [plano(simplificar(t, 0.8)) for t in recortar(linea)]
    return salida


def puente():
    """Los dos extremos del Pont de Queralt (OSM)."""
    datos = json.loads((JUEGO / 'data/osm/muralla_puentes_agua.geojson').read_text())
    for f in datos['features']:
        if f['properties'].get('name') == 'Pont de Queralt':
            return plano([a_local(lon, lat) for lon, lat in f['geometry']['coordinates']])
    return []


def perimetro():
    datos = json.loads((JUEGO / 'data/geo/perimetro_juego.geojson').read_text())
    anillo = [a_local(lon, lat) for lon, lat in datos['features'][0]['geometry']['coordinates'][0]]
    mitad = len(anillo) // 2  # el anillo está cerrado: se simplifica en dos mitades
    return plano(simplificar(anillo[: mitad + 1], 1.0)[:-1] + simplificar(anillo[mitad:], 1.0))


def lugares():
    pois = {p['id']: p for p in json.loads((JUEGO / 'data/poi.json').read_text())['pois']}
    alturas = {}
    for nombre in ('casas_ruta.json', 'casas_resto.json'):
        for caja in json.loads((JUEGO / 'data/edificios' / nombre).read_text())['cajas']:
            for p in caja.get('pois', []):
                alturas[p] = max(alturas.get(p, 0), caja['techo_m'] - COTA_BASE)
    salida = []
    for codigo in LUGARES:
        p = pois[codigo]
        x, z = p['utm31n'][0] - ORIGEN_UTM[0], p['utm31n'][1] - ORIGEN_UTM[1]
        suelo = p['cota_terreno_m'] - COTA_BASE
        salida.append({'id': codigo, 'x': round(x, 1), 'z': round(z, 1), 'suelo': round(suelo, 1),
                       'alto': round(alturas.get(codigo, suelo + 6), 1)})
    return salida


def main():
    datos = {
        'nota': 'Generado por herramientas/preparar_mapa.py. Coordenadas locales del juego en decímetros '
                '(x este, z norte, origen en la Plaça Major); alturas sobre la cota 472 m.',
        'creditos': '© OpenStreetMap contributors (ODbL), Dirección General del Catastro, '
                    'ICGC (CC BY 4.0), IGN (CC BY 4.0)',
        'limites': LIMITES,
        'terreno': terreno(),
        'edificios': edificios(),
        'calles': calles(),
        'rio': rio(),
        'perimetro': perimetro(),
        'puente': puente(),
        'lugares': lugares(),
    }
    SALIDA.parent.mkdir(parents=True, exist_ok=True)
    SALIDA.write_text(json.dumps(datos, separators=(',', ':'), ensure_ascii=False))
    print(f"{SALIDA}: {SALIDA.stat().st_size / 1024:.0f} KB, {len(datos['edificios'])} edificios, "
          f"{len(datos['calles'])} calles, terreno {datos['terreno']['nx']} x {datos['terreno']['nz']}")


if __name__ == '__main__':
    main()
