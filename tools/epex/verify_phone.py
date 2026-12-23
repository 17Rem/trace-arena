"""Synthetic multi-touch in an isolated mobile browser, optionally against the public site."""
from hashlib import sha256
from playwright.sync_api import sync_playwright
from lab import GUARD, STANDALONE, ROOT, ready, test_site
import argparse
import json
import math



def snapshot(p,label):
    p.wait_for_timeout(145)
    p.screenshot(path=out/(label+'.jpg'),scale='css',quality=93)


def game(p):
    return p.evaluate('JSON.parse(render_game_to_text())')


def hit(p,selector):
    result=p.locator(selector).first.evaluate("""e=>{
      const r=e.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2
      return {x,y,hit:e.contains(document.elementFromPoint(x,y))}
    }""")
    assert result['hit'],(selector,result)
    return result['x'],result['y']


def tap(p,sel):
    p.touchscreen.tap(*hit(p,sel))


def button(key):
    return '[data-tkey="'+key+'"]'


class Hands:
    def __init__(self,p):
        self.p=p
        self.c=p.context.new_cdp_session(p)

    def gesture(self,kind,*pts):
        points=[{'id':i+1,'x':x,'y':y,'radiusX':2,'radiusY':2,'force':1} for i,(x,y) in enumerate(pts)]
        self.c.send('Input.dispatchTouchEvent',{'type':'touch'+kind,'touchPoints':points})

    def offset(self,pt,dx,dy):
        x,y=pt
        if game(self.p)['viewport']['turned']:
            return x-dy,y+dx
        return x+dx,y+dy

    def swipe(self,start,dx,dy):
        finish=self.offset(start,dx,dy)
        self.gesture('Start',start)
        for step in range(1,10):
            pos=tuple(a+(b-a)*step/9 for a,b in zip(start,finish))
            self.gesture('Move',pos)
            self.p.wait_for_timeout(20)
        self.gesture('End')
        self.p.wait_for_timeout(250)


def size(p,w,h):
    p.set_viewport_size({'width':w,'height':h})
    p.wait_for_function('''([w,h])=>{
       const g=__rangeGame, v=JSON.parse(render_game_to_text()).viewport
       return v.width===Math.max(w,h)&&v.height===Math.min(w,h)&&v.turned===(h>w)
       &&g._viewWidth===v.width&&g._viewHeight===v.height&&Math.abs(g.camera.aspect-v.width/v.height)<.0001
    }''',arg=[w,h])
    p.wait_for_timeout(95)
    x,y=p.evaluate("""()=>{const b=document.querySelector('#range-canvas').getBoundingClientRect()
      return [b.width,b.height]}""")
    assert abs(x-w)<1 and abs(y-h)<1,(x,y,w,h)


def settings(p,hands):
    tap(p,'#btn-settings')
    tap(p,'[data-tabbtn=reticle]')
    tap(p,'button[data-shape=ringdot]')
    tap(p,'[data-ink="#24ffff"]')
    slider=hit(p,'#sight-size')
    hands.swipe(slider,55,0)
    chosen=game(p)['reticle']['hip']['size']
    assert chosen>32,chosen
    # Scrolling over the same control must not edit the value again.
    hands.swipe(slider,0,-130)
    assert p.locator('#settings .drawer-body').evaluate('e=>e.scrollTop')>45
    assert game(p)['reticle']['hip']['size']==chosen
    p.locator('#settings .drawer-body').evaluate('e=>e.scrollTop=0')
    tap(p,'#sight-zoom')
    assert p.locator('#sight-stage u').bounding_box()['width']<p.locator('#sight-stage').bounding_box()['width']-6
    snapshot(p,'custom-turned')
    tap(p,'[data-sight=ads]')
    tap(p,'[data-dot="#ff55c8"]')
    assert p.input_value('#optic-hex').lower()=='#ff55c8'
    assert p.evaluate('__rangeGame.dotHex===0xff55c8')
    snapshot(p,'native-turned')
    tap(p,'[data-optic=match]')
    tap(p,'#btn-settings-close')
    p.reload()
    ready(p)
    config=game(p)['reticle']
    assert config['mode']=='match' and config['hip']['size']==chosen
    assert config['hip']['color']=='#24ffff' and config['hip']['shape']=='ringdot'
    assert p.evaluate('__rangeGame.dotHex===0xff55c8')
    return chosen


def layout(p,mode,full):
    tap(p,'[data-mode="'+mode+'"]')
    tap(p,'#menu-solo-game')
    pairs=[(320,568),(360,640),(375,667),(390,844),(430,932),(720,360),(844,390),(393,851)] if full else [(390,844),(844,390),(393,851)]
    for panel,cta,label in [('#solo-pop','#sg-start','config'),('#armory','#kit-deploy','loadout')]:
        for w,h in pairs:
            size(p,w,h)
            hit(p,cta)
            if panel=='#solo-pop':
                hit(p,'#sg-mode [data-v=tdm]')
                hit(p,'#sg-map [data-v=quay]')
            else:
                hit(p,'#kit-abilities [data-skill=stim]')
                assert p.locator('#kit-abilities [data-skill=dome]').count()==int(mode=='tdm')
            dims=p.locator(panel).evaluate('e=>[e.scrollWidth-e.clientWidth,e.scrollHeight-e.clientHeight]')
            assert max(dims)<=1,(panel,w,h,dims)
            if w in [320,844]:snapshot(p,label+str(w))
        if panel=='#solo-pop':
            tap(p,'#sg-map [data-v=quay]')
            p.fill('#sg-bots','0')
        else:
            tap(p,'#kit-abilities [data-skill=stim]')
        tap(p,cta)
    p.wait_for_function("__rangeGame.state==='playing'&&__rangeGame.roundTime>.8 && __rangeGame.switchCd<=0")
    assert game(p)['mode']==mode
    return len(pairs)


def exercise(p,hands):
    snapshot(p,'game-turned')
    results=[]
    for w,h in [(393,851),(851,393),(393,851)]:
        size(p,w,h)
        for name in ['move','fire','aim','jump','crouch','swap','reload','ability','menu']:
            hit(p,button(name))
        start=game(p)['player']
        stick=hit(p,button('move'))
        fire=hit(p,button('fire'))
        forward=hands.offset(stick,0,-36)
        hands.gesture('Start',stick)
        hands.gesture('Move',forward)
        p.wait_for_timeout(175)
        hands.gesture('Start',forward,fire)
        p.wait_for_timeout(150)
        hands.gesture('Move',forward,hands.offset(fire,-33,-9))
        p.wait_for_timeout(170)
        s=game(p)['player']
        assert s['yaw']>start['yaw'] and s['pitch']>start['pitch'],(s,start)
        assert s['aiming'] and s['shots']>start['shots'],s
        assert p.locator('#crosshair .sight-ads u').is_visible()
        if not results:
            assert math.hypot(s['x']-start['x'],s['z']-start['z'])>.12
        hands.gesture('End')
        p.wait_for_function('!__rangeGame.aiming && !__rangeGame.firing && __rangeGame.gun.ads===0')
        assert p.locator('#crosshair .sight-hip u').is_visible()
        results.append([w,h,s['shots']-start['shots']])
        if w>h:snapshot(p,'game-landscape')
    tap(p,button('ability'))
    p.wait_for_function('__rangeGame.player.stimLeft>0')
    assert game(p)['player']['armor']==80
    tap(p,button('reload'))
    p.wait_for_function('__rangeGame.reloading')
    p.wait_for_function('!__rangeGame.reloading')
    tap(p,button('jump'))
    p.wait_for_function('!__rangeGame.player.onGround')
    p.wait_for_function('__rangeGame.player.onGround')
    hands.gesture('Start',hit(p,button('crouch')))
    p.wait_for_function('__rangeGame.player.crouch>.6')
    hands.gesture('End')
    p.wait_for_function('__rangeGame.player.crouch<.1')
    current=game(p)['player']['gun']
    tap(p,button('swap'))
    p.wait_for_function('__rangeGame.settings.weapon!=="'+current+'" && __rangeGame.switchCd<=0')
    tap(p,button('menu'))
    tap(p,'#pause-review')
    snapshot(p,'review')
    tap(p,'#review-close')
    tap(p,'#btn-pause-layout')
    stick=hit(p,button('move'))
    hands.swipe(stick,55,-25)
    point=hit(p,button('move'))
    assert math.dist(point,hands.offset(stick,55,-25))<2,(point,stick)
    return results


def replay(p,mode):
    # Start another match so the movement checks can keep an empty map.
    p.reload()
    ready(p)
    size(p,844,390)
    tap(p,'#btn-settings')
    tap(p,'[data-tabbtn=reticle]')
    tap(p,'[data-sight=ads]')
    tap(p,'[data-optic=native]')
    for w,h in ((844,390),(320,568),(568,320),(390,844)):
        size(p,w,h)
        hit(p,'#optic-color')
        hit(p,'#optic-hex')
        hit(p,'[data-dot="#b490ff"]')
        assert p.locator('#dot-row').evaluate('e=>e.scrollWidth<=e.clientWidth+1')
        if w==568:snapshot(p,'small-native')
    tap(p,'#btn-settings-close')
    tap(p,'[data-mode="'+mode+'"]')
    tap(p,'#menu-solo-game')
    tap(p,'#sg-map [data-v=polar]')
    p.fill('#sg-bots','1')
    tap(p,'#sg-start')
    tap(p,'#kit-deploy')
    p.wait_for_function("__rangeGame.state==='playing' && __rangeGame.roundTime>2.5")
    for w,h in ((390,844),(568,320)):
        size(p,w,h)
        p.evaluate("""()=>{
          const g=__rangeGame;g.player.spawnProtect=0
          g.onPlayerHit(999,g.bots[0].pos,false,g.bots[0])
        }""")
        p.wait_for_function('__rangeGame.mpKillcamPlay && __rangeGame.player.deathT<1.9')
        box=p.locator('#death .death-card').bounding_box()
        y,thickness=(w-box['x']-box['width'],box['width']) if h>w else (box['y'],box['height'])
        assert y>min(w,h)*.75 and y+thickness<min(w,h) and thickness<=40,box
        assert p.is_visible('#death-timer') and p.is_hidden('.death-b-hint')
        hit(p,'#death-skip')
        for name in ('pickup','move','fire','swap'):
            assert p.is_hidden(button(name)),name
        assert p.is_hidden('#weapon-hud')
        hit(p,button('menu'))
        hit(p,button('score'))
        snapshot(p,'replay-'+str(w))
        tap(p,'#death-loadout')
        p.wait_for_selector('#armory:visible')
        remain=p.evaluate('__rangeGame.player.deathT')
        assert 0<remain<2
        p.wait_for_timeout(160)
        assert p.evaluate('__rangeGame.player.deathT')==remain
        tap(p,'#kit-deploy')
        if h>w:
            tap(p,'#death-skip')
            assert p.evaluate('__rangeGame.player.alive && !__rangeGame.mpKillcam && __rangeGame.player.spawnProtect>3')
        p.wait_for_function("__rangeGame.player.alive && !document.querySelector('#death').classList.contains('on')")
        p.wait_for_timeout(260)
        assert p.evaluate('__rangeGame.player.spawnProtect>2.5')
        assert p.is_visible('#weapon-hud')
        for name in ('move','fire','swap'):hit(p,button(name))
    print('Native ADS palette, bottom countdown, touch loadout and respawn passed.',flush=True)


def run(opts):
    with sync_playwright() as pw:
        browser=pw.chromium.launch(headless=True,channel=opts.channel,args=['--enable-unsafe-swiftshader','--mute-audio'])
        config=pw.devices[opts.device].copy()
        config.pop('default_browser_type',None)
        config.update({'viewport':{'width':390,'height':844},'locale':'zh-CN','service_workers':'block'})
        ctx=browser.new_context(**config)
        if not opts.public:ctx.set_offline(True)
        p=ctx.new_page()
        p.set_default_timeout(13500)
        p.add_init_script(GUARD)
        errors=[]
        p.on('pageerror',lambda e:errors.append(str(e)[:180]))
        p.on('console',lambda m:errors.append(m.text[:180]) if m.type=='error' else None)
        p.on('websocket',lambda _:errors.append('websocket'))
        try:
            assert not ctx.cookies()
            resp=p.goto(test_site() if opts.public else STANDALONE.as_uri(),wait_until='domcontentloaded',timeout=65000)
            assert resp.ok and not resp.request.redirected_from
            signature=sha256(STANDALONE.read_bytes()).hexdigest()
            if opts.public:assert sha256(resp.body()).hexdigest()==signature
            ready(p)
            assert game(p)['viewport']=={'turned':True,'width':844,'height':390}
            assert p.evaluate("!!__rangeGame.touch")
            snapshot(p,'initial')
            hands=Hands(p)
            chosen=settings(p,hands)
            print('First paint and simulated touch swipes OK, selected size',chosen,flush=True)
            count=layout(p,opts.mode,not opts.public)
            print('Config and loadout visible in',count,'sizes.',flush=True)
            movement=exercise(p,hands)
            replay(p,opts.mode)
            assert p.evaluate('!__EPEX_ERRS__.length&&!lockRequests.length&&!document.pointerLockElement&&!document.fullscreenElement')
            assert not errors,errors
            result={'channel':opts.channel,'deviceEmulation':opts.device,'sha256':signature,'public':opts.public,
                    'mode':opts.mode,'initial':'844x390 landscape on 390x844','size':chosen,'cases':count,'shots':movement}
            (out/'report.json').write_text(json.dumps(result,indent=2),encoding='utf8')
            print('Mobile simulation passed',result,flush=True)
        except Exception:
            print('Errors',errors[:3],flush=True)
            snapshot(p,'failed')
            raise
        finally:
            browser.close()


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--channel',default='chrome',choices=['chrome','msedge'])
    parser.add_argument('--device',default='iPhone 13')
    parser.add_argument('--mode',default='ffa',choices=['ffa','tdm'])
    parser.add_argument('--public',action='store_true')
    args=parser.parse_args()
    out=ROOT/'output/epex-v8'/(('public-' if args.public else '')+'mobile-'+args.channel+'-'+args.mode)
    out.mkdir(parents=True,exist_ok=True)
    run(args)
