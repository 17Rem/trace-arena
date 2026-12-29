// Match time is the only clock on the tape. Pauses and a slow rendering
// frame must not move impacts relative to the poses that produced them.
import {reloadWork,leverPhase} from './deadeye.mjs'
import {sightLine} from './duelist.mjs'

const clamp=(n,l,h)=>Math.max(l,Math.min(h,n))
const mix=(a,b,t)=>a+(b-a)*t
const arc=(a,b,t)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*t
export const stamp=g=>g.roundTime*1000
const actorId=(g,b)=>b && b!==g.player?g._localBotId(b):g.mp.selfId||'local-player'

export function actorPose(g,b){
  const bot=b!==g.player
  const {x,y,z}=b.pos
  const q=bot?b._plan:b.vel
  const pos=bot && b.rifle?.position,rot=bot && b.rifle?.rotation
  const beam=bot && b.crBeaming && b._beamEnd
  const sliding=b.slideT>0
  return {
    id:actorId(g,b),bot,alive:b.alive,team:bot&&g.mpMode==='tdm'?g.mpLocalBotTeam(b):0,
    x,y,z,yaw:b.yaw||0,pitch:b.pitch||0,crouch:b.crouch||0,
    hp:b.hp,armor:b.shield,weapon:bot?b.fireWeapon:g.settings.weapon,
    vx:(bot?q?.vx:q?.x)||0,vy:b.vy??q?.y??0,vz:(bot?q?.vz:q?.z)||0,
    speed:b.speed||0,floor:bot?b._floor??y:b.groundAt?.(x,z)??0,
    sliding,air:bot?(q?.body?!q.body.onGround:Math.abs(b.vy)>.01):!b.onGround,
    climbing:bot?!!q?.climbing:!!(b.climbState && b.climbState!=='none'),
    sprint:bot?b.action==='sprint'&&!sliding:!sliding&&b.speed>6.2,action:b.action,
    aiming:bot?!!b.aiming:!!g.aiming,scope:bot?b.scope||0:g.gun.ads||0,
    reloading:bot?b.fdReloadT>0&&!b.crBeaming:!!g.reloading,
    loadedWork:bot&&g.duelMode&&b.reloadStart!=null?reloadWork(b,b.reloadStart,g.roundTime):null,
    reload:bot?Math.max(0,b.fdReloadT):0,swap:bot?b._switchT:0,
    ammo:bot?b.fdMag:g.ammo[g.settings.weapon]?.mag,trigger:bot?g.roundTime-b._lastTrigger<.063:g.firing,
    fireFace:bot?b.expression==='fire':!!g.firing,
    rig:pos?[pos.x,pos.y,pos.z,rot.x,rot.y,rot.z]:null,
    beam:beam?[beam.x,beam.y,beam.z]:null
  }
}
export function recordFrame(g,force=false){
  if(!g.mpLocalSim||g.watching||g.mpKillcam||!g.player.alive)return
  const t=stamp(g),history=g.kcHistory
  if(!force && g._localRecNext>t)return
  const entities=[actorPose(g,g.player)]
  for(const b of g.bots)entities.push(actorPose(g,b))
  const last=history.frames.at(-1)
  if(last && last.t===t)last.entities=entities
  else history.snapshot(t,entities)
  // Limit pose storage on very fast machines. Trigger frames are unconditional.
  g._localRecNext=t+1000/120-.001
}
export function recordRay(g,b,eye,dir,point,group,shot=null){
  if(!g.mpLocalSim||g.watching||g.mpKillcam)return
  const id=actorId(g,b),t=stamp(g)
  const dist=eye.distanceTo(point)
  if(group?.event){
    group.event.pellets.push([dir.x,dir.y,dir.z,dist])
    return
  }
  const central=group && b?sightLine(b,dir.clone()):dir
  const msg={t,shooter:id,weapon:b?b.fireWeapon:g.settings.weapon,
    x:eye.x,y:eye.y,z:eye.z,dx:central.x,dy:central.y,dz:central.z,wallT:dist}
  const fired=shot||b?._duelShot
  if(g.duelMode && fired)msg.fireStyle={fan:!!fired.fan,scoped:!!fired.scoped}
  if(group){
    group.event=msg
    msg.pellets=[[dir.x,dir.y,dir.z,dist]]
  }
  if(b){
    // The shooter may fire halfway through the bot loop. Keep that instant
    // independent of subsequent movement by the remaining actors.
    msg.pose=actorPose(g,b)
    msg.victim=actorPose(g,g.player)
  }
  g.kcHistory.event('shot',msg)
}
export function attachView(camera,pose,eyeHeight){
  camera.position.set(pose.x,pose.y+eyeHeight(pose.crouch),pose.z)
  camera.rotation.set(pose.pitch,pose.yaw,0,'YXZ')
  camera.updateMatrixWorld()
}
export function gunState(e,camera,weapon){
  const ss=Math.sin(e.yaw),cs=Math.cos(e.yaw),moving=!e.sliding&&!e.climbing
  const lever=weapon.duel && weapon.id==='rk9' && e.reloading
  const progress=e.loadedWork!=null?e.loadedWork/weapon.reloadTime:1-e.reload/weapon.reloadTime
  return {
    camera,aiming:e.aiming,viewADS:e.scope,rounds:e.ammo,trigger:!!e.trigger,
    viewSwap:clamp((e.swap||0)/.39,0,1),
    reloading:e.reloading,viewReload:e.reloading&&!lever?clamp(progress,.0001,.999):0,
    viewShell:lever ? .74*leverPhase(e.loadedWork||0,e.ammo) : undefined,firstShell:e.ammo===0,
    speed:moving?e.speed:0,moveFwd:moving?-ss*e.vx-cs*e.vz:0,moveSide:moving?cs*e.vx-ss*e.vz:0,
    sprinting:e.sprint,smokeVX:e.vx,smokeVZ:e.vz,crouch:e.crouch,sliding:e.sliding,
    airborne:e.air,grounded:!e.air,climbing:e.climbing,climbHold:e.climbing,climbMove:false,climbHang:false,
    grappleHand:null,grappleReset:true,abilityHold:false,mouseDX:0,mouseDY:0,adsYOffset:0,
    jumpKick:e.air?clamp(e.vy/7,0,1):0,landKick:0,kick:0,shake:0
  }
}
export function driveRemote(u,e,dt){
  u.yaw=e.yaw
  u.pitch=e.pitch
  u.aiming=e.aiming
  u.action=e.action
  u.speed=e.speed
  u.model.rotation.y=e.yaw
  u.applyLocomotion(dt,{speed:e.speed,crouch:e.crouch,y:e.y,groundY:e.floor,vy:e.vy,
    sliding:e.sliding,climbing:e.climbing,sprint:+e.sprint,pitch:e.pitch,aiming:e.aiming,trigger:e.trigger||e.fireFace,reloadPose:e.reloading})
  if(e.rig){
    u.rifle.position.fromArray(e.rig)
    u.rifle.rotation.set(e.rig[3],e.rig[4],e.rig[5],'YXZ')
  }
  u._updateArmIK()
}
export function blendPose(a,b,ms,f){
  if(!b || ms<=0 || a.alive!==b.alive || ms>220 ||
    Math.hypot(a.x-b.x,a.z-b.z)>1.5+ms*.022 || Math.abs(a.y-b.y)>2+ms*.08)return a
  const p={...a}
  for(const attr of ['x','y','z','vx','vy','vz','speed','floor','pitch','crouch'])
    p[attr]=mix(a[attr],b[attr],f)
  p.yaw=arc(a.yaw,b.yaw,f)
  if(a.weapon===b.weapon){
    p.scope=mix(a.scope,b.scope,f)
    if(a.swap>0)p.swap=mix(a.swap,Math.max(0,b.swap||0),f)
    if(a.reloading===b.reloading)p.reload=mix(a.reload,b.reload,f)
    if(a.loadedWork!=null&&b.loadedWork!=null)p.loadedWork=mix(a.loadedWork,b.loadedWork,f)
    if(a.rig&&b.rig)p.rig=a.rig.map((v,i)=>i>=3?arc(v,b.rig[i],f):mix(v,b.rig[i],f))
    if(a.beam&&b.beam)p.beam=a.beam.map((v,i)=>mix(v,b.beam[i],f))
  }
  return p
}

// Freeze the life ending at fatalT. Later AI updates cannot alter this clip.
// On a render crossing a trigger, display its exact pose once. In between,
// interpolate in match time with the short angular path across ±pi.
export function replayLife(history,{killerId,victimId,fatalT,startRt,totalMs}){
  const frames=history.frames
  const last=frames.findLastIndex(f=>f.t<=fatalT)
  const alive=(f,id)=>f.entities.some(e=>e.id===id&&e.alive)
  if(last<0||!alive(frames[last],killerId)||!alive(frames[last],victimId))return null
  const lead=totalMs-510
  let first=last
  while(first>0 && frames[first].t>fatalT-lead && alive(frames[first-1],victimId) &&
    alive(frames[first-1],killerId) && frames[first].t-frames[first-1].t<230)first--
  const timeline=frames.slice(first,last+1)
  const start=Math.max(timeline[0].t,fatalT-lead)
  const events=history.events.filter(e=>e.t>=start && e.t<=fatalT)
  const warm=history.events.filter(e=>e.t<start && e.type==='ability')
  const rate=clamp((fatalT-start)/lead,.63,1)
  const transition=260
  let i=0,j=0,initial=true
  return {
    killerId,victimId,fatalT,startRt,totalMs,from:start,
    phase(now){
      const ms=now-startRt
      return {playing:ms>=transition,expired:ms>totalMs+500,
        opacity:Math.max(clamp(1-Math.abs(ms-transition)/104,0,1),clamp((ms-totalMs+95)/95,0,1))}
    },
    read(now){
      const wanted=Math.min(fatalT,start+Math.max(0,now-startRt-transition)*rate)
      const due=[]
      let trigger=null
      while(j<events.length && events[j].t<=wanted){
        const event=events[j++]
        if(event.type==='shot' && event.msg.shooter===killerId)trigger=event
        due.push(event)
      }
      const t=trigger && (wanted<fatalT||trigger.t===fatalT)?trigger.t:wanted
      while(i+1<timeline.length && timeline[i+1].t<=t)i++
      const a=timeline[i],b=timeline[i+1],ms=b?b.t-a.t:0
      const entities=a.entities.map((v,index)=>{
        if(v.id===killerId && trigger?.t===t && trigger.msg.pose)return trigger.msg.pose
        if(v.id===victimId && trigger?.t===t && trigger.msg.victim)return trigger.msg.victim
        if(!ms || t===a.t)return v
        const next=b.entities[index]?.id===v.id?b.entities[index]:b.entities.find(e=>e.id===v.id)
        return blendPose(v,next,ms,(t-a.t)/ms)
      })
      const frame={t,entities,due,warm:initial?warm:[],melee:null}
      initial=false
      return frame
    }
  }
}
