import * as T from 'three'
import { fields, rampBlocks, rampHeight } from './fields.mjs'
import { Batch,atlas } from './geometry.js'
import { climates,skyDome } from './weather.js'
import { architecture } from './architecture.js'
import { horizon } from './horizon.js'
import { metro,coast,newDistrict } from './districts.js'
import { surface, bakedShadow } from './ground.js'

function ramp(kit,r) {
  const {x,z,w,d,h}=r,dir=r.high==='north'?-1:1
  const left=x-w/2,right=x+w/2
  const start=z-dir*d/2,end=z+dir*d/2
  const point=(x,t,above=0)=>[x,t*h+above,start+t*d*dir]
  const {mesh:m,light:l,p}=kit
  const panel=(container,a,b,u,v,dy,c)=>container.face(point(a,u,dy),point(b,u,dy),point(b,v,dy),point(a,v,dy),c)
  panel(m,left,right,0,1,0,p.shell)
  for (const side of [-1,1]) {
    const edge=x+side*w/2
    m.tri(point(edge,0),[edge,0,end],point(edge,1),p.ink)
    panel(m,edge,edge-side*.42,0,1,.013,p.ink)
    panel(m,edge-side*.13,edge-side*.29,0,1,.019,p.stripe)
    panel(l,edge-side*.35,edge-side*.4,0,1,.021,p.lit)
  }
  for(let i=0;i<18;i++) panel(m,left+.43,right-.43,i/18,i/18+.006,.012,p.ink)
  for(let j=0;j<3;j++) for(let s of [-1,1]) {
    const k=.22+j*.14
    l.beam(point(x+s*1.13,k,.024),point(x,k+.068,.024),.064,p.lit)
  }
}

export function fieldWorld(scene,id,boundaries) {
  const group=new T.Group()
  const map=fields[id],p=climates[id]
  scene.add(group)
  const sky=skyDome(group,p),fans=[]
  const kit={group,map,p,mesh:new Batch(),light:new Batch(),signs:new Batch(),fans}
  const wall=o=>id==='forts'?(o.d>o.w?1.11:2.5):id==='court'?3.85:3.15
  const build=id==='arena'?metro:id==='forts'?coast:architecture
  const boxes=[...boundaries(map).map(o=>({...o,kind:'wall',h:wall(o)})),...map.props]
  const obstacles=[],occluders=[]
  const register=o=>{
    obstacles.push({x:o.x,z:o.z,hw:o.w/2,hd:o.d/2,h:o.h,kind:o.kind})
    if (o.kind!=='slope') occluders.push(new T.Box3(
      new T.Vector3(o.x-o.w/2,0,o.z-o.d/2),new T.Vector3(o.x+o.w/2,o.h,o.z+o.d/2)))
  }
  boxes.forEach((o,i)=>{register(o);build(kit,o,i)})
  for (const r of map.ramps) {
    ramp(kit,r)
    for (const step of rampBlocks(r)) register(step)
  }
  if(id==='arena'||id==='forts')newDistrict(kit)
  else horizon(kit)
  kit.mesh.mesh(group,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}))
  const light=kit.light.mesh(group,new T.MeshBasicMaterial({vertexColors:true,toneMapped:false,side:T.DoubleSide}))
  kit.signs.mesh(group,new T.MeshBasicMaterial({map:atlas(map,p),alphaTest:.38,vertexColors:true,side:T.DoubleSide,toneMapped:false}))
  const floor=surface(map,p,group)
  const shade=bakedShadow(map.bounds,obstacles,group,id==='quay'?.33:.41)
  return {
    group,sky,obstacles,occluders,ramps:map.ramps,bounds:map.bounds,playerSpawn:map.playerSpawn,
    botSpawns:map.spawns,indoor:false,
    groundHeight(x,z) {
      let y=0
      for (const r of map.ramps) y=Math.max(y,rampHeight(r,x,z))
      return y
    },
    setGraphics(gfx) {
      sky.material.uniforms.uClouds.value=gfx.skyClouds!==false
      shade.visible=gfx.contactShadows!==false
      if(light) light.visible=gfx.mapLights!==false
      const anisotropy=gfx.surfaceDetail===false?1:4
      if(floor.t.anisotropy!==anisotropy){
        floor.t.anisotropy=anisotropy
        floor.t.needsUpdate=true
      }
    },
    disposeSurfaceMaps() {}, // All textures are owned by materials in the group.
    update(dt,time) {
      sky.material.uniforms.uTime.value=time
      for(const f of fans) f.rotation.z-=dt*.54
    }
  }
}
