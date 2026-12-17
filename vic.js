// Cámara de Vic. Los mismos edificios se reutilizan en el mapa, el paseo y el cierre.
import * as T from './vendor/three.js'

const mix = (a,b,t) => a+(b-a)*t
const clamp = f => Math.min(1,Math.max(0,f))
function ease(a,b,p) {
  const x = clamp((p-a)/(b-a))
  return x*x*(3-2*x)
}
const vector = (x,y,z) => new T.Vector3(x,y,z)
const pause = () => new Promise(resolve=>setTimeout(resolve,0))

// Cada lote comparte material y reúne muchas fachadas en una sola llamada de dibujo.
// La segunda descarga incluye únicamente las piezas que se ven de cerca.
async function unpack(name,regions,materials) {
  const response = await fetch('modelos/' + name + '.bin')
  if (!response.ok) throw Error('Falta el modelo de Vic')
  const bin = await response.arrayBuffer()
  await T.MeshoptDecoder.ready
  const head = new DataView(bin).getUint32(0,true)
  const groups = JSON.parse(new TextDecoder().decode(new Uint8Array(bin,4,head)))
  let offset = 4+head
  for (const [material,region,n,length,min,step,vsize,isize] of groups) {
    const bytes = new Uint8Array(n*16)
    const words = new Uint16Array(bytes.buffer)
    const indices = n<65536 ? new Uint16Array(length) : new Uint32Array(length)
    T.MeshoptDecoder.decodeVertexBuffer(bytes,n,16,new Uint8Array(bin,offset,vsize))
    offset += vsize
    T.MeshoptDecoder.decodeIndexBuffer(new Uint8Array(indices.buffer),length,indices.BYTES_PER_ELEMENT,new Uint8Array(bin,offset,isize))
    offset += isize
    const xyz = new Float32Array(n*3)
    const colors = new Uint8Array(n*3)
    const uv = new Float32Array(n*2)
    for (let i=0;i<n;++i) {
      for (let j=0;j<3;j++) {
        xyz[i*3+j] = min[j]+words[i*8+j]*step[j]
        colors[i*3+j] = bytes[i*16+12+j]
      }
      uv[i*2] = min[3]+words[i*8+3]*step[3]
      uv[i*2+1] = min[4]+words[i*8+4]*step[4]
    }
    const g = new T.BufferGeometry()
    g.setAttribute('position',new T.BufferAttribute(xyz,3))
    g.setAttribute('color',new T.BufferAttribute(colors,3,true))
    g.setAttribute('uv',new T.BufferAttribute(uv,2))
    g.setIndex(new T.BufferAttribute(indices,1))
    g.computeVertexNormals()
    const mesh = new T.Mesh(g,materials[material])
    mesh.name = material
    mesh.castShadow = region===0 && !['calle','arena','agua'].includes(material)
    mesh.receiveShadow = true
    regions[region].add(mesh)
    if (n>3000) await pause()
  }
}

function market(villa,ground) {
  const wood = [], fabric = [[],[],[],[]]
  const angle = -13*Math.PI/180
  const rotation = vector(0,1,0)
  const ray = new T.Raycaster(vector(0,60,0),vector(0,-1,0))
  const box = (p,w,h,d,r=0) => new T.BoxGeometry(w,h,d).rotateX(r).rotateY(angle).translate(p.x,p.y,p.z)
  villa.updateMatrixWorld(true)
  for (const [u,v,count] of [[-22.8,24.6,4],[-2.3,24.6,5],[-25,12.1,4],[4.4,11.3,4],[-21.74,-6.8,4],[3.3,-7.3,6],[-14,-18.3,3]]) {
    for (let i=0;i<count;i++) {
      const centre = vector(u+3.8*i,0,-v).applyAxisAngle(rotation,angle)
      ray.ray.origin.set(centre.x,60,centre.z)
      centre.y = ray.intersectObjects(ground)[0]?.point.y ?? 25.7
      const at = (x,y,z) => vector(x,y,z).applyAxisAngle(rotation,angle).add(centre)
      wood.push(box(at(0,.85,0),3.54,.18,1.71))
      for (const j of [-1,1]) {
        for (const k of [-1,1]) wood.push(box(at(j*1.65,1.15,k*.9),.12,2.51,.12))
        fabric[(count+i)%4].push(box(at(0,2.55,j*.67),3.75,.071,1.5,j*.43))
      }
    }
  }
  const palette = [0x513524,0xb44832,0xc0ad83,0x456567,0xce7f36]
  for (const [i,list] of [wood,...fabric].entries()) {
    villa.add(new T.Mesh(T.mergeGeometries(list),new T.MeshLambertMaterial({color:palette[i]})))
  }
}

// Ojo, destino y ángulo en coordenadas del juego. Subimos por encima de los
// tejados al cambiar de calle, conservando el sentido al recorrerlo al revés.
const shots = [
  [201,19,342,171,10.6,321,44],
  [8,48,279,105,40,241,52],
  [225.5,32.1,143.5,208,31.25,140,57],
  [-27,42,16,10,31,-12,58]
]
function shot(index,slide,portrait) {
  const a = shots[index].slice()
  const x = a[0]-a[3], z = a[2]-a[5]
  const drift = slide*[.16,.22,.15,.31][index]
  const extra = portrait ? [1.25,1.04,.98,1.03][index] : 1
  a[0]=a[3]+extra*(x*Math.cos(drift)-z*Math.sin(drift))
  a[2]=a[5]+extra*(z*Math.cos(drift)+x*Math.sin(drift))
  a[1]+=slide*[2.5,-4,1.3,-4][index]
  if (portrait) a[6]+=[16,12,22,17][index]
  return a
}
function fly(p,portrait,stops) {
  const i = p<stops[1] ? 0 : p<stops[2] ? 1 : 2
  const u = clamp((p-stops[i])/(stops[i+1]-stops[i]))
  const a = shot(i, .75*ease(0,.34,u), portrait)
  const b = shot(i+1, -.75*(1-ease(.66,1,u)), portrait)
  const lift = ease(.18,.48,u)*(1-ease(.52,.82,u))
  const travel = ease(.26,.74,u)
  const v = a.map((n,j)=>mix(n,b[j],travel))
  v[0] += lift*19
  v[1] += lift*[86,104,118][i]
  v[2] += lift*30
  v[6] += lift*6
  return v
}
export async function makeVic({model,texture,sky,candles,glints,dial,halo,spark,stops}) {
  const scene = new T.Scene()
  const regions = Array.from({length:5},()=>new T.Group())
  const group = new T.Group()
  group.add(...regions)
  scene.add(group)
  const load = async name => {
    const map = (await texture(name)).clone()
    map.flipY = false
    map.wrapS = map.wrapT = T.RepeatWrapping
    map.colorSpace = T.SRGBColorSpace
    map.anisotropy = 2
    map.needsUpdate = true
    return map
  }
  const materials = {}
  const textures = Promise.all(['arquitectura','teja','muro','madera','calle','arena','sillares','plano','agua'].map(async name=>{
    const tint = {calle:0xb6b8bf,agua:0x436a80,arena:0xd9b78c}
    const map = ['plano','agua'].includes(name) ? null : await load(name)
    materials[name] = new T.MeshLambertMaterial({map, vertexColors:true,side:T.DoubleSide,color:tint[name]??0xffffff})
  }))
  const [,,skyTexture,bridge,lantern,banks] = await Promise.all([
    textures, T.MeshoptDecoder.ready, texture('tarde'),model('puente'),model('candil'),model('orillas')
  ])
  await unpack('ciudad',regions,materials)
  const clouds = sky(scene,skyTexture)
  const board=new T.Group()
  dial(board)
  board.position.set(82,-1,134)
  board.scale.setScalar(1.13)
  scene.add(board)
  const slate=new T.Color(0x080f19)
  const river = new T.Shape()
  const shore = [[85,330],[116,315],[150,304],[169,301],[204,301],[243,304],[279,317],[300,338],[310,357],[310,387],[239,349],[209,331],[184,325],[165,326],[143,322],[105,346]]
  shore.forEach(([x,z],i)=>i ? river.lineTo(x,-z) : river.moveTo(x,-z))
  const water = new T.Mesh(new T.ShapeGeometry(river),new T.MeshLambertMaterial({color:0x365764,side:T.DoubleSide}))
  water.position.y=5.19
  water.rotation.x=-Math.PI*.5
  // El agua queda ceñida al curso del Mèder, incluso en la vista aérea.
  clouds.material.transparent = true
  const atmosphere = []
  board.traverse(o=>{
    if (!o.material) return
    o.material.transparent=true
    atmosphere.push([o.material,o.material.opacity])
  })
  const pont = bridge.scene.clone()
  pont.position.set(170.337,0,320.206)
  pont.add(banks.scene)
  group.add(water,pont)
  candles(pont,lantern.scene,[-15,-5,6,14])
  const glow = glints(group,[
    112,37,240,146,19,298,46,46,43,187,15,305,198,15,306,58,35,111,181,19,280,123,19,276,
    146,35,124,112,33,212,112,42,235,173,13,306,210,33,144,41,34,32,230,31,190,50,29,77,
    176,26,208,103,22,244,95,21,259,113,58,236,113,60,228
  ],12,0xff9834)
  const ambient = new T.HemisphereLight(0xc7dfff,0x837a97,1.45)
  const star=halo()
  const sunset = spark(scene,star,-34,108,-96,290,0xff8840,.94)
  const sunsetCore = spark(scene,star,-34,108,-96,31,0xffe7ac,1.96)
  const beacon=spark(group,star,114,59,236.7,18,0xff872b,.9)
  const towerLamp=new T.PointLight(0xffae60,78,22,1.55)
  towerLamp.position.set(116,56,238)
  scene.add(towerLamp)
  const sun = new T.DirectionalLight(0xffddaa,2.34)
  const rim = new T.DirectionalLight(0xffb174,.93)
  sun.position.set(-235,256,468)
  sun.target.position.set(92,12,155)
  scene.add(sun.target)
  sun.castShadow=true
  sun.shadow.mapSize.setScalar(innerWidth<680 ? 1024 : 2048)
  Object.assign(sun.shadow.camera,{left:-332,right:332,bottom:-335,top:335,near:1,far:980})
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.bias=-.00043
  sun.shadow.normalBias=.12
  sun.shadow.autoUpdate=false
  sun.shadow.needsUpdate=true
  pont.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true}})
  water.receiveShadow=true
  rim.position.set(136,68,-248)
  scene.add(ambient,sun,rim)
  const night = new T.Color(0x394967), day = new T.Color(0x7584a0)
  scene.fog = new T.FogExp2(day,.001)
  scene.background = night
  let started = false
  async function detail() {
    if (started) return
    started=true
    const ground=regions[0].children.filter(m=>m.name==='arena'||m.name==='calle')
    await unpack('rincones',regions,materials)
    market(regions[4],ground)
    regions[4].children.slice(-5).forEach(o=>{o.receiveShadow=true;o.castShadow=true})
    sun.shadow.needsUpdate=true
  }
  function update(camera,mode,p,t,portrait,dx,dy,entry) {
    const final = mode==='jugar'
    const aerial = mode==='mapa'
    const drift = t*.17
    let x = .5, y=portrait?.432:.5, view
    if (final) {
      const arc=.21*Math.sin(t*.096)+dx*.21
      view=[113+Math.sin(.61+arc)*108,62+5*Math.sin(drift*.47)+dy*6,232+Math.cos(.61+arc)*108,113,37,232,portrait?64:48]
      x=portrait?.5:.704
      y=portrait?.562:.503
    } else if (aerial) {
      const angle = .76 - .83*(p-.65) + dx*.1
      const dist = Math.min(2900,Math.max(portrait?1370:955,(portrait?975:1480)/camera.aspect))*(1-.048*ease(.73,1,p))
      const a = [85+dist*.68*Math.sin(angle),dist*.74,133+dist*.68*Math.cos(angle),85,16,133,47]
      const b = shot(0,0,portrait)
      view = a.map((n,i)=>mix(n,b[i],entry))
      x=mix(portrait?.5:.682,.5,entry)
      y=mix(portrait?.295:.49,y,entry)
    } else {
      view = fly(p,portrait,stops)
      view[0] += (dx*2.7 + .29*Math.sin(t*.39))*ease(0,.035,p)
      view[1] += (dy*1.8 + .17*Math.sin(t*.44))*ease(0,.035,p)
    }
    const [ex,ey,ez,ax,ay,az,fov]=view
    const wide = aerial ? 1-entry : 0
    const twilight = final ? 1 : 0
    clouds.visible=wide<.99
    clouds.material.opacity=1-ease(.48,.99,wide)
    scene.background=slate
    ambient.intensity=mix(1.23,.86,twilight)
    towerLamp.intensity = final ? 115 : 34
    beacon.material.opacity = (.9+Math.sin(t*2.7)*.09)*(final?1.6:.82)
    sunset.visible=sunsetCore.visible=final
    if(final) {
      sunset.position.set(113+(113-ex)*3,96,232+(232-ez)*3)
      sunset.position.x+=64
      sunsetCore.position.copy(sunset.position)
    }
    sun.intensity=mix(2.6,1.23,twilight)
    rim.intensity=mix(.75,2.1,twilight)
    scene.fog.color.copy(day).lerp(night,twilight)
    scene.fog.density = final ? .006 : mix(.0056,portrait?.00013:.00023,wide)
    glow.material.opacity = (.9+.19*Math.sin(t*2.1))*(1+twilight*.8)
    glow.material.size = mix(10,48,wide)
    board.visible = wide>.55
    if (board.visible) for (const [material,opacity] of atmosphere) material.opacity=opacity*ease(.55,.98,wide)
    const landmarks=[[171,321],[110,232],[208,140],[0,0]]
    for (let i=0;i<4;i++) {
      const [x,z]=landmarks[i]
      regions[i+1].visible=ey<134 && Math.hypot(ax-x,az-z)<(i===0?62:54)
    }
    camera.near=.4 + wide*14
    camera.fov=fov
    const aspect=camera.aspect
    camera.setViewOffset(aspect,1,(.5-x)*aspect,.5-y,aspect,1)
    camera.position.set(ex,ey,ez)
    camera.lookAt(ax,ay,az)
    clouds.position.copy(camera.position)
    clouds.scale.set(-8,8,8)
  }
  return {scene,update,detail}
}
