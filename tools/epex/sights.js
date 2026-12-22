import {defaults,loadSights,sanitize,shapes,palette,sightFor,traits,limits,safeColor} from './reticle.mjs'
import {icon} from './icons.js'

const $=id=>document.getElementById(id)
const labels={size:'准星大小',weight:'线条粗细',gap:'中心间距',point:'中心点大小',opacity:'不透明度'}
const button=(attr,label)=>'<button type="button" '+attr+'>'+label+'</button>'
const row=(key,label)=>'<div class="sight-value" data-field="'+key+'">'+
  '<label for="sight-'+key+'">'+label+'</label>'+
  '<input type="range" id="sight-'+key+'" step="1">'+
  '<input type="number" id="sight-n-'+key+'" step="1" inputmode="numeric" aria-label="'+label+'数值">'+
  '<span>'+(key==='opacity'?'%':'px')+'</span></div>'
const toggle=(key,label)=>'<label class="tgl"><input id="sight-'+key+'" type="checkbox"><span>'+label+'</span></label>'
const picker=id=>'<label title="自定义颜色" class="sight-picker">'+icon('brush')+
  '<input type="color" id="'+id+'-color" aria-label="自定义颜色"></label>'+
  '<input class="sight-hex" id="'+id+'-hex" maxlength="7" aria-label="十六进制颜色" spellcheck="false" autocomplete="off">'
const symbol='<span class="sight-mark" aria-hidden="true"><b></b><b></b><b></b><b></b><em></em><u></u></span>'

// Share the mark between the game and both previews. CSS takes the current
// spread directly from HUD.setSpread, without a second update on each frame.
export function paintMark(el,profile){
  el.hidden=!profile
  if(!profile)return
  const {arms,center,ring,dot}=traits(profile)
  const {size,weight,gap,point,color,opacity,outline,dynamic}=profile
  el.dataset.shape=profile.shape
  el.classList.toggle('has-arms',arms)
  el.classList.toggle('has-point',center||dot)
  el.classList.toggle('has-ring',ring)
  el.classList.toggle('spread',dynamic&&!dot)
  el.classList.toggle('rim',outline)
  for(const [k,v] of Object.entries({size,weight,gap,point})){
    el.style.setProperty('--r-'+k,v+'px')
  }
  el.style.setProperty('--r-center',center?profile.center:color)
  el.style.color=color
  el.style.opacity=String(opacity/100)
}
function buildEditor(drawer){
  const optics=$('o-dotsize').closest('.set-group')
  optics.dataset.tab='reticle'
  optics.id='sight-optics'
  optics.querySelector('h4').textContent='瞄点与刻线'
  optics.querySelector('.set-lab span').textContent='开镜准星颜色'
  $('o-dotsize').closest('.set-item').querySelector('.set-lab span').textContent='瞄点大小'
  $('o-dotalpha').closest('.set-item').querySelector('.set-lab span').textContent='准星不透明度'
  const colors=$('dot-row')
  colors.setAttribute('role','group')
  colors.setAttribute('aria-label','开镜准星颜色')
  for(const [hex,name] of palette){
    if(!['绿','青','粉','紫'].includes(name))continue
    colors.insertAdjacentHTML('beforeend',button('class="swatch" data-dot="'+hex+'" title="'+name+'"','<i style="--sw:'+hex+'"></i>'))
  }
  for(const b of colors.children)b.setAttribute('aria-label',b.title)
  colors.insertAdjacentHTML('beforeend',picker('optic'))
  optics.insertAdjacentHTML('beforeend','<p class="tip">颜色和不透明度适用于所有枪械。狙击镜十字线的长度随镜筒大小变化。</p>')
  const area=document.createElement('div')
  area.className='set-group sight-editor'
  area.dataset.tab='reticle'
  area.innerHTML='<div class="sight-head"><div class="sight-choice" role="group" aria-label="编辑准星">'+
    button('data-sight="hip"','腰射')+button('data-sight="ads"','开镜')+'</div>'+
    button('id="sight-restore"',icon('restart')+'重置当前')+'</div>'+
    '<div class="sight-choice" id="sight-link" role="group" aria-label="开镜准星">'+
    button('data-optic="native"','原装瞄具')+button('data-optic="match"','同腰射')+button('data-optic="own"','独立设置')+'</div>'+
    '<div id="sight-match"><p>开镜跟随腰射准星，修改腰射设置会同步生效。</p>'+button('id="sight-back"','编辑腰射准星 '+icon('arrow'))+'</div>'+
    '<div id="sight-custom"><div class="sight-shapes" role="group" aria-label="准星样式">'+
    Object.entries(shapes).map(([key,name])=>button('data-shape="'+key+'"','<span>'+symbol+'</span>'+name)).join('')+
    '</div><div class="sight-colors" role="group" aria-label="准星颜色">'+
    palette.map(([hex,name])=>button('data-ink="'+hex+'" title="'+name+'" aria-label="'+name+'" style="--ink-color:'+hex+'"','<span></span>')).join('')+
    picker('sight')+'</div>'+
    Object.entries(labels).map(([k,v])=>row(k,v)).join('')+
    '<label id="sight-center-label">中心点颜色<input type="color" aria-label="中心点颜色" id="sight-center"></label>'+
    toggle('outline','深色描边')+toggle('dynamic','跟随射击散布')+'</div>'
  optics.before(area)
  const aside=document.createElement('aside')
  aside.className='sight-inspector'
  aside.innerHTML='<div class="sight-heading"><h4>实时预览</h4>'+button('id="sight-zoom" aria-label="放大准星预览" aria-pressed="false"','1×')+'</div>'+
    '<div id="sight-stage">'+symbol+'</div>'+
    '<div class="sight-scenes">'+button('id="sight-prev" aria-label="上一张地图"',icon('arrow'))+
    '<span id="sight-scene"></span>'+button('id="sight-next" aria-label="下一张地图"',icon('arrow'))+'</div>'+
    '<div id="sight-summary"></div><p id="sight-note"></p>'
  drawer.append(aside)
  for(const b of area.querySelectorAll('[data-shape]')){
    paintMark(b.querySelector('.sight-mark'),{...defaults().hip,shape:b.dataset.shape,
      size:20,point:b.dataset.shape==='dot'?7:4,center:'#f4fbfb',outline:false,dynamic:false})
  }
  return area
}

export function bindSights(g){
  const drawer=$('settings'),area=buildEditor(drawer)
  const hud=$('crosshair')
  hud.insertAdjacentHTML('afterbegin',symbol+symbol)
  const [hip,ads]=hud.querySelectorAll('.sight-mark')
  hip.classList.add('sight-hip')
  ads.classList.add('sight-ads')
  const stage=$('sight-stage'),example=stage.firstElementChild
  const quick=$('sight-quick').querySelector('.sight-mark')
  const scenes=Array.from($('sg-map').querySelectorAll('[data-v]')).filter(el=>el.querySelector('img'))
  const tint=()=>'#'+g.dotHex.toString(16).padStart(6,'0')
  const prefs=g.settings.sights=loadSights(g.settings.sights,tint())
  let editing='hip',index=Math.max(0,scenes.findIndex(e=>e.dataset.v==='quay'))
  const scene=delta=>{
    index=(index+delta+scenes.length)%scenes.length
    const map=scenes[index]
    stage.style.backgroundImage='url("'+map.querySelector('img').src+'")'
    $('sight-scene').textContent=map.querySelector('b').textContent
  }
  scene(0)
  $('sight-prev').onclick=()=>scene(-1)
  $('sight-next').onclick=()=>scene(1)
  const zoom=$('sight-zoom')
  let magnified=false,diameter=0,room=0
  function fit(){
    const scale=magnified&&diameter?Math.max(1,Math.min(3,Math.floor(room*10/(diameter+2))/10)):1
    example.style.transform='scale('+scale+')'
    zoom.textContent=scale+'×'
    zoom.setAttribute('aria-pressed',String(magnified))
  }
  new ResizeObserver(([entry])=>{
    const {width,height}=entry.contentRect
    room=Math.min(width,height)-10
    fit()
  }).observe(stage)
  zoom.onclick=()=>{magnified=!magnified;fit()}
  const selected=(name,value)=>{
    for(const el of area.querySelectorAll('button[data-'+name+']')){
      el.setAttribute('aria-pressed',String(el.dataset[name]===value))
    }
  }
  const current=()=>prefs[editing]
  function preview(){
    const state=sightFor(prefs,editing==='ads')
    const shown=state||{...defaults(tint()).ads,point:6*g.settings.dotSize,opacity:100*g.settings.dotAlpha}
    if(!state){
      const ink=tint()
      $('optic-color').value=ink
      if(document.activeElement!==$('optic-hex'))$('optic-hex').value=ink.toUpperCase()
      for(const el of $('dot-row').querySelectorAll('[data-dot]')){
        const on=el.firstElementChild.style.getPropertyValue('--sw').trim()===ink
        el.classList.toggle('on',on)
        el.setAttribute('aria-pressed',String(on))
      }
    }
    paintMark(example,shown)
    diameter=shown.shape==='dot'?shown.point:Math.max(shown.size,shown.point)
    fit()
    $('sight-summary').textContent=(editing==='hip'?'腰射':'开镜')+'  /  '+
      (state?shapes[state.shape]+' · '+(state.shape==='dot'?state.point:state.size)+' px':'原装瞄具')
    $('sight-note').textContent=!state?'预览显示瞄点颜色，开镜时保留各枪的瞄具形状。':
      state.dynamic&&state.shape!=='dot'?'移动和开火时，准星随散布变化。':'移动和开火时，准星大小固定。'
  }
  function sync(){
    const s=current(),{arms,center,dot}=traits(s),adsPage=editing==='ads'
    selected('sight',editing)
    selected('optic',prefs.mode)
    selected('shape',s.shape)
    selected('ink',s.color)
    $('sight-link').hidden=!adsPage
    $('sight-optics').hidden=!adsPage||prefs.mode!=='native'
    $('sight-match').hidden=!adsPage||prefs.mode!=='match'
    $('sight-custom').hidden=adsPage&&prefs.mode!=='own'
    $('sight-color').value=s.color
    $('sight-hex').value=s.color.toUpperCase()
    $('sight-center').value=s.center
    $('sight-center-label').hidden=!center
    $('sight-outline').checked=s.outline
    $('sight-dynamic').checked=s.dynamic
    $('sight-dynamic').parentElement.hidden=dot
    const visible={size:!dot,weight:!dot,gap:arms,point:dot||center,opacity:true}
    for(const [key,[min,max]] of Object.entries(limits(s))){
      const bar=$('sight-'+key),box=$('sight-n-'+key)
      const group=bar.closest('.sight-value')
      group.hidden=!visible[key]
      const label=key==='point'&&dot?'准星大小':labels[key]
      group.querySelector('label').textContent=label
      box.setAttribute('aria-label',label+'数值')
      bar.min=box.min=min
      bar.max=box.max=max
      bar.value=box.value=s[key]
      bar.style.setProperty('--fill',100*(s[key]-min)/(max-min)+'%')
    }
    paintMark(hip,prefs.hip)
    paintMark(ads,sightFor(prefs,true))
    paintMark(quick,prefs.hip)
    preview()
  }
  function change(patch,save=true){
    const s=current()
    prefs[editing]=sanitize({...s,...patch},s)
    sync()
    if(save)g.saveSettings()
  }
  function edit(page){
    editing=page
    drawer.querySelector('.drawer-body').scrollTop=0
    sync()
  }
  $('sight-quick').onclick=()=>{edit('hip');g.openSettingsTab('reticle')}
  $('sight-back').onclick=()=>edit('hip')
  $('sight-restore').onclick=()=>{
    if(editing==='ads'&&prefs.mode!=='own'){
      prefs.mode='native'
      Object.assign(g.settings,{dotColor:'red',dotSize:1.15,dotAlpha:.8})
      g.applyColors()
      g.syncSettingsUI()
      g.updateCards()
    }else prefs[editing]=defaults(tint())[editing]
    sync()
    g.saveSettings()
  }
  area.addEventListener('click',e=>{
    const b=e.target.closest('button')
    if(!b)return
    const {shape,sight,optic,ink}=b.dataset
    if(sight)edit(sight)
    if(optic){prefs.mode=optic;sync();g.saveSettings()}
    if(shape)change({shape})
    if(ink)change({color:ink,center:ink})
  })
  for(const key of Object.keys(labels)){
    const bar=$('sight-'+key),box=$('sight-n-'+key)
    bar.oninput=()=>change({[key]:bar.valueAsNumber},false)
    bar.onchange=()=>g.saveSettings()
    box.onchange=()=>change({[key]:box.valueAsNumber})
    box.onkeydown=e=>{if(e.key==='Enter')box.blur()}
  }
  for(const key of ['color','center']){
    const input=$('sight-'+key)
    input.oninput=()=>change(key==='color'?{color:input.value,center:input.value}:{center:input.value},false)
    input.onchange=()=>g.saveSettings()
  }
  const hex=$('sight-hex')
  hex.onchange=()=>{
    const code='#'+hex.value.trim().replace(/^#/,'')
    change({color:code,center:code})
  }
  hex.onkeydown=e=>{if(e.key==='Enter')hex.blur()}
  for(const key of ['outline','dynamic']){
    const box=$('sight-'+key)
    box.onchange=()=>change({[key]:box.checked})
  }
  const optics=$('sight-optics')
  const nativeHex=$('optic-hex'),nativePicker=$('optic-color')
  function applyNative(value,commit){
    const code=safeColor('#'+value.trim().replace(/^#/,''),null)
    if(!code)return
    if(code!==tint()){
      g.settings.dotColor=code
      g.applyColors()
    }
    if(commit)g.saveSettings()
  }
  nativePicker.oninput=()=>applyNative(nativePicker.value,false)
  nativePicker.onchange=()=>applyNative(nativePicker.value,true)
  nativeHex.oninput=()=>applyNative(nativeHex.value,true)
  nativeHex.onblur=()=>{nativeHex.value=tint().toUpperCase()}
  nativeHex.onkeydown=e=>{if(e.key==='Enter')nativeHex.blur()}
  for(const event of ['input','change','click'])optics.addEventListener(event,preview)
  sync()
  return {
    get customAds(){return prefs.mode!=='native'},
    reset(){Object.assign(prefs,defaults());sync()},
    preview,
    state(){return {...prefs,editing}}
  }
}

export const shortcut=button('id="sight-quick"','<span class="sight-view">'+symbol+'</span><span>自定义准星 '+icon('arrow')+'</span>')
