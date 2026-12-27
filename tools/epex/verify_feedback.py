"""Check hip/ADS feedback and the respawn strip without touching the OS cursor."""
import argparse
from base64 import b64encode
import json
from lab import ROOT, fresh, play, ready, event, snapshot


def open_editor(p):
    p.click('#btn-settings')
    p.click('[data-tabbtn=reticle]')


def feedback(p,out):
    open_editor(p)
    p.click('[data-ink="#24ffff"]')
    p.click('[data-sight=ads]')
    p.click('[data-optic=own]')
    p.click('[data-shape=ringdot]')
    p.click('[data-ink="#70ff57"]')
    p.click('#btn-settings-close')
    play(p,'polar',1)
    p.evaluate("""()=>{
      const g=__rangeGame,b=g.bots[0]
      b.update=()=>{};b.ability=null;b.spawnProtect=g.player.spawnProtect=0
      g.player.pos.set(0,0,6);g.player.yaw=0;g.player.pitch=-.05
      b.pos.set(0,0,2);b.group.position.copy(b.pos)
      advanceTime(650)
    }""")
    for aim in (False,True):
        if aim:
            event(p,True,2)
            p.wait_for_function('__rangeGame.gun.ads===1')
        # Exercise the actual shot and HUD dispatch, including repeated hits.
        label='ads' if aim else 'hip'
        p.evaluate("""()=>{
          const g=__rangeGame,b=g.bots[0];b.hp=b.shield=100
          g.player.yaw=0;g.player.pitch=-.05;g.feel.reset()
          advanceTime(400)
        }""")
        event(p,True)
        p.wait_for_function("document.getElementById('hitmark').classList.contains('show')")
        snapshot(p,out,label+'-impact')
        event(p,False)
        colors=p.evaluate("""label=>{
          const g=__rangeGame, sight=document.querySelector('.crosshair .sight-'+label)
          const x=document.getElementById('hitmark')
          return [0,1,2,3,0].map(kind=>{
            const head=!!(kind&1),kill=!!(kind&2)
            g.hud.hit(head,kill)
            const color=head?'rgba(255, 49, 68, 0.82)':'rgb(255, 255, 255)'
            return [getComputedStyle(sight).color,getComputedStyle(sight.querySelector('em')).backgroundColor,
              [...x.children].every(i=>getComputedStyle(i).backgroundColor===color),
              x.classList.contains('show'),getComputedStyle(sight).display]
          })
        }""",label)
        expected='rgb(112, 255, 87)' if aim else 'rgb(36, 255, 255)'
        assert all(a==b==expected and correct and show and display!='none'
                   for a,b,correct,show,display in colors),(label,colors)
        p.wait_for_function("!document.getElementById('hitmark').classList.contains('show')")
    event(p,False,2)
    print('Hip and independent ADS keep their color during hits, headshots and kills. Hit X expires.')


def native(p,out):
    open_editor(p)
    p.click('[data-sight=ads]')
    p.click('[data-optic=native]')
    p.fill('#optic-color','#000000')
    assert p.evaluate('__rangeGame.dotHex')==0
    p.click('[data-dot=teal]')
    assert p.is_visible('#optic-hex') and p.is_visible('#optic-color')
    assert p.input_value('#optic-hex').lower()=='#63e0c4'
    p.fill('#optic-hex','04ff69')
    p.press('#optic-hex','Enter')
    assert p.input_value('#optic-color')=='#04ff69'
    p.fill('#optic-hex','xyz')
    p.press('#optic-hex','Enter')
    assert p.input_value('#optic-hex').lower()=='#04ff69'
    p.click('[data-optic=own]')
    p.click('[data-optic=native]')
    assert p.input_value('#optic-hex').lower()=='#04ff69'
    snapshot(p,out,'native-color')
    p.click('#btn-settings-close')
    p.reload()
    ready(p)
    assert p.evaluate('__rangeGame.dotHex')==0x04ff69
    play(p,'polar',0)
    # The native sniper glass and revolver use the WebGL reticle. The five
    # open sights composite their marks above the new 3D housings. Check the
    # final composite in both cases and the raw glass pixels where present.
    def centre():
        png=p.screenshot(clip=dict(x=636,y=356,width=8,height=8),type='png')
        return p.evaluate("""async src=>{
          const img=new Image()
          img.src=src;await img.decode()
          const ctx=document.createElement('canvas').getContext('2d')
          ctx.drawImage(img,0,0)
          return Array.from(ctx.getImageData(3,3,2,2).data)
        }""",'data:image/png;base64,'+b64encode(png).decode())
    def green(pixels):
        return all(pixels[i+1]>max(pixels[i],pixels[i+2])+35 for i in range(0,len(pixels),4))
    p.evaluate('__rangeGame.matchKit.clear[0]=true')
    event(p,True,2)
    p.wait_for_function("__rangeGame.gun.ads===1 && __rangeGame.scopes.hideModel('vx9')")
    p.wait_for_selector('#fitted-mark circle:visible')
    pixels=centre()
    assert green(pixels),pixels
    event(p,False,2)
    p.wait_for_function('__rangeGame.gun.ads===0')
    print('Gun-free sight shows the configured green dot in the page composite.')
    samples=[]
    ids=p.evaluate("Object.keys(__rangeGame._capacity).filter(id=>id!=='kn')")
    for id in ids:
        p.evaluate("""id=>{
          const g=__rangeGame
          g.player.pos.set(0,0,6);g.player.yaw=0;g.player.pitch=-.08
          g.activeSlot=0;g.slots=[id,id==='vx9'?'kx4':'vx9']
          g.matchKit={guns:g.slots,clear:[false,false],optics:['native','native']}
          g.setWeapon(id,true);g.resetAmmo();g.feel.reset()
          advanceTime(720)
        }""",id)
        event(p,True,2)
        p.wait_for_function("__rangeGame.gun.ads===1")
        for blur in (True,False):
            state=p.evaluate("""([id,blur])=>{
              const g=__rangeGame,a=g.gun
              const mark=a.guns[id].userData.dot
              g.settings.gfx.adsBlur=blur;g.render()
              const gl=g.renderer.getContext(),px=new Uint8Array(4)
              gl.readPixels(gl.drawingBufferWidth>>1,gl.drawingBufferHeight>>1,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px)
              return [id,blur,a.ads,mark.visible,mark.material.color.getHexString(),g.scopes.state().frame,Array.from(px)]
            }""",[id,blur])
            pixels=centre()
            samples.append([*state,pixels])
            assert state[2:5]==[1,True,'04ff69'],state
            if id in ('p9','cr7','sr50'):
                assert not state[5] and green(state[6]),state
            else:
                assert state[5]=='native' and p.is_visible('#fitted-mark circle'),state
            assert green(pixels),(state,pixels)
        event(p,False,2)
        p.wait_for_function('__rangeGame.gun.ads===0')
    (out/'native-pixels.json').write_text(json.dumps(samples,indent=1),encoding='utf8')
    assert len(samples)==16
    print('Native ADS hex persisted, all guns rendered green in both passes.')


def death(p,out):
    play(p,'polar',3)
    p.wait_for_function('__rangeGame.roundTime>2.3')
    p.evaluate("""()=>{
      const g=__rangeGame;g.player.spawnProtect=0
      g.onPlayerHit(999,g.bots[0].pos,false,g.bots[0])
    }""")
    p.wait_for_function('__rangeGame.mpKillcamPlay && __rangeGame.player.deathT<1.8')
    snapshot(p,out,'replay')
    box=p.locator('#death .death-card').bounding_box()
    height=p.viewport_size['height']
    assert box['y']>height*.75 and box['y']+box['height']<=height and box['height']<=48,box
    assert p.is_visible('#death-timer') and p.is_visible('.death-b-hint')
    p.wait_for_function("__rangeGame.player.alive && !document.getElementById('death').classList.contains('on')")
    print('Unobstructed replay, compact countdown, loadout hint and respawn OK.',box)


def observatory(p,out):
    # The final hit can stop simulation before the exit animation runs.
    # Track all actor meshes, including detached debris on older builds.
    play(p,'polar',1)
    for action in ('replay','home','leave'):
        count=p.evaluate("""finish=>{
          const g=__rangeGame,b=g.bots[0]
          b.setRagdolls(true);b.spawnProtect=0
          b.pos.set(0,0,2.35);b.group.position.copy(b.pos)
          if(finish)g.stats.kills=g.kills=g.goal-1
          g.onBotHit(b,{point:b.pos.clone()},true,500)
          window.debris=[...(b.physics?.parts||[]),...(b.physics?.joints||[])].map(o=>o.mesh)
          b.model.traverse(o=>{if(o.isMesh)debris.push(o)})
          window.previousActor=b
          if(!finish)g.mpLeaveMatch()
          return debris.length
        }""",action!='leave')
        assert count>0
        if action!='leave':
            p.wait_for_selector('#mp-end:visible')
            p.click('#local-'+action)
        if action=='replay':
            p.click('#kit-deploy')
            p.wait_for_function("__rangeGame.state==='playing' && __rangeGame.roundTime>.65")
        elif action=='home':
            play(p,'quay',3,'tdm')
        else:
            play(p,'polar',0)
        remains=p.evaluate("""()=>{
          const scene=new Set()
          __rangeGame.scene.traverse(o=>scene.add(o))
          return [debris.filter(o=>scene.has(o)).length,!!previousActor.physics,
            !!previousActor.group.parent,document.querySelector('#banner').classList.contains('show')]
        }""")
        assert remains==[0,False,False,False],(action,count,remains)
        print(action,'removed all',count,'actor meshes.')
    p.evaluate("""()=>{
      const g=__rangeGame;g.player.pos.set(0,0,8);g.player.yaw=0;g.player.pitch=-.05;advanceTime(200)
    }""")
    assert p.evaluate('__rangeGame.bots.length')==0
    snapshot(p,out,'observatory-after')


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--channel',default='chrome')
    cases=(feedback,native,death,observatory)
    parser.add_argument('--only',choices=[fn.__name__ for fn in cases])
    args=parser.parse_args()
    out=ROOT/'output'/'epex-v8'/args.channel
    out.mkdir(parents=True,exist_ok=True)
    for check in cases:
        if not args.only or args.only==check.__name__:
            with fresh(channel=args.channel,seed=513) as page:
                check(page,out)
