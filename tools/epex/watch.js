import {actorPose,attachView,gunState} from './lens.mjs'
import {crossesSmoke} from './instant.mjs'
import {icon} from './icons.js'

const $=key=>document.getElementById(key)
const label=(el,name)=>{if(el.textContent!==name)el.textContent=name}
const pad=x=>String(x).padStart(2,'0')
const clock=s=>pad(Math.floor(s/60))+':'+pad(Math.floor(s%60))

// Watch mode shares the arena form, not the human's loadout or bot count.
function bindEntry(g){
  const panel=$('solo-pop'),heading=panel.querySelector('h3'),hint=panel.querySelector('.cr-hint')
  const go=$('sg-start'),range=$('sg-bots'),deploy=go.onclick
  const title=heading.innerHTML,cta=go.innerHTML,rule=hint.textContent
  let count=range.value,watchCount='10',configured=false
  function preset(enable){
    if(configured===enable)return
    if(configured)watchCount=range.value
    else count=range.value
    range.min=enable?'2':'0'
    range.value=enable?watchCount:count
    range.dispatchEvent(new Event('input',{bubbles:true}))
    heading.innerHTML=enable?'机器人观战 <small>FIRST PERSON</small>':title
    hint.textContent=enable?'按 1–9 或 0 切换第一视角，阵亡后继续跟随同一人。':rule
    go.innerHTML=enable?'开始观战<small>WATCH</small>':cta
    go.onclick=enable?start:deploy
    panel.classList.toggle('watch-config',enable)
    configured=enable
  }
  function start(){
    if(g.state!=='menu')return
    preset(true)
    g.deployLocal(true)
    preset(false)
  }
  $('menu-watch').onclick=()=>{
    if(g.state!=='menu')return
    g.closePopups()
    preset(true)
    panel.classList.remove('hidden')
    g.audio.ui()
  }
  $('menu-solo-game').addEventListener('click',()=>preset(false),true)
  new MutationObserver(()=>{if(panel.classList.contains('hidden'))preset(false)})
    .observe(panel,{attributes:true,attributeFilter:['class']})
  return start
}
export function bindSpectator(g,weapons){
  const start=bindEntry(g)
  const root=document.createElement('section')
  root.id='spectator'
  root.hidden=true
  root.setAttribute('aria-label','第一视角观战')
  root.innerHTML='<div class="watch-top">'+
    '<button type="button" id="watch-menu" aria-label="对局菜单">'+icon('settings')+'</button>'+
    '<b class="watch-tag">'+icon('eye')+'观战</b><span id="watch-map"></span><time id="watch-time"></time></div>'+
    '<button type="button" id="watch-score" aria-label="查看计分板"></button>'+
    '<div class="watch-foot">'+
    '<div class="watch-person"><div><b id="watch-name"></b><span id="watch-kd"></span></div>'+
    '<div class="watch-meters"><i><b></b></i><i><b></b></i></div><span id="watch-life"></span></div>'+
    '<div class="watch-pick"><div id="watch-status"></div><div id="watch-keys" role="group" aria-label="锁定机器人"></div></div>'+
    '<div class="watch-weapon"><b id="watch-gun"></b><div><b id="watch-mag"></b><span id="watch-clip"></span></div><span id="watch-action"></span></div></div>'
  $('range-hud').append(root)
  const roster=$('watch-keys'),meters=root.querySelectorAll('.watch-meters b')
  const view={kcReloading:false}
  const tracers=[]
  let ray=null,rayEnd=null,nextHud=0
  let getHeight,pressed=false,last=0,needsInstant=true,wasAlive=false,wasScored=false
  const current=()=>g.bots[g.watchSlot]
  const active=()=>g.watching && g.state==='playing' && !g.menuOpen && !g.uiOpen()
  function select(i){
    if(!g.watching || !g.bots[i] || i===g.watchSlot)return
    if(current())current().group.visible=true
    g.watchSlot=i
    g.sniperTrails.clear()
    nextHud=0
    tracers.length=0
    ray=rayEnd=null
    root.dataset.team=g.mpMode==='tdm'?current().mpLocalTeam:'solo'
    wasAlive=false
    pressed=false
    needsInstant=true
    g.hud.el.hitmark.classList.remove('show','head','kill')
    g.gun.clearMuzzleSmoke()
    update(0)
  }
  function enter(eyeHeight){
    getHeight=eyeHeight
    g.watchSlot=-1
    roster.replaceChildren()
    for(const b of g.bots){
      const el=document.createElement('button')
      el.type='button'
      el.dataset.index=b.index
      el.dataset.team=g.mpMode==='tdm'?b.mpLocalTeam:'solo'
      el.title='锁定 '+b.label
      el.setAttribute('aria-label',el.title)
      el.textContent=(b.index+1)%10
      el.onclick=()=>{if(active())select(b.index)}
      roster.append(el)
    }
    root.hidden=false
    document.documentElement.classList.add('watching')
    g.setEmptyHands(false)
    g.hud.setLockHint(false)
    g.hud.setSpawnShield(0)
    if(g.localBody)g.localBody.group.visible=false
    label($('watch-map'),$('mode-hud').textContent)
    g.player.alive=false
    g.player.spawnProtect=0
    last=-1
    select(0)
  }
  function hide(){
    root.hidden=true
    document.documentElement.classList.remove('watching','watch-down')
  }
  function leave(){
    if(!g.watching)return
    hide()
    g.watching=false
    g.watchSlot=-1
    view.kcReloading=false
    g.gun.onShellIn=null
    if(g.gun.shellMode||g.gun.shellT>0)g.gun.endShellReload()
    g.gun.ads=g.gun.reloadT=g.gun.kick=g.gun.flashT=0
    g.gun.clearMuzzleSmoke()
    $('local-review').classList.remove('hidden')
  }
  function hud(b,w){
    const team=g.mpMode==='tdm'
    const sec=Math.floor(g.roundTime)
    if(sec!==last){label($('watch-time'),clock(sec));last=sec}
    const status=b.alive?'第一视角  ·  数字切换':Math.max(0,3-b.deadT).toFixed(1)+' 秒后复活  ·  继续跟随'
    label($('watch-status'),status)
    for(let i=0;i<roster.children.length;i++){
      const el=roster.children[i]
      const unit=g.bots[i]
      const on=i===g.watchSlot?'true':'false'
      if(el.getAttribute('aria-pressed')!==on)el.setAttribute('aria-pressed',on)
      el.classList.toggle('out',!unit.alive)
    }
    const leader=g.bots.reduce((best,u)=>u.kills>best.kills?u:best)
    if(team)g.mpTeamScores=g.mpLocalTeamScores()
    const summary=team?'蓝 '+g.mpTeamScores[0]+'  /  '+g.mpTeamScores[1]+' 红':leader.label+'  '+leader.kills
    label($('watch-score'),summary+'   ·   目标 '+g.goal)
    label($('watch-name'),b.label)
    label($('watch-kd'),b.kills+' 击杀  /  '+b.deaths+' 阵亡')
    const shield=Math.ceil(Math.max(0,b.shield)),hp=Math.ceil(Math.max(0,b.hp))
    label($('watch-life'),'护甲 '+shield+'　生命 '+hp)
    meters[0].style.transform='scaleX('+shield/(b.maxShield||100)+')'
    meters[1].style.transform='scaleX('+hp/(b.maxHp||100)+')'
    label($('watch-gun'),w.name)
    label($('watch-mag'),String(Math.max(0,b.fdMag)))
    label($('watch-clip'),' / '+w.mag)
    const text=!b.alive?'等待部署':b.spawnProtect>0?'复活保护':b._switchT>0?'切枪':b.crBeaming?'充能':
      b.fdReloadT>0?'换弹 '+b.fdReloadT.toFixed(1)+' s':b.aiming?'开镜':b.slideT>0?'滑铲':b.action==='sprint'?'奔跑':'腰射'
    label($('watch-action'),text)
  }
  function update(dt){
    const b=current()
    if(!b)return
    const e=actorPose(g,b),w=weapons[b.fireWeapon]
    attachView(g.camera,e,getHeight)
    // No participant exists at the camera. This position is used only by
    // audio falloff and world detail culling, with player.alive kept false.
    g.player.pos.copy(b.pos)
    b.group.visible=false
    for(const unit of g.bots){
      const m=unit._localMarkers
      if(!m)continue
      if(m.glow)m.glow.visible=false
      if(m.sprite)m.sprite.visible=unit!==b && unit.alive && !crossesSmoke(g.camera.position,unit.pos,g.abilityWorld?.smokes)
      if(m.teamRing)m.teamRing.visible=unit!==b&&unit.alive
    }
    if(wasAlive!==b.alive||needsInstant && dt===0){
      nextHud=0
      document.documentElement.classList.toggle('watch-down',!b.alive)
      needsInstant=true
      wasAlive=b.alive
    }
    if(b.alive){
      g._kcSyncViewModel(b.fireWeapon,e.reloading,needsInstant||g.gun.current!==b.fireWeapon)
      if(needsInstant){
        g.gun.flashT=g.gun.kick=g.gun.sprintBlend=g.gun.moveTiltSide=g.gun.moveTiltFwd=0
        if(g.gun._mz)g.gun._mz.x=g.gun._mz.v=0
        needsInstant=false
      }
      if(pressed)g.gun.fire(g.camera)
      g.gun.update(dt,gunState(e,g.camera,w))
    }
    const hip=g.hipVertical(),fov=b.alive?hip+(g.adsFovOf(w)-hip)*e.scope:hip
    if(g.camera.fov!==fov){g.camera.fov=fov;g.camera.updateProjectionMatrix()}
    // Reproject after applying this frame's pose and FOV. Collision was
    // already resolved along the bot's actual view ray in the simulation.
    if(b.alive && (tracers.length || ray)){
      const origin=g._kcKillerMuzzle()
      for(const point of tracers)g.mpTracer(origin,point,0xffe08a,b.fireWeapon,true)
      if(ray && b.crBeaming)g.plotCrBeam(ray,origin,rayEnd,dt)
    }
    tracers.length=0
    ray=rayEnd=null
    g.hud.setSpread(0,fov,g._viewHeight,e.aiming)
    g.hud.updateHit(dt)
    g.hud.setLockHint(false)
    const scored=!$('mp-scoreboard').classList.contains('hidden')
    if(scored && (!wasScored||Math.floor(g.roundTime*4)!==Math.floor((g.roundTime-dt)*4)))g.mpShowScoreboard()
    wasScored=scored
    if(pressed || g.roundTime>=nextHud){
      hud(b,w)
      nextHud=g.roundTime+.08
    }
    pressed=false
  }
  function hit(bot,target,head,shield,broke){
    if(bot!==current() || !bot.alive)return
    if(g.settings.hitmarker)g.hud.hit(head,!target.alive)
    if(broke)g.audio.shieldBreak(true)
    else g.audio.hit(head,shield,false,.85)
  }
  function shot(bot){if(bot===current())pressed=true}
  function tracer(point){tracers.push(point)}
  function beam(entry,end){ray=entry;rayEnd=end}
  function state(){
    if(!g.watching||!current())return null
    const b=current()
    return {index:g.watchSlot,key:(g.watchSlot+1)%10,firstPerson:true,locked:b.label,
      alive:b.alive,respawnIn:b.alive?0:Math.max(0,3-b.deadT),gun:b.fireWeapon,mag:b.fdMag,ads:b.scope,
      yaw:b.yaw,pitch:b.pitch,hp:b.hp,armor:b.shield,kills:b.kills,deaths:b.deaths}
  }
  $('watch-menu').onclick=()=>g.openInGameMenu()
  $('watch-score').onclick=()=>{
    if($('mp-scoreboard').classList.contains('hidden'))g.mpShowScoreboard()
    else $('mp-scoreboard').classList.add('hidden')
  }
  window.addEventListener('keydown',event=>{
    if(!g.watching||event.ctrlKey||event.altKey||event.metaKey||event.isComposing||!active())return
    if(event.target?.closest?.('input,textarea,select,[contenteditable]'))return
    const digit=event.code.match(/^(?:Digit|Numpad)(\d)$/)?.[1]
    if(digit!=null){
      event.preventDefault()
      event.stopImmediatePropagation()
      if(!event.repeat)select((Number(digit)+9)%10)
    }
  },true)
  g.spectator={view,enter,update,select,shot,hit,tracer,beam,start,hide,leave,state}
}
