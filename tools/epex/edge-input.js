const desktopEdge=/\bEdg\//.test(navigator.userAgent)

// Give play and its menu distinct history entries on desktop Edge. A Back
// command during a right-button gesture can then be cancelled in-document.
// Never cancel a cross-document visit, tab close, reload or ordinary Back.
export function edgeMatch(g){
  const nav=window.navigation
  if(!desktopEdge || !nav?.currentEntry || window.top!==window)return
  let menu,round,active=false,rightUntil=0
  const isRound=()=>active && nav.currentEntry?.key===round
  const inAim=()=>g.mouseBtn.has(2) || performance.now()<rightUntil
  const hint=document.getElementById('lockhint')
  const original=hint?.textContent
  function begin(){
    if(g.testMode || g.touch || g.watching || g.state!=='playing' || active)return
    // Keep existing forward destinations untouched. Reusing the game's own
    // forward entry after a previous round is safe.
    const current=nav.currentEntry
    if(!current || (nav.canGoForward && nav.entries()[current.index+1]?.key!==round))return
    try{
      menu=current.key
      history.pushState(history.state,'')
      round=nav.currentEntry.key
      active=true
    }catch{} // Storage restrictions must not break the controls.
  }
  function end(){
    const unwind=isRound() && nav.entries()[nav.currentEntry.index-1]?.key===menu
    active=false
    rightUntil=0
    if(hint)hint.textContent=original
    if(unwind)history.back()
  }
  nav.addEventListener('navigate',e=>{
    if(e.navigationType!=='traverse'||!e.cancelable||!e.destination.sameDocument)return
    if(isRound() && e.destination.key===menu && !g.uiOpen() && inAim())e.preventDefault()
  })
  window.addEventListener('popstate',()=>{
    if(!active || nav.currentEntry?.key!==menu)return
    active=false
    if(!g.uiOpen())g.openInGameMenu()
  })
  function recent(){rightUntil=performance.now()+350}
  function lost(){
    if(g.mouseBtn.has(2))recent()
    if(hint)hint.textContent=inAim()?'点击恢复鼠标 · 右键冲突时按 F2，在设置里搜索「手势」':original
  }
  return {begin,end,recent,lost}
}

export function addEdgeHelp(group){
  if(!desktopEdge)return
  const help=document.createElement('details')
  help.id='edge-help'
  const local=location.protocol==='file:'
  const noun=local?'游戏文件':'游戏站点'
  help.innerHTML='<summary>Edge 右键手势与开镜冲突</summary>'+
    '<p>按住右键移动时，如果光标出现或弹出离开提示，可在 Edge 设置中搜索「鼠标手势」，打开「配置鼠标手势」，在「禁用这些站点的鼠标手势」中添加当前'+noun+'的地址。</p>'+
    '<div><button class="ghost" type="button">复制'+noun+'地址</button><button class="ghost" type="button">改用点按开镜</button></div>'+
    '<p>点按开镜时，轻点并松开右键，再用左键射击。再点右键即可收镜。</p>'
  const [copy,toggle]=help.querySelectorAll('button')
  copy.onclick=async()=>{
    try{
      const addr=local?location.href.split(/[?#]/)[0]:location.origin
      await navigator.clipboard.writeText(addr)
      copy.textContent='已复制'
    }catch{copy.textContent='请从地址栏复制'}
  }
  toggle.onclick=()=>{
    const button=document.querySelector('#aim-row [data-aim="toggle"]')
    button.click()
    button.scrollIntoView({block:'nearest'})
    button.focus({preventScroll:true})
  }
  group.append(help)
}
