// Desde la raíz de la web. No se redimensionan ni se vuelven a codificar las texturas.
import { join } from 'node:path'
import { NodeIO } from '@gltf-transform/core'
import { EXTMeshoptCompression, KHRMeshQuantization } from '@gltf-transform/extensions'
import { prune, meshopt } from '@gltf-transform/functions'
import { MeshoptEncoder } from 'meshoptimizer'

const origin = process.argv[2]
if (!origin) throw new Error('Falta el directorio de recursos de la presentación')
await MeshoptEncoder.ready
const io = new NodeIO().registerExtensions([EXTMeshoptCompression, KHRMeshQuantization])
  .registerDependencies({'meshopt.encoder':MeshoptEncoder})

async function prepare(source, name, select = () => {}) {
  const doc = await io.read(join(origin, source + '.glb'))
  select(doc.getRoot())
  await doc.transform(prune(), meshopt({
    encoder: MeshoptEncoder, level: 'medium', quantizePosition: 16,
    quantizeTexcoord: 16, quantizeNormal: 12, quantizeWeight: 12
  }))
  await io.write(join('modelos', name + '.glb'), doc)
}

// La vista desde la calzada no necesita el paisaje a los lados del río.
// En el paseo se vuelven a reunir ambas partes en las mismas coordenadas.
for (const part of ['puente', 'orillas']) {
  await prepare('puente', part, root => {
    for (const node of root.listNodes()) {
      if (node.getName() === 'agua' || (node.getName() === 'puente') !== (part === 'puente')) node.dispose()
    }
  })
}
await prepare('peregrino', 'peregrino', root => {
  for (const clip of root.listAnimations()) {
    if (['andar','reposo'].includes(clip.getName())) continue
    for (const track of clip.listChannels()) track.dispose()
    for (const sampler of clip.listSamplers()) sampler.dispose()
    clip.dispose()
  }
})
for (const name of ['torre','candil','campana']) await prepare(name, name)
