import * as T from 'three'
import {carryModel} from './weapon-profiles.js'
import {RADIUS_X, RADIUS_Z, CAP_HEIGHT, HEAD_RADIUS, widthScale, headY,
  topCenter, targetHit, bodyProfile, BANDS} from './target-shape.mjs'
import {paints, heads, TEAM_COLOR} from './target-look.mjs'
import {faceNames,facePose,strokes} from './target-face.mjs'

// A view-relative soft light keeps the target readable in both direct sun and
// deep shade. Opaque depth-tested geometry still disappears behind cover.
// Three's normal chunk also handles non-uniformly scaled instance matrices.
function finish(hex,painted=false,pose=null) {
  const color = hex.isColor?hex:new T.Color(hex)
  const m = new T.ShaderMaterial({
    vertexColors:painted,
    defines:pose===null?{}:{HEAD_FACE:1},
    uniforms: {ink:{value:color},expression:{value:pose}},
    vertexShader: `
      varying vec3 surfaceColor;
      varying vec3 surface;
      #ifdef HEAD_FACE
        varying vec3 localFace;
      #endif
      void main() {
        #ifdef HEAD_FACE
          localFace=position;
        #endif
        #ifdef USE_COLOR
        surfaceColor=color;
        #else
        surfaceColor=vec3(1.);
        #endif
        #include <beginnormal_vertex>
        #include <defaultnormal_vertex>
        surface = normalize(transformedNormal);
        #include <begin_vertex>
        #include <project_vertex>
      }`,
    fragmentShader: `
      uniform vec3 ink;
      #ifdef HEAD_FACE
        ${strokes}
      #endif
      varying vec3 surfaceColor;
      varying vec3 surface;
      void main(){
        vec3 n = normalize(surface);
        float key = max(0.,dot(n,vec3(-.40,.54,.74)));
        float rim = 1.-smoothstep(.04,.65,n.z);
        float shine = pow(max(0.,dot(n,vec3(-.32,.48,.816))),26.);
        vec3 paint = ink * surfaceColor * (.65 + .42*key + .11*n.y - .25*rim);
        paint += vec3(.115,.125,.15)*shine + vec3(.014,.02,.036)*rim;
        #ifdef HEAD_FACE
          paint=expressionColor(paint);
        #endif
        gl_FragColor = vec4(paint,1.);
        #include <colorspace_fragment>
      }`,
    toneMapped:false,
  })
  m.color = color
  m.userData.actorBatchKey = m.id
  return m
}

function shared(geometry) {
  geometry.userData.shared = true
  return geometry
}

const enemy = finish(paints[0].hex), ally = finish(TEAM_COLOR)
const ballColors = new Map(heads.filter(h=>h.hex!=null).map(h=>[h.id,finish(h.hex)]))
// Material identity is also the instancing key. Share the base ink by
// reference so a colour change propagates to every expression at once.
const faces=new Map([enemy,ally,...ballColors.values()].map(base=>
  [base,faceNames.map((_,i)=>finish(base.color,false,i))]))
function express(b,pose){
  b.expression=faceNames[pose]
  b.head.material=faces.get(b.ally?ally:ballColors.get(b.outfitId)||enemy)[pose]
}
const sleeve = finish(0x495973), glove = finish(0xe2e8ec), weaponFinish=finish(0xffffff,true)
export function setTargetColor(color) { enemy.color.setHex(color) }

function shape(radial, rings) {
  return {
    radial,bends:[],
    head:shared(new T.SphereGeometry(1,radial,rings*2)),
    cap:shared(new T.SphereGeometry(1,radial,rings,0,Math.PI*2,0,Math.PI*.5)),
    body:shared(new T.CylinderGeometry(1,1,1,radial,1,true)),
  }
}
const regular=shape(32,9), light=shape(16,5)
// Share a small pose library across all actors, including the preview and
// replay. Each ring is also used by the analytic ray test in target-shape.
// Only the intermediate rings move. End normals still meet the two caps.
function barrel(detail,duck){
  const p=bodyProfile(duck)
  if(!p)return detail.body
  if(detail.bends[p.id])return detail.bends[p.id]
  const geo=shared(new T.CylinderGeometry(1,1,1,detail.radial,BANDS,true))
  const {position,normal}=geo.attributes
  for(let k=0;k<position.count;k++){
    const i=Math.round((position.getY(k)+.5)*BANDS)
    const x=position.getX(k),z=position.getZ(k)
    position.setX(k,x*p.size[i])
    position.setZ(k,z*p.size[i]+p.z[i])
    if(i>0 && i<BANDS){
      const slope=(p.size[i+1]-p.size[i-1]+z*(p.z[i+1]-p.z[i-1]))*BANDS/2
      const n=1/Math.sqrt(1+slope*slope)
      normal.setXYZ(k,x*n,-slope*n,z*n)
    }
  }
  geo.computeBoundingSphere()
  return detail.bends[p.id]=geo
}
// A single visible part takes the ordinary mesh path, two or more can use
// the actor batch. Compile both forms without ever spawning a dummy actor.
export function targetVariants() {
  const group=new T.Group()
  for(const [geometry,material] of [[regular.body,enemy],[regular.head,faces.get(enemy)[0]],[carryModel('vx9').geometry,weaponFinish]]){
    group.add(new T.Mesh(geometry,material),new T.InstancedMesh(geometry,material,1))
  }
  return group
}

const limb=shared(new T.CylinderGeometry(1,1,1,10,1,true))
const joint=shared(new T.SphereGeometry(1,12,8))
const up=new T.Vector3(0,1,0), delta=new T.Vector3()
function part(parent,name,geometry,material) {
  const mesh=new T.Mesh(geometry,material)
  mesh.name=name
  parent.add(mesh)
  return mesh
}

function arm(parent,side) {
  const upper=part(parent,'upper-arm',limb,sleeve)
  const fore=part(parent,'forearm',limb,sleeve)
  const shoulder=part(parent,'shoulder',joint,sleeve)
  const elbow=part(parent,'elbow',joint,sleeve)
  const hand=part(parent,'glove',joint,glove)
  const thumb=part(parent,'thumb',joint,glove)
  shoulder.scale.setScalar(.047)
  elbow.scale.setScalar(.047)
  hand.scale.set(.058,.063,.068)
  thumb.scale.set(.024,.029,.037)
  return {side,upper,fore,shoulder,elbow,hand,thumb,handle:new T.Vector3()}
}

function link(mesh,a,b) {
  delta.subVectors(b,a)
  const length=delta.length()
  mesh.position.lerpVectors(a,b,.5)
  mesh.scale.set(.047,length,.047)
  mesh.quaternion.setFromUnitVectors(up,delta.normalize())
}

function poseArm(a,gun,w,height,relaxed=false) {
  const hand=a.hand.position
  if(relaxed){
    hand.set(a.side*(w+.064),height-.40,-.14)
    a.hand.quaternion.identity()
  }else{
    hand.copy(a.handle).applyQuaternion(gun.quaternion).add(gun.position)
    a.hand.quaternion.copy(gun.quaternion)
  }
  a.thumb.position.set(-a.side*.042,.036,-.012).applyQuaternion(a.hand.quaternion).add(hand)
  const shoulder=a.shoulder.position.set(a.side*w*.91,height,-.055)
  const elbow=a.elbow.position.set(a.side*(w+.027),height-.19+(relaxed?0:(hand.y-height)*.35),hand.z*.44)
  link(a.upper,shoulder,elbow)
  link(a.fore,elbow,hand)
}

const ease=(v,to,dt,rate=13)=>v+(to-v)*(1-Math.exp(-rate*dt))
export class TargetRig {
  buildTarget(weapons,flashMap) {
    this.catalog=weapons
    this.body=part(this.model,'target-body',regular.body,enemy)
    this.top=part(this.model,'target-top',regular.cap,enemy)
    this.bottom=part(this.model,'target-base',regular.cap,enemy)
    this.bottom.rotation.x=Math.PI
    this.head=part(this.model,'target-head',regular.head,enemy)
    this.head.scale.setScalar(HEAD_RADIUS)
    this.outfitId='standard'
    this.ally=false
    this.upper=new T.Group()
    this.model.add(this.upper)
    this.rifle=new T.Group()
    this.upper.add(this.rifle)
    this.carry=part(this.rifle,'weapon',carryModel('vx9').geometry,weaponFinish)
    this.armR=arm(this.upper,1)
    this.armL=arm(this.upper,-1)
    this.muzzle=new T.Object3D()
    this.rifle.add(this.muzzle)
    this.rifle.userData.muzzle=this.muzzle.position
    this.rifle.userData.ejectLocal=new T.Vector3(.045,.018,-.02)
    this.flash=new T.Sprite(new T.SpriteMaterial({
      map:flashMap,transparent:true,depthWrite:false,opacity:0,
      blending:T.AdditiveBlending,color:0xffb070,
    }))
    this.muzzle.add(this.flash)
    this.setWeaponModel('vx9')
    this.resetTarget()
    this._setDetail()
  }

  setTargetTeam(isMate) {
    this.ally=!!isMate
    this.applyOutfit(this.outfitId)
  }

  applyOutfit(id='standard') {
    this.outfitId=id
    const color=this.ally?ally:enemy
    this.body.material=this.top.material=this.bottom.material=color
    express(this,Math.max(0,faceNames.indexOf(this.expression)))
  }

  _setDetail() {
    const low=this.simpleVisuals || this.farVisuals
    const geo=low?light:regular
    this.groundShadow.visible=!low && this.alive
    this.body.geometry=barrel(geo,this.crouch)
    this.top.geometry=this.bottom.geometry=geo.cap
    this.head.geometry=geo.head
    this.armL.thumb.visible=this.armR.thumb.visible=!low
  }

  setSimpleVisuals(simple) {
    if (this.simpleVisuals!==simple) { this.simpleVisuals=simple; this._setDetail() }
  }
  setFarVisuals(far) {
    if (this.farVisuals!==far) { this.farVisuals=far; this._setDetail() }
  }

  // This is the source client's spawn/update hook. It now synchronises
  // the three continuous body surfaces instead of allocating hit spheres.
  _updateSpheres() {
    const w=widthScale(this), top=topCenter(this.crouch)
    if(this.width===w && this.top.position.y===top)return
    this.width=w
    this.body.geometry=barrel(this.simpleVisuals || this.farVisuals?light:regular,this.crouch)
    const x=RADIUS_X*w,z=RADIUS_Z*w
    this.bottom.position.y=CAP_HEIGHT
    this.top.position.y=top
    this.top.scale.set(x,CAP_HEIGHT,z)
    this.bottom.scale.copy(this.top.scale)
    this.body.position.y=(top+CAP_HEIGHT)/2
    this.body.scale.set(x,top-CAP_HEIGHT,z)
    this.head.position.y=headY(this.crouch)
  }

  segmentHit(a,b) {
    const h=targetHit(a,b,this)
    if (h) h.point=a.clone().lerp(b,h.t)
    return h
  }

  setWeaponModel(id='vx9',animated=false,allowKnife=false) {
    const gunId=this.catalog[id]?.knife && !allowKnife?'p9':this.catalog[id]?id:'vx9'
    const duel=!!this.catalog[gunId]?.duel
    if(this._botGunId===gunId&&this._duelGun===duel)return
    this._duelGun=duel
    this._botGunId=gunId
    this.swap=animated?1:0
    const gun=carryModel(gunId,duel)
    const pistol=gunId==='p9'
    this.blade=!!this.catalog[gunId].knife
    this.carry.geometry=gun.geometry
    this.armR.handle.set(.012,-.07,.004)
    this.armL.handle.set(-.022,pistol?-.082:-.063,gun.reach)
    this.muzzle.position.set(0,pistol?.015:.009,-gun.length)
    this.flash.scale.setScalar(pistol?.16:.245)
    this.flash.visible=false
    this._setDetail()
    this._updateArmIK()
  }

  resetTarget() {
    this._firingFace=0
    this._fireRecoil=this.aim=this.reloadBlend=this.swap=this.swing=0
    this.flinchFwd=this.flinchT=this.phase=0
    this.crouch=0
    this.flash.visible=false
    this.clearPhysicsRagdoll()
    this.model.visible=true
    this.rifle.visible=true
    this._setDetail()
    this.applyLocomotion(0)
    this._updateArmIK()
  }

  _updateArmIK() {
    if (!this.width)return
    const width=RADIUS_X*this.width, height=this.head.position.y-.428
    poseArm(this.armR,this.rifle,width,height)
    poseArm(this.armL,this.rifle,width,height,this.blade)
  }

  meleeSwing(combo=0) {
    this.swing=1
    this.swingSide=combo===0?1:-1
  }
  botFireFX() {
    this._firingFace=.155
    express(this,3)
    this.flash.visible=true
    this.flash.material.opacity=1
    this._fireRecoil=1
  }
  tickFlinch(dt) {
    this.flinchT=Math.max(0,this.flinchT-dt)
  }

  applyLocomotion(dt,o={}) {
    this._firingFace=Math.max(0,this._firingFace-dt)
    express(this,facePose(o,this._firingFace>0 || this.crBeaming))
    if(o.crouch!=null)this.crouch=o.crouch
    this._updateSpheres()
    const lift=Math.max(0,(o.y||0)-(o.groundY||0))
    this.groundShadow.position.y=.012-lift
    this.groundShadow.scale.setScalar(.77/(1+lift*.46))
    if(this.flash.visible){
      this.flash.material.opacity=Math.max(0,this.flash.material.opacity-18*dt)
      this.flash.visible=this.flash.material.opacity>0
    }
    this._fireRecoil*=Math.exp(-21*dt)
    this.swap=Math.max(0,this.swap-dt*4)
    this.swing=Math.max(0,this.swing-dt*3.8)
    this.aim=ease(this.aim,o.aiming?1:0,dt)
    this.reloadBlend=ease(this.reloadBlend,(o.reloadPose ?? this.reloadPose)?1:0,dt)
    this.phase+=dt*(1.8+(o.speed||0)*1.36)
    const sway=Math.sin(this.phase)*Math.min(.012,.002*(o.speed||0))
    const swing=Math.sin(this.swing*Math.PI)
    const h=this.head.position.y-.46
    const pitch=Math.max(-1.2,Math.min(1.2,o.pitch||0))
    this.head.rotation.x=.74*pitch
    this.rifle.position.set(.097-.059*this.aim,h+.113*this.aim-.055*this.swap+sway,
      -RADIUS_Z*this.width-.125+.026*this._fireRecoil-.056*swing)
    this.rifle.rotation.set(pitch-.08*(1-this.aim)-.17*(o.sprint||0)+.105*this._fireRecoil
      +.36*this.reloadBlend-.62*this.swap-.15*this.flinchT,
      .19*this.reloadBlend+swing*(this.swingSide||1)*.82,-.66*this.reloadBlend,'YXZ')
  }

  // A single, attached exit animation keeps the body out of the line of
  // fire after a kill. No detached physics objects survive a map change.
  clearPhysicsRagdoll() {
    this.model.scale.setScalar(1)
    this.model.rotation.x=this.model.rotation.z=0
    this.model.position.set(0,0,0)
  }
  setRagdolls(on) {
    this.ragdolls=!!on
    if(!on && !this.alive)this.model.visible=false
  }
  startRagdoll() {
    this.flash.visible=false
    this.groundShadow.visible=false
    this.model.visible=this.ragdolls
  }
  tickDead(dt,ctx={}) {
    this.deadT+=dt
    if(this.deadT>=3-1e-7 && !ctx.over && ctx.respawn){ctx.respawn(this);return}
    const f=this.deadT/.22
    if(f>=1 || !this.ragdolls){this.model.visible=false;return}
    this.model.scale.setScalar(1-f*f)
    this.model.rotation.x=-this.flinchFwd*.86*f
    this.model.rotation.z=-this.flinchSide*.86*f
    this.model.position.y=.054*Math.sin(Math.PI*f)
  }
}
