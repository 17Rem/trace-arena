import {sightFrame} from './sight-frame.js'
import {optics,scopeList,fitScope,scopeAngle,zoomKey,projectorGun} from './scope.mjs'

const paths={
  native:'M-13 -9v16h6 M13 -9v16H7',
  dot:'',
  circle:'M-4 -10A11 11 0 0 0 -4 10 M4 -10A11 11 0 0 1 4 10 M0 9v5',
  post:'M-25 0h13l4 3 M25 0H12l-4 3 M0 10v16 M-4 14l4-5 4 5',
  arc:'M-15 7A17 17 0 0 1 15 -7 M15 7A17 17 0 0 1 8 15 M-7 0h-14 M7 0h14',
  ruler:'M-34 0h25 M34 0H9 M-24 -3v6 M24 -3v6 M0 9v34 M-3 16h6 M-5 24h10 M-3 32h6',
  chevron:'M-32 0h23 M32 0H9 M-6 12l6-6 6 6 M0 15v26 M-4 22h8 M-3 32h6',
  glass:'M-164 0h153 M164 0H11 M0 -164v153 M0 11v153 M-4 26h8 M-4 56h8 M-4 86h8',
  long:'M-180 0h169 M180 0H11 M0 11v169 M0 -170v159 M-5 26h10 M-8 46h16 M-5 66h10 M-8 86h16 M-5 106h10 M-5 126h10'
}
const icon=(mark,size=2.4,small=false)=>{
  const sniper=mark==='glass'||mark==='long'
  const w=small?32:sniper?360:92
  return '<svg width="'+w+'" height="'+w+'" viewBox="'+[-w/2,-w/2,w,w].join(' ')+'" aria-hidden="true">'+
    '<path d="'+paths[mark]+'" fill="none" stroke="'+(sniper&&!small?'#10141a':'currentColor')+
    '" stroke-width="'+(small?2:sniper?1:1.35)+'" '+(sniper&&!small?'stroke-dasharray="5 5"':'')+'/>'+
    '<circle r="'+size+'" fill="currentColor" stroke="#071218" stroke-width="'+(small?'0':'1.1')+'"/></svg>'
}

export function paintScopes(g,weapon,choice,pick){
  const panel=document.getElementById('kit-scopes')
  const options=scopeList(weapon)
  const names=options.map(id=>{
    const spec=optics[id],b=document.createElement('button')
    b.type='button'
    b.dataset.scope=id
    b.setAttribute('aria-label',spec.label)
    b.setAttribute('aria-pressed',id===choice)
    b.title=spec.label
    const zoom=spec.low?spec.low+(spec.high?'–'+spec.high:'')+'×':''
    b.innerHTML=icon(spec.mark,3.1,true)+'<span><strong>'+zoom+'</strong>'+spec.name+'</span>'
    b.onclick=()=>pick(id)
    return b
  })
  panel.replaceChildren(...names)
  const selected=optics[choice]
  const help=selected.high?(g.touchActive?'开镜后点倍率切换':'开镜后按 '+g.keyLabel(zoomKey(g.settings.keys))+' 切换倍率'):
    selected.low?'倍率相对腰射视野计算':'沿用这把枪的默认视野'
  document.getElementById('kit-zoom').textContent=selected.label+'　'+help
}

// The projected reticle shares the crosshair's visibility, colour and user
// overrides. Nothing is re-rasterized, measured or uploaded on a normal frame.
export function bindScopes(g){
  const cross=document.getElementById('crosshair')
  const mark=document.createElement('div'),toggle=document.createElement('button')
  mark.id='fitted-mark'
  toggle.id='scope-switch'
  toggle.type='button'
  toggle.setAttribute('aria-label','切换瞄准镜倍率')
  mark.hidden=toggle.hidden=true
  cross.append(mark)
  cross.parentElement.append(toggle)
  const high=[false,false]
  const frame=sightFrame(g.gun)
  let saved,shape,tint,radius,opacity,shownPower,code='KeyV'
  let change=null
  const active=()=>g.mpLocalSim && !g.watching && !g.mpKillcamPlay && g.player.alive && !g.duelMode
  const idFor=id=>{
    const i=g.activeSlot
    if(!active() || !g.matchKit || g.matchKit.guns[i]!==id || g._quickMelee || g._emptyHeld)return 'native'
    return fitScope(id,g.matchKit.optics?.[i])
  }
  const clear=id=>active()&&!g._quickMelee&&!g._emptyHeld&&g.matchKit?.clear?.[g.activeSlot]&&g.matchKit.guns[g.activeSlot]===id&&projectorGun(id)
  function power(spec){
    if(change && change.slot===g.activeSlot && change.spec===spec){
      const k=change.t
      return change.from+(change.to-change.from)*k*k*(3-2*k)
    }
    return spec.high&&high[g.activeSlot]?spec.high:spec.low
  }
  function switchPower(){
    const spec=optics[idFor(g.settings.weapon)]
    if(!spec.high||!g.aiming||g.state!=='playing'||g.traceModal||g.uiOpen())return false
    const slot=g.activeSlot
    const from=power(spec)
    high[slot]=!high[slot]
    change={slot,spec,from,to:high[slot]?spec.high:spec.low,t:0}
    g.audio.ui()
    return true
  }
  toggle.addEventListener('pointerdown',e=>{
    e.preventDefault();e.stopPropagation()
    switchPower()
  })
  for(const event of ['touchstart','touchend','mousedown','click','contextmenu']){
    toggle.addEventListener(event,e=>{e.preventDefault();e.stopPropagation()},{passive:false})
  }
  window.addEventListener('keydown',e=>{
    if(e.code!==code||e.shiftKey||e.altKey||e.ctrlKey||e.metaKey||e.isComposing)return
    if(!e.repeat&&switchPower()){e.stopImmediatePropagation();e.preventDefault()}
  },true)
  function housing(id,choice=idFor(id)){
    if(g.duelMode)return id==='rk9'?'lever':null
    if(choice!=='native')return choice
    return projectorGun(id)?'native':null
  }
  function hide(){
    frame.hide()
    if(!toggle.hidden)toggle.hidden=true
    if(!mark.hidden)mark.hidden=true
  }
  function update(dt){
    const view=g.gun
    if(saved!==g.matchKit){
      saved=g.matchKit
      high.fill(false)
      change=null
      code=zoomKey(g.settings.keys)
    }
    if(change){
      change.t+=dt/.115
      if(change.t>=1)change=null
    }
    const choice=idFor(view.current),spec=optics[choice]
    const ads=Math.min(1,view.ads)
    const optic=housing(view.current,choice),bare=clear(view.current)
    if(ads<=0||g.state!=='playing'||!optic||g.thirdPerson){hide();return}
    if(!bare)frame.show(optic,ads)
    else frame.hide()
    if(ads<.98&&bare){
      view.pivot.position.y-=.68*ads*ads
      view.pivot.updateWorldMatrix(true,false)
    }
    // Alternate glass replaces the pistol's ring or the long scope tube. Move
    // these out of the projection, without writing to ballistics or aim input.
    if(view.current==='p9'||view.current==='cr7'||view.current==='sr50'){
      view.pivot.position.y-=(view.current==='p9'?.109:.155)*ads*ads*(3-2*ads)
      view.pivot.updateWorldMatrix(true,false)
    }
    if(g.aiming && spec.high){
      if(toggle.hidden){
        code=zoomKey(g.settings.keys)
        const layer=g.touchActive&&g.touch?.root||cross.parentElement
        if(toggle.parentElement!==layer)layer.append(toggle)
        shownPower=null;toggle.hidden=false
      }
      const current=high[g.activeSlot]?spec.high:spec.low
      if(current!==shownPower){
        shownPower=current
        toggle.textContent=current+'×'+(g.touchActive?'　⇄':'　'+g.keyLabel(code))
      }
    }else if(!toggle.hidden)toggle.hidden=true
    const visible=g.aiming&&!g.reloading&&!g.sights?.customAds
    if(visible===mark.hidden)mark.hidden=!visible
    if(!visible)return
    const {dotSize,dotAlpha}=g.settings
    if(shape!==choice||radius!==dotSize||opacity!==dotAlpha||tint!==g.dotHex){
      shape=choice;radius=dotSize;opacity=dotAlpha;tint=g.dotHex
      mark.style.color='#'+g.dotHex.toString(16).padStart(6,'0')
      mark.style.opacity=dotAlpha
      mark.innerHTML=icon(choice==='native'?'dot':spec.mark,Math.max(.65,2.55*dotSize))
    }
  }
  return {
    update,hide,
    hideModel:id=>g.gun.ads>=.98&&clear(id),
    alternate:id=>!!housing(id),
    fov(id){
      const spec=optics[idFor(id)]
      return spec.low?scopeAngle(g.hipVertical(),power(spec)):null
    },
    state(){
      const id=idFor(g.settings.weapon)
      return {id,zoom:power(optics[id])||null,slot:g.activeSlot,key:code,frame:frame.visible?housing(g.gun.current):null}
    }
  }
}
