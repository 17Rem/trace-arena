"""Simulate Edge Back during ADS without using any operating system input."""
import argparse
from pathlib import Path

from lab import STANDALONE, fresh, play, snapshot, ROOT
from verify_mouse import SETUP


def check(p):
    play(p,'arena',bots=0)
    dialogs=[]
    p.on('dialog',lambda d:(dialogs.append(d.type),d.dismiss()))
    p.mouse.move(710,345)
    base=p.evaluate('navigation.currentEntry.key')
    p.evaluate(SETUP)
    for i in range(3):
        p.mouse.down(button='right')
        p.mouse.move(482,355,steps=6)
        # Force the browser to release the pointer before the back action.
        p.evaluate('mouseTest.lock(false)')
        p.evaluate('history.back()')
        p.wait_for_timeout(125)
        assert not dialogs and p.evaluate("__rangeGame.state==='playing' && !__rangeGame.menuOpen"),dialogs
        state=p.evaluate("""()=>{
          const t=mouseTest,g=__rangeGame
          const old=t.clicks
          t.emit('pointermove',0,3)
          const ok=g.aiming && g.firing && t.clicks===old+1 && g.pointerLocked
          t.emit('pointermove',0,2)
          return [ok,t.state()]
        }""")
        assert state[0],state
        p.mouse.up(button='right')
        assert p.evaluate('mouseTest.clear()')
        p.mouse.move(705,352)
    # A long drag can outlive the post-unlock debounce. Sometimes the browser
    # sends the final move but no release before Back, sometimes only a release.
    for finished in ('move','release'):
        p.mouse.down(button='right')
        p.mouse.move(574,362,steps=3)
        p.evaluate('mouseTest.lock(false)')
        p.wait_for_timeout(600)
        if finished=='move':
            p.mouse.move(501,364)
        else:
            p.mouse.up(button='right')
        p.evaluate('history.back()')
        p.wait_for_timeout(125)
        assert not dialogs and p.evaluate("!__rangeGame.menuOpen && mouseTest.clear()"),finished
        if finished=='move':
            p.mouse.up(button='right')
        before=p.evaluate('mouseTest.clicks')
        p.mouse.click(620,343)
        assert p.evaluate('mouseTest.clicks')==before+1 and p.evaluate('mouseTest.clear()')
    # The game owns a single in-match entry. Back outside an aiming gesture
    # opens the match menu and remains available for leaving the page.
    p.wait_for_timeout(620)
    p.evaluate('history.back()')
    p.wait_for_function('__rangeGame.menuOpen',timeout=2100)
    assert p.evaluate('navigation.currentEntry.key')==base and not dialogs
    p.click('#btn-pause-settings')
    p.fill('#tune-search','手势')
    p.locator('#tune-results button').first.click()
    p.wait_for_selector('#edge-help[open]')
    p.wait_for_timeout(160)
    folder=ROOT/'output'/'edge-input'
    folder.mkdir(exist_ok=True,parents=True)
    snapshot(p,folder,'help')
    p.keyboard.press('Escape')
    p.click('#btn-resume')
    p.wait_for_function('__rangeGame.pointerLocked')
    p.evaluate('__rangeGame.mpExitMatch()')
    p.wait_for_function('base=>navigation.currentEntry.key===base',arg=base)
    assert p.evaluate('!__rangeGame.pointerLocked && __rangeGame.state==="menu"')
    p.evaluate("__rangeGame.testMode=true")
    print('Three short and two extended right drags, unlock + Back + fire, help, intentional Back and match exit OK')


if __name__=='__main__':
    cli=argparse.ArgumentParser()
    cli.add_argument('--source',type=Path,default=STANDALONE)
    args=cli.parse_args()
    with fresh('msedge',source=args.source,seed=453) as page:
        check(page)
