import {kitPool,validAbility} from './stim.mjs'
import {optics,fitted,fitScope,projectorGun} from './scope.mjs'
import {paintScopes} from './scope-ui.js'
import {singleKit} from './deadeye.mjs'
import {singlePicker} from './deadeye-ui.js'
import {icon} from './icons.js'
import {gunIds as guns,gunSpec,savedPair} from './arsenal.mjs'

const $=id=>document.getElementById(id)
const images=__GUN_PICTURES__
export function thumbnail(id){
  return images[id]?'<img alt="" draggable="false" src="'+images[id]+'">':''
}
const glyphs={stim:'boost',dome:'shield',updraft:'draft',grapple:'hook',smoke:'smoke'}
const text=(id,s)=>{$(id).textContent=s}
const key=mode=>'trace.kit.'+mode
const modeName=mode=>mode==='duel'?'枪法死斗':mode==='tdm'?'团队竞技':'个人竞技'
const currentMode=()=>document.querySelector('#sg-mode .on')?.dataset.v||'ffa'
const pref=mode=>{try{return JSON.parse(localStorage.getItem(key(mode)))}catch{return null}}

// A native dialog isolates keyboard focus and consumes the Escape that closes
// the report. In a local match the simulation clock stops for a detailed view.
export function modal(g,element,name,onBack){
  let started=0
  const show=()=>{
    if(g.traceModal)return
    started=performance.now()
    g.traceModal=name
    if(g.state==='playing'){
      if(document.pointerLockElement)document.exitPointerLock()
      g.keys.clear();g.mouseBtn.clear();g.releaseTouchResidue()
      g.firing=g.aiming=g._aimDown=g._fireDown=g._stimTap=g._jumpPress=false
      g.mouseDX=g.mouseDY=g.touchDX=g.touchDY=0
      g.hud.setLockHint(false)
    }
    element.showModal()
  }
  const hide=()=>{
    if(!element.open)return
    element.close()
    g.traceModal=null
    if(g.state!=='playing')return
    const elapsed=performance.now()-started
    for(const field of ['reloadEnd','abilityCdUntil','cr7CdUntil']){
      if(g[field]>started)g[field]+=elapsed
    }
    // Bot cooldowns use the match clock, which already stops in a modal.
    if(g.feel.nextDue>started)g.feel.nextDue+=elapsed
    for(const cycle of Object.values(g.feel.cycles)){
      if(cycle.until>started)cycle.until+=elapsed
    }
    if(g._kcFadeOutAt>0)g._kcFadeOutAt+=elapsed
    g.mouseDX=g.mouseDY=g.touchDX=g.touchDY=0
    g._last=0
  }
  window.addEventListener('keydown',e=>{
    if(!element.open)return
    e.stopImmediatePropagation()
    if(['Escape','F2'].includes(e.code)){
      e.preventDefault()
      if(!e.repeat)onBack()
    }
  },true)
  element.addEventListener('cancel',e=>{e.preventDefault();onBack()})
  return {show,hide}
}

export function bindArmory(g,weapons,abilities){
  const dialog=$('armory')
  const view=modal(g,dialog,'loadout',back)
  const slots=Array.from(dialog.querySelectorAll('[data-slot]'))
  const stored={}
  const normalize=(mode,kit)=>{
    if(mode==='duel')return singleKit(kit)
    const guns=savedPair(kit?.guns)
    // Earlier saves wrote clear=true to every slot even without any action.
    // Carry forward weapons, scopes and abilities, with the new visible mount
    // unless the player has explicitly chosen reticle-only in this version.
    return {guns,optics:fitted(guns,kit?.optics),sightVersion:2,
      clear:guns.map((_,i)=>kit?.sightVersion===2&&kit.clear?.[i]===true),
      ability:validAbility(mode,kit?.ability??(mode==='tdm'?'dome':'stim'))}
  }
  // New, per-mode saves keep the two loadouts and the range independent.
  const selection=mode=>normalize(mode,stored[mode]??pref(mode))
  let mode,edit,slot,afterDeath
  const paintSingle=singlePicker(g,images,id=>{edit.guns=[id];paintSingle(id)})
  const selected=(el,yes)=>el.setAttribute('aria-pressed',String(yes))
  function paintGuns(){
    const id=edit.guns[slot],w=weapons[id]
    slots.forEach((el,i)=>{
      const gun=edit.guns[i]
      selected(el,i===slot)
      el.querySelector('b').textContent=weapons[gun].name
      el.querySelector('img').src=images[gun]
      el.querySelector('small').textContent=optics[edit.optics[i]].label
    })
    for(const b of $('kit-weapons').children)selected(b,b.dataset.gun===id)
    text('kit-slot-title',slot?'选择副武器':'选择主武器')
    text('kit-spec',edit.optics[slot]==='native'?gunSpec(w):gunSpec(w).replace(/^1× 红点　/,''))
    $('kit-clear-label').hidden=!projectorGun(id)
    $('kit-clear').checked=edit.clear[slot]
    paintScopes(g,id,edit.optics[slot],choice=>{
      edit.optics[slot]=choice;paintGuns();g.audio.ui()
      $('kit-scopes').querySelector('[aria-pressed=true]').focus({preventScroll:true})
    })
  }
  function paintSkill(){
    const a=abilities[edit.ability]
    for(const btn of $('kit-abilities').children)selected(btn,btn.dataset.skill===edit.ability)
    text('kit-tip',a.tip)
    text('kit-bind',g.keyLabel(g.settings.keys.ability?.[0]||'KeyQ')+'　'+(a.hold?'按住瞄准，松开释放':'按下使用')+'　冷却 '+a.cd+' 秒')
  }
  function pickSlot(i){
    slot=i;paintGuns()
  }
  for(const [i,item] of slots.entries())item.onclick=()=>pickSlot(i)
  $('kit-clear').onchange=()=>{edit.clear[slot]=$('kit-clear').checked}
  $('kit-swap').onclick=()=>{edit.guns.reverse();edit.optics.reverse();edit.clear.reverse();paintGuns()}
  for(const id of guns){
    const b=document.createElement('button'),w=weapons[id]
    b.dataset.gun=id;b.title=w.name+' · '+gunSpec(w)
    b.setAttribute('aria-label',w.name+' · '+w.role+' · '+gunSpec(w))
    b.innerHTML='<span><b></b><small></small></span><img alt="">'
    b.lastChild.src=images[id]
    b.querySelector('b').textContent=w.name
    b.querySelector('small').textContent=w.role
    b.onclick=()=>{edit.guns[slot]=id;edit.optics[slot]=fitScope(id,edit.optics[slot]);paintGuns();g.audio.ui()}
    $('kit-weapons').append(b)
  }
  const shuffle=document.createElement('button')
  shuffle.className='kit-random'
  shuffle.innerHTML=icon('shuffle')+'<b>随机配枪</b>'
  shuffle.onclick=()=>{
    const remaining=guns.slice()
    edit.guns=[0,1].map(()=>remaining.splice(Math.floor(Math.random()*remaining.length),1)[0])
    edit.optics=fitted(edit.guns,edit.optics)
    paintGuns();g.audio.ui()
  }
  $('kit-slot-title').parentElement.append(shuffle)
  function open(dead=false){
    if(g.traceModal || (dead?!g.canEquip()||!g.mpLocalSim:g.state!=='menu'))return
    mode=dead?g.mpMode:currentMode()
    edit=dead?normalize(mode,g.matchKit):selection(mode)
    afterDeath=dead
    if(!dead)g.closePopups()
    dialog.classList.toggle('single',mode==='duel')
    text('kit-title',mode==='duel'?'选择武器':dead?'更换配装':'选择配装')
    const goal=+$('sg-bots').value?$('sg-kill').value+' 杀获胜':'自由探索'
    text('kit-context',modeName(mode)+'　/　'+(dead?(g.player.alive?'保护剩余 '+g.player.spawnProtect.toFixed(1)+' 秒':'调整期间暂停复活'):goal))
    text('kit-back',dead?'取消换装':'返回对局设置')
    $('kit-hint').hidden=dead || !!g.touchActive || !+$('sg-bots').value
    $('kit-deploy').querySelector('span').textContent=dead?'确认换装':'开始对局'
    const skills=$('kit-abilities')
    skills.replaceChildren()
    if(!dead)g.mapQueue.prepare(document.querySelector('#sg-map .chip.on')?.dataset.v || 'random')
    if(mode==='duel'){
      slot=0
      paintSingle(edit.guns[0]);view.show()
      dialog.scrollTop=0
      $('single-guns').querySelector('[aria-pressed=true]').focus({preventScroll:true})
      return
    }
    for(const id of kitPool(mode)){
      const btn=document.createElement('button')
      btn.dataset.skill=id
      btn.innerHTML=icon(glyphs[id])+'<b></b>'
      btn.lastChild.textContent=abilities[id].name
      btn.onclick=()=>{edit.ability=id;paintSkill();g.audio.ui()}
      skills.append(btn)
    }
    pickSlot(0);paintSkill();view.show()
    dialog.scrollTop=0
    slots[0].focus({preventScroll:true})
  }
  function back(){
    view.hide()
    if(afterDeath){
      if(!g.touch && !g.testMode)g.lockPointer()
    }else{
      g.mapQueue.cancel()
      $('menu-solo-game').click()
      $('sg-start').focus({preventScroll:true})
    }
  }
  $('kit-back').onclick=back
  $('kit-deploy').onclick=()=>{
    if(!dialog.open || !edit)return
    stored[mode]=normalize(mode,edit)
    try{localStorage.setItem(key(mode),JSON.stringify(stored[mode]))}catch{}
    view.hide()
    if(!afterDeath){g.deployLocal();return}
    if(!g.canEquip()||!g.mpLocalSim)return
    if(g.duelMode)g.deadeye.reset()
    g.matchKit=selection(mode)
    g.slots=[...g.matchKit.guns];g.activeSlot=0
    g.resetAmmo(g.slots)
    const replay=!!g.mpKillcamPlay
    if(replay)g._kcLoadoutChanged=true
    g.setEmptyHands(false)
    g.setWeapon(g.slots[0],true,replay)
    g._abilityHudKey=null
    if(!g.touch&&!g.testMode)g.lockPointer()
    g.audio.ui()
  }
  $('sg-start').onclick=()=>open(false)
  g.armory={open,selection,reset:view.hide,state:()=>dialog.open?
    {mode,slot,afterDeath,...edit}:g.matchKit||undefined}
}
