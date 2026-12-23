import {edgeMatch} from './edge-input.js'

// MouseEvent.button is an index. MouseEvent.buttons uses a different order.
const bits=[1,4,2,8,16]

export function bindCombatMouse(g,press){
  const held=g.mouseBtn, pending=new Set()
  const canvas=g.canvas
  const edge=edgeMatch(g)
  const playing=()=>g.state==='playing' && !g.watching && !g.touch?.enabled &&
    !g._binding && !g._tabUnlock && !document.hidden && !g.uiOpen()
  const inView=e=>e.target===canvas || g.pointerLocked
  const side=e=>e.button===3 || e.button===4
  let mask=0

  function reset(){
    mask=0
    pending.clear()
    held.clear()
    g.mouseDX=g.mouseDY=0
    if(g.touch?.enabled)return
    // Avoid syncFireAim here. Re-reading other held keys can create a shot
    // when a dialog interrupts the browser between the press and release.
    g.firing=g.aiming=g._fireDown=g._aimDown=g._waitAimUp=false
    g._fireBuffer=0
    g._fireBufferArmed=false
    if(g._crHeld)g.stopCrBeam()
  }

  function release(button){
    // Edge can release pointer lock mid-drag, which already cleared the mask.
    // A later right-up is still the end of the same browser gesture.
    if(button===2 && ((mask&2) || playing()))edge?.recent()
    mask&=~bits[button]
    pending.delete(button)
    if(held.delete(button))g.syncFireAim()
  }

  function down(button,e){
    const bit=bits[button]
    if(!bit || held.has(button) || pending.has(button) || !inView(e) || !playing())return
    mask|=bit
    if(button===2)edge?.recent()
    if(!g.pointerLocked && !g.testMode){
      // Ask during the press, while the gesture is active. Never issue a
      // shot before lock succeeds or queue a click that has since ended.
      pending.add(button)
      g.lockPointer()
      return
    }
    press({button})
  }

  function lockChanged(){
    if(!g.pointerLocked){edge?.lost();reset();return}
    edge?.begin()
    if(!pending.size)return
    if(!playing()){reset();return}
    for(const button of pending)press({button})
    pending.clear()
  }

  function move(e){
    // With one button already held, the second press/release is pointermove,
    // not pointerdown/up. A normal movement can also repair a missing edge.
    // Never infer a new gesture after cancellation from a stale buttons mask.
    if(e.pointerType!=='mouse')return
    if(!mask){
      // Refresh Back protection without reviving any cancelled input.
      if(edge && ((e.buttons&2) || e.button===2) && playing())edge.recent()
      if(e.button===0 && (e.buttons&1))firstLeft(e)
      return
    }
    const changed=mask^e.buttons
    if(!changed)return
    for(let b=0;b<bits.length;b++)if((changed&bits[b]) && !(e.buttons&bits[b]))release(b)
    for(let b=0;b<bits.length;b++)if(changed&e.buttons&bits[b])down(b,e)
  }

  function firstLeft(e){
    // Edge may unlock during a right drag. Only an explicit new press,
    // never a passive move, can resume ADS with a still-held right button.
    if(!mask && (e.buttons&2) && g.settings.aimMode!=='toggle' &&
        g.settings.keys.aim?.includes('Mouse2'))down(2,e)
    down(0,e)
  }

  // Do not cancel pointerdown. Raw camera counts come exclusively from
  // mousemove and cancelling pointerdown can suppress that entire stream.
  window.addEventListener('pointerdown',e=>{
    if(e.pointerType==='mouse')down(e.button,e)
  },true)
  window.addEventListener('pointermove',move,true)
  window.addEventListener('pointerup',e=>{
    if(e.pointerType!=='mouse')return
    release(e.button)
    if(mask && !e.buttons)move(e)
  },true)
  window.addEventListener('pointercancel',e=>{
    if(e.pointerType==='mouse')reset()
  },true)

  function block(e){
    if((side(e) && (g.state==='playing' || g.state==='paused')) ||
       (inView(e) && playing()))e.preventDefault()
  }
  window.addEventListener('mousedown',e=>{
    block(e)
    if(e.button===0)firstLeft(e)
    else down(e.button,e)
  },true)
  window.addEventListener('mouseup',e=>{
    block(e)
    release(e.button)
  },true)
  window.addEventListener('auxclick',block,true)
  window.addEventListener('contextmenu',e=>{
    if(e.target===canvas || (g.pointerLocked && playing()))e.preventDefault()
  },true)
  window.addEventListener('blur',reset)
  document.addEventListener('visibilitychange',()=>{if(document.hidden)reset()})
  window.addEventListener('beforeunload',reset)
  return {reset,lockChanged,leave(){reset();edge?.end()}}
}
