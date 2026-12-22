// One view axis for the hit test, recorded shots and spectator camera.
// Error comes from perception, delayed correction and motion, never a second roll
// between the reticle and the shot (except physical shotgun pellets).
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x))
const rand=(a,b)=>a+(b-a)*Math.random()
const angle=x=>Math.atan2(Math.sin(x),Math.cos(x))
export const precisionGun=id=>id==='sr50'||id==='cr7'
const reaction=[.315,.219,.157], delay=[.160,.109,.076], follow=[12,18,24], turn=[5.2,7.8,9.7]
const noise=[.32,.21,.125], lead=[.33,.68,.86], head=[.04,.14,.24]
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
    sampleAt:0,history:[],lock:null,settled:0,trigger:0,adjust:0,
    yawRate:0,pitchRate:0,noiseX:0,noiseY:0,nextX:0,nextY:0,
    kick:0,phase:rand(0,6.28),tempo:.93+((b.index||0)*13%17)/100
  }
}

// A short visual buffer. At a direction reversal the observer first continues
// the old movement, then corrects it using only samples old enough to perceive.
function observe(a,target,t,k) {
  const h=a.history
  if(t>=a.sampleAt){
    const {x,y,z}=target.pos
    h.push({x,y,z,c:target.crouch||0,t})
    a.sampleAt=t+[.049,.032,.021][k]
  }
  const past=t-delay[k]*a.tempo
  while(h.length>3 && h[2].t<past) h.shift()
  let i=h.length-1
  while(i>0 && h[i].t>past)i--
  const v=h[i],u=h[Math.max(0,i-1)],w=h[Math.min(h.length-1,i+1)]
  const dt=Math.max(.015,w.t-u.t),age=clamp(past-v.t,0,w.t-v.t)
  const predict=age+lead[k]*(t-past+1/follow[k])
  a.x=v.x+clamp((w.x-u.x)/dt,-9,9)*predict
  a.z=v.z+clamp((w.z-u.z)/dt,-9,9)*predict
  a.y=v.y-.38*v.c+clamp((w.y-u.y)/dt,-6,6)*predict*.49
}
function intention(a,w,k) {
  a.height=(Math.random()<head[k]*(w.id==='p9'||w.id==='sr50'?1.4:1) && w.id!=='sg12')
    ?1.595:rand(1.05,1.27)
}
export function track(b,dt,ctx,k,enemy,gun,want,eyeHeight,adsSeconds) {
  const a=b._aim,t=ctx.time,q=b._plan,pos=b.pos
  const marksman=precisionGun(gun.id)
  const ready=!b._switchT && (b.fdReloadT<=0 || b.crBeaming)
  // Never sample a subject on the far side of cover, including between planning ticks.
  const seen=enemy?.alive && !(enemy.spawnProtect>0) && ctx.canSee(b,enemy)?enemy:null
  if(a.lock!==seen || a.weapon!==gun.id){
    const resume=seen && seen===a.last && t-a.lost<.45 && a.weapon===gun.id
    a.history.length=0
    a.sampleAt=a.adjust=a.settled=0
    if(a.lock){a.last=a.lock;a.lost=t}
    a.lock=seen
    a.weapon=gun.id
    b.burstLeft=0
    if(seen){
      a.react=t+reaction[k]*rand(.83,1.21)*a.tempo*(resume?.55:1)
      a.trigger=a.react+rand(.035,.082)
      intention(a,gun,k)
    }
  }
  if(seen)observe(a,seen,t,k)
  const engaged=seen && t>=a.react
  const last=q.last?.until>t?q.last:q.noise?.until>t?q.noise:null
  const facing=engaged?a:!seen?last:null
  const dx=facing?facing.x-pos.x:0,dz=facing?facing.z-pos.z:0
  const d=Math.max(.25,Math.hypot(dx,dz))
  const yaw=facing?Math.atan2(-dx,-dz):seen?b.yaw:Math.hypot(want.x,want.z)>.15?
    Math.atan2(-want.x,-want.z):b.yaw
  const travelling=b.slideT>0||q.run
  const scoped=engaged && !travelling && (marksman||d>8.6&&gun.id!=='sg12') && Math.abs(angle(yaw-b.yaw))<.36
  b.aiming=!!(ready && (b.crBeaming || (scoped || !seen && b.aiming && t-a.lost<.24 && !travelling)))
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
  const unsteady=(1+Math.min(1,d/32)*.7)*(1-.32*b.scope)*(b.slideT>0?1.55:1)*
    (ctx.mobilePlayer&&!ctx.game.watching?1.32:1)
  const amplitude=noise[k]*unsteady
  const offset=(a.noiseX+Math.sin(t*5.1+a.phase)*.2)*amplitude
  const aimYaw=yaw+(engaged?Math.atan2(offset,d):0)
  const aimPitch=engaged?Math.atan2(a.y+a.height+a.noiseY*amplitude-pos.y-eyeHeight(b.crouch),d)+a.kick:
    seen?b.pitch:(last?-.024:-.042)+.013*Math.sin(t*1.65+a.phase)
  const dxYaw=angle(aimYaw-b.yaw),dyPitch=aimPitch-b.pitch
  const speed=turn[k]/a.tempo*(b.scope>.8&&marksman?.58:1)
  const gain=engaged?follow[k]:8.8
  const response=1-Math.exp(-dt*(engaged?37:21))
  a.yawRate+=(clamp(dxYaw*gain,-speed,speed)-a.yawRate)*response
  a.pitchRate+=(clamp(dyPitch*gain,-speed*.64,speed*.64)-a.pitchRate)*response
  // A brief overshoot on acquisition is fine. Never let a low frame rate
  // turn that overshoot into a one-frame spin or a repeated oscillation.
  const limit=(v,e)=>clamp(v*dt,-Math.abs(e)*1.10-.00028,Math.abs(e)*1.10+.00028)
  b.yaw=angle(b.yaw+limit(a.yawRate,dxYaw))
  b.pitch=clamp(b.pitch+limit(a.pitchRate,dyPitch),-1.37,1.37)
  b.model.rotation.y=b.yaw
  const error=Math.hypot(angle(aimYaw-b.yaw),aimPitch-b.pitch)*d
  a.ready=!!(engaged && ready && !q.run && t>=a.trigger && error<(marksman?.54:.82)+d*.008)
  a.settled=a.ready && b.aiming && b.scope>=.999 && !b.vy && b.speed<3.5?
    a.settled+dt:0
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
  if(sniper && (!b.aiming || b.scope<.999 || a.settled<[.24,.173,.127][a.skill]))return
  if(d>(sniper?95:gun.id==='sg12'?18:gun.kind==='冲锋枪'?32:44))return
  const eye=eyeOf(b,eyeHeight)
  const muzzle=b.muzzle.getWorldPosition(eye.clone())
  if(ctx.game.segWorld(eye,muzzle,null,true))return
  const dir=sightLine(b,eye.clone())
  const shotgun=gun.pellets>1
  const spread=Math.tan((gun.pelletSpread||2.4)*Math.PI/180)
  const pellets=shotgun?Array.from({length:gun.pellets},()=>{
    const r=Math.sqrt(Math.random())*spread,u=rand(0,Math.PI*2)
    const lateral=r*Math.cos(u),vertical=r*Math.sin(u)
    return dir.clone().set(dir.x+Math.cos(b.yaw)*lateral,dir.y+vertical,
      dir.z-Math.sin(b.yaw)*lateral).normalize()
  }):[dir]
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
  b.fdMag=Math.max(0,b.fdMag-(gun.id==='cr7'?2:1))
  const dmg=gun.dmgBody*(gun.falloff?.find(([to])=>d<=to)?.[1]??1)
  // Keep the central ray even for a shotgun. Its pellets are stored separately.
  pellets.forEach((pd,i)=>ctx.fireEnemy(b,eye,pd,dmg,gun.id,i>0,target,pellets))
  if(!b.fdMag)b.fdReloadT=gun.reloadTime+(b.crBeaming?gun.laserDur:0)
}
