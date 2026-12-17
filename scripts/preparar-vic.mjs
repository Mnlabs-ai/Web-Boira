import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {createRequire} from 'node:module'
import fs from 'node:fs'
const require=createRequire(import.meta.url)
const {MeshoptDecoder:D,MeshoptEncoder:E,MeshoptSimplifier:S}=require('meshoptimizer')
await Promise.all([D.ready,E.ready,S.ready])
globalThis.self=globalThis
globalThis.createImageBitmap=async()=>({width:1,height:1})
const loader=new GLTFLoader()
if(!process.argv[2]) throw Error('Indica la carpeta de recursos de la presentación')
const src=process.argv[2]+'/',out='./'
const get=async name=>(await loader.parseAsync(new Uint8Array(fs.readFileSync(src+name+'.glb')).buffer,'')).scene
// Conservar solo la malla del cuello, sin armadura, garras ni cola.
const g=(await get('cuerpo')).getObjectByName('cuello').geometry
const raw=new Float32Array(g.attributes.position.count*9)
for(let i=0;i<raw.length/9;i++){
 let {position:p,normal:n,uv,color:c}=g.attributes
 raw.set([p.getX(i),p.getY(i),p.getZ(i),n.getX(i),n.getY(i),n.getZ(i),uv.getX(i),uv.getY(i),c.getX(i)],9*i)
}
fs.writeFileSync(out+'modelos/cuello.bin',Buffer.concat([Buffer.from(Uint32Array.of(raw.length/9).buffer),Buffer.from(raw.buffer),Buffer.from(new Uint16Array(g.index.array).buffer)]))
const textures={arquitectura:'vic_arquitectura',teja:'kit_teja',muro:'kit_estuco_claro',sillares:'kit_sillares',arena:'kit_arena',calle:'adoquin_color',madera:'kit_madera_castano',escamas:'escamas',tarde:'atardecer'}
for(const [file,orig] of Object.entries(textures)) fs.copyFileSync(src+orig+'.jpg',out+'imagenes/'+file+'.jpg')
// El atlas utiliza lotes comprimidos de vértices e índices. El nivel 0 cubre
// el mapa completo. Los demás corresponden a las cuatro paradas del paseo.
const groups=new Map()
function group(name,region){
 const key=region+'_'+name
 if(!groups.has(key))groups.set(key,{name,region,verts:[],ids:[]})
 return groups.get(key)
}
function texture(k){
 if(k==='vic_arquitectura')return 'arquitectura'
 if(k==='arena'||k==='calle'||k==='agua')return k
 if(/teja|perimetro/.test(k))return 'teja'
 if(/madera|viga|roble/.test(k))return 'madera'
 if(/sillar|piedra|mamposter|tallada|canter/.test(k))return 'sillares'
 if(/forja|hierro|ascuas|luz|llama|vegetacion|interior/.test(k))return 'plano'
 return 'muro'
}
function region(x,z) {
 if(Math.hypot(x,z)<75)return 4
 if(Math.hypot(x-208,z-140)<34)return 3
 if(Math.hypot(x-110,z-231)<63)return 2
 if(Math.hypot(x-177,z-310)<57)return 1
 return 0
}
const s=fs.readFileSync(src+'vila.bin')
const table=JSON.parse(s.subarray(-4-s.readUInt32LE(s.length-4),-4))
let offset=4
for(const [k,n,ni,zero,sc,te,ts,lv,li] of table){
 const bytes=new Uint8Array(n*16),wd=new Uint16Array(bytes.buffer),ib=n<65536?new Uint16Array(ni):new Uint32Array(ni)
 D.decodeVertexBuffer(bytes,n,16,s.subarray(offset,offset+lv));offset+=lv
 D.decodeIndexBuffer(new Uint8Array(ib.buffer),ni,ib.BYTES_PER_ELEMENT,s.subarray(offset,offset+li));offset+=li
 const xyz=new Float32Array(n*3)
 for(let i=0;i<n;++i)for(let j=0;j<3;j++)xyz[i*3+j]=zero[j]+wd[i*8+j]*sc[j]
 const floor=k==='calle'||k==='arena'
 let indices=ib
 if(floor)indices=S.simplify(new Uint32Array(ib),xyz,3,Math.floor(ni*.065/3)*3,.18,['LockBorder','ErrorAbsolute'])[0]
 const seen=Array.from({length:5},()=>new Map())
 const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3()
 const tx=texture(k)
 const tint=/forja|hierro/.test(k)?.24:k==='perimetro'?.87:1
 for(let i=0;i<indices.length;i+=3){
  const ia=indices[i],ib=indices[i+1],ic=indices[i+2]
  a.fromArray(xyz,ia*3);b.fromArray(xyz,ib*3);c.fromArray(xyz,ic*3)
  const x=(a.x+b.x+c.x)/3,z=(a.z+b.z+c.z)/3
  const area=b.sub(a).cross(c.sub(a)).length()*.5
  let zone=0
  if(!floor && area<1.6){
    zone=region(x,z)
    if(!zone||area<([0,.12,.12,.1,.07][zone]))continue
  }
  const batch=group(tx,zone)
  for(const idx of [ia,ib,ic]){
   if(!seen[zone].has(idx)){
    const j=idx*8,m=idx*3,d=idx*16+12
    seen[zone].set(idx,batch.verts.length/8)
    batch.verts.push(xyz[m],xyz[m+1],xyz[m+2],te[0]+wd[j+4]*ts[0],te[1]+wd[j+5]*ts[1],tint*bytes[d],tint*bytes[d+1],tint*bytes[d+2])
   }
   batch.ids.push(seen[zone].get(idx))
  }
 }
}
for(const [key,x,y,z,yaw,zone] of [['templo',208.165,24.1,140.33,-271.49*Math.PI/180,0],['torre',113.25,13,232.25,-Math.PI/2,0],['torreaj',41.61,42.08,41.48,-1.715,0],['murallas',215,0,245,0,0],['barrio',215,0,300,0,0],['casa',39.62,25.75,28.43,-1.656,4]]){
 const mesh=await get(key)
 mesh.position.set(x,y,z);mesh.rotation.y=yaw;mesh.updateMatrixWorld(true)
 mesh.traverse(o=>{
  if(!o.isMesh)return
  const g=o.geometry.clone().applyMatrix4(o.matrixWorld)
  let {position:p,uv,normal,color}=g.attributes
  const tower=key.startsWith('torre')
  const name=tower?'sillares':texture(o.material.name)
  const dst=new Map()
  const scale=tower?[213,177,142]:o.material.color.toArray().map(c=>c*255)
  function emit(i,level){
   const m=group(name,level)
   const id=level*p.count+i
   if(dst.has(id)){m.ids.push(dst.get(id));return}
   dst.set(id,m.verts.length/8)
   m.ids.push(m.verts.length/8)
   let x=p.getX(i),y=p.getY(i),z=p.getZ(i)
   const u=tower?(Math.abs(normal?.getX(i))>.65?z:x)*.37:uv?.getX(i)??0
   const v=tower?y*.37:uv?.getY(i)??0
   m.verts.push(x,y,z,u,v,scale[0]*(color?.getX(i)??1),scale[1]*(color?.getY(i)??1),scale[2]*(color?.getZ(i)??1))
  }
  const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3()
  for(let i=0;i<g.index.count;i+=3){
    const ix=g.index.array
    a.fromBufferAttribute(p,ix[i]);b.fromBufferAttribute(p,ix[i+1]);c.fromBufferAttribute(p,ix[i+2])
    const level=zone||(!tower&&b.sub(a).cross(c.sub(a)).length()<.24?(key==='templo'?3:1):0)
    for(let j=0;j<3;j++)emit(ix[i+j],level)
  }
 })
}
// Cabecera JSON precedida por su longitud en bytes. Cada lote indica
// material, zona, recuentos, cuantización y longitudes de ambos bloques.
function encode(batches,fn){
 let offsets=[],data=[]
 for(const {name,region,verts,ids} of batches){
  let n=verts.length/8
  const low=Array(5).fill(Infinity),high=Array(5).fill(-Infinity)
  for(let i=0;i<n;i++)for(let j=0;j<5;j++){
   let v=verts[i*8+j];low[j]=Math.min(low[j],v);high[j]=Math.max(high[j],v)
  }
  const step=high.map((h,j)=>(h-low[j])/65535||1)
  const arr=new Uint32Array(ids)
  const [sort,size]=E.reorderMesh(arr,true,true)
  const bytes=new Uint8Array(size*16),wd=new Uint16Array(bytes.buffer)
  for(let i=0;i<n;i++){
   const j=sort[i]
   if(j===0xffffffff)continue
   for(let c=0;c<5;c++)wd[j*8+c]=Math.round((verts[i*8+c]-low[c])/step[c])
   for(let c=0;c<3;c++)bytes[j*16+12+c]=Math.min(255,Math.max(0,Math.round(verts[i*8+5+c])))
  }
  const v=E.encodeVertexBuffer(bytes,size,16),ind=E.encodeIndexBuffer(new Uint8Array(arr.buffer),arr.length,4)
  data.push(v,ind)
  offsets.push([name,region,size,arr.length,low,step,v.length,ind.length])
 }
 const header=Buffer.from(JSON.stringify(offsets))
 const res=Buffer.concat([Buffer.from(Uint32Array.of(header.length).buffer),header,...data])
 console.log(fn,res.length,offsets.map(([name,region,n,ni])=>[name,region,n,ni/3]).filter(a=>a[3]>5000))
 fs.writeFileSync(out+'modelos/'+fn+'.bin',res)
}
encode([...groups.values()].filter(g=>g.region===0),'ciudad')
encode([...groups.values()].filter(g=>g.region!==0),'rincones')
