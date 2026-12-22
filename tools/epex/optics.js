// The world camera and the foreground weapon have different projections.
// Apply each frame's change in the authored ADS pose once, before smoothing
// extra sway. A second low-pass on the entire pose used to lag behind the FOV.
export function advanceSight(view,delta,hip,aim) {
  const rig=view.rig
  rig.position.x+=delta*(aim.p[0]-hip.p[0])
  rig.position.y+=delta*(aim.p[1]+(view._adsCenterY||0)-hip.p[1])
  rig.position.z+=delta*(aim.p[2]-hip.p[2])
  rig.rotation.x+=delta*(aim.r[0]-hip.r[0])
  rig.rotation.y+=delta*(aim.r[1]-hip.r[1])
  rig.rotation.z+=delta*(aim.r[2]-hip.r[2])
  rig.scale.setScalar(rig.scale.x+delta*(aim.s-hip.s))
}

// The supplied view scene has a fixed, unrotated camera at the origin. Its
// outer pivot is a direct child of the scene. Remove only the residual lateral
// and vertical sight error in this space, keeping recoil on the world camera,
// depth motion, gun animation and the actual point of impact independent.
export function centerSight(view,ads) {
  if(ads<=.56) return
  const mark=view.guns[view.current]?.userData.dot
  if(!mark)return
  const position=view._aimAnchor ||= view.camera.position.clone()
  mark.getWorldPosition(position)
  const f=Math.min(1,(ads-.56)/.44)
  const weight=f*f*(3-2*f)
  const trim=v=>Math.max(-.032,Math.min(.032,v))*weight
  view.pivot.position.set(trim(view.camera.position.x-position.x),trim(view.camera.position.y-position.y),0)
  view.pivot.updateWorldMatrix(true,false)
}

// White core takes the selected reticle tint. A slim dark rim keeps it
// readable on sky, snow, and light armour without a bloom around the target.
export function sightTexture(THREE) {
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=64
  const ctx=canvas.getContext('2d')
  for(const [radius,fill] of [[31,'#070707'],[21,'#fff']]) {
    ctx.beginPath()
    ctx.arc(32,32,radius,0,Math.PI*2)
    ctx.fillStyle=fill
    ctx.fill()
  }
  return new THREE.CanvasTexture(canvas)
}

// The glass is projected from the eyepiece. Measuring in framebuffer pixels
// keeps the etched lines crisp even under optical zoom and render scaling.
function etchedGlass(THREE) {
  const material=new THREE.ShaderMaterial({
    toneMapped:false,transparent:true,depthTest:false,depthWrite:false,
    uniforms:{
      centre:{value:new THREE.Vector2()}, extent:{value:new THREE.Vector2()},
      radius:{value:1}, unit:{value:1}, point:{value:1}, opacity:{value:1},
      tint:{value:new THREE.Color()}
    },
    vertexShader:`
      uniform vec2 centre,extent;
      uniform float radius;
      varying vec2 pixel;
      void main() {
        pixel=position.xy*radius;
        gl_Position=vec4(centre+position.xy*extent,0.,1.);
      }`,
    fragmentShader:`
      uniform float radius,unit,point,opacity;
      uniform vec3 tint;
      varying vec2 pixel;
      float stroke(float distanceToLine) {
        return 1.-smoothstep(.50*unit-.48,.50*unit+.48,distanceToLine);
      }
      void main() {
        vec2 p=abs(pixel);
        float r=length(p);
        if(r>radius) discard;
        float along=max(p.x,p.y), across=min(p.x,p.y);
        float gap=max(11.*unit,point+7.*unit);
        float pitch=12.*unit;
        float x=along-gap;
        float dash=abs(mod(x,pitch)-3.5*unit);
        float ink=stroke(across)*(1.-smoothstep(3.5*unit-.48,3.5*unit+.48,dash));
        // Every fourth dash has a short perpendicular windage/elevation index.
        float tick=abs(mod(x-pitch-3.5*unit,pitch*4.)-pitch*2.);
        float index=stroke(tick)*(1.-smoothstep(3.6*unit,4.2*unit,across));
        ink=max(ink,index)*step(0.,x)*(1.-smoothstep(radius-6.*unit,radius-2.*unit,r));
        float core=1.-smoothstep(point-.5,point+.5,r);
        float rim=1.-smoothstep(point+.32*unit,point+1.02*unit,r);
        float alpha=max(ink*.94,rim);
        if(alpha<.001)discard;
        gl_FragColor=vec4(tint*core,opacity*alpha);
        #include <colorspace_fragment>
      }`
  })
  const mesh=new THREE.Mesh(new THREE.PlaneGeometry(2,2),material)
  mesh.frustumCulled=false
  return mesh
}

// Keep custom marks in the existing HUD. Only native scoped sights use this
// extra pass, sharing the exact cutout centre with the viewmodel compositor.
export function drawMark(game,mark,THREE,hole) {
  if(!game._scopeOverlay) {
    const scene=game._scopeOverlay=new THREE.Scene()
    game._crossMark=etchedGlass(THREE)
    game._dotMark=new THREE.Sprite()
    game._dotMark.matrixAutoUpdate=false
    scene.add(game._crossMark,game._dotMark)
  }
  const sprite=!!mark.isSprite
  game._dotMark.visible=sprite
  game._crossMark.visible=!sprite
  if(sprite) {
    const target=game._dotMark
    target.material=mark.material
    mark.updateWorldMatrix(true,false)
    target.matrix.copy(mark.matrixWorld)
    target.matrixWorldNeedsUpdate=true
  } else {
    if(!hole?.center||!hole.radius)return
    const u=game._crossMark.material.uniforms
    const {width,height}=game.renderer.domElement
    const r=hole.radius*height*Math.max(0,Math.min(1,(game.gun.ads-.45)/.4))
    u.centre.value.copy(hole.center).multiplyScalar(2).subScalar(1)
    u.extent.value.set(2*r/width,2*r/height)
    u.radius.value=r
    u.unit.value=Math.max(.96,Math.min(height/850,1.7))
    u.point.value=Math.max(1.05,1.6*game.settings.dotSize*u.unit.value)
    u.opacity.value=mark.material.opacity
    u.tint.value.copy(mark.material.color)
  }
  game.renderer.clearDepth()
  game.renderer.render(game._scopeOverlay,game.gun.camera)
}
