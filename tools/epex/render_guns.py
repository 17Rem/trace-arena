"""Render the active weapon meshes for both modes into the embedded loadout images.

Use --write only after checking the staged proofs. This runs inside a guarded
offline browser against the built standalone file, with no OS input.
"""
import argparse
import base64
from lab import ROOT, fresh

RENDER = """() => {
  const game=__rangeGame, gun=game.gun
  const camera=gun.camera.clone()
  const scene=new gun.scene.constructor()
  const renderer=new game.renderer.constructor({alpha:true,antialias:true,preserveDrawingBuffer:true})
  const w=316,h=142
  renderer.setSize(w*3,h*3,false)
  renderer.setClearColor(0x000000,0)
  camera.aspect=w/h
  camera.fov=14
  camera.near=.01
  camera.far=20
  camera.updateProjectionMatrix()
  const canvas=document.createElement('canvas')
  canvas.width=w
  canvas.height=h
  const ctx=canvas.getContext('2d')
  ctx.imageSmoothingQuality='high'
  for (const l of gun.scene.children)if(l.isLight&&!l.isPointLight){
    const copy=l.clone()
    if(copy.isHemisphereLight){
      copy.intensity=3
      copy.groundColor.setHex(0x99accc)
    }else{
      copy.intensity*=1.52
      copy.color.setHex(copy.position.x<0?0xfff2dc:0xc1d9ff)
    }
    scene.add(copy)
  }
  const output={}
  for (const [id,model] of Object.entries(gun.guns)){
    if(!model.userData.display)continue
    const parent=model.parent
    const vis=new Map()
    for(const node of [model,model.userData.dot,...model.userData.hands.map(h=>h.group)]){
      vis.set(node,node.visible)
      node.visible=node===model
    }
    scene.add(model)
    try{
      model.updateWorldMatrix(true,true)
      const centre=camera.position.clone().set(0,0,0)
      const eye=centre.clone().set(-1,.34,-.49).normalize()
      camera.position.copy(eye)
      camera.lookAt(centre)
      const inverse=camera.quaternion.clone().invert()
      const lo=centre.clone().setScalar(Infinity), hi=centre.clone().setScalar(-Infinity)
      const vertex=centre.clone(),points=[]
      model.traverseVisible(mesh=>{
        if(!mesh.isMesh)return
        const v=mesh.geometry.attributes.position
        for(let i=0;i<v.count;i++){
          vertex.fromBufferAttribute(v,i).applyMatrix4(mesh.matrixWorld).applyQuaternion(inverse)
          lo.min(vertex);hi.max(vertex)
          points.push(vertex.x,vertex.y,vertex.z)
        }
      })
      centre.addVectors(lo,hi).multiplyScalar(.5)
      const top=Math.tan(camera.fov*Math.PI/360)*.936
      const right=top*camera.aspect
      let distance=0
      for(let i=0;i<points.length;i+=3){
        const dz=points[i+2]-centre.z
        distance=Math.max(distance,Math.abs(points[i]-centre.x)/right+dz,
            Math.abs(points[i+1]-centre.y)/top+dz)
      }
      camera.position.copy(centre.applyQuaternion(camera.quaternion)).addScaledVector(eye,distance)
      renderer.render(scene,camera)
      ctx.clearRect(0,0,w,h)
      ctx.drawImage(renderer.domElement,0,0,w,h)
      const pixels=ctx.getImageData(0,0,w,h).data
      let area=0
      for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(pixels[(y*w+x)*4+3]>120){
        if(x===0||y===0||x===w-1||y===h-1)throw new Error('Clipped '+id)
        area++
      }
      if(area<w*h*.08)throw new Error('Empty image '+id)
      output[id]={png:canvas.toDataURL().split(',')[1],mesh:points.length/3,area}
    } finally {
      parent.add(model)
      for(const [node,visible] of vis)node.visible=visible
    }
  }
  renderer.dispose()
  return output
}"""

def render(write=False,channel='chrome'):
    out=ROOT/'output/epex-v8/models'
    out.mkdir(parents=True,exist_ok=True)
    if write:(ROOT/'tools/epex/previews/guns').mkdir(parents=True,exist_ok=True)
    with fresh(channel=channel,seed=47) as page:
        images=page.evaluate(RENDER)
        assert set(images)==set('vx9 tr9 kx4 rk9 p9 sg12 sr50 cr7'.split())
        page.evaluate('__rangeGame.deadeye.mode(true)')
        single=page.evaluate(RENDER)
        for name in ['kx4','p9','rk9','sr50']:
            assert single[name]['png']!=images[name]['png']
            images['duel-'+name]=single[name]
        page.evaluate('__rangeGame.deadeye.mode(false)')
    for code,item in images.items():
        content=base64.b64decode(item['png'],validate=True)
        assert content.startswith(b'\x89PNG')
        (out/(code+'.png')).write_bytes(content)
        if write:
            (ROOT/'tools/epex/previews/guns'/(code+'.png')).write_bytes(content)
        print(code,item['mesh'],item['area'],len(content))

if __name__=='__main__':
    ap=argparse.ArgumentParser()
    ap.add_argument('--write',action='store_true')
    ap.add_argument('--channel',choices=('chrome','msedge','chromium'),default='chrome')
    args=ap.parse_args()
    render(args.write,args.channel)
