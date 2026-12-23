// Rendering, layout and input use landscape pixels. On phones whose
// browser is still portrait, only the body is rotated on screen.
export const view={width:0,height:0,turned:false}

// Rasterize once at startup. Edge can otherwise stall its GPU thread on
// the first full-screen radial gradient in the middle of a fight.
export function prepareDamageEdges(){
  const size=192,half=size/2,outer=Math.SQRT2*half
  for(const [id,stop,rgb,alpha] of [
    ['hurt',.4,'200,24,16',.55],
    ['blueflash',.35,'80,180,255',.55],
    ['redflash',.28,'190,12,10',.5]
  ]){
    const layer=document.getElementById(id)
    if(!layer || layer.childElementCount)continue
    const tile=document.createElement('canvas')
    tile.width=tile.height=size
    tile.setAttribute('aria-hidden','true')
    const ctx=tile.getContext('2d',{willReadFrequently:true})
    if(!ctx)continue
    const ink=ctx.createRadialGradient(half,half,outer*stop,half,half,outer)
    ink.addColorStop(0,'rgba('+rgb+',0)')
    ink.addColorStop(1,'rgba('+rgb+','+alpha+')')
    ctx.fillStyle=ink
    ctx.fillRect(0,0,size,size)
    tile.style.cssText='display:block;width:100%;height:100%;pointer-events:none'
    layer.style.background='none'
    layer.append(tile)
  }
}

export function dimensions(w,h,mobile){
  return mobile && h>w
    ? {width:h,height:w,turned:true}
    : {width:w,height:h,turned:false}
}

export const gameX=e=>view.turned?e.clientY:e.clientX
export const gameY=e=>view.turned?view.height-e.clientX:e.clientY
export function gameRect(r){
  if(!view.turned)return r
  return {left:r.top,right:r.bottom,top:view.height-r.right,bottom:view.height-r.left,
    width:r.height,height:r.width}
}

// Switch the stylesheet only on orientation changes. A transform alone
// would leave viewport units and phone breakpoints in portrait mode.
export function turnStyles(css){
  const axes={width:'height',height:'width',portrait:'landscape',landscape:'portrait',
    vw:'dvh',vh:'dvw',dvw:'dvh',dvh:'dvw',top:'right',right:'bottom',bottom:'left',left:'top'}
  return css.replace(/@media\b[^{]+/gi,q=>q.replace(/\b(width|height|portrait|landscape)\b/g,k=>axes[k]))
    .replace(/(\d)(d?v[wh])\b/g,(_,n,u)=>n+axes[u])
    .replace(/safe-area-inset-(top|right|bottom|left)/g,(_,side)=>'safe-area-inset-'+axes[side])
}

// A browser can cancel the native thumb and scroll gesture along its physical
// portrait axis. Only while the page is turned, decide the gesture in game
// coordinates. A swipe across a range must not change a setting by accident.
function bindTurnedGestures(){
  let drag=null
  const stop=()=>{drag=null}
  const rangeValue=(bar,x)=>{
    const rect=gameRect(bar.getBoundingClientRect())
    const inset=Math.min(rect.width/4,parseFloat(getComputedStyle(bar).fontSize)/2)
    const fraction=Math.min(1,Math.max(0,(x-rect.left-inset)/Math.max(1,rect.width-2*inset)))
    const lo=Number(bar.min),hi=Number(bar.max||100),previous=bar.value
    bar.value=String(lo+fraction*(hi-lo))
    if(bar.value!==previous)bar.dispatchEvent(new Event('input',{bubbles:true}))
  }
  const start=e=>{
    drag=null
    if(e.touches.length!==1||e.target.closest('#range-canvas,[data-tkey]'))return
    const bar=e.target.closest('input[type=range]:enabled')
    let sy,sx
    for(let el=e.target;el&&el!==document.body;el=el.parentElement){
      if(!sy&&el.scrollHeight>el.clientHeight+1&&/auto|scroll/.test(getComputedStyle(el).overflowY))sy=el
      if(!sx&&el.scrollWidth>el.clientWidth+1&&/auto|scroll/.test(getComputedStyle(el).overflowX))sx=el
    }
    if(!bar&&!sy&&!sx)return
    const t=e.touches[0]
    drag={id:t.identifier,x:gameX(t),y:gameY(t),top:sy?.scrollTop,left:sx?.scrollLeft,
      sy,sx,bar,initial:bar?.value}
    if(bar)e.preventDefault()
  }
  const move=e=>{
    if(!drag)return
    const t=e.touches[0]
    if(!t||t.identifier!==drag.id)return
    const x=gameX(t),dx=x-drag.x,dy=gameY(t)-drag.y
    if(!drag.axis){
      if(Math.max(Math.abs(dx),Math.abs(dy))<5)return
      drag.axis=Math.abs(dx)>=Math.abs(dy)?'x':'y'
    }
    if(e.cancelable)e.preventDefault()
    if(drag.axis==='x'&&drag.bar)rangeValue(drag.bar,x)
    else if(drag.axis==='x'&&drag.sx)drag.sx.scrollLeft=drag.left-dx
    else if(drag.axis==='y'&&drag.sy)drag.sy.scrollTop=drag.top-dy
  }
  const end=e=>{
    if(!drag)return
    const {bar,initial,axis,x}=drag
    stop()
    if(bar){
      if(!axis&&e.type==='touchend')rangeValue(bar,x)
      if(bar.value!==initial)bar.dispatchEvent(new Event('change',{bubbles:true}))
    }else if(axis&&e.cancelable)e.preventDefault()
  }
  const handlers={touchstart:start,touchmove:move,touchend:end,touchcancel:end}
  return on=>{
    stop()
    for(const [name,handler] of Object.entries(handlers)){
      if(on)document.addEventListener(name,handler,{capture:true,passive:false})
      else document.removeEventListener(name,handler,true)
    }
  }
}

export function bindScreen(mobile){
  const root=document.documentElement,style=document.getElementById('trace-style')
  const original=mobile?style.textContent:''
  const gestures=bindTurnedGestures()
  let rotated
  function sync(){
    const before=view.turned
    Object.assign(view,dimensions(innerWidth,innerHeight,mobile))
    if(view.turned){
      root.style.setProperty('--trace-width',view.width+'px')
      root.style.setProperty('--trace-height',view.height+'px')
    }
    if(before===view.turned)return
    gestures(view.turned)
    root.classList.toggle('trace-turned',view.turned)
    style.textContent=view.turned?(rotated??=turnStyles(original)):original
    // Replacing the rotated stylesheet resets the scroll box on Chromium.
    // Restore the selected row within its own panel, leaving the page fixed.
    const list=document.getElementById('catalog-weapon-list')
    if(list?.clientHeight)requestAnimationFrame(()=>{
      const active=list.querySelector('.catalog-item.on')
      if(!active||!list.clientHeight)return
      list.scrollTop=active.offsetTop+(active.offsetHeight-list.clientHeight)/2
    })
    const g=window.__rangeGame
    if(g?.touch){
      g.releaseTouchResidue()
      g.touchDX=g.touchDY=0
      g.recenterGyro()
    }
  }
  sync()
  window.addEventListener('resize',sync,true)
  root.classList.add('trace-ready')
  if(mobile && !window.__EPEX_NOLOCK__){
    // The fullscreen button and normal start gesture retry on browsers
    // that don't allow locking until a user gesture.
    try{screen.orientation?.lock?.('landscape')?.catch(()=>{})}catch{}
  }
}
