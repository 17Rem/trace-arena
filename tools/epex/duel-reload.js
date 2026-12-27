import {boostSeconds, reloadWork, loadedRounds, leverPhase} from './deadeye.mjs'

// The same simulation clock drives the magazine, hands, audio and HUD. In
// particular a late animation frame must not delay the next lever cartridge.
export function duelLoader(g,weapons){
  const badge=document.createElement('div')
  badge.id='duel-haste'
  badge.hidden=true
  badge.innerHTML='<b>快速装填</b><span>+50%</span><i></i>'
  document.getElementById('crosshair').parentElement.append(badge)
  let start=0, progress=0, phase=0, queued='',retryUntil=0
  const boost=()=>Math.max(0,(g.player.reloadBoostUntil||0)-g.roundTime)
  function reset(){
    start=progress=phase=retryUntil=0
    queued=''
    badge.hidden=true
    g.player.reloadBoostUntil=0
  }
  function begin(){
    start=g.roundTime
    progress=phase=retryUntil=0
    queued=''
    g.reloadEnd=Infinity
    if(g.shellReload)g.gun.onShellIn=null
  }
  function interrupt(action){
    if(!g.shellReload || g.reloadWeapon!=='rk9'||!g.player.alive)return false
    // Empty chamber: wait for exactly one round while the new input is held.
    if(!g.ammo.rk9.mag){queued=action;return false}
    queued=''
    g.cancelReload()
    if(action==='aim'){
      g._waitAimUp=false
    }else{
      // An early click during the lowering animation may have to wait for
      // hip fire. Never let a reload break the preceding shot's rate limit.
      retryUntil=g.roundTime+.17
    }
    return true
  }
  function step(){
    if(!g.player.alive||g.mpKillcamPlay||g.watching){reset();return}
    const remaining=boost()
    if(badge.hidden===(remaining>0))badge.hidden=!remaining
    if(remaining>0)badge.style.setProperty('--haste',(remaining/boostSeconds).toFixed(3))
    if(!g.reloading){
      if(retryUntil){
        if(g.roundTime>retryUntil||g.settings.weapon!=='rk9'||g.uiOpen())retryUntil=0
        else g.tryShoot(true)
      }
      return
    }
    const w=weapons[g.reloadWeapon]
    if(!w?.duel)return
    const work=reloadWork(g.player,start,g.roundTime)
    if(!g.shellReload){
      progress=Math.min(1,work/w.reloadTime)
      if(progress>=1-1e-8)g.finishReload()
      return
    }
    if((queued==='fire'&&!g.firing)||(queued==='aim'&&!g._aimDown&&g.settings.aimMode!=='toggle'))queued=''
    const shell=g.shellReload
    const count=Math.min(shell.need,loadedRounds(work))
    while(shell.inserted<count&&g.shellReload===shell){
      const before=shell.inserted
      g._onSgShellIn()
      if(shell.inserted===before)break
      if(queued){
        const action=queued
        if(g.shellReload)interrupt(action)
        queued=''
        if(action==='fire')g.tryShoot(true)
        else {g._waitAimUp=false;g.aiming=true}
        return
      }
    }
    phase=leverPhase(work,shell.inserted)
    progress=Math.min(1,(shell.inserted+phase)/shell.need)
  }
  function pose(view){
    if(!g.reloading||g.mpKillcamPlay||g.watching||!g.player.alive)return
    if(g.shellReload){
      view.viewShell=Math.max(.0001,.74*phase)
      view.firstShell=g.shellReload.inserted===0
    }else view.viewReload=Math.max(.0001,progress)
  }
  return {step,reset,begin,interrupt,pose,boost,fired(){retryUntil=0},progress:()=>progress}
}
