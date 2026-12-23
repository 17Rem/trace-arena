import {decode24} from './impact.mjs'

export function primeSteps(kit){
  kit.footfalls=decode24(kit.ctx,__TRACE_STEP_PCM__)
  kit.nextFoot=new WeakMap()
}

// One short, already-enveloped take per foot. The attenuation and panning
// use the actual listener camera, including a pinned spectator's camera.
export function footfall(kit,fast,pos=null,camera=null,weight=1){
  const ctx=kit.ctx
  if(!ctx || !kit.enabled || !kit.footfalls || !(kit.stepVolume>0))return
  const d=pos?pos.distanceTo(camera.position):0
  if(d>=34)return
  const key=pos || kit, foot=kit.nextFoot.get(key)||0
  kit.nextFoot.set(key,1-foot)
  const source=ctx.createBufferSource(),gain=ctx.createGain()
  source.buffer=kit.footfalls
  source.playbackRate.value=(fast?1.09 : .98)+(foot ? .016:-.016)
  gain.gain.value=kit.stepVolume * weight * (pos ? (fast ? .69 : .54) : (fast ? .22 : .17))
  source.connect(gain)
  if(pos && ctx.createPanner){
    const pan=ctx.createPanner()
    pan.panningModel='equalpower'
    pan.distanceModel='linear'
    pan.refDistance=2
    pan.maxDistance=34
    pan.rolloffFactor=1
    kit._setPannerPos(pan,pos)
    gain.connect(pan)
    pan.connect(kit.master)
  }else gain.connect(kit.master)
  source.start(ctx.currentTime,foot*.24,.24)
}

export function botStep(g,b,dt){
  if(!b.alive || Math.abs(b.vy||0)>.05 || b.slideT>0 || b.speed<.35){
    b._stepAcc=0
    return
  }
  const fast=b.speed>6.2,crouch=b.crouch>.5
  if(g.mpLocalSim && b._plan){
    if(!b._plan.stepped)return
  }else{
    const stride=crouch?2.55:fast?2.1:1.72
    b._stepAcc=(b._stepAcc||0)+b.speed*dt
    if(b._stepAcc<stride)return
    b._stepAcc%=stride
  }
  const watched=g.watching?g.bots[g.watchSlot]:null
  if(b===watched){g.audio.step(fast);return}
  const mate=g.mpLocalSim && g.mpMode==='tdm' &&
    g.mpLocalBotTeam(b)===(watched?g.mpLocalBotTeam(watched):0)
  g.audio.enemyStep(b.pos,fast,g.camera,(mate ? .42:1)*(crouch ? .45:1))
}
