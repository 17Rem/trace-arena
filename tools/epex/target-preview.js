// Share the game's drag, zoom and orientation transforms with weapon previews.
export function bindTargetPreview(pv,canvas,syncSize) {
  const panel=canvas.closest('#operator-pop')
  const buttons=panel.querySelectorAll('[data-view]')
  const views={front:Math.PI,side:Math.PI*1.5,back:Math.PI*2}
  function select(key) {
    pv.auto=key==='auto'
    pv.idleT=pv.auto?2:0
    for(const b of buttons)b.setAttribute('aria-pressed',String(b.dataset.view===key))
    if(key in views)pv.bot.model.rotation.y=views[key]
  }
  const duck=panel.querySelector('#target-duck')
  duck.onclick=()=>{
    const down=duck.getAttribute('aria-pressed')!=='true'
    duck.setAttribute('aria-pressed',String(down))
    duck.textContent=down?'起身':'蹲下'
  }
  // Preview the actual stance, including the arm rig, from any view angle.
  pv.stepStance=dt=>{
    const target=Number(duck.getAttribute('aria-pressed')==='true')
    const {bot}=pv
    if(bot.crouch===target)return
    const v=bot.crouch+(target-bot.crouch)*Math.min(1,dt*(target?12:17))
    bot.applyLocomotion(dt,{crouch:Math.abs(v-target)<.006?target:v})
    bot._updateArmIK()
  }
  pv.auto=true
  for(const b of buttons)b.addEventListener('click',()=>select(b.dataset.view))
  canvas.addEventListener('pointermove',()=>{
    if(pv.dragging && !pv.auto && panel.querySelector('[data-view][aria-pressed=true]'))select('free')
  })
  const refresh=()=>{
    for(const el of panel.querySelectorAll('[data-outfit],[data-bot]')){
      el.setAttribute('aria-pressed',String(el.classList.contains('on')))
      if(el.dataset.bot)el.setAttribute('aria-label',el.title)
    }
  }
  refresh()
  panel.addEventListener('click',refresh)
  // Changing a phone's viewport while this panel is open must not turn
  // the head into an ellipse. Only resize on layout changes.
  if(window.ResizeObserver) {
    const resize=new ResizeObserver(()=>{if(canvas.clientWidth && canvas.clientHeight)syncSize()})
    resize.observe(canvas)
  }
}
