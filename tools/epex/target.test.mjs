import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {CAP_HEIGHT, headY, HEAD_RADIUS, topCenter, targetHit} from './target-shape.mjs'
import {TargetRig, setTargetColor} from './target-rig.js'
import {paints,TEAM_COLOR} from './target-look.mjs'
import {cast} from './instant.mjs'

const vec=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
function near(a,b,tol=1e-8) {assert.ok(Math.abs(a-b)<tol, a+' vs '+b)}
const body=(yaw=0,crouch=0)=>({pos:vec(),yaw,crouch,alive:true})
const horizontal=(actor,x,y)=>targetHit(vec(x,y,4),vec(x,y,-4),actor)
const catalog={
  vx9:{build:{},pose:{muzzle:[0,0,-.36]}},
  p9:{build:{pistol:true},pose:{muzzle:[0,0,-.145]}},
  kn:{knife:true,build:{},pose:{muzzle:[0,0,-.30]}},
  cr7:{build:{},pose:{muzzle:[0,0,-.70]}}
}
function actor() {
  const a=new TargetRig()
  Object.assign(a,body(),{group:new T.Group(),model:new T.Group(),groundShadow:new T.Group(),ragdolls:true})
  a.group.add(a.model)
  a.buildTarget(catalog,null)
  return a
}

test('front views are 42 cm, sides are 32 cm and the shot uses the visible angle',()=>{
  const a=body()
  near(horizontal(a,0,.9).t,(4-.16)/8)
  assert.equal(horizontal(a,.209,.9).isHead,false)
  assert.equal(horizontal(a,.211,.9),null)
  a.yaw=Math.PI/2
  near(horizontal(a,0,.9).t,(4-.21)/8)
  assert.ok(horizontal(a,-.159,.9))
  assert.equal(horizontal(a,-.161,.9),null)
  a.model={rotation:{y:Math.PI}}
  assert.ok(horizontal(a,.209,.9))
  for(let i=0;i<=90;i++){
    const angle=i*Math.PI/180
    a.model.rotation.y=angle
    const radius=Math.hypot(Math.cos(angle)*.21,Math.sin(angle)*.16)
    assert.ok(horizontal(a,radius-.0001,.91))
    assert.equal(horizontal(a,radius+.0001,.91),null)
  }
})

test('continuous bottom, centre and top, with an independent spherical head in all poses',()=>{
  for(const c of [0,.1,.52,.9,1]){
    const b=body(.6,c), h=headY(c)
    for(let y=.001;y<h-HEAD_RADIUS;y+=.002)assert.equal(horizontal(b,0,y)?.isHead,false)
    for(let y=h-HEAD_RADIUS+.001;y<h+HEAD_RADIUS;y+=.002)assert.equal(horizontal(b,0,y)?.isHead,true)
    assert.equal(horizontal(b,0,-.001),null)
    assert.equal(horizontal(b,.129,h)?.isHead,true)
    assert.equal(horizontal(b,.131,h),null)
    assert.equal(horizontal(b,0,h+.131),null)
    assert.equal(horizontal(b,.18,topCenter(c)+.2),null)
  }
})

test('near and far endpoints, zero-length paths, top-down, underfoot and grazing shots',()=>{
  const a=body()
  assert.equal(targetHit(vec(0,1,3),vec(0,1,.19),a),null)
  near(targetHit(vec(0,1,3),vec(0,1,.16),a).t,1)
  near(targetHit(vec(.21,1,10),vec(.21,1,-10),a).t,.5,1e-6)
  near(targetHit(vec(0,1),vec(0,1),a).t,0)
  assert.equal(targetHit(vec(1,1),vec(1,1),a),null)
  near(targetHit(vec(0,1.65),vec(0,1.65,9),a).t,0)
  const above=targetHit(vec(0,4),vec(0,-1),a)
  assert.ok(above.isHead)
  near(above.t,(4-1.73)/5)
  const below=targetHit(vec(0,-1),vec(0,4),a)
  assert.equal(below.isHead,false)
  near(below.t,.2)
  assert.equal(targetHit(vec(.15,3),vec(.15,0),a).isHead,false)
  assert.equal(targetHit(vec(-20,1,0),vec(-2,1,0),a),null)
})

test('scaling the training target preserves the diameter of the head',()=>{
  const b=body()
  b.botW=1.8
  assert.ok(horizontal(b,.25,1))
  assert.equal(horizontal(b,.19,headY(0)),null)
  b.botW=.5
  assert.equal(horizontal(b,.22,.87),null)
  assert.ok(horizontal(b,.17,.87))
})

test('geometry tracks crouch while leaving gun, hands, and aim animation outside the hit region',()=>{
  const a=actor()
  for(const gun of ['vx9','p9','cr7','kn']){
    a.setWeaponModel(gun,true,true)
    for(const duck of [0,.45,1]){
      a.applyLocomotion(.09,{crouch:duck,speed:4,pitch:.7,aiming:true,reloadPose:true})
      a._updateArmIK()
      const h=headY(duck)
      near(a.head.position.y,h)
      near(a.bottom.position.y-a.bottom.scale.y,0)
      near(a.top.position.y+a.top.scale.y,h-HEAD_RADIUS)
      near(a.body.position.y-a.body.scale.y/2,CAP_HEIGHT)
      near(a.body.position.y+a.body.scale.y/2,a.top.position.y)
      for(const arm of [a.armR,a.armL]){
        assert.ok(arm.hand.visible)
        if(gun==='kn' && arm===a.armL){
          assert.ok(arm.hand.position.y<arm.elbow.position.y)
          continue
        }
        const grip=arm.handle.clone().applyQuaternion(a.rifle.quaternion).add(a.rifle.position)
        near(grip.distanceTo(arm.hand.position),0)
        assert.equal(arm.thumb.visible,arm.hand.visible)
      }
      assert.ok(!horizontal(a,.27,h-.48))
      assert.ok(a.segmentHit(vec(0,h,10),vec(0,h,-10)).isHead)
    }
  }
})

test('ray intersections agree with rendered triangles from oblique, high and low views',()=>{
  // Compare against the real Three geometry, independent of the analytic solver.
  const b=actor(), ray=new T.Raycaster()
  const parts=[b.head,b.top,b.body,b.bottom]
  let checked=0
  for(const [yaw,duck,scale] of [[0,0,1],[.47,.35,1],[1.53,1,1],[2.35,.6,1.6],[3.9,.4,.65]]){
    b.botW=scale
    b.pos.set(1.33,.84,-3.7)
    b.group.position.copy(b.pos)
    b.model.rotation.y=yaw
    b.applyLocomotion(.1,{crouch:duck})
    b.group.updateMatrixWorld(true)
    for(const elev of [-1.23,.05,1.5]){
      const eye=vec(1.2,elev+1,4.3).add(b.pos)
      for(const height of [.06,.245,.55,1,topCenter(duck)+.044,headY(duck)-.036,headY(duck)+.04]){
        for(const x of [-.33,-.08,0,.08,.33]){
          const dir=vec(x,height,0).add(b.pos).sub(eye).normalize()
          const hit=b.segmentHit(eye,eye.clone().addScaledVector(dir,64))
          ray.set(eye,dir)
          const result=ray.intersectObjects(parts,false)[0]
          assert.equal(!!hit,!!result)
          if(hit){
            assert.equal(result.object===b.head,hit.isHead)
            near(hit.point.distanceTo(result.point),0,.006)
          }
          checked++
        }
      }
    }
  }
  assert.equal(checked,525)
})

test('team colours, heads, shared meshes and far detail survive a respawn',()=>{
  const mate=actor(), enemy=actor()
  mate.setTargetTeam(true)
  setTargetColor(0xff8024)
  for(const a of [mate,enemy]){
    a.applyOutfit('pearl')
    a.setFarVisuals(true)
    a.setSimpleVisuals(true)
    a.alive=false
    a.startRagdoll()
    a.deadT=0
    const ctx={respawn:()=>{a.alive=true;a.resetTarget()}}
    a.tickDead(.23,ctx)
    assert.equal(a.model.visible,false)
    a.tickDead(2.76,ctx)
    assert.equal(a.alive,false)
    a.tickDead(.01,ctx)
    assert.equal(a.alive,true)
    assert.ok(a.model.visible)
    near(a.model.scale.x,1)
    a.setSimpleVisuals(false)
    a.setFarVisuals(false)
    assert.ok(a.groundShadow.visible)
  }
  assert.equal(mate.body.geometry,enemy.body.geometry)
  assert.equal(mate.body.material.color.getHex(),TEAM_COLOR)
  assert.equal(mate.head.material.color.getHex(),TEAM_COLOR)
  assert.equal(enemy.body.material.color.getHex(),0xff8024)
  assert.equal(enemy.head.material.color.getHex(),0xfff9e8)
  setTargetColor(paints[0].hex)
})

test('hitscan respects side-on misses, friendlies, spawn protection, walls and player yaw',()=>{
  const b=actor(), mate=actor(), player=body()
  const g={mpLocalSim:true,mpMode:'tdm',player,bots:[mate,b],
    mpLocalBotTeam:x=>x===b?1:0,segWorld:()=>null}
  mate.pos.z=2
  const shoot=(x,shooter=null)=>cast(g,vec(x,1,5),vec(0,0,-1),shooter,20)
  assert.equal(shoot(.20).actor,b)
  b.model.rotation.y=Math.PI/2
  assert.equal(shoot(.20).actor,null)
  b.spawnProtect=1
  assert.equal(shoot(0).actor,null)
  b.spawnProtect=0
  g.segWorld=()=>({point:vec(0,1,1)})
  assert.equal(shoot(0).actor,null)
  g.segWorld=()=>null
  mate.pos.x=3
  assert.equal(shoot(.20,b).actor,player)
  player.yaw=Math.PI/2
  assert.equal(shoot(.20,b).actor,null)
  assert.equal(shoot(.15,b).actor,player)
})

test('the crouched silhouette has a forward knee, rear hip and air in the opposite pockets',()=>{
  const b=actor()
  b.applyLocomotion(.15,{crouch:1})
  const through=(y,z)=>b.segmentHit(vec(-1,y,z),vec(1,y,z))
  // Local -Z is forward. The old straight cylinder would invert all four.
  for(const [y,z,inside] of [[.41,-.24,true],[.41,.12,false],[.66,.215,true],[.66,-.12,false]]){
    const hit=through(y,z)
    assert.equal(!!hit,inside)
    if(hit)assert.equal(hit.isHead,false)
  }
  b.applyLocomotion(.15,{crouch:0})
  assert.equal(through(.41,-.24),null)
  assert.equal(through(.66,.215),null)
  assert.ok(through(.41,.12) && through(.66,-.12))
})

test('bent hits match mesh contours from grazing and vertical shots, including feet and head',()=>{
  const b=actor(),ray=new T.Raycaster()
  const parts=[b.top,b.body,b.bottom,b.head]
  let comparisons=0
  for(const duck of [.16,.5,.88,1]){
    b.applyLocomotion(.1,{crouch:duck})
    b.group.updateMatrixWorld(true)
    const compare=(origin,dir,expected,limit=3)=>{
      const end=origin.clone().addScaledVector(dir,limit)
      const hit=b.segmentHit(origin,end)
      ray.set(origin,dir)
      ray.far=limit
      const rendered=ray.intersectObjects(parts,false)[0]
      assert.equal(!!rendered,!!hit,JSON.stringify([duck,origin,dir,limit]))
      if(hit){
        assert.equal(hit.isHead,rendered.object===b.head)
        near(rendered.distance,hit.t*limit,expected)
      }
      comparisons++
      return hit
    }
    for(const x of [-.27,-.23,-.19,-.10,-.03,.06,.145,.19,.211,.249,.29]){
      for(const sign of [-1,1])
        compare(vec(0,sign<0?2:-.4,x),vec(0,sign,0),.004)
    }
    for(let i=0;i<=72;i++){
      // Offset the sampled ray a micron from the shared triangle edges.
      // WebGL fills those edges, CPU back-face culling can reject both.
      const y=.2+(topCenter(duck)-.2)*i/72+(i===72?-1:1)*1e-6
      for(const sign of [-1,1]){
        const eye=vec(0,y,-sign)
        const dir=vec(0,0,sign)
        const hit=compare(eye,dir,.00001)
        assert.ok(hit && !hit.isHead)
        assert.equal(b.segmentHit(eye,eye.clone().addScaledVector(dir,hit.t*3-.0001)),null)
        const inside=eye.clone().addScaledVector(dir,hit.t*3+.0001)
        assert.equal(b.segmentHit(inside,inside).t,0)
      }
    }
  }
  assert.equal(comparisons,672)
})

test('crouch and slide share poses across LOD changes, recoil, reversed yaw and reset',()=>{
  const a=actor(),b=actor()
  const stand=a.body.geometry
  for(const low of [true,false]){
    a.setFarVisuals(low)
    b.setSimpleVisuals(low)
    for(const duck of [1,.48,.7,0,1]){
      const props={crouch:duck,pitch:.46,speed:7.1}
      a.applyLocomotion(.01,{...props,sliding:true})
      b.applyLocomotion(.01,{...props,aiming:true,trigger:true})
      assert.equal(a.body.geometry,b.body.geometry)
      assert.ok(a.body.geometry.userData.shared)
      a._updateArmIK()
      const p=a.armR.handle.clone().applyQuaternion(a.rifle.quaternion).add(a.rifle.position)
      near(p.distanceTo(a.armR.hand.position),0)
      near(a.head.position.y,headY(duck))
      near(a.bottom.position.y-a.bottom.scale.y,0)
    }
    a.model.rotation.y=Math.PI/2
    assert.equal(horizontal(a,-.22,.41).isHead,false)
    assert.equal(horizontal(a,.22,.41),null)
    a.model.rotation.y=-Math.PI/2
    assert.equal(horizontal(a,-.22,.41),null)
    assert.equal(horizontal(a,.22,.41).isHead,false)
  }
  a.resetTarget()
  assert.equal(a.body.geometry,stand)
  assert.equal(a.crouch,0)
})
