import {targetHit, headY} from './target-shape.mjs'
import {recordRay} from './lens.mjs'
import {headScale} from './arsenal.mjs'
import {duelDamage} from './deadeye.mjs'
import {rangedDamage,rainHit} from './balance.mjs'

// Range lanes extend to 100 metres. Use a finite segment so collision ordering
// stays the same for a shotgun pellet, a beam tick and an ordinary bullet.
export function cast(g,origin,dir,shooter=null,range=256,skip=null,sphere=null) {
  const end=origin.clone().addScaledVector(dir,range)
  const wall=g.segWorld(origin,end,skip)
  const dome=g.abilityWorld?.domeHit(origin,wall?.point || end)
  const block=dome || wall
  if(block)end.copy(block.point)
  const teams=g.mpLocalSim && g.mpMode==='tdm'
  const team=teams && shooter ? g.mpLocalBotTeam(shooter) : 0
  let first=null
  if(shooter && g.player.alive && (!teams || team!==0) &&
    (g.mpLocalSim ? !(g.player.spawnProtect>0) : !g.settings.invincible)) {
    const h=g.mpLocalSim
      ? targetHit(origin,end,g.player)
      : {t:sphere(origin,end,g.player.eyePoint(g._tmpV),.52),isHead:false}
    if(h?.t!=null)first={...h,point:origin.clone().lerp(end,h.t),actor:g.player}
  }
  if(!shooter || g.mpLocalSim)for(const b of g.bots) {
    if(!b.alive || b===shooter || (g.mpLocalSim && b.spawnProtect>0) ||
      (teams && team===g.mpLocalBotTeam(b)))continue
    const h=b.segmentHit(origin,end)
    if(h && (!first || h.t<first.t))first={...h,actor:b}
  }
  return first || {actor:null,point:end,isHead:false,
    normal:dome ? dir.clone().negate() : wall?.normal}
}

export function instantShot(g,origin,dir,visual,skip,shooter,damage,sphere,tier,batch=null,shot=null) {
  if(g._goalMet || g.mpKillcamPlay || (shooter && !shooter.alive))return
  const hit=cast(g,origin,dir,shooter,256,skip,sphere)
  const {actor,point,isHead,normal}=hit
  if(g.mpLocalSim)recordRay(g,shooter,origin,dir,point,batch,shot)
  // Batch the lines. Only these visual streaks persist beyond the trigger.
  if(g.settings.gfx.tracers!==false){
    if(g.watching && shooter===g.bots[g.watchSlot])g.spectator.tracer(point)
    else g.mpTracer(visual||origin,point,shooter?0xffac64:0xffe08a,
      shooter?shooter.fireWeapon:g.settings.weapon,!shooter && !g.thirdPerson)
  }
  if(!shooter && (actor || normal))g.recordCurveHit(point)
  const id=shooter?shooter.fireWeapon:g.settings.weapon
  const metres=actor?origin.distanceTo(point):Infinity
  // Count confirmed hits only. A ray that stops on cover breaks the chain.
  const boosted=id==='vx9' && !g.duelMode && rainHit(shooter||g.player,actor,g.roundTime,metres)
  if(!actor){
    if(normal)g.effects.impact(point,normal)
    return
  }
  if(g.duelMode && (shot || shooter?._duelShot)){
    damage=duelDamage(shot||shooter._duelShot,metres,isHead)
  }else{
    if(isHead && (!shooter || g.mpLocalSim))damage*=headScale(id)
    damage=rangedDamage(id,damage,metres,boosted)
  }
  if(!shooter){
    g.onBotHit(actor,hit,isHead,damage,batch)
    return
  }
  if(actor===g.player) {
    const shield=actor.shield>0
    const color=parseInt(tier(actor.maxShield||100).color.slice(1),16)
    const broke=shield && actor.shield<=damage
    // Record before a lethal hit starts the replay.
    if(g.mpLocalSim)g._localRecImpact(shooter,actor,point,dir,isHead,shield,broke)
    g.onPlayerHit(damage,origin,false,shooter)
    if(shield && !broke)g.effects.shieldHit(point,dir,color)
    else g.effects.bodyHit(point,isHead,dir)
    if(broke)g.effects.shieldBreakBurst(point,color)
  } else {
    const res=actor.damage(damage,isHead,dir)
    g._localRecImpact(shooter,actor,point,dir,isHead,res.hadShield,res.broke)
    if(!g.watching || actor!==g.bots[g.watchSlot])g.effects.bodyHit(point,isHead,dir)
    if(res.killed)g.onBotKilledByBot(actor,shooter)
  }
}

export function crossesSmoke(a,b,clouds) {
  if(!clouds?.length)return false
  const x=b.x-a.x,y=b.y-a.y,z=b.z-a.z,len=x*x+y*y+z*z || 1
  for(const s of clouds){
    if(s.t>=s.dur)continue
    const p=s.points.position
    const dx=p.x-a.x,dy=p.y+1-a.y,dz=p.z-a.z
    const k=Math.max(0,Math.min(1,(dx*x+dy*y+dz*z)/len))
    const r=2.5*(1+Math.min(.75,s.t*.18))
    if((dx-k*x)**2+(dy-k*y)**2+(dz-k*z)**2 < r*r)return true
  }
  return false
}

// Labels are part of the HUD only after the local player's confirmed hit.
// An opaque object or a new dome can still break this short visual contact.
export function updateLabels(g) {
  const eye=g.camera.position, a=g._plateProbe ||= eye.clone()
  for(const b of g.bots){
    const m=b._localMarkers
    if(m && b.alive){
      m.sprite.position.y=headY(b.crouch)+.23
      if(m.glow)m.glow.position.y=b.body.position.y
    }
    b._barVisible=false
    if(!b.alive || !g.player.alive || g.mpKillcamPlay || m?.isMate)continue
    const seen=b.plateT>0 && b.plateOn && !(b.spawnProtect>0) && g.settings.enemyPlate!==false
    a.copy(b.pos);a.y+=1.26-.32*b.crouch
    const fog=crossesSmoke(eye,a,g.abilityWorld?.smokes)
    if(seen){
      const blocked=()=>g.segWorld(eye,a,null,true) || (g.abilityWorld?.domes?.length && g.abilityWorld.domeHit(eye,a))
      if(!blocked())b._barVisible=true
      else {
        a.y=b.pos.y+headY(b.crouch)
        b._barVisible=!blocked()
      }
    }
    if(m){
      if(fog || seen)m.sprite.visible=false
      if(fog){
        if(m.glow)m.glow.visible=false
        if(m.teamRing)m.teamRing.visible=false
      }
    }
  }
}
