// Un solo contexto WebGL2 para el puente, la leyenda, el plano, el paseo y el cierre.
// Las coordenadas, la escala y la mesa de dibujo proceden del atlas de Boira 4.5.1.
import * as T from './vendor/three.js'
import {makeVic} from './vic.js'

const tau = Math.PI * 2
function smooth(a,b,t) {
  const x = Math.min(1,Math.max(0,(t-a)/(b-a)))
  return x*x*(3-2*x)
}
function buffer(points) {
  const g = new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(points,3))
  return g
}
function lines(parent,points,color,opacity) {
  const material = new T.LineBasicMaterial({
    color,opacity,transparent:true,depthWrite:false,blending:T.AdditiveBlending
  })
  const line = new T.LineSegments(buffer(points),material)
  parent.add(line)
  return line
}
function circles(radii,y = 0) {
  const segments = []
  for (const r of radii) {
    for (let i=0;i<256;i++) {
      const t = i*tau/256, next = (i+1)*tau/256
      segments.push(r*Math.sin(t),y,r*Math.cos(t),r*Math.sin(next),y,r*Math.cos(next))
    }
  }
  return segments
}
function dial(group) {
  const mesh = new T.Mesh(new T.CircleGeometry(394,144),new T.MeshBasicMaterial({color:0x0d1d2c}))
  mesh.rotation.x = -Math.PI/2
  mesh.position.y = -2
  group.add(mesh)
  const rim = circles([328,333,375,392,398])
  for (let i=0;i<216;i++) {
    const a = i*tau/216, r = i%9===0 ? 338 : 361
    rim.push(r*Math.sin(a),0,r*Math.cos(a),373*Math.sin(a),0,373*Math.cos(a))
  }
  lines(group,rim,0xffbd71,.77)
  const grid = []
  for (let i=-320;i<=320;i+=20) {
    const d = Math.sqrt(326**2-i*i)
    grid.push(i,0,-d,i,0,d,-d,0,i,d,0,i)
  }
  lines(group,grid,0x5282a7,.35)
}
function halo() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 64
  const ctx = canvas.getContext('2d')
  const gradient = ctx.createRadialGradient(32,32,0,32,32,32)
  gradient.addColorStop(0,'#fff')
  gradient.addColorStop(.14,'#ffecbeaa')
  gradient.addColorStop(.35,'#ffd09233')
  gradient.addColorStop(1,'#e6903800')
  ctx.fillStyle = gradient
  ctx.fillRect(0,0,64,64)
  return new T.CanvasTexture(canvas)
}
function lights(parent,points,size,color) {
  const lamp = new T.Points(buffer(points),new T.PointsMaterial({
    size,map:halo(),color,transparent:true,depthWrite:false,blending:T.AdditiveBlending
  }))
  parent.add(lamp)
  return lamp
}

async function fetchModel(name) {
  const response = await fetch('modelos/' + name + '.json')
  if (!response.ok) throw new Error('No se pudo cargar ' + name)
  return response.json()
}
async function cartography() {
  const [{casas,calles,relieve},marks] = await Promise.all([fetchModel('vic'),fetchModel('puntos')])
  const scene = new T.Scene()
  scene.background = new T.Color(0x0b1623)
  const city = new T.Group()
  city.position.set(-110,0,-133)
  scene.add(city)
  dial(scene)

  // El relieve del ICGC es una malla de dos metros en centésimas de metro.
  const height = (x,z) => {
    const i = Math.max(0,Math.min(235,Math.round((x+116.1)*.5)))
    const j = Math.max(0,Math.min(260,Math.round((z+108.1)*.5)))
    return (relieve[j*236+i] || 1450)*.01
  }
  const roads = [], terrain = [], borders = [], walls = [], colors = [], bases = []
  for (const path of calles) {
    for (let i=2;i<path.length;i+=2) {
      const x=path[i-2]/10, z=-path[i-1]/10, u=path[i]/10, v=-path[i+1]/10
      roads.push(x,height(x,z)+1.2,z,u,height(u,v)+1.2,v)
    }
  }
  for (let i=0;i<235;i+=3) {
    for (let j=0;j<260;j+=3) {
      const x=i*2-116.1, z=j*2-108.1
      const y=height(x,z)
      terrain.push(x,y,z,x+6,height(x+6,z),z,x,y,z,x,height(x,z+6),z+6)
    }
  }
  const streets = lines(city,roads,0xffc777,.95)
  const land = lines(city,terrain,0x7abede,.18)

  // Se triangulan una vez las huellas catastrales. Todos los edificios comparten
  // geometría y material. El shader eleva cada finca al pasar el barrido.
  let block = 0
  for (const [bottom,top,flat] of casas) {
    // Dejar atender la rueda y los gestos durante la triangulación inicial.
    if (++block % 160 === 0) await new Promise(resolve=>setTimeout(resolve,0))
    const points = []
    for (let i=0;i<flat.length;i+=2) points.push(new T.Vector2(flat[i]/10,-flat[i+1]/10))
    if (points.length && points[0].equals(points.at(-1))) points.pop()
    if (points.length<3) continue
    const roofs = T.ShapeUtils.triangulateShape(points,[])
    const seed = Math.abs(Math.sin(flat[0]*2.47 + flat[1]*.03))
    const color = new T.Color(seed < .13 ? 0xf1ad60 : 0x85bed4)
    function vertex(index,y,light) {
      const {x,y:z} = points[index]
      walls.push(x,y,z)
      colors.push(color.r*light,color.g*light,color.b*light)
      bases.push(bottom)
    }
    for (let i=0;i<points.length;i++) {
      const j = (i+1)%points.length
      const a=points[i], b=points[j]
      borders.push(a.x,bottom+.4,a.y,b.x,bottom+.4,b.y)
      const shadow=.28+.38*Math.abs(Math.sin(i*1.6+seed))
      vertex(i,bottom,.09); vertex(i,top,shadow); vertex(j,top,shadow)
      vertex(j,top,shadow); vertex(j,bottom,.09); vertex(i,bottom,.09)
    }
    for (const triangle of roofs) for (const i of triangle) vertex(i,top,.53+.45*seed)
  }
  const outline = lines(city,borders,0x9bd5ed,.52)
  const shape = buffer(walls)
  shape.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  shape.setAttribute('ground',new T.Float32BufferAttribute(bases,1))
  const uniforms = {rise:{value:0},glow:{value:0}}
  const mass = new T.Mesh(shape,new T.ShaderMaterial({
    vertexColors:true,side:T.DoubleSide,uniforms,
    vertexShader:`
      attribute float ground;
      uniform float rise;
      uniform float glow;
      varying vec3 tint;
      void main(){
        float delay = clamp((position.x + .46 * position.z + 125.)/800.,0.,1.);
        float up = smoothstep(delay*.56, delay*.56+.44, rise);
        vec3 p = position;
        p.y = mix(ground, p.y, up);
        vec3 amber = vec3(1.,.51,.19)*color.b;
        tint = mix(color, amber, glow) * (.44+.56*up);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p,1.);
      }
    `,
    fragmentShader:`
      varying vec3 tint;
      void main() {
        gl_FragColor = vec4(tint,1.);
        #include <colorspace_fragment>
      }
    `
  }))
  city.add(mass)
  const beacons = lights(city,marks.flatMap(([x,y,z]) => [x,y+21,z]),38,0xffcc79)
  const core = lights(scene,[0,24,0],500,0x5a92ff)
  return {scene,update(camera,p,time,portrait,dx,dy) {
    const relief = smooth(.18,.42,p), rise = smooth(.36,.63,p), glow = smooth(.67,.84,p)
    streets.geometry.setDrawRange(0,2*Math.floor(roads.length/6*(.31+.69*smooth(-.04,.26,p))))
    streets.scale.y = .07+.93*relief
    land.geometry.setDrawRange(0,2*Math.floor(terrain.length/6*relief))
    land.material.opacity = .24*relief*(1-glow)
    outline.material.opacity = .6*smooth(.25,.42,p)*(1-glow)
    uniforms.rise.value = rise
    uniforms.glow.value = glow
    mass.visible = rise>0
    beacons.material.opacity = smooth(.58,.78,p)*.9
    core.material.opacity = .64*(1-rise)
    const tilt = .14+1.01*smooth(.03,.6,p)-.4*glow+dy*.06
    const bearing = -.04+1.02*p+dx*.06
    const distance = (portrait ? 1280 : 827) * (1-.36*smooth(0,.63,p)+.23*glow)
    const h = Math.sin(tilt)*distance
    camera.position.set(h*Math.sin(bearing),Math.cos(tilt)*distance,h*Math.cos(bearing))
    camera.lookAt(0,16*relief,0)
  }}
}

const loader = new T.GLTFLoader().setMeshoptDecoder(T.MeshoptDecoder)
const textureLoader = new T.TextureLoader()
const shared = {}
function model(name) {
  if(name === 'puente' || name === 'candil'){
    return shared[name] ??= loader.loadAsync('modelos/' + name + '.glb')
  }
  return loader.loadAsync('modelos/' + name + '.glb')
}
function texture(name) {
  return shared[name] ??= textureLoader.loadAsync('imagenes/' + name + '.jpg')
}
const vec = (x,y,z) => new T.Vector3(x,y,z)
function put(scene,object,x=0,y=0,z=0) {
  scene.add(object)
  object.position.set(x,y,z)
  return object
}
function spark(parent,sprite,x,y,z,size,color,opacity) {
  const mat = new T.SpriteMaterial({map:sprite,color,depthWrite:false,transparent:true,
    opacity,blending:T.AdditiveBlending,fog:false})
  const point=put(parent,new T.Sprite(mat),x,y,z)
  point.scale.set(size,size,1)
  return point
}
function sky(scene,texture) {
  texture.colorSpace=T.SRGBColorSpace
  const sphere=put(scene,new T.Mesh(new T.SphereGeometry(290,48,20,0,tau,.21*Math.PI,.72*Math.PI),
    new T.MeshBasicMaterial({map:texture,fog:false,side:T.DoubleSide,depthWrite:false})))
  sphere.renderOrder=-10
  sphere.scale.x=-1
  sphere.rotation.y=.4
  return sphere
}
function particles(scene) {
  const p=[]
  for(let i=0;i<320;i++)p.push((Math.random()-.5)*8,Math.random()*5-.35,-Math.random()*10+1)
  const dust=lights(scene,p,.05,0xffcb89)
  dust.material.opacity=.86
  return dust
}

// El pretil no es paralelo al eje ni está a la misma altura a lo largo del puente.
// Se calcula el centro entre los bordes de la albardilla y su inclinación local.
function candles(bridge,fixture,depths) {
  const edge = bridge.getObjectByName('puente_6')
  const lanterns = []
  if (!edge) return lanterns
  bridge.updateWorldMatrix(true,true)
  const ray = new T.Raycaster(vec(0,0,0),vec(0,-1,0))
  const sprite = halo()
  for (const z of depths) {
    const rayAt = x => {
      ray.ray.origin.set(x,26,z).applyMatrix4(bridge.matrixWorld)
      return ray.intersectObject(edge,false)[0]
    }
    for (const side of [-1,1]) {
      const strip = []
      for (let i=0;i<80;i++) {
        const x = side*i*.05
        if (rayAt(x)) strip.push(x)
      }
      if (!strip.length) continue
      const x = (strip[0]+strip.at(-1))*.5
      const hit = rayAt(x)
      if (!hit) continue
      const base = put(bridge,fixture.clone())
      base.position.copy(bridge.worldToLocal(hit.point))
      base.position.y-=.003
      base.quaternion.setFromUnitVectors(vec(0,1,0),hit.face.normal)
      base.scale.setScalar(1.22)
      lanterns.push(spark(base,sprite,0,.159,.05,1.21,0xff9a32,.94))
      spark(base,sprite,0,.159,.049,.32,0xffce68,1.96)
    }
  }
  return lanterns
}

// La geometría original cuenta con 1.569 vértices. Cada anillo sigue la curva de
// la nuca, manteniendo las UV y las normales de las escamas de la presentación.
async function neck(scene,head) {
  const [response,scales]=await Promise.all([fetch('modelos/cuello.bin'),texture('escamas')])
  if(!response.ok) throw Error('Falta el cuello de Boira')
  const data = await response.arrayBuffer()
  const count = new DataView(data).getUint32(0,true)
  const rest = new Float32Array(data,4,count*9)
  const geo = new T.BufferGeometry()
  const dynamic = () => new T.BufferAttribute(new Float32Array(count*3),3).setUsage(T.DynamicDrawUsage)
  const position=dynamic(), normal=dynamic()
  const uv = new Float32Array(count*2), colors = new Float32Array(count*3)
  const rings=new Map()
  for(let i=0;i<count;i++) {
    const k=9*i, z=rest[k+2], h=rest[k+1]
    if(!rings.has(z)) rings.set(z,[])
    rings.get(z).push(i)
    uv[i*2]=rest[k+6]
    uv[i*2+1]=rest[k+7]
    const light=(.74+.23*h)*rest[k+8]
    colors.set([light,light*(.94+.045*h),light*.95],3*i)
  }
  geo.setAttribute('position',position)
  geo.setAttribute('normal',normal)
  geo.setAttribute('uv',new T.BufferAttribute(uv,2))
  geo.setAttribute('color',new T.BufferAttribute(colors,3))
  geo.setIndex(new T.BufferAttribute(new Uint16Array(data,4+36*count),1))
  scales.wrapS=scales.wrapT=T.RepeatWrapping
  scales.colorSpace=T.SRGBColorSpace
  scales.flipY=false
  scales.anisotropy=4
  scales.needsUpdate=true
  const mesh=put(scene,new T.Mesh(geo,new T.MeshStandardMaterial({
    map:scales,vertexColors:true,roughness:.67,color:0xfff9ea,side:T.DoubleSide
  })))
  mesh.frustumCulled=false
  const curve=new T.CubicBezierCurve3()
  const {v0:root,v1:bend,v2:join,v3:nape}=curve
  const u=vec(),v=vec(),w=vec(),p=vec(),axis=vec(1,0,0),n=vec()
  return function pose(t) {
    const s=head.scale.x
    nape.set(-.03,-.104,-.88).multiplyScalar(s).applyQuaternion(head.quaternion).add(head.position)
    join.set(-.26,-.04,-1.34).multiplyScalar(s).applyQuaternion(head.quaternion).add(nape)
    bend.set(-4.52+.15*Math.sin(.63*t),nape.y+.67,-9.36)
    root.set(-3.74,-6.32,-8.84)
    for(const [z,ids] of rings) {
      const f=Math.max(0,Math.min(1,z/8))
      curve.getPoint(f,p)
      curve.getTangent(f,w)
      v.crossVectors(w,axis).normalize()
      u.crossVectors(v,w).normalize()
      const r=s*(.99-.105*f)
      for(const i of ids) {
        const k=i*9,x=rest[k]*r,y=rest[k+1]*r
        position.setXYZ(i,p.x+u.x*x+v.x*y,p.y+u.y*x+v.y*y,p.z+u.z*x+v.z*y)
        n.copy(u).multiplyScalar(rest[k+3]).addScaledVector(v,rest[k+4]).addScaledVector(w,rest[k+5]).normalize()
        normal.setXYZ(i,n.x,n.y,n.z)
      }
    }
    normal.needsUpdate=position.needsUpdate=true
  }
}

// La animación de andar se sincroniza con el avance. En reposo el Pelegrí respira.
async function bridge(daylight) {
  const [pont,actor,{scene:candil},{scene:spire},firmament]=await Promise.all([
    model('puente'),model('peregrino'),model('candil'),model('torre'),daylight
  ])
  const scene=new T.Scene()
  const skybox=sky(scene,firmament)
  const sprite=halo()
  scene.fog=new T.FogExp2(0x526581,.018)
  const bridge=pont.scene.clone()
  bridge.updateMatrixWorld(true)
  const ground=new T.Raycaster(vec(0,30,0),vec(0,-1,0)).intersectObject(bridge)
    .find(hit=>hit.object.material.name.includes('tablero'))?.point.y||11.06
  put(scene,bridge,0,-ground,0)
  put(scene,spire,-12,-2.4,-70).scale.setScalar(.38)
  spire.rotation.y=.27
  spire.traverse(o=>{if(o.isMesh)o.material=new T.MeshStandardMaterial({color:0x544e55})})
  spark(scene,sprite,-11.6,15.1,-67.8,5.3,0xff9f58,.93)
  put(scene,actor.scene,0,.01,0)
  actor.scene.rotation.y=Math.PI
  const animator=new T.AnimationMixer(actor.scene)
  const action=name=>animator.clipAction(actor.animations.find(clip=>clip.name===name)).play()
  const idle=action('reposo'),walk=action('andar')
  const shadow=put(scene,new T.Mesh(new T.PlaneGeometry(1.7,1.38),new T.MeshBasicMaterial({
    color:0x100c0c,map:sprite,transparent:true,opacity:.94,depthWrite:false})),0,.014,0)
  shadow.rotation.x=-Math.PI*.5
  const sun=spark(scene,sprite,1,6,-34,41,0xff9532,.85)
  const lamplights=candles(bridge,candil,[-3.6,-10,-15])
  scene.add(new T.HemisphereLight(0xffebcc,0x897e9a,1.55))
  put(scene,new T.DirectionalLight(0xffca8c,3.1),-5,6,-8)
  put(scene,new T.PointLight(0xffb354,6.6,6,1.66),1.01,1.8,-1.32)
  put(scene,new T.PointLight(0xffca8e,1.62,4,1.66),-1.28,1.28,.56)
  const dust=particles(scene)
  return {scene,update(camera,p,t,portrait,dx,dy) {
    const stride=smooth(.01,.3,p)
    idle.setEffectiveWeight(1-stride)
    walk.setEffectiveWeight(stride)
    idle.time=t%idle.getClip().duration
    walk.time=(.18+p*1.15)%walk.getClip().duration
    animator.update(0)
    shadow.position.z=actor.scene.position.z=-p*1.58
    actor.scene.position.y=.016-.02*p
    const radius=portrait?4.7:4.22
    camera.position.set(-.42+.47*p+.33*dx+.078*Math.sin(t*.44),.92+.83*p+.15*dy,radius-1.88*p)
    camera.lookAt(0,1.01+.44*p,-p*1.46)
    skybox.position.copy(camera.position)
    sun.material.opacity=.86+Math.sin(t*.75)*.09
    lamplights.forEach((v,i)=>v.material.opacity=.94+.2*Math.sin(t*3+i))
    dust.position.y=.1+.18*Math.sin(t*.58)
    dust.rotation.y=.043*Math.sin(t*.42)
  }}
}

async function legend(daylight){
  const [dragon,bell,firmament,blocks]=await Promise.all([
    model('boira'),model('campana'),daylight,texture('sillares')
  ])
  const scene=new T.Scene(),sprite=halo()
  const clouds=sky(scene,firmament)
  scene.fog=new T.FogExp2(0x374b69,.027)
  const head=put(scene,new T.Group(),.24,.98,-6.83)
  head.scale.setScalar(1.87)
  head.add(dragon.scene)
  const pose=await neck(scene,head)
  const jaw=head.getObjectByName('mandibula')
  const luminous=[]
  for(const sign of [-1,1]){
    const eye=put(head,new T.Group(),sign*.633,.232,.36)
    eye.rotation.y=sign*.53
    put(eye,new T.Mesh(new T.SphereGeometry(.11,18,14),new T.MeshBasicMaterial({color:0xffcb69})))
    put(eye,new T.Mesh(new T.SphereGeometry(.073,12,10),new T.MeshBasicMaterial({color:0x201220})),0,0,.096).scale.set(.38,1.2,.46)
    luminous.push(spark(eye,sprite,.01,0,.16,.87,0xff680a,.63))
    spark(eye,sprite,.036,.038,.16,.08,0xfff0ac,2.6)
  }
  const bells=[-1,0,1].map(i=>{
    const support=put(scene,new T.Group(),i*2.39,4.86,-1.09)
    put(support,bell.scene.clone(),0,-1.33,0).scale.setScalar(1.36)
    return support
  })
  blocks.colorSpace=T.SRGBColorSpace
  blocks.wrapS=blocks.wrapT=T.RepeatWrapping
  blocks.repeat.set(1.6,1.1)
  const stone=new T.MeshStandardMaterial({map:blocks,color:0x997d6b,flatShading:true})
  const cornice=new T.MeshStandardMaterial({color:0x95745a,roughness:.83})
  for(const x of [-3.44,3.44]){
    put(scene,new T.Mesh(new T.CylinderGeometry(.56,.64,9,12),stone),x,4,-3.65)
    for(const y of [.14,.43,4.34,4.6]){
      put(scene,new T.Mesh(new T.CylinderGeometry(.73,.73,.18,12),stone),x,y,-3.65)
    }
  }
  for(let i=-4;i<=4;i++){
    put(scene,new T.Mesh(new T.BoxGeometry(1.036,1.89,.72),stone),i*1.04,-.23,-3.43)
    put(scene,new T.Mesh(new T.BoxGeometry(1.034,.156,.83),cornice),i*1.04,.724,-3.43)
  }
  scene.add(new T.HemisphereLight(0xffe6d3,0x67679b,1.14))
  put(scene,new T.DirectionalLight(0xffe2bd,2.25),3,6,4)
  put(scene,new T.PointLight(0xff872b,21,11,1.65),-2,2.75,-1.5)
  spark(scene,sprite,3.5,2.7,-9,11,0xff924e,.49)
  put(scene,new T.PointLight(0xffbf89,18,7,1.58),-2.21,3.8,-5.7)
  const dust=particles(scene)
  return {scene,update(camera,p,t,portrait,dx,dy){
    head.position.x=(portrait?.38:.77)+.14*Math.sin(t*.44)
    head.position.y=1.35+.12*Math.sin(t*1.05)+p*.24
    head.rotation.set(.02+.032*Math.sin(t*.74),.26+.09*Math.sin(t*.55)+dx*.14,-.045+.038*Math.cos(t*.8))
    pose(t)
    if(jaw) jaw.rotation.x=.06+.056*Math.sin(1.52*t)
    bells.forEach((b,i)=>{b.rotation.z=.046*Math.sin(t*1.66+i)})
    luminous.forEach(eye=>eye.material.opacity=.61+.12*Math.sin(t*1.08))
    camera.position.set(-1.55+.36*dx+.49*p,3.68+.17*dy,4.04-.62*p)
    camera.lookAt(.03,1.5,-6.34)
    clouds.position.copy(camera.position)
    dust.position.y=.47+.12*Math.sin(t*.8)
  }}
}

// Un frente de niebla irregular mezcla los dos puntos de vista en el mismo lienzo.
// La textura de la segunda escena solo ocupa memoria mientras dura el cruce.
function curtain(){
  const scene=new T.Scene()
  const camera=new T.OrthographicCamera(-1,1,1,-1,0,1)
  const uniforms={
    view:{value:null},amount:{value:0},time:{value:0},toCity:{value:0},center:{value:new T.Vector2()}
  }
  const material=new T.ShaderMaterial({
    uniforms,transparent:true,depthTest:false,depthWrite:false,
    vertexShader:`
      varying vec2 coord;
      void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}
    `,
    fragmentShader:`
      uniform sampler2D view;
      uniform float amount,time,toCity;
      uniform vec2 center;
      varying vec2 coord;
      float hash(vec2 p) {
        vec3 k=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
        k+=dot(k,k.yzx+33.33);
        return fract((k.x+k.y)*k.z);
      }
      float noise(vec2 p) {
        vec2 a=floor(p),b=fract(p);b=b*b*(3.-2.*b);
        return mix(mix(hash(a),hash(a+vec2(1.,0.)),b.x),
          mix(hash(a+vec2(0.,1.)),hash(a+1.),b.x),b.y);
      }
      void main(){
        vec2 u=coord;
        vec2 wind=vec2(time*.083,-time*.028);
        vec2 k=u*vec2(5.,7.);
        float cloud=noise(k+wind)*.54+noise(k*2.7-wind*1.6)*.28+noise(k*6.4+wind)*.13+noise(k*14.-wind)*.05;
        // La primera calle emerge entre el aliento de la víbria y los dos bordes.
        float d=toCity>1.5 ? (u.x+.07*u.y) : length((u-center)*vec2(.95,1.08));
        float r=mix(-.10,1.335,amount);
        float edge=r-d+(cloud-.5)*.51;
        float open=smoothstep(-.13,.185,edge)*smoothstep(0.,.14,amount);
        float vapour=exp(-19.*edge*edge)*(.3+.62*cloud)*sin(3.14159*amount);
        float alpha=open+(1.-open)*vapour;
        vec3 color=texture2D(view,u).rgb;
        #ifdef TONE_MAPPING
          color=toneMapping(color);
        #endif
        vec3 tint=mix(vec3(.64,.53,.42),vec3(.36,.51,.68),min(1.,toCity));
        color=mix(color,tint*(.62+cloud*.62),vapour/max(.0001,alpha));
        gl_FragColor=vec4(color,alpha);
        #include <colorspace_fragment>
      }
    `
  })
  scene.add(new T.Mesh(new T.PlaneGeometry(2,2),material))
  let target
  return {
    surface(width,height){
      if(!target)target=new T.WebGLRenderTarget(width,height,{colorSpace:T.SRGBColorSpace})
      target.setSize(width,height)
      return target
    },
    composite(renderer,x,y,p,t,city){
      uniforms.view.value=target.texture
      uniforms.amount.value=p
      uniforms.time.value=t
      uniforms.toCity.value=city
      uniforms.center.value.set(x,1-y)
      // Los destinos intermedios de Three no aplican el mapeo de tonos.
      // Al componer se usa el mismo del destino a pantalla completa.
      renderer.toneMapping=city===1?T.NoToneMapping:T.ACESFilmicToneMapping
      renderer.autoClear=false
      renderer.render(scene,camera)
      renderer.autoClear=true
    },
    release(){
      if(target){target.dispose();target=null;uniforms.view.value=null}
    }
  }
}

export function createRenderer(invalidate,stops,canvas,context) {
  const renderer=new T.WebGLRenderer({canvas,context,alpha:false,antialias:true})
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFSoftShadowMap
  const host=document.querySelector('#mundo')
  const camera=new T.PerspectiveCamera(43,1,.04,3800)
  const scenes={},transition=curtain()
  const after={inicio:'leyenda',leyenda:'mapa',mapa:'ciudad'}
  const create={
    inicio:()=>bridge(texture('amanecer')),
    leyenda:()=>legend(texture('amanecer')),
    mapa:cartography,
    ciudad:()=>makeVic({model,texture,sky,candles,glints:lights,dial,halo,spark,stops})
  }
  let width=0,height=0,mode=null,progress=0,fade=0,portrait=false
  let last=0,dx=0,dy=0,mx=0,my=0,failed=false
  let quality=1,late=0,detailStarted=false
  host.append(canvas)
  let resize = true
  const sizeObserver = new ResizeObserver(()=>{resize=true;invalidate()})
  sizeObserver.observe(host)
  window.addEventListener('pointermove', e=>{
    if(!mode||e.pointerType!=='mouse')return
    mx=e.clientX/innerWidth-.5
    my=e.clientY/innerHeight-.5
    if(mode==='mapa')invalidate()
  },{passive:true})
  function stop(){
    last=0
    transition.release()
    host.classList.remove('live')
  }
  function fallback(e){
    failed=true
    stop()
    console.info('Boira · Vista en imágenes',e.message||e.type)
  }
  canvas.addEventListener('webglcontextlost',fallback)
  function request(name){
    if(!name||name in scenes)return
    scenes[name]=null
    create[name]().then(obj=>{
      scenes[name]=obj
      invalidate()
    }).catch(e=>console.info('Boira · Vista en imágenes',e.message))
  }
  function draw(name,p,t,target=null) {
    const map=name==='mapa',intro=name==='inicio'
    const city=name==='ciudad'||name==='vic'||name==='jugar'
    const obj=city?scenes.ciudad:scenes[name]
    camera.aspect=width/height
    // En el plano se miran calles a cientos de metros. Reservar la profundidad
    // para esa escala separa el relieve de los contornos al mover la cámara.
    camera.near=map?12:city?.4:.04
    if(city){
      obj.update(camera,name==='ciudad'?'mapa':name,p,t,portrait,dx,dy,fade)
    }else{
      const x=portrait?.5:map?.676:.671
      const y=portrait?(intro?.48:.296):.5
      camera.fov=map?43:intro?(portrait?49:41):(portrait?57:36)
      camera.setViewOffset(width,height,(.5-x)*width,(.5-y)*height,width,height)
      obj.update(camera,p,t,portrait,dx,dy)
    }
    renderer.toneMapping=map?T.NoToneMapping:T.ACESFilmicToneMapping
    renderer.toneMappingExposure=1.21
    renderer.setRenderTarget(target)
    renderer.render(obj.scene,camera)
  }
  function display(name,p,mobile,cross) {
    if(failed)return
    if(!name&&mode)stop()
    mode=name
    if(!mode)return
    fade=cross
    progress=p
    portrait=mobile
    const base=mode==='vic'||mode==='jugar'?'ciudad':mode
    request(base)
    if(mode==='leyenda'||cross>0||p>(mode==='inicio'?.035:.32))request(after[mode])
    if(mode==='inicio'&&cross>0)request('mapa')
    if(mode==='leyenda'&&cross>.25)request('ciudad')
    if(scenes.ciudad&&!detailStarted&&(mode==='vic'||(mode==='mapa'&&p>.39))) {
      detailStarted=true
      scenes.ciudad.detail().then(invalidate).catch(e=>console.info('Boira · Vista general',e.message))
    }
    const missingNext=fade>0&&(mode==='inicio'||mode==='leyenda')&&!scenes[after[mode]]
    if(!scenes[base]||missingNext)stop()
  }
  function render(now,changed) {
    if(failed||!mode)return false
    const base=mode==='vic'||mode==='jugar'?'ciudad':mode
    if(!scenes[base]||(fade>0&&(mode==='inicio'||mode==='leyenda')&&!scenes[after[mode]]))return false
    const dt=now-last
    // En reposo basta con 30 Hz. Durante el scroll, el DOM y el lienzo avanzan a la vez.
    if(!changed&&dt<31&&Math.abs(mx-dx)+Math.abs(my-dy)<.003)return true
    // Reducir la resolución solo ante lentitud sostenida. No penalizar la pausa
    // entre escenas ni una única compilación de shaders.
    if (last && dt>0 && quality>.69) {
      late = Math.max(0,late+(dt>(changed?35:53)?1:-.5))
      if (late>=9) {
        quality*=.82
        late=0
        resize=true
      }
    }
    last=now
    const lag=-Math.expm1(-Math.min(dt,65)/97)
    dx+=(mx-dx)*lag
    dy+=(my-dy)*lag
    try {
      if(resize){
        resize=false
        width=host.clientWidth
        height=host.clientHeight
        renderer.setPixelRatio(quality*Math.min(devicePixelRatio,1.65,Math.sqrt((portrait?1350000:2100000)/(width*height))))
        renderer.setSize(width,height,false)
      }
      const t=now/1000
      const city=mode==='mapa'&&scenes.ciudad
      const cover=city?smooth(.66,.86,progress):fade
      const next=after[mode]
      if(city&&cover===1) {
        draw('ciudad',progress,t)
      } else if(cover>0&&next&&scenes[next]){
        const layer=transition.surface(canvas.width,canvas.height)
        const dest=next==='ciudad'?progress:next==='mapa'?(cover-1)*.08:0
        draw(next,dest,t,layer)
        draw(mode,progress,t)
        transition.composite(renderer,portrait?.5:.668,portrait?.3:.507,cover,t,city?2:next==='mapa'?1:0)
      }else{
        draw(mode,progress,t)
      }
      if (!host.classList.contains('live')) host.classList.add('live')
      // Sobre el plano solo cambian la posición del puntero y el avance.
      const moving=mode!=='mapa'||fade>0||(cover>0&&cover<1)||Math.abs(mx-dx)+Math.abs(my-dy)>.003
      if(!moving)last=0
      return moving
    }catch(error){fallback(error);return false}
  }
  return {display,render,live:()=>host.classList.contains('live')}
}
