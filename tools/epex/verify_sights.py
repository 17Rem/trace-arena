"""Check settings, optics and HUD in a temporary isolated copy, all input synthetic."""
import argparse
import json
from lab import ROOT, fresh, event, play, ready


def snapshot(page,name):
    page.wait_for_timeout(120)
    page.screenshot(path=out/(name+'.jpg'),quality=94)


def read(page):
    return page.evaluate('JSON.parse(render_game_to_text()).reticle')


def enter(page,selector,value):
    page.fill(selector,str(value))
    page.press(selector,'Enter')


def settings(p):
    p.click('#btn-settings')
    enter(p,'#n-sens','4.29')
    p.click('#sight-quick')
    assert p.is_visible('#sight-custom') and p.is_hidden('#sight-optics')
    assert p.locator('.sight-colors button span').evaluate_all('els=>els.length===8&&els.every(e=>e.offsetWidth>12)')
    snapshot(p,'editor')
    scenes=set()
    for name in ['crossdot','cross','dot','ring','ringdot','tee']:
        p.click('button[data-shape="'+name+'"]')
        shape=p.locator('#sight-stage .sight-mark')
        assert shape.get_attribute('data-shape')==name
        pattern=shape.evaluate("""el=>[...el.children].filter(e=>getComputedStyle(e).display!=='none')
          .map(e=>e.nodeName).join('')""")
        assert pattern==dict(crossdot='BBBBEM',cross='BBBB',dot='EM',ring='U',ringdot='EMU',tee='BBB')[name],(name,pattern)
        scenes.add(p.inner_text('#sight-scene'))
        p.click('#sight-next')
    assert len(scenes)==6
    p.click('button[data-shape=ringdot]')
    p.click('[data-ink="#24ffff"]')
    enter(p,'#sight-n-size',26)
    enter(p,'#sight-n-point',3)
    enter(p,'#sight-n-weight',2)
    enter(p,'#sight-n-opacity',93)
    p.click('#sight-dynamic')
    p.click('#sight-zoom')
    data=read(p)
    assert data['hip']==dict(shape='ringdot',size=26,point=3,weight=2,gap=4,opacity=93,
        outline=True,color='#24ffff',center='#24ffff',dynamic=False),data
    assert p.locator('#sight-stage u').bounding_box()['width']==78
    snapshot(p,'ring')
    p.click('[data-sight=ads]')
    assert p.is_visible('#sight-optics') and not p.is_visible('#sight-custom')
    p.click('[data-dot=teal]')
    enter(p,'#n-dotsize','1.52')
    assert p.evaluate("__rangeGame.settings.dotColor==='teal' && Math.abs(__rangeGame.settings.dotSize-1.52)<.001")
    p.click('[data-optic=own]')
    p.click('button[data-shape=tee]')
    enter(p,'#sight-hex','F9EF42')
    enter(p,'#sight-n-size',30)
    enter(p,'#sight-n-gap',3)
    p.click('[data-optic=match]')
    assert p.locator('#sight-stage .sight-mark').get_attribute('data-shape')=='ringdot'
    p.click('[data-optic=own]')
    ads=read(p)['ads']
    assert ads['shape']=='tee' and ads['gap']==3 and ads['size']==30 and ads['color']=='#f9ef42',ads
    snapshot(p,'own')
    p.click('#btn-settings-close')
    p.reload()
    ready(p)
    saved=read(p)
    assert saved['hip']==data['hip'] and saved['ads']==ads and saved['mode']=='own',saved
    assert p.evaluate("__rangeGame.settings.dotColor==='teal'")
    print('Six shapes and map previews, linked/independent ADS, colour, dimensions, persisted settings OK.',flush=True)


def active(p,expected):
    state=p.evaluate("""()=>{
      const hud=document.getElementById('crosshair')
      return [...hud.querySelectorAll('.sight-mark')].filter(el=>getComputedStyle(el).display!=='none')
        .map(el=>{const r=el.getBoundingClientRect();return [el.dataset.shape,r.x-innerWidth/2,r.y-innerHeight/2]})
    }""")
    assert state==([] if not expected else [[expected,0,0]]),state


def gameplay(p):
    play(p)
    active(p,'ringdot')
    assert p.locator('#crosshair .sight-hip u').bounding_box()['width']==26
    event(p,True)
    p.wait_for_function('__rangeGame.stats.shots>=4')
    event(p,False)
    assert p.locator('#crosshair .sight-hip u').bounding_box()['width']==26
    snapshot(p,'hip')
    event(p,True,2)
    p.wait_for_function('__rangeGame.gun.ads===1')
    active(p,'tee')
    snapshot(p,'aim')
    event(p,False,2)
    p.wait_for_function('__rangeGame.gun.ads===0')
    p.keyboard.press('r')
    p.wait_for_function('__rangeGame.reloading')
    active(p,None)
    assert p.locator('.c-reload').is_visible()
    p.wait_for_function('!__rangeGame.reloading')
    active(p,'ringdot')
    p.keyboard.press('F2')
    p.click('#btn-pause-settings')
    p.click('[data-tabbtn=reticle]')
    p.click('[data-sight=ads]')
    p.click('[data-optic=match]')
    p.click('#btn-settings-close')
    p.click('#btn-resume')
    event(p,True,2)
    p.wait_for_function('__rangeGame.gun.ads===1')
    active(p,'ringdot')
    event(p,False,2)
    p.wait_for_function('__rangeGame.gun.ads===0')
    # Observe both draw paths during simulated ADS. Masking must be scoped
    # to the current frame, or the next native optic would remain hidden.
    samples=p.evaluate("""()=>{
      const g=__rangeGame,canvas=g.canvas,gun=g.gun,blur=g.vmBlur,results=[]
      const aim=down=>canvas.dispatchEvent(new MouseEvent(down?'mousedown':'mouseup',{bubbles:true,button:2}))
      const direct=gun.render,post=blur.render,draw=g._drawScopeCross,starting=g.settings.gfx.adsBlur
      const initialKit=g.matchKit
      let mark,drawn=0,suppressed=0
      const count=()=>{if(mark?.visible)drawn++;else suppressed++}
      gun.render=function(...args){count();return direct.apply(this,args)}
      blur.render=function(...args){count();return post.apply(this,args)}
      g._drawScopeCross=function(...args){drawn++;return draw.apply(this,args)}
      try{
        for(const id of Object.keys(g._capacity).filter(id=>id!=='kn')){
          g.matchKit={guns:[id],optics:['native'],clear:[false]}
          g.activeSlot=0;g.slots=[id,id==='vx9'?'kx4':'vx9']
          g.setWeapon(id,true);g.resetAmmo();g.feel.reset()
          advanceTime(780);aim(true);advanceTime(700)
          mark=gun.guns[id].userData.dot
          const visibleBefore=mark?.visible
          for(const option of [true,false]){
            g.settings.gfx.adsBlur=option
            drawn=suppressed=0;g.render()
            if(drawn||suppressed!==1||mark?.visible!==visibleBefore||gun.ads<.999)
              throw Error([id,option,drawn,suppressed,visibleBefore,mark?.visible,gun.ads].join('/'))
            results.push([id,option,!!visibleBefore])
          }
          if(['vx9','tr9','kx4','rk9','sg12'].includes(id)){
            g.matchKit.clear[0]=true
            drawn=suppressed=0;g.render()
            if(drawn||suppressed||!g.scopes.hideModel(id))throw Error('Gun should be hidden '+id)
          }
          aim(false);advanceTime(510)
        }
      }finally{
        g.matchKit=initialKit
        gun.render=direct;blur.render=post;g._drawScopeCross=draw;g.settings.gfx.adsBlur=starting
      }
      return results
    }""")
    assert len(samples)==16 and any(r[2] for r in samples)
    (out/'optics.json').write_text(json.dumps(samples,indent=1),encoding='utf8')
    p.evaluate('__rangeGame.mpLeaveMatch()')
    print('Fixed-size hip, ADS, reload, pause, 8 guns, blur on/off, single visible reticle OK.',flush=True)


def reset(p):
    p.click('#btn-settings')
    p.click('[data-tabbtn=reticle]')
    p.click('[data-sight=hip]')
    p.click('#sight-restore')
    assert read(p)['hip']['shape']=='crossdot' and read(p)['ads']['shape']=='tee'
    p.click('#o-reset')
    p.click('#btn-confirm-alt')
    assert p.evaluate("__rangeGame.settings.sens===4.29&&__rangeGame.settings.dotColor==='red'")
    assert read(p)['ads']['shape']=='dot' and read(p)['mode']=='native'
    p.click('#btn-settings-close')
    p.reload()
    ready(p)
    assert read(p)['hip']['shape']=='crossdot' and read(p)['mode']=='native'
    play(p)
    event(p,True,2)
    p.wait_for_function('__rangeGame.gun.ads===1')
    active(p,None)
    assert p.evaluate('__rangeGame.gun.guns.vx9.userData.dot.visible')
    snapshot(p,'restored')
    event(p,False,2)
    print('Profile, reticle tab reset and original gun sight OK. Sensitivity retained.',flush=True)


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--channel',default='chrome')
    args=parser.parse_args()
    out=ROOT/'output/epex-v8'/('sights-'+args.channel)
    out.mkdir(parents=True,exist_ok=True)
    with fresh(args.channel,seed=510) as p:
        try:
            settings(p)
            gameplay(p)
            reset(p)
        except Exception:
            snapshot(p,'failure')
            raise
