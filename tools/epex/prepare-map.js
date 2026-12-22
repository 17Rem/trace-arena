import {Scene,Mesh,MeshStandardMaterial,PlaneGeometry} from 'three'
import {rotation} from './fields.mjs'
import {runtimeGraphics} from './frame-budget.mjs'
import {targetVariants} from './target-rig.js'

// Unused staged maps and levels left by the player have the same ownership.
// Release each material/texture once even where multiple meshes share it.
export function releaseWorld(world) {
  if(!world)return
  world.group.removeFromParent()
  world.disposeSurfaceMaps()
  const resources=new Set()
  world.group.traverse(o=>{
    if(!o.isMesh)return
    resources.add(o.geometry)
    for(const m of Array.isArray(o.material)?o.material:[o.material]){
      if(!m||resources.has(m))continue
      resources.add(m)
      for(const k of ['map','roughnessMap','normalMap','metalnessMap','emissiveMap','alphaMap','aoMap']){
        if(m[k])resources.add(m[k])
      }
    }
  })
  for(const r of resources)r?.dispose()
}

// Grenades are created on demand and disposed on impact. Retain one material
// per transparency mode so the last impact cannot evict their programs. The
// detached group is only for compilation and never enters a rendered scene.
function combatVariants(g) {
  // Normals and positions are shader flags, including for untextured objects.
  const group=targetVariants(), surface=new PlaneGeometry()
  for(const transparent of [false,true]){
    group.add(new Mesh(surface,new MeshStandardMaterial({transparent})))
  }
  // A discarded magazine inherits the world lighting, unlike its view model.
  for(const model of Object.values(g.gun.guns)){
    model.userData.mag?.traverse(part=>{
      if(part.isMesh)group.add(new Mesh(part.geometry,part.material))
    })
  }
  return group
}

// The menu has its own scene and lights, so drawing it never warms the arena.
// Queue the real materials on the same WebGL context used by the match.
// Do not wait on the GPU inside a click handler (pointer lock needs a gesture).
function compile(g,scene,world,variants){
  try{
    const warn=e=>console.warn('地图预加载未完成',e)
    g.renderer.compileAsync(scene,g.camera).catch(warn)
    g.renderer.compileAsync(variants,g.camera,scene).catch(warn)
    // The blur pass renders to the screen, which has a different colour space
    // from the 1 px render target used to prepare the weapon meshes.
    if(runtimeGraphics(g).adsBlur)g.renderer.compileAsync(g.vmBlur.quad,g.vmBlur.quadCam).catch(warn)
    // Queue static floor, atlas and shadow uploads now. Querying a new shader
    // after a large CanvasTexture upload otherwise drains the GPU command queue.
    const maps=new Set()
    world.group.traverseVisible(o=>{
      if(!o.isMesh)return
      for(const mat of Array.isArray(o.material)?o.material:[o.material]){
        if(mat.map)maps.add(mat.map)
        if(mat.bumpMap)maps.add(mat.bumpMap)
      }
    })
    for(const tex of maps)g.renderer.initTexture(tex)
  }catch(e){
    console.warn('地图预加载未完成',e)
  }
}

export function createMapQueue(g,buildWorld) {
  const variants=combatVariants(g)
  let pending=null
  const choose=choice=>choice==='random'?rotation[Math.floor(Math.random()*rotation.length)]:choice
  const cancel=()=>{
    if(pending?.world)releaseWorld(pending.world)
    pending=null
  }
  function prepare(choice){
    cancel()
    const id=choose(choice)
    pending={id,choice}
    if(id===g.mapId){
      compile(g,g.scene,g.world,variants)
      return
    }
    // Stage just the selected map. The active world, settings, training map,
    // player collision data and random roll survive until the user commits.
    const stage=new Scene()
    stage.fog=g.scene.fog
    for(const lamp of [g.hemi,g.sun,g.fill,g.amb])stage.add(lamp.clone())
    const world=buildWorld(stage,id)
    world.setGraphics(runtimeGraphics(g))
    pending.world=world
    compile(g,stage,world,variants)
  }
  const selected=choice=>pending?.choice===choice?pending.id:choose(choice)
  function take(id){
    const world=pending?.id===id?pending.world:null
    if(!world){cancel();return null}
    pending=null
    g.scene.add(world.group)
    return world
  }
  compile(g,g.scene,g.world,variants)
  return {prepare,selected,take,cancel}
}
