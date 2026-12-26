const text=s=>String(s||'').normalize('NFKC').toLowerCase().replace(/[\s()·\-\/]/g,'')
const words={
  aim:'开镜 瞄准 机瞄 右键 按住 切换 ads 按住开镜 开镜切换 切换开镜 长按开镜 按住瞄准',
  sprint:'奔跑 跑步 疾跑 冲刺 加速 Shift 按住 切换 按住奔跑 切换奔跑 按住跑步 按住冲刺',
  crouch:'蹲下 下蹲 蹲伏 滑铲 滑跳 按住 切换 C Ctrl 按住蹲 按住下蹲 切换蹲 C蹲',auto:'自动奔跑 自动冲刺 自动跑步 自动疾跑',
  raw:'鼠标 原始输入 加速 raw',sens:'鼠标 灵敏度 守望 OW',adssens:'开镜 瞄准 倍率 ADS 灵敏度',
  fov:'视角 视野 FOV',fps:'fps 帧率 帧数 卡顿',res:'分辨率 清晰度 画质 卡顿',
  cross:'准星 十字 红点 瞄点 颜色 样式 大小',sound:'音效 音量 声音',
  enemyvol:'敌人枪声 对手枪声 别人枪声 远处枪声 音量',shotvol:'自己枪声 开火 射击 枪声音量',
  stepvol:'脚步 敌人脚步 跑步声 听声辨位 音量',
  fireback:'受击反馈 受击震动 震屏 抖动 屏幕边缘',
  reload:'换弹 装弹 拉栓',swap:'切枪 换枪 武器',jump:'跳跃 空格 蹬墙跳'
}

export function bindFinder(g,d,names){
  const box=document.createElement('div')
  box.className='tune-find'
  box.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg>'+
    '<input type="search" id="tune-search" aria-label="搜索设置" autocomplete="off" spellcheck="false" role="combobox" aria-controls="tune-results" aria-expanded="false" placeholder="搜索设置、按键">'+
    '<div id="tune-results" role="listbox" aria-label="匹配设置" hidden></div>'
  d.querySelector('.tune-status').before(box)
  const input=box.querySelector('input'),results=box.lastElementChild
  const body=d.querySelector('.drawer-body')
  let active=0,items=[],mark
  function clear(){
    input.value=''
    input.setAttribute('aria-expanded','false')
    input.removeAttribute('aria-activedescendant')
    results.hidden=true
    results.replaceChildren()
    items=[]
  }
  function reveal(tab,row,which){
    clear()
    input.blur()
    g.openSettingsTab(tab)
    if(row.id==='edge-help')row.open=true
    if(which)d.querySelector('[data-sight="'+which+'"]')?.click()
    // The tab observer scrolls to the top. Navigate after it has refreshed.
    requestAnimationFrame(()=>{
      if(d.classList.contains('hidden')||d.dataset.tab!==tab)return
      let target=row
      // Navigation does not change the saved link mode. When the scope
      // follows the hip reticle, highlight the link to that shared editor.
      if(which==='ads' && row.closest('#sight-optics') && !row.getClientRects().length){
        if(!d.querySelector('#sight-match').hidden)target=d.querySelector('#sight-match')
        else if(row.querySelector('#dot-row'))target=d.querySelector('.sight-colors')
        else if(row.querySelector('#o-dotalpha'))target=d.querySelector('[data-field="opacity"]')
        else target=d.querySelector('.sight-value:not([hidden])')
      }
      while(target && !target.getClientRects().length)target=target.parentElement
      if(!target)return
      const r=target.getBoundingClientRect(),p=body.getBoundingClientRect()
      if(body.contains(target) && (r.top<p.top+6||r.bottom>p.bottom-6))
        body.scrollTop+=r.top-p.top-Math.max(12,(p.height-r.height)*.42)
      if(mark)mark.classList.remove('setting-focus')
      mark=target
      target.tabIndex=-1
      target.focus({preventScroll:true})
      target.classList.add('setting-focus')
      setTimeout(()=>target.classList.remove('setting-focus'),1900)
    })
  }
  function find(query) {
    const matches=[]
    const add=(row,label,aliases='',which)=>{
      if(!row || !label)return
      const tab=row.closest('.set-group')?.dataset.tab||'game'
      if((tab==='range')!==(d.dataset.tab==='range'))return
      const key=text(label),tags=text(aliases+' '+names[tab])
      if(!query.every(w=>key.includes(w)||tags.includes(w)))return
      const priority=query.reduce((n,w)=>n+(key===w?0:key.startsWith(w)?1:key.includes(w)?2:3),0)
      matches.push({row,tab,label,which,priority})
    }
    add(d.querySelector('#aim-row').parentElement,'开镜方式',words.aim)
    add(d.querySelector('#edge-help'),'Edge 右键手势','浏览器 鼠标手势 光标 无法开枪 右键冲突 退出页面')
    add(d.querySelector('#sprint-row').parentElement,'奔跑方式',words.sprint)
    add(d.querySelector('#o-autosprint').closest('.tgl'),'自动奔跑',words.auto)
    add(d.querySelector('.crouch-quick'),'蹲下方式',words.crouch)
    add(d.querySelector('#tune-dpi').closest('label'),'鼠标 DPI','360° 转身 距离 厘米')
    add(d.querySelector('.duel-preferences'),'高倍狙开镜相对灵敏度','枪法死斗 高倍狙 星落 黑百合 狙击镜 守望 OW')
    add(d.querySelector('.duel-preferences'),'杠杆步枪开镜相对灵敏度','枪法死斗 杠杆 白桦 艾什 守望 OW')
    add(d.querySelector('.sight-choice'),'腰射准星',words.cross,'hip')
    add(d.querySelector('#sight-link'),'开镜准星',words.cross+' 开镜 瞄准 ads 瞄具 分开 独立','ads')
    add(d.querySelector('.sight-colors'),'腰射准星颜色','准星配色 自定义颜色','hip')
    add(d.querySelector('.sight-shapes'),'腰射准星样式','准星形状','hip')
    add(d.querySelector('#impact-preview'),'试听命中音效','打甲 打肉 破甲 护盾 命中 提示音 '+words.sound)
    for(const row of d.querySelectorAll('.set-group :is(.set-item,.tgl,.sight-value)')){
      if(row.closest('.quick-controls') || (row.matches('.tgl')&&row.closest('.set-item'))) continue
      const key=row.querySelector('[data-keyname]')?.dataset.keyname
      const id=row.querySelector('[id]')?.id.replace(/^(o|v|n)-/,'')||''
      const el=row.querySelector('.set-lab span,[data-keyname],label,.set-lab,span')
      const label=el?.firstChild?.textContent.trim()
      if(!label)continue
      const name=key?'键位 · '+label:label
      const hint=key?[...row.querySelectorAll('button')].map(b=>b.textContent).join(' '):''
      const optic=row.closest('#sight-optics')
      const scopeAliases=optic?(row.querySelector('#dot-row')?'开镜颜色 瞄点颜色 镜内颜色 ADS颜色':
        row.querySelector('#o-dotsize')?'开镜准星大小 开镜大小 ADS大小':'开镜准星透明度'):''
      add(row,name,(words[key||id]||'')+' '+hint+' '+scopeAliases+(id.includes('fps')?words.fps:'')+
        (row.closest('[data-tab=audio]')?words.sound:'')+(id==='raw'?words.raw:''),
        optic?'ads':row.closest('.sight-editor')?'hip':undefined)
    }
    return matches.sort((a,b)=>a.priority-b.priority)
  }
  function highlight(index){
    active=(index+items.length)%items.length
    for(const [i,btn] of Array.from(results.children).entries()){
      btn.setAttribute('aria-selected',String(i===active))
      if(i===active){
        input.setAttribute('aria-activedescendant',btn.id)
        if(btn.offsetTop<results.scrollTop)results.scrollTop=btn.offsetTop
        if(btn.offsetTop+btn.offsetHeight>results.scrollTop+results.clientHeight)
          results.scrollTop=btn.offsetTop+btn.offsetHeight-results.clientHeight
      }
    }
  }
  function search(){
    const q=input.value.trim().split(/\s+/).map(text).filter(Boolean)
    if(!q.length){clear();return}
    items=find(q)
    results.replaceChildren()
    results.hidden=false
    results.scrollTop=0
    input.setAttribute('aria-expanded','true')
    for(const [i,item] of items.entries()){
      const btn=document.createElement('button'),category=document.createElement('small')
      btn.type='button'
      btn.id='setting-result-'+i
      btn.role='option'
      btn.tabIndex=-1
      btn.textContent=item.label
      category.textContent=names[item.tab]
      btn.append(category)
      btn.onpointermove=()=>{if(i!==active)highlight(i)}
      btn.onclick=()=>reveal(item.tab,item.row,item.which)
      results.append(btn)
    }
    if(items.length)highlight(0)
    else{
      input.removeAttribute('aria-activedescendant')
      const empty=document.createElement('p')
      empty.textContent='没找到匹配项，试试更短的关键词'
      results.append(empty)
    }
  }
  input.addEventListener('input',search)
  input.addEventListener('keydown',e=>{
    e.stopPropagation()
    if(e.isComposing||!items.length)return
    if(['ArrowDown','ArrowUp','Enter'].includes(e.key)){
      e.preventDefault()
      if(e.key==='Enter')results.children[active].click()
      else highlight(active+(e.key==='ArrowDown'?1:-1))
    }
  })
  window.addEventListener('keydown',e=>{
    if(d.classList.contains('hidden') || g._binding || g._padBinding || e.isComposing ||
      !document.getElementById('confirm-pop').classList.contains('hidden'))return
    if(e.key==='Escape' && (input.value||document.activeElement===input)){
      e.preventDefault();e.stopImmediatePropagation();clear();input.blur()
    }else if((e.ctrlKey||e.metaKey) && e.code==='KeyF' && !d.classList.contains('range-mode')){
      e.preventDefault();e.stopImmediatePropagation();input.focus();input.select()
    }
  },true)
  window.addEventListener('pointerdown',e=>{if(!results.hidden&&!box.contains(e.target))clear()},true)
  box.addEventListener('focusout',e=>{if(e.relatedTarget&&!box.contains(e.relatedTarget))clear()})
  return {clear,reveal}
}
