import {reloadWork,loadedRounds} from './deadeye.mjs'
import {mapNavigation,distance} from './navigation.mjs'
import {STOW_SECONDS} from './combat.mjs'
import {track,newSight,precisionGun,inView} from './duelist.mjs'
import {skills,tier as level} from './bot-skill.mjs'
import {moveBot} from './footwork.mjs'

const clamp=(a,l,h)=>Math.max(l,Math.min(h,a))
const chance=(a,b)=>a+(b-a)*Math.random()
const unit=(x,z)=>{const m=Math.hypot(x,z)||1; return {x:x/m,z:z/m}}
const side=b=>b.mpLocalTeam===1?1:0
const live=e=>e?.alive && !(e.spawnProtect>0)
const copyXZ=p=>({x:p.x,z:p.z})

export function resetPlan(b,time) {
  const flank=(b.index%4<2?1:-1)
  b._plan={flank,sign:flank,begin:time+chance(.18,.56),dipUntil:0,next:0,path:[],vx:0,vz:0,roam:0,stalled:0,
    intent:'patrol',sideAt:time,evade:time+chance(.56,1.64),swapAt:time,
    vitality:b.hp+b.shield,last:null,noise:null,cover:null,guard:time}
  b._stowedBot=null
  b.reloadBoostUntil=0
  b.reloadStart=null
  b._mpTarget=null
  b._targetScanAt=0
  b._heardShot=-Infinity
  b._report=null
  b._footstep=null
  b._switchT=b.burstLeft=b.gapT=b.shotT=0
  b.slideT=b.slideCd=0
  b.speed=b.vy=0
  b._floor=b.pos.y||0
  b._beamEnd=null
  b.action='idle'
  newSight(b)
  b._lastTrigger=-Infinity
}
export function reportShot(g,actor) {
  if(!g.mpLocalSim)return
  actor._heardShot=g.roundTime
  // Freeze a coarse sound position at the moment of discharge.
  actor._report={x:Math.round(actor.pos.x/2)*2,z:Math.round(actor.pos.z/2)*2,t:g.roundTime}
}

// Acoustic cues come from a foot plant. They do not depend on the human's
// volume sliders and cannot reveal silent crouch movement or airborne actors.
export function reportStep(g,actor,sprint){
  if(!g.mpLocalSim || actor.crouch>.35 || !actor.alive || actor.slideT>0)return
  actor._footstep={x:Math.round(actor.pos.x),z:Math.round(actor.pos.z),
    t:g.roundTime,range:sprint?13:7.5}
}

function listen(g,b,t,s) {
  const q=b._plan
  if(q.last?.lookUntil>t || q.listenUntil>t)return
  let heard=null,loud=34,foot=null,near=13
  for(const e of [g.player,...g.bots]){
    if(e===b || (g.mpMode==='tdm' && side(b)===side(e)))continue
    const p=e._report,f=e._footstep
    if(live(e) && f && f.t<=t && t-f.t<.45 && f.t>(q.heardAt??-Infinity)){
      const dist=distance(b.pos,f)
      if(dist>1.35 && dist<f.range && dist<near){foot=f;near=dist}
    }
    if(!p || p.t!==e._heardShot || p.t<=(q.heardAt??-Infinity) || t-p.t>.66)continue
    const d=distance(b.pos,p)
    if(d>1.35 && d<loud){heard=p;loud=d}
  }
  heard ||= foot
  if(!heard)return
  q.heardAt=heard.t
  const ready=t+s.react*(heard===foot?.94:.64)
  q.noise={x:heard.x+chance(-.68,.68),z:heard.z+chance(-.68,.68),ready,lookUntil:ready+1.34,until:ready+(heard===foot?1.55:2.65)}
  q.listenUntil=ready+1.33
  q.next=Math.min(q.next,ready)
}

// Favour crosshair position, then distance. Only transfer a visible lock
// after a burst when a genuine close-range threat crosses the lane.
export function selectEnemy(g,b,eyeHeight) {
  const t=g.roundTime,prev=b._mpTarget,q=b._plan,s=skills[level(g)]
  if(!prev && t<b._targetScanAt)return null
  const eye=b.pos.clone().setY(b.pos.y+eyeHeight(b.crouch))
  const visible=e=>inView(b,e,e===prev) && g.localBotSees(eye,e)
  const keep=live(prev) && visible(prev)
  if(keep && (t<b._targetScanAt || t<q.focusUntil || b.burstLeft>0 || b.crBeaming)) {
    q.last.x=prev.pos.x;q.last.z=prev.pos.z
    q.last.lookUntil=t+.74;q.last.until=t+2.5
    return prev
  }
  b._targetScanAt=t+s.scan+Math.random()*.015
  if(prev && !keep && live(prev)){
    q.lost=prev
    q.recheck=t+chance(.12,.21)
  }
  const current=keep?distance(b.pos,prev.pos):Infinity
  let target=keep?prev:null, best=Infinity
  for(const e of [g.player,...g.bots]){
    if(e===b || e===prev || !live(e) || (g.mpMode==='tdm' && side(b)===side(e)))continue
    if(q.recheck>t && e!==q.lost && live(q.lost))continue
    const d=distance(b.pos,e.pos)
    if(keep && (d>6 || d*2.5>current))continue
    const dot=(-(e.pos.x-b.pos.x)*Math.sin(b.yaw)-(e.pos.z-b.pos.z)*Math.cos(b.yaw))/(d||1)
    const score=(5+Math.sqrt(d)*2.4)*(1+3.4*(1-dot))
    if(score>=best || !visible(e))continue
    best=score;target=e
  }
  if(target){
    q.lost=null
    if(prev!==target)q.focusUntil=t+s.focus
    q.last={...copyXZ(target.pos),lookUntil:t+.74,until:t+2.5}
    q.noise=null
  }else{
    if(prev && !live(prev))q.last=null
    listen(g,b,t,s)
  }
  if(prev!==target)q.next=0
  b._mpTarget=target
  return target
}

function manageGuns(b,q,t,d,target,weapons) {
  const [primary,second]=b.mpLoadout
  const id=b.fireWeapon, off=id===primary?second:primary
  const weapon=weapons[id]
  if(b._stowedBot && t>=b._stowedBot.at) {
    b._matchMags[b._stowedBot.id]=weapons[b._stowedBot.id].mag
    b._stowedBot=null
  }
  if(weapon.duel && b.reloadStart!=null){
    if(weapon.id==='rk9'){
      // Resume the fight when a target comes into view and a round is ready.
      b.fdMag=Math.min(weapon.mag,loadedRounds(reloadWork(b,b.reloadStart,t)))
      if((b.fdMag && target && d<=44)||b.fdMag===weapon.mag)b.fdReloadT=0
    }
    if(b.fdReloadT<=1e-8){
      if(weapon.id!=='rk9')b.fdMag=weapon.mag
      b.reloadStart=null
      b.fdReloadT=0
      b.reloadPose=false
    }
  }
  if(b.fdMag<1 && b.fdReloadT<=0) b.fdMag=weapon.mag
  if (!second || b._switchT>0 || b.crBeaming || t<q.swapAt)return
  const loaded=(b._matchMags[off]??weapons[off].mag)>0
  const isSniper=precisionGun(primary)
  const change=target && (
    (b.fdMag<1 && d<23) ||
    (isSniper && ((id===primary && d<10.5) || (id===second && d>20))) ||
    (id==='sg12' && d>16) || (off==='sg12' && d<6.5))
  if(change && loaded) {
    b._matchMags[id]=b.fdMag
    b._stowedBot={id,at:t+STOW_SECONDS}
    b.fireWeapon=off
    b.fdMag=b._matchMags[off]??weapons[off].mag
    b.fdReloadT=0
    b.reloadPose=false
    b.scope=0
    b.aiming=false
    b._switchT=.39
    b.burstLeft=0
    b.setWeaponModel(off,true)
    q.swapAt=t+1.65
  }
}

function findCover(b,nav,enemy,g) {
  const t=enemy.pos,eye=t.clone().setY(t.y+1.35)
  const dest=t.clone()
  let best=null,rank=Infinity
  for(const v of nav.cover) {
    const d2=(v.x-b.pos.x)**2+(v.z-b.pos.z)**2
    if(d2>10*10 || d2<1) continue
    const distToThreat=distance(t,v)
    if(distToThreat<5 || distToThreat<distance(t,b.pos)-2) continue
    const rankHere=Math.sqrt(d2)-.19*distToThreat
    if(rankHere>=rank)continue
    dest.set(v.x,v.y+1.32,v.z)
    if(!g.segWorld(eye,dest,null,true) || !nav.direct(b.pos,v)) continue
    rank=rankHere
    best=v
  }
  return best
}

function patrol(b,q,nav,t,tdm) {
  if(q.patrol && q.patrolUntil>t && distance(q.patrol,b.pos)>2.2) return q.patrol
  const {maxX:X,maxZ:Z}=nav.bounds
  const stage=q.roam++, flank=q.flank*(stage%2?-1:1)
  const advance=tdm?(side(b)===0?1:-1):(b.pos.z>0?-1:1)
  let aim
  if (nav.decks.length && (b.mpRole==='sniper' || b.index%3===0) && stage%3===0) {
    aim=nav.decks.find(d=>Math.sign(d.x)===flank) || nav.decks[0]
  } else if (stage%3===0) {
    // Split the initial push across centre and flanks. Snipers seek longer lines.
    const factor=b.mpRole==='sniper'?.49:b.index%3===1?.12:.61
    aim={x:flank*X*factor,z:advance*Z*(b.mpRole==='sniper'?-.19:.14)}
  } else if(stage%3===1) {
    const far=nav.pads.filter(v=>v.z*advance>Z*.45)
    aim=far[(b.index+stage)%far.length] || nav.pads[0]
  } else aim={x:flank*X*chance(.16,.8),z:advance*Z*chance(-.55,.65)}
  q.patrol=nav.near(aim)||aim
  q.patrolUntil=t+Math.max(5.5,distance(q.patrol,b.pos)/5+.95)
  return q.patrol
}

function goalPath(b,q,nav,goal,intent,time) {
  if(!q.dest || distance(goal,q.dest)>2.5 || q.intent!==intent ||
      q.stalled>.36 || (q.endAt<=time && distance(b.pos,goal)>1.5)) {
    q.path=nav.path(b.pos,goal)
    q.dest=copyXZ(goal)
    q.endAt=time+chance(1.7,2.5)
    q.stalled=0
  }
  while(q.path.length>1 && (distance(b.pos,q.path[0])<.52 || nav.direct(b.pos,q.path[1]))) q.path.shift()
  const to=q.path[0] || goal
  const dir=unit(to.x-b.pos.x,to.z-b.pos.z)
  return {...dir,strength:clamp(distance(to,b.pos)*1.8,.14,1)}
}

// Commit to a lane for a few strides. Alternate short shoulder peeks with
// longer lateral runs. Re-evaluate lanes on incoming fire or a blocked exit.
function duel(b,q,nav,target,d,gun,t,skill) {
  const pos=b.pos,axis=unit(target.pos.x-pos.x,target.pos.z-pos.z)
  const marksman=precisionGun(gun.id)
  const perch=marksman && nav.height(pos.x,pos.z)>2.25 && d>14
  const ideal=gun.id==='sg12'?4.9:gun.kind==='冲锋枪'?11:marksman?30:18
  const exposed=t<q.hitUntil
  const closing=perch?0:clamp((d-ideal)/(.48*ideal),-1,1)
  if(t>=q.sideAt || q.stalled>.17 || exposed && t>q.snapAt && !marksman) {
    q.sign=-q.sign
    const short=skill && Math.random()<skills[skill].short+(exposed?.27:0)
    const span=short?chance(.29,.54):chance(.69,skill?1.24:1.65)
    q.sideAt=t+span
    q.snapAt=t+chance(.68,1.15)
    q.commit=chance(.79,1)
    q.pressure=chance(-.24,.24)
    if(!marksman && !short && Math.random()<skills[skill].dip)q.dipUntil=t+chance(.21,.39)
    q.stalled=0
  }
  const forward=closing+(q.pressure||0)
  const across=closing>.85?.52:1
  const strength=perch?.31:marksman&&d>16?.54:exposed?1:(q.commit||1)
  for(const k of [q.sign,-q.sign]){
    const dir=unit(axis.x*forward-axis.z*k*across,axis.z*forward+axis.x*k*across)
    const end={x:pos.x+dir.x*1.85,z:pos.z+dir.z*1.85}
    if(!nav.direct(pos,end) || perch && nav.height(end.x,end.z)<pos.y-.48)continue
    if(k!==q.sign){q.sign=k;q.sideAt=t+chance(.54,1.18)}
    return {...dir,strength}
  }
  return {x:axis.x,z:axis.z,strength:perch?.03:.8}
}

function planMove(b,q,t,nav,g,target,d,weapons) {
  const skill=level(g),pos=b.pos
  let goal=null,intent='patrol',dir
  const reloading=b.fdReloadT>.01
  if (target && t>q.guard && (reloading || (t<q.hitUntil && b.shield<44) || (b.fdMag<=2 && d>15 && !precisionGun(b.fireWeapon)))) {
    q.cover=findCover(b,nav,target,g)
    q.hold=t+clamp(reloading?b.fdReloadT+.15:chance(1,1.65),.7,2.4)
    q.guard=t+(q.cover?chance(3.9,5.2):.52)
  }
  if(q.cover && t<q.hold) {
    goal=q.cover
    intent='cover'
  } else if (target) {
    q.cover=null
    const sniper=['sr50','cr7'].includes(b.fireWeapon)
    if (d>(sniper?55:25) && !nav.direct(pos,target.pos)) {
      goal=target.pos
      intent='approach'
    } else {
      dir=duel(b,q,nav,target,d,weapons[b.fireWeapon],t,skill)
      intent=d>24&&!sniper?'pressure':'strafe'
    }
  } else {
    const memory=q.last?.until>t?q.last:q.noise?.until>t && t>=q.noise.ready?q.noise:null
    if (memory && distance(pos,memory)>1.75) {
      intent=memory===q.last?'pursue':'listen'
      goal=memory
    } else {
      if(q.last?.until<=t || memory===q.last)q.last=null
      if(q.noise?.until<=t || memory===q.noise)q.noise=null
      goal=patrol(b,q,nav,t,g.mpMode==='tdm')
    }
  }
  if(goal) {
    dir=goalPath(b,q,nav,goal,intent,t)
    if(intent==='cover' && distance(pos,goal)<.58) dir={x:0,z:0,strength:0}
  }
  // Soft local separation works across teams, including the human.
  let x=dir.x,z=dir.z
  for (const other of [g.player,...g.bots]) {
    if(other===b || !other.alive || Math.abs(other.pos.y-pos.y)>1.6)continue
    const s=distance(pos,other.pos)
    if(s>=2.15 || !s)continue
    const repel=1.28*(2.15-s)/(s*2.15)
    x+=(pos.x-other.pos.x)*repel;z+=(pos.z-other.pos.z)*repel
  }
  const r=unit(x,z)
  const probe=(dx,dz)=>nav.validStep(pos.x,pos.z,pos.x+dx*.83,pos.z+dz*.83)
  if(dir.strength>0 && !probe(r.x,r.z)) {
    if(probe(dir.x,dir.z)){r.x=dir.x;r.z=dir.z}
    else if(Math.abs(r.x)>.14 && probe(Math.sign(r.x),0)){r.x=Math.sign(r.x);r.z=0}
    else if(Math.abs(r.z)>.14 && probe(0,Math.sign(r.z))){r.z=Math.sign(r.z);r.x=0}
    else {
      const spin=Math.atan2(r.z,r.x)+q.sign*1.57
      r.x=Math.cos(spin);r.z=Math.sin(spin)
      if(!probe(r.x,r.z)){r.x*=-1;r.z*=-1}
      q.path=[];q.dest=null
    }
  }
  q.intent=intent
  q.wish={x:r.x*dir.strength,z:r.z*dir.strength}
  q.run=(!target||d>43&&!precisionGun(b.fireWeapon)||intent==='cover') && !reloading && dir.strength>.9
  q.duck=dir.strength===0
  q.next=t+skills[skill].plan+Math.random()*.019
}

export function botStep(b,dt,ctx,weapons,eyeHeight,scopeTime) {
  const g=ctx.game, t=ctx.time, q=b._plan, pos=b.pos, nav=mapNavigation(ctx.world)
  const skill=level(g)
  if (b.hp+b.shield<q.vitality) {
    q.hitUntil=t+.89
    q.next=0
  }
  q.vitality=b.hp+b.shield
  const target=ctx.pickTarget(b)
  const d=target?Math.max(.001,distance(pos,target.pos)):Infinity
  b._switchT=Math.max(0,b._switchT-dt)
  manageGuns(b,q,t,d,target,weapons)
  if(!q.wish || q.next<=t) planMove(b,q,t,nav,g,target,d,weapons)
  const gun=weapons[b.fireWeapon]
  const travel=moveBot(b,dt,ctx,nav,gun,skill,target,d)
  if(q.stepped)reportStep(g,b,travel.sprint)
  const seen=track(b,dt,ctx,skill,target,gun,q.wish,eyeHeight,gun.zoomTime??scopeTime(gun.kind))
  return {target:seen,dist:seen?distance(pos,seen.pos):Infinity,...travel}
}
