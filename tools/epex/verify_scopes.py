"""Per-slot loadouts, projection clearance and recoil using browser-local input."""
from pathlib import Path
import argparse
import math
from lab import ROOT, STANDALONE, fresh, snapshot, ready
from verify_arena import deploy, enter, leave
from verify_arsenal import RIG

def life(p,out):
    # Real deployment, post-death selection and a fresh TDM loadout.
    deploy(p,bots=1)
    p.click('[data-gun=tr9]')
    p.click('[data-scope=variable]')
    p.click('[data-slot="1"]')
    p.click('[data-gun=sr50]')
    p.click('[data-scope=long]')
    snapshot(p,out,'mixed')
    enter(p)
    p.evaluate("""()=>{const g=__rangeGame
        g.bots[0].update=()=>{};g.player.spawnProtect=0
    }""")
    p.wait_for_function('__rangeGame.roundTime>2.2')
    p.evaluate('()=>{const g=__rangeGame;g.onPlayerHit(999,g.bots[0].pos,false,g.bots[0])}')
    p.wait_for_function('__rangeGame.mpKillcamPlay')
    p.keyboard.press('b')
    assert p.evaluate('__rangeGame.armory.state().optics')==['variable','long']
    p.click('[data-scope=bruiser]')
    p.click('#kit-deploy')
    p.keyboard.press('Space')
    p.wait_for_function('__rangeGame.player.alive&&__rangeGame.switchCd<=0')
    assert p.evaluate('__rangeGame.scopes.state().id')=='bruiser'
    assert p.evaluate('__rangeGame.matchKit.optics')==['bruiser','long']
    leave(p)
    deploy(p,'tdm',bots=1)
    assert p.evaluate('__rangeGame.armory.state().optics')==['native','native']
    p.click('#kit-back')
    p.reload();ready(p)
    print('Per-mode saves, death loadout, skipped replay and respawn passed.')

def optics(p,out):
    deploy(p,bots=1)
    p.click('[data-gun=sr50]')
    assert p.locator('#kit-scopes button').count()==9
    p.click('[data-scope=long]')
    for w,h in [(1280,720),(1366,768),(1536,864),(896,414),(740,360),(568,320),(1280,720)]:
        p.set_viewport_size(dict(width=w,height=h))
        p.wait_for_timeout(140)
        assert p.evaluate("""()=>{let a=document.getElementById('armory')
          return a.scrollHeight<=a.clientHeight+1 && a.scrollWidth<=a.clientWidth+1 &&
                 [...a.querySelectorAll('button')].every(x=>x.scrollWidth<=x.clientWidth+1)}"""),(w,h)
        if w in (1280,568):snapshot(p,out,'kit'+str(w))
    p.click('[data-gun=kx4]')
    assert p.locator('#kit-scopes button').count()==7
    assert p.locator('[data-scope=native]').get_attribute('aria-pressed')=='true'
    assert not p.is_checked('#kit-clear')
    p.click('[data-scope=aog]')
    p.click('[data-slot="1"]')
    p.click('[data-gun=kx4]')
    p.click('[data-scope=classic]')
    p.check('#kit-clear')
    p.click('#kit-swap')
    assert p.evaluate('__rangeGame.armory.state().optics')==['classic','aog']
    assert p.evaluate('__rangeGame.armory.state().clear')==[True,False]
    enter(p)
    leave(p)
    p.reload();ready(p)
    deploy(p,bots=1)
    assert p.evaluate('__rangeGame.armory.state().optics')==['classic','aog']
    assert p.evaluate('__rangeGame.armory.state().clear')==[True,False]
    enter(p)
    p.evaluate(RIG)
    record=p.evaluate("""()=>{
      const g=__rangeGame,vals=[]
      const read=()=>vals.push([g.activeSlot,g.scopes.state().zoom,g.camera.fov,g.scopes.hideModel(g.gun.current)])
      g.settings.aimMode='hold'
      g.switchCd=0
      mouse8(true,2);step8(300);read()
      mouse8(false,2);step8(270);key8('Digit2');step8(850)
      mouse8(true,2);step8(300);read()
      key8('KeyV');step8(210);read()
      mouse8(false,2);step8(270);key8('Digit1');step8(850)
      mouse8(true,2);step8(300);read()
      mouse8(false,2);step8(270);key8('Digit2');step8(850)
      mouse8(true,2);step8(300);read()
      mouse8(false,2);step8(260)
      return vals
    }""")
    assert [r[:2] for r in record]==[[0,1],[1,2],[1,4],[0,1],[1,4]],record
    assert [r[3] for r in record]==[True,False,False,True,False],record
    for gun,scope,zoom in [('sr50','long',4),('tr9','variable',1),('p9','holo',1),('rk9','ranger',3),
                           ('cr7','classic',1),('vx9','bruiser',2),('sg12','classic',1),('cr7','six',6)]:
        res=p.evaluate("""([gun,s])=>{
          const g=__rangeGame
          gun8(gun,gun==='sr50'?32:13,false,0,500)
          g.matchKit={guns:g.slots,optics:[s,'native']}
          mouse8(true,2);step8(350)
          const rect=document.querySelector('#fitted-mark circle').getBoundingClientRect()
          return [g.hipVertical(),g.camera.fov,g.scopes.state(),rect.x+rect.width/2,rect.y+rect.height/2]
        }""",[gun,scope])
        assert res[2]['zoom']==zoom and res[2]['id']==scope,res
        assert abs(res[3]-640)<.1 and abs(res[4]-360)<.1,res
        assert abs(math.tan(math.radians(res[0]/2))/math.tan(math.radians(res[1]/2))-zoom)<.005,res
        snapshot(p,out,gun+'-'+scope)
        if scope in ['long','variable']:
            key="""key8('KeyV')""" if scope=='long' else """document.getElementById('scope-switch').dispatchEvent(new PointerEvent('pointerdown'))"""
            fov=p.evaluate('()=>{'+key+';step8(270);return __rangeGame.camera.fov}')
            assert abs(math.tan(math.radians(res[1]/2))/math.tan(math.radians(fov/2))-2)<.005
            assert p.evaluate("""()=>{const g=__rangeGame
              for(let i=0;i<5;i++){
                key8('KeyV')
                for(let k=0;k<20;k++){
                  document.dispatchEvent(new MouseEvent('mousemove',{movementX:1,movementY:k%2?1:-1}))
                  step8(9,false)
                  if(![g.lookZoomGain(.8),g.camera.fov,g.player.yaw,g.player.pitch].every(Number.isFinite))return false
                }
              }
              return true
            }""")
        p.evaluate('mouse8(false,2);step8(280,false)')
    p.evaluate('__rangeGame.matchKit={guns:["vx9","kx4"],optics:["native","native"]}')
    print('Same-gun swaps, persistence, 6 screen sizes and 8 optic projections passed.')

def clear(p):
    rows=p.evaluate("""()=>{const g=__rangeGame,v=g.gun,cam=v.camera,out={}
    function highest(){let top=720
      v.rig.updateWorldMatrix(true,true)
      v.rig.traverseVisible(o=>{
        if(!o.isMesh||o.isSprite||!o.geometry?.attributes.position||o.material?.transparent)return
        const pos=cam.position.clone(), attr=o.geometry.attributes.position
        for(let i=0;i<attr.count;i++){
           pos.fromBufferAttribute(attr,i).applyMatrix4(o.matrixWorld).project(cam)
           if(Math.abs(pos.x)<.13 && Math.abs(pos.z)<1)top=Math.min(top,360*(1-pos.y))
        }
      });return Math.round(top)}
    for(const id of ['vx9','tr9','kx4','rk9','sg12']){
      gun8(id,11,false,0,2000);mouse8(true,2);step8(390);const row=[highest()]
      mouse8(true);for(let i=0;i<6;i++){step8(25,false);row.push(highest())}
      mouse8(false);mouse8(false,2);step8(500,false)
      out[id]=row
    }
    return out}""")
    for id,values in rows.items():
        assert min(values)>=530,(id,values)
    print('Clearance below the centre in a 720p view', {k:min(v)-360 for k,v in rows.items()})

def burst(p,out):
    for id in ['vx9','tr9','kx4','rk9','sg12']:
        samples=p.evaluate("""id=>{
          const g=__rangeGame,report=[]
          for(const clean of [true,false]){
            gun8(id,11,false,0,2000)
            g.matchKit={guns:g.slots,optics:['bruiser','native'],clear:[clean,false]}
            mouse8(true,2);step8(380,false)
            mouse8(true);step8(196)
            const rect=document.querySelector('#fitted-mark circle').getBoundingClientRect()
            report.push([g.scopes.hideModel(id),g.stats.shots,ejects,rect.x+rect.width/2,rect.y+rect.height/2])
            mouse8(false);mouse8(false,2);step8(310,false)
          }
          return report
        }""",id)
        clean,normal=samples
        assert clean[0] and not normal[0] and clean[1]==normal[1]>0,samples
        assert clean[2]==0 and normal[2]==(0 if id=='tr9' else normal[1]),samples
        for sample in samples:
            assert abs(sample[3]-640)<.1 and abs(sample[4]-360)<.1,samples
    print('Five clean sights stay centred through firing. No floating shells. Low mounts keep normal ejection.')

def touch(channel,source,out):
    from verify_targets import session
    from verify_phone import size,tap,Hands,button,hit,game
    with session(channel,True,source=Path(source)) as p:
        h=Hands(p)
        tap(p,'[data-mode=ffa]')
        tap(p,'#menu-solo-game')
        p.fill('#sg-bots','0')
        tap(p,'#sg-start')
        tap(p,'[data-gun=tr9]')
        assert not p.is_checked('#kit-clear')
        tap(p,'#kit-clear')
        tap(p,'[data-scope=variable]')
        tap(p,'#kit-deploy')
        p.wait_for_function("__rangeGame.state==='playing'&&__rangeGame.roundTime>.7")
        for w,ht,zoom in [(844,390,2),(390,844,1)]:
            size(p,w,ht)
            aim=hit(p,button('aim'))
            h.gesture('Start',aim)
            p.wait_for_function("__rangeGame.gun.ads>=.99")
            assert game(p)['scope']['zoom']==3-zoom
            assert p.evaluate("__rangeGame.scopes.hideModel('tr9')") and p.is_visible('#fitted-mark circle')
            h.gesture('Start',aim,hit(p,'#scope-switch'))
            p.wait_for_function('__rangeGame.scopes.state().zoom==='+str(zoom))
            p.wait_for_timeout(210)
            assert p.evaluate("Number.isFinite(__rangeGame.lookZoomGain(1)) && Number.isFinite(__rangeGame.player.yaw)")
            p.screenshot(path=out/('clear-'+str(w)+'.jpg'),scale='css',quality=94)
            h.gesture('End')
            p.wait_for_timeout(300)
            if game(p)['player']['aiming']:tap(p,button('aim'))
            p.wait_for_function("__rangeGame.gun.ads<=.01")
        p.evaluate('__rangeGame.mpLeaveMatch()')
        tap(p,'[data-mode=duel]')
        tap(p,'#menu-solo-game')
        p.fill('#sg-bots','0')
        tap(p,'#sg-start')
        tap(p,'[data-single=p9]')
        tap(p,'#kit-deploy')
        p.wait_for_function("__rangeGame.state==='playing'&&__rangeGame.roundTime>.7")
        assert p.locator(button('aim')).inner_text()=='速射'
        tap(p,button('aim'))
        p.wait_for_function("__rangeGame.stats.shots===6")
        p.evaluate('__rangeGame.mpLeaveMatch()')
        assert p.locator(button('aim')).text_content()=='瞄准'
        print('Rotated multi-touch, hidden model, 1x-2x toggles, secondary fire and HUD reset passed.')

def recoil(p):
    data=p.evaluate("""()=>{const g=__rangeGame,rad=Math.PI/180,f=g.feel,P=g.player
      const read=()=>({pitch:g.camera.rotation.x/rad,yaw:g.camera.rotation.y/rad,base:P.pitch/rad,kick:f.pitch/rad,deltaYaw:f.yaw/rad})
      const rows=[]
      for(const id of ['kx4','vx9','tr9','rk9'])for(const ratio of [1,0,.6,1.3]){
        gun8(id);g.settings.sens=4
        mouse8(true,2);step8(340,false)
        const start=read();mouse8(true)
        step8(765,false)
        const peak=read(),gain=.0066*4*g.lookZoomGain(g.settings.adsSens)
        const counts=Math.round((peak.pitch-start.pitch)*ratio/gain)
        document.dispatchEvent(new MouseEvent('mousemove',{movementY:counts}))
        step8(7,false)
        const stop=read()
        mouse8(false);step8(960,false)
        const settled=read()
        mouse8(false,2);step8(360,false)
        rows.push({id,ratio,start,peak,counts,stop,settled})
      }
      return rows
    }""")
    for r in data:
        stop=r['stop']['pitch']
        result=r['settled']['pitch']
        if r['ratio']>=1:assert abs(result-stop)<.04,r
        if r['ratio']<=1:assert abs(result-r['start']['pitch'])<.04,r
        if r['ratio']==0:assert stop-r['start']['pitch']>.7,r
    print('Uncompensated, partial, full and over-compensated ADS recoil passed.')

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--channel',default='msedge')
    parser.add_argument('--html',default=STANDALONE)
    args=parser.parse_args()
    out=ROOT/'output/epex-scopes'
    out.mkdir(parents=True,exist_ok=True)
    with fresh(args.channel,args.html,seed=221) as p:
        life(p,out)
        optics(p,out)
        clear(p)
        recoil(p)
        burst(p,out)
    touch(args.channel,args.html,out)
