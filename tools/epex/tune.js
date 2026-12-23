import {mouseRadians} from './combat.mjs'
import {icon} from './icons.js'
import {rawLabel} from './raw.mjs'
import {view} from './screen.js'
import {bindSights,shortcut} from './sights.js'
import {bindFinder} from './setting-finder.js'
import {addEdgeHelp} from './edge-input.js'

const $=id=>document.getElementById(id)
const names={game:'常用操作',reticle:'准星',gfx:'画面',audio:'声音',keys:'键位',pad:'手柄',touch:'触控',range:'靶场'}
const short={
  invertx:'反转水平视角',inverty:'反转垂直视角',autosprint:'自动奔跑',
  clickfullscreen:'开始游戏时全屏',infammo:'无限弹药',thirdperson:'第三人称视角',
  'light-grenade-smoke':'精简烟雾粒子',sound:'游戏音效（M）',dmgfloat:'单次伤害飘字',fireback:'受击时屏幕边缘变色',
  dmgtotal:'显示累计伤害',teamxray:'透过掩体显示队友',bots:'显示训练假人',
  enemyplate:'命中后显示敌人血条',invincible:'免疫伤害'
}
const node=(kind,cls,html)=>{
  const item=document.createElement(kind)
  item.className=cls
  if(html)item.innerHTML=html
  return item
}
function fill(input){
  const min=+input.min||0,max=+input.max||100
  input.style.setProperty('--fill',(100*(Number(input.value)-min)/(max-min)).toFixed(2)+'%')
}
function initRange(input){
  fill(input)
  input.addEventListener('input',()=>fill(input))
  const row=input.closest('.set-item')
  if(!row)return
  const box=row.querySelector('input[type=number]')
  const label=row.querySelector('.set-lab span,.set-lab label')?.textContent.trim()
  if(label)input.setAttribute('aria-label',label)
  if(!box)return
  row.classList.add('adjust')
  if(label)box.setAttribute('aria-label',label+'数值')
  box.addEventListener('keydown',e=>{if(e.key==='Enter')box.blur()})
}
function groupParts(){
  const group=$('o-sens').closest('.set-group')
  group.querySelector('h4').textContent='灵敏度与视野'
  group.querySelector('.tip')?.remove()
  group.append($('o-fov').closest('.set-item'))
  group.querySelector('h4').insertAdjacentHTML('afterend',
    '<label class="tgl tune-raw"><input type="checkbox" id="o-raw" checked><span>原始鼠标输入<small id="raw-status"></small></span></label>')
  const controls=node('div','set-group quick-controls','<h4>开镜与移动<button type="button" id="quick-bind">修改键位 '+icon('arrow')+'</button></h4>')
  controls.dataset.tab='game'
  for(const [key,name] of [['aim','开镜方式'],['sprint','奔跑方式']]){
    const row=$(key+'-row'),part=row.closest('.set-item'),label=part.querySelector('.set-lab span')
    label.textContent=name
    label.insertAdjacentHTML('afterend','<button type="button" class="quick-key" data-bind-to="'+key+'" aria-label="修改'+name.slice(0,2)+'键位"></button>')
    row.setAttribute('role','group')
    row.setAttribute('aria-label',name)
    row.classList.add('c-choices')
    for(const btn of row.children)btn.textContent=btn.dataset[key]==='hold'?'按住':'切换'
    row.prepend(row.querySelector('[data-'+key+'="hold"]'))
    controls.append(part)
  }
  controls.append($('o-autosprint').closest('label'))
  controls.insertAdjacentHTML('beforeend','<div class="crouch-quick"><div><b>蹲下方式</b><button type="button" class="quick-key" data-bind-to="crouch" aria-label="修改蹲下键位">C</button><small id="tune-c-help"></small></div>'+
    '<div class="c-choices"><button type="button" id="tune-hold">按住</button><button type="button" id="tune-toggle">切换</button>'+
    '<button type="button" id="tune-rebind">前往键位</button></div></div>')
  const extra=node('div','set-group','<h4>视角与界面</h4>')
  extra.dataset.tab='game'
  for(const id of ['clickfullscreen','invertx','inverty','uifont'])
    extra.append($('o-'+id).closest('label.tgl,.set-item'))
  addEdgeHelp(extra)
  group.before(controls)
  group.classList.add('quick-sens')
  group.append($('o-raw').closest('.tgl'))
  group.after(extra)
  $('o-fireback').closest('.set-group').querySelector('h4').textContent='战斗反馈'
  for(const [id,txt] of Object.entries(short)){
    const el=$('o-'+id)?.closest('label')?.querySelector('span')
    if(el)el.textContent=txt
  }
  $('o-autosprint').nextElementSibling.insertAdjacentHTML('beforeend','<small id="quick-run-tip">按住前进键时自动冲刺</small>')
  for(const [id,caption] of Object.entries({res:'渲染分辨率（%）',mastervol:'主音量（%）',shotvol:'自己枪声（%）',fov:'水平视野 FOV（16∶9）'})){
    $('o-'+id).closest('.set-item').querySelector('.set-lab span').textContent=caption
  }
  $('v-gfxpreset').hidden=true
  const keys=$('keys-list').closest('.set-group')
  keys.querySelector('h4').textContent='键位绑定'
  keys.querySelector('h4').insertAdjacentHTML('beforeend','<button type="button" id="quick-back">开镜与奔跑方式 '+icon('arrow')+'</button>')
  const tips=keys.querySelectorAll('.tip')
  tips[0].textContent='点击键位后按新键，可绑定鼠标侧键和滚轮。按 Esc 清空当前键位。'
  keys.querySelector('h4').after(tips[0])
  tips[1].textContent='滑铲跳时按住蹲键起跳，松开即可站起。蹬墙跳时面向墙，在跳跃最高点附近松开朝墙的方向键，再按跳跃。'
  const more=node('details','gfx-details','<summary>显卡驱动低延迟设置</summary>')
  more.append(keys.lastElementChild)
  keys.lastElementChild.remove()
  keys.append(more)
  const graphics=$('gfx-row').closest('.set-group')
  graphics.querySelector('h4').textContent='显示与性能'
  const latency=$('v-lowlatency').nextElementSibling
  if(latency.textContent.includes('NVIDIA'))latency.remove()
  const light=$('o-light-grenade-smoke').closest('label')
  const lightInfo=light.nextElementSibling
  light.previousElementSibling.remove()
  lightInfo.textContent='减少烟雾粒子和飞行拖尾，保留持续时间和遮挡判定。'
  $('btn-lowlatency-reload').after(light,lightInfo)
  const caps=$('fpscap-item')
  caps.nextElementSibling.remove()
  $('o-res').closest('.set-item').before(caps)
  for(const b of $('gfx-row').querySelectorAll('button'))b.textContent=({low:'流畅',mid:'均衡',high:'精细'})[b.dataset.gfx]
}
export function bindTuning(g){
  const d=$('settings')
  d.setAttribute('role','dialog');d.setAttribute('aria-modal','true');d.setAttribute('aria-labelledby','tune-heading')
  const head=d.querySelector('.drawer-head'),tabs=head.querySelector('.drawer-tabs')
  const side=node('aside','tune-nav')
  side.append(tabs,$('o-reset'))
  d.insertBefore(side,d.querySelector('.drawer-body'))
  head.insertAdjacentHTML('afterbegin','<h2 id="tune-heading">'+icon('settings')+'<span id="tune-title">游戏设置</span></h2>'+
    '<div class="tune-status">'+icon('check')+'改动自动保存到本机</div>')
  const close=$('btn-settings-close')
  close.innerHTML=icon('close');close.setAttribute('aria-label','关闭设置');close.title='关闭设置 · Esc'
  $('o-reset').innerHTML=icon('restart')+'恢复默认'
  for(const b of tabs.children)b.innerHTML=icon(b.dataset.tabbtn==='reticle'?'cross':b.dataset.tabbtn)+names[b.dataset.tabbtn]
  groupParts()
  const audition=$('impact-preview')
  let timer
  function stopPreview(){
    clearTimeout(timer)
  }
  audition.onclick=e=>{
    const btn=e.target.closest('[data-listen]')
    if(!btn)return
    stopPreview()
    g.audio.init()
    // Listen at the fastest SMG cadence using the combat hit path.
    let left=btn.dataset.listen==='burst'?6:1
    const sample=()=>{
      if(d.dataset.tab!=='audio'||d.classList.contains('hidden'))return
      g.audio.hit(btn.dataset.listen!=='body',false,false)
      if(--left)timer=setTimeout(sample,60000/1020)
    }
    sample()
  }
  const raw=$('o-raw')
  const rawInfo=()=>{
    raw.checked=g.settings.rawInput!==false
    $('raw-status').textContent=rawLabel[raw.checked?(g._rawStatus||'ready'):'standard']
  }
  g._resetReg.push({el:raw,key:'rawInput'})
  raw.onchange=()=>{
    g.settings.rawInput=raw.checked;g._rawStatus='ready'
    g.saveSettings();rawInfo()
  }

  const preview=node('aside','tune-preview','<h4>鼠标控制</h4>'+
    '<label for="tune-dpi">鼠标 DPI<input id="tune-dpi" type="number" min="50" max="100000" step="1" value="800"></label>'+
    '<div class="turn-view"><b id="tune-cm"></b><span>cm / 360°</span></div>'+
    '<p>按守望先锋灵敏度换算。填写鼠标实际 DPI，仅用于估算转身距离。</p>'+
    '<h4>腰射准星</h4>'+shortcut)
  d.append(preview)
  g.sights=bindSights(g)
  const finder=bindFinder(g,d,names)
  $('quick-back').onclick=()=>finder.reveal('game',d.querySelector('.quick-controls'))
  $('quick-bind').onclick=()=>g.openSettingsTab('keys')
  for(const btn of d.querySelectorAll('[data-bind-to]')){
    btn.onclick=()=>{
      const key=btn.dataset.bindTo==='crouch' && g.settings.keys.crouchToggle.includes('KeyC')?'crouchToggle':btn.dataset.bindTo
      finder.reveal('keys',d.querySelector('[data-keyname="'+key+'"]').closest('.keyrow'))
    }
  }
  const dockPreview=()=>{
    const group=$('o-sens').closest('.set-group')
    if(view.width<=960){
      if(preview.previousElementSibling!==group)group.after(preview)
    }else if(preview.parentNode!==d)d.append(preview)
  }
  window.addEventListener('resize',dockPreview)
  dockPreview()
  const dpi=$('tune-dpi')
  try{const last=+localStorage.getItem('trace.dpi');if(last>=50&&last<=100000)dpi.value=last}catch{}
  preview.querySelector('.sight-view').style.backgroundImage='url("'+$('sg-map').querySelector('[data-v="quay"] img').src+'")'
  const cm=()=>{
    const value=Number(dpi.value),gain=mouseRadians(g.settings.sens)
    $('tune-cm').textContent=dpi.validity.valid&&value>0?(2*Math.PI*2.54/(value*gain)).toFixed(1):'—'
  }
  dpi.oninput=cm
  dpi.onchange=()=>{
    dpi.value=Math.min(100000,Math.max(50,Math.round(+dpi.value)||800))
    try{localStorage.setItem('trace.dpi',dpi.value)}catch{}
    cm()
  }
  dpi.onkeydown=e=>{if(e.key==='Enter')dpi.blur()}

  const hold=$('tune-hold'),toggle=$('tune-toggle'),rebind=$('tune-rebind')
  function crouch(){
    const {crouch,crouchToggle}=g.settings.keys
    const held=crouch.includes('KeyC'),toggled=crouchToggle.includes('KeyC')
    const custom=held===toggled||(!held&&crouch.filter(Boolean).length>=2)||(!toggled&&crouchToggle.filter(Boolean).length>=2)
    hold.hidden=toggle.hidden=custom
    rebind.hidden=!custom
    hold.setAttribute('aria-pressed',String(held));toggle.setAttribute('aria-pressed',String(toggled))
    d.querySelector('[data-bind-to=crouch]').hidden=custom
    $('tune-c-help').textContent=custom?'已自定义按键':held?'松开 C 站起':'再按一次 C 站起'
    for(const key of ['aim','sprint']){
      const keyName=g.settings.keys[key]?.find(Boolean)
      d.querySelector('[data-bind-to="'+key+'"]').textContent=keyName?g.keyLabel(keyName):'未绑定'
      for(const b of $(key+'-row').children)b.setAttribute('aria-pressed',String(b.classList.contains('on')))
    }
    $('quick-run-tip').textContent=g.settings.autoSprint?'向前移动自动冲刺，优先于奔跑键':'按住前进键时自动冲刺'
  }
  function moveKey(action){
    const keys=g.settings.keys
    for(const k of ['crouch','crouchToggle'])keys[k]=keys[k].filter(b=>b&&b!=='KeyC')
    keys[action].push('KeyC')
    g.settings.holdCV3=true;g.crouchToggleState=g._crouchToggleDown=false
    g.saveSettings();g.syncSettingsUI();g.audio.ui();crouch()
  }
  hold.onclick=()=>moveKey('crouch')
  toggle.onclick=()=>moveKey('crouchToggle')
  rebind.onclick=()=>g.openSettingsTab('keys')
  const ranges=Array.from(d.querySelectorAll('input[type=range]'))
  for(const slider of [...ranges,...$('solo-pop').querySelectorAll('input[type=range]')])initRange(slider)
  function refresh(){
    rawInfo()
    if(d.classList.contains('hidden'))return
    cm();crouch();g.sights.preview()
    for(const slider of ranges)fill(slider)
  }
  refresh()
  const changeTab=()=>{
    const open=!d.classList.contains('hidden')
    if(!open||d.dataset.tab!=='audio')stopPreview()
    for(const id of ['menu','pause'])$(id).inert=open
    finder.clear()
    if(!open)return
    const tab=d.dataset.tab
    $('tune-title').textContent=tab==='range'?'靶场设置':'游戏设置'
    d.querySelector('.drawer-body').scrollTop=0
    for(const b of tabs.children)b.setAttribute('aria-pressed',String(b.dataset.tabbtn===tab))
    refresh()
  }
  new MutationObserver(changeTab).observe(d,{attributes:true,attributeFilter:['class','data-tab']})
  d.addEventListener('input',e=>{
    if(e.target.id==='o-sens')cm()
    if(['o-dotsize','o-dotalpha'].includes(e.target.id))refresh()
  })
  d.addEventListener('change',refresh)
  d.addEventListener('click',e=>{if(e.target.closest('.chip'))refresh()})
  $('confirm-pop').addEventListener('click',()=>queueMicrotask(refresh))
  window.addEventListener('keydown',e=>{
    if(e.code!=='Escape'||e.defaultPrevented||d.classList.contains('hidden')||g._binding||g._padBinding)return
    e.preventDefault();e.stopImmediatePropagation()
    if(!$('confirm-pop').classList.contains('hidden'))g._closeConfirm()
    else close.click()
  },true)
}
