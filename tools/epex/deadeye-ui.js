import {duelLoader} from './duel-reload.js'
import {deadeye,singles,matchWeapon,relative,aimGain,trigger,feedCharge,recoverTime} from './deadeye.mjs'

const $=id=>document.getElementById(id)
const key='trace.duel.zoom'
const read=()=>{try{return JSON.parse(localStorage.getItem(key))||{}}catch{return {}}}
const zoomIds=['sr50','rk9']
const labels=['高倍狙','杠杆步枪']

export function aimFields(parent,group,g){
  const box=document.createElement('div')
  box.className='duel-zoom'
  const inputs=zoomIds.map((id,i)=>{
    const name=labels[i]+'开镜相对灵敏度'
    return '<label><span>'+labels[i]+'</span><b><input id="'+group+'-'+id+'" aria-label="'+name+'" data-relative="'+id+
      '" type="number" step=".01" inputmode="decimal" min=".01" max="100">%</b></label>'
  })
  box.innerHTML='<div><strong>开镜相对灵敏度</strong><small>腰射灵敏度为 100%</small></div>'+inputs.join('')
  for(const input of box.querySelectorAll('input')){
    const id=input.dataset.relative
    input.value=g.deadeye.zoom[id].toFixed(2)
    input.onchange=()=>g.deadeye.setZoom(id,input.value)
    input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();input.blur()}}
  }
  parent.append(box)
  return box
}
export function singlePicker(g,images,pick){
  const grid=$('single-guns'),listen=$('single-listen')
  let selected,timer
  function label(text,active=false){
    listen.querySelector('span').textContent=text
    listen.setAttribute('aria-pressed',String(active))
    listen.title=deadeye[selected].name+' · '+text
    listen.setAttribute('aria-label',listen.title)
  }
  function stop(){
    clearTimeout(timer)
    g.audio.stopGroup('duel-demo',.018)
    if(selected)label('试听枪声')
  }
  listen.onclick=()=>{
    if(listen.getAttribute('aria-pressed')==='true')return stop()
    clearTimeout(timer)
    const duration=g.audio.previewGun(selected)
    label(duration?'停止试听':'当前静音',duration>0)
    timer=setTimeout(stop,(duration||1.25)*1000)
  }
  $('armory').addEventListener('close',stop)
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()})
  for(const id of singles){
    const d=deadeye[id],item=document.createElement('button')
    item.dataset.single=id
    item.innerHTML='<img alt=""><span><b>'+d.name+'</b><small>'+d.kind+'　'+d.mag+' 发</small></span><strong>'+d.role+'</strong>'
    item.querySelector('img').src=images['duel-'+id]
    item.onclick=()=>{pick(id);g.audio.ui()}
    grid.append(item)
  }
  aimFields($('single-kit'),'single',g)
  return id=>{
    selected=id
    stop()
    for(const btn of grid.children)btn.setAttribute('aria-pressed',String(btn.dataset.single===id))
    const d=deadeye[id]
    $('single-stats').textContent=d.summary
    $('single-note').textContent=d.note
  }
}

export function bindDeadeye(g,weapons){
  const stored=read(),zoom={}
  const saved={}
  const charge=document.createElement('div')
  charge.id='duel-charge'
  charge.hidden=true
  charge.innerHTML='<div><i></i></div><span></span>'
  $('crosshair').parentElement.append(charge)
  const bar=charge.querySelector('i'),count=charge.querySelector('span')
  let last=-1,level=0,recover=0,fan=false,fanPending=false,held=false
  const loader=duelLoader(g,weapons)
  let lastTouchId
  function touchAim(id){
    if(!g.touch?.root||lastTouchId===id)return
    lastTouchId=id
    for(const button of g.touch.root.querySelectorAll('[data-act="aim"]')){
      button.classList.toggle('duel-no-aim',id==='kx4')
      button.textContent=(id==='p9'?'速射':'瞄准')+(button.dataset.tkey==='aim2'?'2':'')
    }
  }
  function setZoom(id,value){
    zoom[id]=relative(id,value)
    for(const input of document.querySelectorAll('[data-relative="'+id+'"]'))input.value=zoom[id].toFixed(2)
    try{localStorage.setItem(key,JSON.stringify(zoom))}catch{}
  }
  for(const id of zoomIds)zoom[id]=relative(id,stored[id])
  function stopFire(){
    level=recover=0
    fan=fanPending=false
    last=-1
    charge.hidden=true
  }
  function reset(){stopFire();held=false;loader.reset()}
  function mode(on){
    reset()
    if(!!g.duelMode===on)return
    g.duelMode=on
    g.audio.setSingleMode(on)
    if(!on)touchAim(null)
    document.body.classList.toggle('in-deadeye',on)
    for(const id of singles){
      if(on){saved[id]=weapons[id];weapons[id]=matchWeapon(saved[id])}
      else weapons[id]=saved[id]
      g._capacity[id]=weapons[id].mag
    }
    g.gun.duelModels(on,singles)
    g.gun.setReticle({size:g.settings.dotSize,alpha:g.settings.dotAlpha,color:g.dotHex})
    g.hud._lastAmmo=g.hud._displayedGun=g._abilityHudKey=null
    g.feel.cycles=Object.create(null)
  }
  function aim(pressed){
    const id=g.settings.weapon
    if(id==='rk9'&&pressed&&!g._aimDown&&g.reloading)loader.interrupt('aim')
    if(id==='p9'&&pressed&&!held&&!g.reloading&&g.ammo.p9?.mag>0&&!fan){
      fanPending=true
    }
    held=pressed
    return !!(pressed&&deadeye[id]?.fov)
  }
  function sample(w){
    const scoped=g.aiming&&!!w.adsVertical
    if(scoped&&g.gun.ads<.995)return null
    if(!scoped&&w.adsVertical&&g.gun.ads>.08)return null
    return trigger(w,scoped,level,w.id==='p9'&&(fanPending||fan))
  }
  function fired(shot,left){
    loader.fired()
    if(shot.id==='sr50'&&shot.scoped){
      level=0
      recover=recoverTime
    }
    if(shot.fan){fan=left>0;fanPending=false}
  }
  function step(dt){
    const id=g.settings.weapon
    if(g.touchActive)touchAim(id)
    if(!g.player.alive || g.mpKillcamPlay || g.watching || g.reloading){
      stopFire()
      return
    }
    if(id==='p9'&&(fan||fanPending)){
      if(g.ammo.p9?.mag>0)g.tryShoot(false)
      else fan=fanPending=false
    }
    const charging=id==='sr50'&&g.aiming&&g.gun.ads>=.995&&!g.gun.swapping()&&g.ammo.sr50?.mag>0
    level=feedCharge(level,dt,charging,recover)
    recover=Math.max(0,recover-dt)
    if(charge.hidden===charging)charge.hidden=!charging
    const value=Math.floor(level*100)
    if(charging&&last!==value){
      last=value
      bar.style.transform='scaleX('+value/100+')'
      charge.classList.toggle('ready',value===100)
      count.textContent=value+'%'
    }
  }
  return {mode,reset,loader,zoom,setZoom,aim,sample,fired,step,
    defaults:()=>zoomIds.forEach(id=>setZoom(id,deadeye[id].relative)),
    gain:()=>aimGain(g.settings.weapon,zoom[g.settings.weapon],g.gun.ads),
    state:()=>({level,recover,fan,zoom:{...zoom},boost:loader.boost(),loading:g.reloading?loader.progress():null})}
}
