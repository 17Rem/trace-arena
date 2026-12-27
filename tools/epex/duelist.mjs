// One view axis for the hit test, recorded shots and spectator camera.
// Error comes from perception, delayed correction and motion, never a second roll
// between the reticle and the shot (except physical shotgun pellets).
import {feedCharge,recoverTime,trigger,reloadDelay} from './deadeye.mjs'
import {skills} from './bot-skill.mjs'
import {pelletRay,precisionCone} from './balance.mjs'
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x))
const rand=(a,b)=>a+(b-a)*Math.random()
const angle=x=>Math.atan2(Math.sin(x),Math.cos(x))
export const precisionGun=id=>id==='sr50'||id==='cr7'
export function inView(b,e,held=false){
  const dx=e.pos.x-b.pos.x,dz=e.pos.z-b.pos.z,d=Math.hypot(dx,dz)
  if(d<.025)return false
  const dot=(-dx*Math.sin(b.yaw)-dz*Math.cos(b.yaw))/d
  const zoom=b.scope||0,scope=precisionGun(b.fireWeapon)
  const half=(held?1.15:.955)-zoom*(scope?.69:.18)
  if(dot<Math.cos(half))return false
  const vertical=Math.atan2(e.pos.y-b.pos.y-.42-.38*(e.crouch-b.crouch),d)
  return Math.abs(vertical-(b.pitch||0))<(held?.94:.74)-zoom*(scope?.36:.11)+Math.atan2(.65,d)
}

// A path is a guide to where to look. Sidesteps, avoidance and retreat
// never directly drive the camera. Hold each glance through a few strides.
function searchYaw(b,t,want) {
  const q=b._plan,a=b._aim
  if(q.maneuver?.wall && !q.maneuver.kicked)return q.maneuver.wall.yaw
  if(q.noise && t<q.noise.ready)return b.yaw
  const cue=q.last?.lookUntil>t?q.last:q.noise?.lookUntil>t?q.noise:null
  if(cue && Math.hypot(cue.x-b.pos.x,cue.z-b.pos.z)>1.5){
    a.glance=Math.atan2(b.pos.x-cue.x,b.pos.z-cue.z)
    a.glanceUntil=t+.28
  }else if(!(a.glanceUntil>t)){
    const to=q.path?.find(p=>Math.hypot(p.x-b.pos.x,p.z-b.pos.z)>1.7)||q.dest
    const dx=to?to.x-b.pos.x:want.x,dz=to?to.z-b.pos.z:want.z
    if(Math.hypot(dx,dz)>(to?1.45:.32)){
      const next=Math.atan2(-dx,-dz)
      a.glance=next
      a.glanceUntil=t+Math.max(rand(.46,.78),Math.abs(angle(next-b.yaw))*.41)
    }else{
      a.glance=b.yaw;a.glanceUntil=t+.27
    }
  }
  return a.glance
}

// Limit both the angular rate and the change in rate. The braking distance
// includes half a tick so that low refresh rates do not induce oscillation.
function steer(error,rate,limit,accel,gain,dt){
  const response=-Math.expm1(-gain*dt)/dt
  const brake=Math.sqrt(2*accel*Math.abs(error)+(.5*dt*accel)**2)-.5*dt*accel
  const desired=Math.sign(error)*Math.min(limit,brake,Math.abs(error)*response)
  return rate+clamp(desired-rate,-accel*dt,accel*dt)
}
export function sightLine(b,out) {
  const c=Math.cos(b.pitch)
  return out.set(-Math.sin(b.yaw)*c,Math.sin(b.pitch),-Math.cos(b.yaw)*c)
}
export function eyeOf(b,eyeHeight,out=b.pos.clone()) {
  return out.copy(b.pos).setY(b.pos.y+eyeHeight(b.crouch))
}
export function newSight(b) {
  b.scope=0
  b.aiming=false
  b._aim={
    charge:0,cool:0,sampleAt:0,history:[],lock:null,settled:0,trigger:0,adjust:0,
    yawRate:0,pitchRate:0,noiseX:0,noiseY:0,nextX:0,nextY:0,
    kick:0,phase:rand(0,6.28),tempo:.93+((b.index||0)*13%17)/100
  }
}

// A short visual buffer. At a direction reversal the observer first continues
// the old movement, then corrects it using only samples old enough to perceive.
function observe(a,target,t,k) {
  const s=skills[k]
  const h=a.history
  if(t>=a.sampleAt){
    const {x,y,z}=target.pos
    h.push({x,y,z,c:target.crouch||0,t})
    a.sampleAt=t+s.sample
  }
  const past=t-s.delay*a.tempo
  while(h.length>3 && h[2].t<past) h.shift()
  let i=h.length-1
  while(i>0 && h[i].t>past)i--
  const v=h[i],u=h[Math.max(0,i-1)],w=h[Math.min(h.length-1,i+1)]
  const dt=Math.max(.015,w.t-u.t),age=clamp(past-v.t,0,w.t-v.t)
  const predict=age+s.lead*(t-past+1/s.follow)
  a.x=v.x+clamp((w.x-u.x)/dt,-9,9)*predict
  a.z=v.z+clamp((w.z-u.z)/dt,-9,9)*predict
  a.y=v.y-.38*v.c+clamp((w.y-u.y)/dt,-6,6)*predict*.49
}
function intention(a,w,k) {
  a.height=(Math.random()<skills[k].head*(w.id==='p9'||w.id==='sr50'?1.4:1) && w.id!=='sg12')
    ?1.595:rand(1.05,1.27)
}
export function track(b,dt,ctx,k,enemy,gun,want,eyeHeight,adsSeconds) {
  const a=b._aim,t=ctx.time,q=b._plan,pos=b.pos
  const s=skills[k],marksman=precisionGun(gun.id)
  const ready=!b._switchT && (b.fdReloadT<=0 || b.crBeaming)
  // Never sample a subject on the far side of cover, including between planning ticks.
  const seen=enemy?.alive && !(enemy.spawnProtect>0) && inView(b,enemy,a.lock===enemy) && ctx.canSee(b,enemy)?enemy:null
  if(a.lock!==seen || a.weapon!==gun.id){
    const resume=seen && seen===a.last && t-a.lost<.45 && a.weapon===gun.id
    a.history.length=0
    a.sampleAt=a.adjust=a.settled=0
    if(a.lock){a.last=a.lock;a.lost=t}
    a.lock=seen
    a.weapon=gun.id
    b.burstLeft=0
    if(seen){
      a.glanceUntil=0
      a.react=t+s.react*rand(.83,1.21)*a.tempo*(resume?.55:1)
      a.trigger=a.react+rand(.035,.082)
      intention(a,gun,k)
    }
  }
  if(seen)observe(a,seen,t,k)
  const engaged=!!(seen && t>=a.react)
  a.engaged=engaged
  const gain=engaged?s.follow:7.6
  // Use known self motion to compensate for one's own strafe. An opponent's
  // velocity is still estimated entirely from delayed visual samples.
  const self=s.lead/gain
  const dx=engaged?a.x-pos.x-(q.body?.vel.x||0)*self:0
  const dz=engaged?a.z-pos.z-(q.body?.vel.z||0)*self:0
  const d=Math.max(.25,Math.hypot(dx,dz))
  const yaw=engaged?Math.atan2(-dx,-dz):seen?b.yaw:searchYaw(b,t,want)
  const travelling=b.slideT>0||q.running||q.run||q.climbing||q.maneuver?.wall&&!q.maneuver.kicked
  const scoped=engaged && !travelling && (marksman||d>8.6&&gun.id!=='sg12') && Math.abs(angle(yaw-b.yaw))<.36
  b.aiming=!!((!gun.duel||gun.adsVertical) && ready && (b.crBeaming || (scoped || !seen && b.aiming && t-a.lost<.24 && !travelling)))
  b.scope=clamp(b.scope+(b.aiming?dt:-dt)/adsSeconds,0,1)
  if(t>=a.adjust){
    a.adjust=t+rand(.12,.26)*a.tempo
    a.nextX=rand(-1,1)
    a.nextY=rand(-.80,.80)
  }
  const f=1-Math.exp(-dt*14)
  a.noiseX+=(a.nextX-a.noiseX)*f
  a.noiseY+=(a.nextY-a.noiseY)*f
  a.kick*=Math.exp(-dt*15)
  const unsteady=(1+Math.min(1,d/32)*.7)*(1-.32*b.scope)*(b.vy?1.38:1)*
    (ctx.mobilePlayer&&!ctx.game.watching?1.32:1)
  const amplitude=s.noise*unsteady
  const offset=(a.noiseX+Math.sin(t*5.1+a.phase)*.2)*amplitude
  const aimYaw=yaw+(engaged?Math.atan2(offset,d):0)
  const aimPitch=engaged?Math.atan2(a.y+a.height+a.noiseY*amplitude-pos.y-eyeHeight(b.crouch),d)+a.kick:
    seen?b.pitch:(q.last?.lookUntil>t?-.024:-.042)+.013*Math.sin(t*1.65+a.phase)
  let dxYaw=angle(aimYaw-b.yaw)
  // Hold the chosen direction at the +/-pi seam instead of sawing back and forth.
  if(Math.abs(dxYaw)>2.93 && Math.abs(a.yawRate)>.4)dxYaw=Math.sign(a.yawRate)*Math.abs(dxYaw)
  const dyPitch=aimPitch-b.pitch
  const listening=q.noise?.lookUntil>t && t>=q.noise.ready
  const speed=(engaged?s.turn:listening?s.search*1.27:s.search)*(b.scope>.8&&marksman?.58:1)
  a.yawRate=steer(dxYaw,a.yawRate,speed,s.accel,gain,dt)
  a.pitchRate=steer(dyPitch,a.pitchRate,speed*.64,s.accel*.8,gain,dt)
  b.yaw=angle(b.yaw+a.yawRate*dt)
  b.pitch=clamp(b.pitch+a.pitchRate*dt,-1.37,1.37)
  b.model.rotation.y=b.yaw
  const error=Math.hypot(angle(aimYaw-b.yaw),aimPitch-b.pitch)*d
  a.ready=!!(engaged && ready && !travelling && t>=a.trigger && error<(marksman?.48:.79)+d*.008)
  a.settled=a.ready && b.aiming && b.scope>=.999 && !b.vy && b.speed<3.5 && q.body?.onGround!==false?
    a.settled+dt:0
  if(gun.duel&&gun.id==='sr50'){
    a.charge=feedCharge(a.charge,dt,b.aiming&&b.scope>=.999,a.cool)
    a.cool=Math.max(0,a.cool-dt)
  }
  a.skill=k
  return seen
}

export function squeeze(b,dt,ctx,target,d,gun,eyeHeight) {
  const a=b._aim
  b.shotT-=dt
  b.gapT-=dt
  if(!a.ready || !target || target!==a.lock || b.shotT>0 || b.gapT>0 || b._switchT>0 ||
    b.crBeaming || b.fdReloadT>0 || b.fdMag<1 || !target.alive || target.spawnProtect>0 ||
    ctx.game._goalMet || ctx.game.mpKillcamPlay)return
  const sniper=precisionGun(gun.id)
  if(sniper && (!b.aiming || b.scope<.999 || a.settled<skills[a.skill].settle))return
  if(gun.duel){
    // Fire only at the recorded aim point. Scoped bots pay zoom, charge,
    // recovery and magazine costs even after losing a target.
    if(b.aiming&&b.scope<.995 || !b.aiming&&b.scope>.08)return
    if(sniper && (a.cool>0 || a.charge<.98&&a.charge<Math.max(.47,((target.hp||100)+(target.shield||0)-12)/108)))return
    gun=trigger(gun,b.aiming,a.charge)
  }
  if(d>(sniper?95:gun.id==='sg12'?18:gun.kind==='冲锋枪'?32:44))return
  const eye=eyeOf(b,eyeHeight)
  const muzzle=b.muzzle.getWorldPosition(eye.clone())
  if(ctx.game.segWorld(eye,muzzle,null,true))return
  if(gun.duel){
    if(sniper){a.cool=recoverTime;a.charge=0}
    b._duelShot=gun
  }
  const dir=sightLine(b,eye.clone())
  let pellets
  if(gun.pellets>1){
    const right=dir.clone().set(Math.cos(b.yaw),0,-Math.sin(b.yaw))
    const up=right.clone().cross(dir)
    const cone=precisionCone(gun,0,b.aiming,b.scope,b._plan.body||b)
    pellets=Array.from({length:gun.pellets},(_,i)=>pelletRay(dir,right,up,cone,i))
  }else pellets=[dir]
  // Intent and precision can change between bursts. Automatic fire keeps
  // the weapon's own cadence and stops on lost line of sight.
  if(!b.burstLeft) {
    b.burstLeft=gun.auto===false?1:d>20?Math.floor(rand(4,8)):Math.floor(rand(8,16))
    intention(a,gun,a.skill)
  }
  b.shotT=Math.max(.045,60/gun.rpm)+clamp(b.shotT,-dt,0)
  if(--b.burstLeft===0)b.gapT=b.shotT+rand(.075,.225)*a.tempo
  a.kick=sniper?.019:gun.auto===false?.014:.005
  if(sniper)a.settled=0
  b.spawnProtect=0
  b.botFireFX()
  b._lastTrigger=ctx.time
  // A shot snapshot and the live magazine counter must show the same round.
  b.fdMag=Math.max(0,b.fdMag-(gun.duel?gun.ammoPerShot:gun.id==='cr7'?2:1))
  const dmg=gun.dmgBody*(gun.falloff?.find(([to])=>d<=to)?.[1]??1)
  // Keep the central ray even for a shotgun. Its pellets are stored separately.
  pellets.forEach((pd,i)=>ctx.fireEnemy(b,eye,pd,dmg,gun.id,i>0,target,pellets))
  if(!b.fdMag){
    if(gun.duel){
      b.reloadStart=ctx.game.roundTime
      b.fdReloadT=reloadDelay(b,b.reloadStart,gun.reloadTime)
    }else b.fdReloadT=gun.reloadTime+(b.crBeaming?gun.laserDur:0)
  }
}
