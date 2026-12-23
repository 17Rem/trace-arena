"""Drive actual game inputs in an isolated tab. The pointer lock is a fake."""
import argparse
from pathlib import Path

from lab import STANDALONE, fresh, play


# Keep __EPEX_NOLOCK__ and lab.GUARD in place even while checking live match
# rules. No native pointer lock, fullscreen or system input is ever requested.
SETUP = """()=>{
  const g=__rangeGame, c=g.canvas
  window.mouseTest={requests:0,clicks:0,instant:true}
  const t=mouseTest
  t.lock=on=>{
    Object.defineProperty(document,'pointerLockElement',{configurable:true,get:()=>on?c:null})
    document.dispatchEvent(new Event('pointerlockchange'))
  }
  document.exitPointerLock=()=>t.lock(false)
  g.lockPointer=()=>{t.requests++;if(t.instant)t.lock(true)}
  g.testMode=false
  const shoot=g.tryShoot.bind(g)
  g.tryShoot=click=>{if(click)t.clicks++;return shoot(click)}
  t.lock(true)
  t.emit=(type,button,buttons,pointerType='mouse')=>{
    const Ctor=type.startsWith('pointer')?PointerEvent:MouseEvent
    return !c.dispatchEvent(new Ctor(type,{pointerType,button,buttons,bubbles:true,cancelable:true}))
  }
  t.state=()=>[g.aiming,g.firing,t.clicks,g.stats.shots,[...g.mouseBtn].sort()]
  t.clear=()=>!g.aiming && !g.firing && !g._fireDown && !g._aimDown && !g.mouseBtn.size
}"""


def verify(p):
    play(p,'arena',bots=0)
    dialogs=[]
    p.on('dialog',lambda d: (dialogs.append(d.type),d.dismiss()))
    p.evaluate(SETUP)
    p.mouse.move(615,351)

    # Chorded mouse buttons produce pointermove for every press and release
    # between the first pointerdown and the last pointerup. Drop mousedown/up
    # completely and check actual ammo, not just the input flags.
    p.mouse.down(button='right')
    first=p.evaluate("""()=>{
      const t=mouseTest
      t.emit('pointermove',0,3)
      return t.state()
    }""")
    assert first==[True,True,1,1,[0,2]],('missing compatibility mousedown',first)
    p.evaluate("mouseTest.emit('pointermove',0,2)")
    assert p.evaluate('mouseTest.state().slice(0,2)')==[True,False]
    p.mouse.up(button='right')
    assert p.evaluate('mouseTest.clear()')

    # Native Chromium event pairs and both chord orders must not double-fire.
    for order in [('right','left'),('left','right')]:
        p.wait_for_timeout(170)
        old=p.evaluate('mouseTest.state()')
        for button in order:
            p.mouse.down(button=button)
        p.mouse.move(654,363,steps=4)
        p.wait_for_timeout(120)
        both=p.evaluate('mouseTest.state()')
        assert both[:3]==[True,True,old[2]+1] and both[3]>old[3],(order,old,both)
        p.mouse.up(button=order[0])
        assert p.evaluate('mouseTest.state().slice(0,2)')==[order[1]=='right',order[1]=='left']
        p.mouse.up(button=order[1])
        assert p.evaluate('mouseTest.clear()')

    p.evaluate("__rangeGame.settings.aimMode='toggle'")
    p.mouse.click(632,350,button='right')
    assert p.evaluate('__rangeGame.aiming')
    p.mouse.click(632,350)
    assert p.evaluate('__rangeGame.aiming')
    p.mouse.click(632,350,button='right')
    assert p.evaluate('mouseTest.clear()')
    p.evaluate("__rangeGame.settings.aimMode='hold'")

    checks=p.evaluate("""()=>{
      const t=mouseTest,g=__rangeGame,e=t.emit
      const r={}
      e('pointerdown',2,2)
      e('pointermove',-1,3)
      r.maskOnly=g.aiming && g.firing
      e('pointermove',-1,0)
      r.missingUp=t.clear()
      e('pointerdown',0,1,'touch')
      r.touchIgnored=t.clear()
      for(const kind of ['pointercancel','blur','lock','beforeunload']){
        e('mousedown',2,2);e('mousedown',0,3)
        if(!g.firing || !g.aiming)throw Error(kind+': bad setup')
        if(kind==='pointercancel')e(kind,0,0)
        if(kind==='blur')window.dispatchEvent(new Event('blur'))
        if(kind==='lock')t.lock(false)
        if(kind==='beforeunload'){
          r.leaveProtected=!window.dispatchEvent(new Event(kind,{cancelable:true}))
        }
        r[kind]=t.clear()
        if(kind==='lock')t.lock(true)
        e('pointermove',-1,3)
        r['noGhost_'+kind]=t.clear()
        e('mouseup',0,2);e('mouseup',2,0)
      }
      t.lock(false)
      const start=t.requests
      t.instant=false
      e('mousedown',2,2);e('mousedown',0,3)
      r.requested=t.requests>start && t.clear()
      t.lock(true)
      r.resumed=g.aiming && g.firing
      e('mouseup',0,2);e('mouseup',2,0)
      t.lock(false)
      e('mousedown',0,1);e('mouseup',0,0)
      t.lock(true)
      r.releasedBeforeLock=t.clear()
      t.instant=true
      r.context=e('contextmenu',2,0)
      r.secondary=e('auxclick',2,0)
      r.side=e('auxclick',3,0)
      g.menuOpen=true
      const count=t.clicks
      e('pointerdown',2,2);e('pointermove',0,3);e('mousedown',0,3)
      r.menu=t.clicks===count && t.clear()
      g.menuOpen=false
      e('pointerup',2,0)
      t.lock(false);g.testMode=true
      return r
    }""")
    assert all(checks.values()),[k for k,v in checks.items() if not v]
    assert not dialogs,dialogs
    print('ADS + fire, reversed chords, toggle, no duplicate trigger, recovery',checks,flush=True)


if __name__=='__main__':
    cli=argparse.ArgumentParser()
    cli.add_argument('--channel',default='msedge')
    cli.add_argument('--source',type=Path,default=STANDALONE)
    args=cli.parse_args()
    with fresh(args.channel,source=args.source,seed=122) as page:
        verify(page)
