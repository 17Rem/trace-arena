// A display missed by one callback is not a reason to reallocate the canvas.
// React to a run of slow frames, then allow several steady seconds to recover.
const steps=[1,.90,.78,.66,.54,.44]
export class AdaptiveResolution {
  constructor(){this.reset()}
  get scale(){return steps[this.level]}
  reset(){
    this.level=0
    this.cooldown=0
    this.resetWindow()
  }
  resetWindow(){
    this.good=this.bad=0
    this.clearSamples()
  }
  clearSamples(){
    this.elapsed=this.frames=this.late=this.severe=this.cpuBusy=0
  }
  observe(frameMs,budgetMs,logicMs=0,maxLevel=steps.length-1) {
    if(!(frameMs>0)||frameMs>700||!(budgetMs>0)){
      this.resetWindow()
      return false
    }
    const ms=Math.min(frameMs,100)
    this.elapsed+=ms
    this.frames++
    this.cooldown=Math.max(0,this.cooldown-ms)
    if(frameMs>budgetMs*1.34)this.late++
    if(frameMs>budgetMs*1.80)this.severe++
    if(logicMs>frameMs*.68)this.cpuBusy++
    const urgent=this.frames>=6&&this.severe/this.frames>.70
    if(this.elapsed<(urgent?350:620))return false
    const late=this.late/this.frames, mean=this.elapsed/this.frames
    const busy=this.cpuBusy>this.frames*.55
    const slow=late>.23&&mean>budgetMs*1.17
    const stable=late<.07&&mean<budgetMs*1.055
    this.bad=slow?this.bad+1:0
    this.good=stable?this.good+this.elapsed:0
    this.clearSamples()
    if(urgent||this.bad>=2) {
      const limit=busy?1:Math.min(steps.length-1,maxLevel)
      if(this.level<limit){
        this.level=Math.min(limit,this.level+(urgent?2:1))
        // Back off longer if a previous attempt to increase quality failed.
        this.cooldown=this.cooldown>0?12000:4400
        this.resetWindow()
        return true
      }
    }
    if(!this.cooldown&&this.good>=3950&&this.level>0) {
      this.level--
      this.cooldown=4500
      this.resetWindow()
      return true
    }
    return false
  }
}

// Use the actual WebGL renderer. Browser branding alone says nothing about
// which adapter the browser selected. Never save or transmit this string.
export function softwareGL(gl){
  try{
    const ext=gl?.getExtension('WEBGL_debug_renderer_info')
    const label=ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl?.getParameter(gl.RENDERER)
    return /SwiftShader|llvmpipe|softpipe|software rasterizer|microsoft basic render|\bWARP\b/i.test(label||'')
  }catch{return false}
}

export function renderRatio(g,mobile,dpr) {
  const gfx=g.settings.gfx
  const area=Math.max(1,g._viewWidth*g._viewHeight)
  const limit=mobile?Math.min(1.6,Math.max(1,Math.sqrt(1250000/area))):2
  const manual=Math.min(1,Math.max(.5,+gfx.res||1))
  const requested=Math.min(dpr||1,limit)*manual
  if(!g._adaptiveResolutionEnabled)return requested
  const scale=g._adaptiveResolution.scale
  if(g.softwareRenderer) {
    const base=Math.min(requested,Math.sqrt(390000/area))
    return Math.min(base,Math.max(Math.sqrt(230400/area),base*scale))
  }
  const floor=mobile?1:Math.max(.40,Math.min(.65,Math.sqrt(465000/area)))
  return Math.min(requested,Math.max(floor,requested*scale))
}

export function runtimeGraphics(g){
  const gfx=g.settings.gfx
  if(!g.softwareRenderer||!gfx.adaptiveResolution)return gfx
  return {...gfx,skyClouds:false,mapLights:false,surfaceDetail:false,contactShadows:false,
    adsBlur:false,muzzleLight:false,heatSmoke:false,lightGrenadeSmoke:true}
}

// MSAA is fixed at context creation. Check the adapter only when the automatic
// mode could need to turn MSAA off. Release the 1px probe immediately.
export function requestMSAA(gfx){
  if(!gfx.antialias)return false
  if(!gfx.adaptiveResolution)return true
  let gl
  try{
    const c=document.createElement('canvas')
    c.width=c.height=1
    gl=c.getContext('webgl2',{powerPreference:'high-performance'})
    return !softwareGL(gl)
  }catch{return true}
  finally{gl?.getExtension('WEBGL_lose_context')?.loseContext()}
}

export function graphicsNotice(g){
  if(!g.softwareRenderer)return
  const auto=g.settings.gfx.adaptiveResolution
  const hint=document.getElementById('o-adaptive-res')?.closest('label')?.nextElementSibling
  if(hint){
    hint.textContent=auto?'检测到软件渲染，已暂时降低分辨率、光照和开镜虚化。可在浏览器中开启图形加速后重启浏览器。'
      :'当前为软件渲染。开启动态分辨率可减轻负担，也可在浏览器里开启图形加速后重启浏览器。'
  }
  if(auto&&g.settings.gfx.antialias&&!g._antialiasActive){
    const note=document.getElementById('v-antialias')
    if(note)note.textContent='软件渲染时自动暂停抗锯齿，保留原设置。'
  }
}
