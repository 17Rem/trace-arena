import {skills} from './bot-skill.mjs'
import {precisionGun} from './duelist.mjs'

const rand=(lo,hi)=>lo+(hi-lo)*Math.random()
const dot=(a,b)=>a.x*b.x+a.z*b.z
const axis=[0,1,1,1,0,-1,-1,-1]
const along=(yaw,side=0)=>{const a=yaw-Math.atan(side);return {x:-Math.sin(a),z:-Math.cos(a)}}
const point=(p,dir,d)=>({x:p.x+dir.x*d,z:p.z+dir.z*d})

// Convert a desired direction to actual W/A/S/D chords. Changes of mind
// happen at the pace of key presses, independently of the simulation Hz.
function walk(input,q,b,t,stop) {
  const v=q.wish
  if(stop || Math.hypot(v.x,v.z)<.12){q.keyAt=0;return}
  if(!(q.keyAt>t)){
    const a=b.yaw-Math.atan2(-v.x,-v.z)
    const k=(Math.round(a*4/Math.PI)+8)%8
    q.keys={fwd:axis[(k+2)%8],side:axis[k]}
    q.keyAt=t+rand(.082,.137)
  }
  Object.assign(input,q.keys)
  input.sprint=q.run && input.fwd>0 && !b.aiming
  input.crouch=!q.run && t<q.dipUntil
}

// Evaluate a diagonal approach to a solid face and a clear exit on its
// other side along the lane. This is planning only. Player.update decides
// whether contact, facing, jump fatigue and release timing really allow it.
function wallRoute(p,nav,wish,k){
  if(p.sinceLand<1 || p.wallKickCd>0 || p.speed<3.9 || p.crouchHeld)return
  const look=along(p.yaw)
  let best=null,merit=-Infinity
  for(const side of [-1,1,0]){
    const dir=along(p.yaw,side)
    if(dot(dir,wish)<.06)continue
    for(const o of nav.walls){
      if(o.h-p.pos.y<1.8 || Math.abs(o.x-p.pos.x)>o.hw+5 || Math.abs(o.z-p.pos.z)>o.hd+5)continue
      for(const ax of ['x','z']){
        const az=ax==='x'?'z':'x',nx=-Math.sign(dir[ax])
        const w=ax==='x'?o.hw:o.hd,h=ax==='x'?o.hd:o.hw
        if(look[ax]*nx>.12 || Math.abs(dir[ax])<.44 || Math.abs(dir[az])<.38)continue
        const d=(o[ax]+nx*(w+.4)-p.pos[ax])/dir[ax]
        const speed=(p.speed>6.3?7.3:5.2)*(p.stimFactor||1)
        if(d<speed*.295 || d>speed*.69)continue
        const at=point(p.pos,dir,d)
        if(Math.abs(at[az]-o[az])>h-.04 || !nav.direct(p.pos,point(p.pos,dir,d-.36)))continue
        const out={x:dir.x,z:dir.z}
        out[ax]=nx*.9
        const align=dot(out,wish)
        if(align<.21 || !nav.direct(point(at,out,.24),point(at,out,4.8)))continue
        const score=align-.25*Math.abs(d/speed-.36)
        if(score>merit){
          const face={x:dir.x,z:dir.z}
          face[ax]=-nx*.9
          best={yaw:p.yaw,face:Math.atan2(-face.x,-face.z),side,obstacle:o,run:speed>6.3,
            wait:Math.max(.095,d/speed-.265+rand(-.048,.048)/k)}
          merit=score
        }
      }
    }
  }
  return best
}

function chooseMove(b,p,t,nav,k,target,d,input){
  const q=b._plan,s=skills[k]
  if(t<q.tryMove || !p.onGround || p.slideT>0 || p.climbState!=='none' || p.mantleCd>0 ||
      b.crBeaming || b._switchT>0 || b.scope>.3 || p.crouchHeld || q.duck)return
  q.tryMove=t+rand(.109,.213)
  const escape=q.intent==='cover'||b.fdReloadT>.04
  const underFire=t<q.hitUntil
  if(target && !escape && (b.burstLeft || d>14 || !underFire || precisionGun(b.fireWeapon)))return
  if(k && t>=(q.wallAt??.32) && Math.random()<s.wall){
    const wall=wallRoute(p,nav,q.wish,k)
    if(wall){
      q.maneuver={wall,begin:t,jumpAt:t+wall.wait}
      q.wallAt=t+rand(5.5,8.2)-.45*k
      q.evade=t+rand(2.4,3.4)
      return
    }
  }
  if(t<q.evade || !input.sprint || p.speed<=6.62 || p.sinceLand<.72 || Math.random()>s.slide)return
  const dir=along(b.yaw,input.side)
  if(dot(dir,q.wish)<.86 || !nav.direct(p.pos,point(p.pos,dir,4.35)))return
  const jump=k>0 && nav.direct(p.pos,point(p.pos,dir,8.7)) &&
    (!q.dest || Math.hypot(q.dest.x-p.pos.x,q.dest.z-p.pos.z)>7.2)
  if(!jump && !escape && !underFire && Math.random()>.23)return
  q.maneuver={begin:t,side:input.side,jumpAt:jump?t+rand(.12,.20):Infinity,end:t+rand(.29,.46)}
  q.evade=t+rand(4.4,7.2)-.55*k
}

// A single wheel tap after releasing forward, to correct the landing line.
// Keep the correction modest, respect the user's tap-strafe settings, and
// leave speed and direction changes to Player.update.
function redirect(p,m,q,input,nav,s,t,settings){
  if(m.checked || t<m.airAt+.115 || settings.tapStrafe===false)return
  m.checked=true
  if(Math.random()>s.redirect)return
  const speed=Math.hypot(p.vel.x,p.vel.z)
  if(speed<4)return
  let best=dot(p.vel,q.wish)/speed+.04,side=null
  for(const key of [0,-1,1]){
    const dir=along(p.yaw,key),match=dot(dir,q.wish),a=dot(dir,p.vel)/speed
    if(a>.62 && a<.982 && match>best && nav.direct(p.pos,point(p.pos,dir,speed*.55))){
      side=key;best=match
    }
  }
  if(side!==null)Object.assign(input,{side,tsFwd:1,fwdPress:1})
}

function perform(b,p,m,input,nav,k,ctx,target){
  const q=b._plan,t=ctx.time,s=skills[k]
  if(t>m.begin+1.95 || m.airAt && p.onGround && !m.landUntil ||
     !m.wall && !m.airAt && (t>=m.end || target && t>m.begin+.105)){
    q.maneuver=null;q.keyAt=0;q.next=0
    return
  }
  input.fwd=input.side=0
  input.sprint=input.crouch=false
  if(m.landUntil){
    if(t<m.landUntil && (!p.onGround || p.slideT>0))input.crouch=true
    else q.maneuver=null
  }else if(!m.airAt){
    if(!p.onGround || (m.wall && target && !b.fdReloadT && t>=m.begin+.075)){
      q.maneuver=null
      return
    }
    input.fwd=1
    input.side=m.wall?m.wall.side:m.side
    input.sprint=!!m.wall?.run && !b.aiming
    input.crouch=!m.wall
    if(t>=m.jumpAt && (m.wall || p.slideT>0)){
      input.jump=true
      m.airAt=t
      if(m.wall)m.wall.yaw=m.wall.face
    }
  }else if(m.wall && !m.kicked){
    if(t>m.airAt+.5){q.maneuver=null;return}
    if(p._wallT>0 && p._wall?.obs===m.wall.obstacle && p.vy<.3 &&
       p._wallInView() && !p.jumpLatch && !m.tried){
      input.jump=true
      m.tried=true
    }
  }else{
    redirect(p,m,q,input,nav,s,t,ctx.game.settings)
    if(k>=2 && !m.landing && p.vy< -3.4 && p.pos.y-nav.height(p.pos.x,p.pos.z)<.63){
      m.landing=true
      const sp=Math.hypot(p.vel.x,p.vel.z)
      const v={x:p.vel.x/sp,z:p.vel.z/sp}
      if(!target && sp>5 && dot(q.wish,v)>.52 && nav.direct(p.pos,point(p.pos,v,3.5))
         && Math.random()<s.slide){
        m.landUntil=t+rand(.23,.36)
        input.crouch=true
      }
    }
  }
}

// Construct another instance of the actual offline Player. Only this
// controller integrates velocity, moves the feet or resolves collisions.
// Persist the last input so a test can reproduce each tick with a second Player.
export function moveBot(b,dt,ctx,nav,gun,k,target,d){
  const q=b._plan,t=ctx.time,g=ctx.game,pos=b.pos
  if(!q.body){
    const body=q.body=new g.player.constructor(ctx.world)
    body.pos=pos
    body.crouch=b.crouch||0
  }
  const p=q.body
  p.yaw=b.yaw;p.pitch=b.pitch;p.stimFactor=b.stimFactor||1
  if(b.vy>p.vy){p.vy=b.vy;p.onGround=false} // external grapple
  const deploying=b.spawnProtect>0 && t<q.begin
  const input=q.input={fwd:0,side:0,jump:false,sprint:false,crouch:false,fwdPress:0}
  const steady=target && precisionGun(gun.id) && b.aiming && b.fdReloadT<=0 && b.shotT<.29 && !q.run
  walk(input,q,b,t,deploying || q.duck || steady)
  if(q.duck && !deploying)input.crouch=true
  if(!deploying && !q.maneuver)chooseMove(b,p,t,nav,k,target,d,input)
  if(q.maneuver)perform(b,p,q.maneuver,input,nav,k,ctx,target)
  input.fwdHeld=input.fwd>0
  if(input.sprint)q.raise=t+.055
  q.running=!!input.sprint || t<q.raise
  const {x,z}=pos
  g.applyUpdraft(p,input,dt)
  const opts={ads:b.aiming,adsMoveScale:gun.adsMoveScale,knife:gun.id==='kn',
    bhopDecay:g.settings.bhopLandDecay??.95,speedCap:g.settings.moveSpeedCap??14,
    tsEnabled:g.settings.tapStrafe!==false,tsKick:g.settings.tapStrafeKick??2}
  const grounded=p.onGround
  q.stepped=p.update(dt,input,opts).stepped
  if(q.maneuver?.wall && !q.maneuver.kicked && p._lastKickWall){
    q.maneuver.kicked=true
    q.maneuver.airAt=t
  }
  q.climbing=p.climbState!=='none'||p.climbT>.01
  if(!grounded && p.onGround)b.landT=.26
  const mx=(pos.x-x)/dt,mz=(pos.z-z)/dt
  q.vx=mx;q.vz=mz
  const sliding=p.slideT>0,sprint=p.sprinting
  b.slideT=p.slideT;b.vy=p.vy;b.crouch=p.crouch;b.crouchWant=+p.crouchHeld
  b.speed=Math.hypot(mx,mz)
  b._floor=nav.height(pos.x,pos.z)
  b.action=deploying?'idle':sliding?'slide':!p.onGround?'jump':p.crouchHeld?'crouch':sprint?'sprint':'strafe'
  q.stalled=b.speed<.8 && !q.duck && !steady && p.onGround && !deploying?q.stalled+dt:0
  if(q.stalled>.38 && !q.maneuver){
    q.next=0;q.dest=null;q.patrol=null;q.stalled=0;q.keyAt=0
  }
  if(b.spawnProtect>0 && (input.fwd || input.side || input.jump || b.speed>.001 || b.vy>0))b.spawnProtect=0
  return {mx,mz,floor:b._floor,sliding,sprint}
}
