// Simulation time is shared by the movement bonus and its cost/cooldown.
// A cast spends armor before health. Neither component can go negative.
export const STIM=Object.freeze({
  id:'stim',name:'加速针',icon:'»',en:'STIM',color:0x76f4dc,
  cost:20,minimum:21,multiplier:1.15,duration:3,cd:16,
  tip:'加速 15%，持续 3 秒。消耗 20 点，先扣护甲再扣生命，合计至少 21 点可用。'
})
export const botPool=mode=>mode==='tdm'?['smoke','updraft','dome','stim']:['smoke','updraft','stim']
export const kitPool=mode=>mode==='tdm'?['stim','smoke','updraft','grapple','dome']:['stim','smoke','updraft','grapple']
export const validAbility=(mode,id)=>kitPool(mode).includes(id)?id:'stim'
export function canAfford(p){
  return p.alive && p.hp>0 && p.hp+(p.shield||0)>=STIM.minimum
}
export function activate(p,freeCd=false){
  if(!canAfford(p) || p.stimLeft>0 || (!freeCd && p.stimCd>0))return false
  const paid=Math.min(p.shield||0,STIM.cost)
  p.shield=(p.shield||0)-paid
  p.hp-=STIM.cost-paid
  p.stimLeft=STIM.duration
  p.stimCd=freeCd?0:STIM.cd
  return true
}
export function resetStim(p){
  p.stimLeft=0;p.stimCd=0;p.stimFactor=1
}
function countdown(t,dt){return t>dt+1e-7?t-dt:0}
export function tickStim(p,dt){
  if(!p.alive)p.stimLeft=0
  const boosted=Math.min(p.stimLeft||0,dt)
  p.stimFactor=boosted>0?1+(STIM.multiplier-1)*boosted/dt:1
  p.stimLeft=countdown(p.stimLeft,dt)
  p.stimCd=countdown(p.stimCd,dt)
}
export function useStim(g,dt){
  const p=g.player
  const held=!!(g.keyHit(...g.settings.keys.ability)||g._touchAbilityHeld||g._padAbilityHeld)
  const press=g._stimTap || (held && !g._stimDown)
  g._stimTap=false
  g._stimDown=held
  if(g.abilityId()!=='stim')p.stimLeft=0
  else if(press && p.alive && p.climbState==='none' && !g.uiOpen() && g.abilityReady() &&
    !g.mpKillcamPlay && !g.grapple.active && activate(p,g.abilityNoCd())){
    g.hud.setVitals(p.shield,p.hp)
    g.audio.ui()
  }
  tickStim(p,dt)
  if(g.mpLocalSim)for(const bot of g.bots)tickStim(bot,dt)
}
export function botStim(bot,distance){
  const intent=bot._plan?.intent
  if(!bot.alive || bot.spawnProtect>0 || bot.stimCd>0 || bot.stimLeft>0)return false
  // Never spend the last few HP just to move faster. Use a burst to break
  // sight when hurt or to strafe into an actual mid-range fight.
  if((bot.shield||0)+bot.hp<48 || bot.speed<1.3 || bot.slideT>0)return false
  if(intent!=='cover' && !(distance>=5 && distance<=24 && (intent==='strafe'||intent==='pressure')))return false
  return activate(bot)
}

export function stimHud(g,el){
  const p=g.player,left=p.stimLeft||0,cd=g.abilityNoCd()?0:g.abilityCdLeft()
  const mode=left>0?'active':!canAfford(p)?'low':cd>0?'waiting':'ready'
  const clock=Math.ceil((left||cd)*10)/10
  const key=g.keyLabel(g.settings.keys.ability?.[0]||'KeyQ')
  const token='stim|'+mode+'|'+clock+'|'+key+'|'+p.alive
  if(g._abilityHudKey===token)return
  g._abilityHudKey=token
  if(!el.querySelector('.stim-icon')){
    el.innerHTML='<div class="ability-icon stim-icon"><svg viewBox="0 0 32 26" fill="none" stroke="currentColor" stroke-width="4"><path d="m5 4 8 9-8 9m11-18 8 9-8 9"/></svg><b></b><u class="ab-key"></u><i></i></div><small class="stim-note"></small>'
  }
  const box=el.firstElementChild
  box.dataset.phase=mode
  box.classList.toggle('ready',mode==='ready')
  box.querySelector('u').textContent=key
  box.querySelector('b').textContent=mode==='low'?'×':mode==='ready'?'':clock.toFixed(1)
  box.querySelector('i').style.transform='scaleX('+(left?left/STIM.duration:cd?Math.max(0,1-cd/STIM.cd):1)+')'
  el.lastElementChild.textContent=!p.alive?'':mode==='active'?'移速 +15%':mode==='low'?'生命与护甲不足 21':''
}
