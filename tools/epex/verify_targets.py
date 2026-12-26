"""Exercise the target editor, physical hit paths, team palettes and replay.
All input stays in a disposable headless tab, also in public release checks.
"""
from hashlib import sha256
from contextlib import contextmanager
import argparse
import json
from playwright.sync_api import sync_playwright
from lab import ROOT, STANDALONE, GUARD, play, ready, snapshot
from verify_phone import size, hit, tap, Hands
from lab import test_site

@contextmanager
def session(channel,mobile=False,public=False,*,source=None):
    with sync_playwright() as pw:
        browser=pw.chromium.launch(headless=True,channel=channel,args=['--enable-unsafe-swiftshader','--mute-audio'])
        cfg=pw.devices['iPhone 13' if channel=='chrome' else 'Pixel 5'].copy() if mobile else {}
        cfg.pop('default_browser_type',None)
        cfg.update(viewport={'width':390,'height':844} if mobile else {'width':1440,'height':810},
                   locale='zh-CN',service_workers='block')
        ctx=browser.new_context(**cfg)
        if not public:ctx.set_offline(True)
        p=ctx.new_page()
        p.set_default_timeout(18000)
        p.add_init_script(GUARD)
        errors=[]
        p.on('pageerror',lambda e:errors.append(str(e)[:220]))
        p.on('console',lambda m:errors.append(m.text[:220]) if m.type=='error' else None)
        p.on('websocket',lambda _:errors.append('websocket'))
        try:
            assert not ctx.cookies()
            response=p.goto(test_site() if public else (source or STANDALONE).resolve().as_uri()+'?test=1&nolock=1',
                            wait_until='domcontentloaded',timeout=60000)
            assert response.ok and not response.request.redirected_from
            if public:assert sha256(response.body()).digest()==sha256(STANDALONE.read_bytes()).digest()
            ready(p)
            yield p
            assert p.evaluate('!__EPEX_ERRS__.length&&!lockRequests.length&&!document.pointerLockElement&&!document.fullscreenElement')
            assert not errors,errors
        except Exception:
            print('Runtime failures',errors[:3],flush=True)
            failure=ROOT/'output'/'epex-v11'/('failure-'+channel)
            failure.mkdir(parents=True,exist_ok=True)
            if not p.is_closed():snapshot(p,failure,'failure')
            raise
        finally:
            browser.close()

def preview(p):
    p.click('#menu-operator')
    p.wait_for_function("!!__rangeGame._opPrev")
    assert p.locator('#botcolor-row .on').get_attribute('data-bot')=='coral'
    assert p.locator('#outfit-row .on').get_attribute('data-outfit')=='standard'
    snapshot(p,out,'preview')
    for view,turns in [('front',1),('side',1.5),('back',2)]:
        p.click('#operator-pop [data-view='+view+']')
        assert abs(p.evaluate('__rangeGame._opPrev.bot.model.rotation.y/Math.PI')-turns)<1e-6
        assert p.locator('#operator-pop [aria-pressed=true][data-view]').get_attribute('data-view')==view
    p.click('#operator-pop [data-view=side]')
    p.click('[data-bot=lime]')
    p.click('[data-outfit=pearl]')
    p.wait_for_function('__rangeGame._opPrev.bot.head.material.color.getHex()===0xfff9e8')
    snapshot(p,out,'side')
    p.click('#target-duck')
    p.wait_for_function('__rangeGame._opPrev.bot.crouch===1')
    assert p.get_attribute('#target-duck','aria-pressed')=='true'
    snapshot(p,out,'side-crouched')
    p.click('[data-view=front]')
    p.click('[data-bot=coral]')
    p.click('[data-bot=lime]')
    assert p.evaluate('__rangeGame._opPrev.bot.crouch===1')
    p.click('#target-duck')
    p.wait_for_function('__rangeGame._opPrev.bot.crouch===0')
    p.reload()
    ready(p)
    assert p.evaluate('[__rangeGame.settings.botColor,__rangeGame.settings.outfit]')==['lime','pearl']
    print('Preview, fixed angles, paint and head choice persist',flush=True)

def phone(p):
    tap(p,'#menu-operator')
    p.wait_for_function('!!__rangeGame._opPrev')
    tap(p,'[data-bot=orange]')
    tap(p,'[data-outfit=pearl]')
    tap(p,'[data-view=side]')
    assert p.evaluate('[__rangeGame.settings.botColor,__rangeGame.settings.outfit]')==['orange','pearl']
    hands=Hands(p)
    tap(p,'#target-duck')
    p.wait_for_function('__rangeGame._opPrev.bot.crouch===1')
    for w,h in [(390,844),(844,390),(640,360),(568,320),(740,600),(1024,768)]:
        size(p,w,h)
        p.wait_for_function("""()=>{const c=document.querySelector('#bot-preview')
          return Math.abs(c.width/c.height-c.clientWidth/c.clientHeight)<.005}""")
        for sel in ['#operator-pop .pop-close','[data-view=front]','[data-view=back]','[data-view=auto]',
                    '[data-view=side]','#target-duck','[data-bot=pink]','[data-bot=coral]','[data-outfit=slate]']:
            hit(p,sel)
        assert p.evaluate("""()=>{const e=document.querySelector('#operator-pop')
          return e.scrollWidth-e.clientWidth<=1 && e.scrollHeight-e.clientHeight<=1}""")
        if w in (390,844,568):
            p.screenshot(path=out/f'phone-{w}.jpg',quality=95,scale='css')
            yaw=p.evaluate('__rangeGame._opPrev.bot.model.rotation.y')
            hands.swipe(hit(p,'#bot-preview'),68,0)
            assert p.evaluate('__rangeGame._opPrev.bot.model.rotation.y')>yaw+.38
            tap(p,'[data-view=side]')
    tap(p,'#target-duck')
    p.wait_for_function('__rangeGame._opPrev.bot.crouch===0')
    tap(p,'#operator-pop .pop-close')
    print('Six phone/tablet layouts, side button and drag with both orientations passed',flush=True)

def motion(p):
    play(p,'polar',7,'ffa',60)
    result=p.evaluate("""()=>{
      const g=__rangeGame,P=g.player,r={guns:[],liveFrames:0,jump:0,crouch:0,slide:0,turn:0,shots:0,far:0,errors:0,death:0,samples:0}
      P.spawnProtect=60
      let time=performance.now()
      for(const b of g.bots)b.spawnProtect=.1
      for(let n=0;n<60*23;n++){
        g._time+=1/60;g.updatePlaying(1/60,time+=1000/60)
        r.liveFrames++
        for(const b of g.bots){
          if(!b.alive){r.death++;continue}
          if(!r.guns.includes(b._botGunId))r.guns.push(b._botGunId)
          if(b.crouch>.42)r.crouch++
          if(b.slideT>0)r.slide++
          if(Math.abs(b.vy)>.1)r.jump++
          if(b.flash.visible)r.shots++
          if(b.farVisuals)r.far++
          if(b.previous!=null&&Math.abs(b.previous-b.yaw)>.01)r.turn++
          b.previous=b.yaw
          b.group.updateWorldMatrix(true,true)
          const center=b.head.getWorldPosition(P.pos.clone())
          const expected=b.pos.clone();expected.y+=1.60-.38*b.crouch
          const pt=b.armR.hand.getWorldPosition(P.pos.clone())
          const expect=b.rifle.localToWorld(b.armR.handle.clone())
          r.samples++
          if(center.distanceTo(expected)>.00001||!Number.isFinite(pt.length())||pt.distanceTo(expect)>.00015||!b.model.visible){
             r.errors++
             r.first??={center:center.toArray(),expected:expected.toArray(),arm:pt.distanceTo(expect),gun:b._botGunId,model:b.model.visible}
          }
        }
      }
      return r
    }""")
    (out/'motion.json').write_text(json.dumps(result,indent=2),encoding='utf8')
    assert result["errors"]==0,result
    assert result['jump'] and result['turn'] and result['slide'] and result['shots'],result
    print('Live bots with rolling turns, jumps, slides and shooting',result,flush=True)

def lineup(p):
    play(p,'polar',5,'ffa')
    p.evaluate("""()=>{
      const g=__rangeGame, P=g.player
      P.pos.set(0,0,8);P.yaw=0;P.pitch=-.165;P.spawnProtect=0
      for(const [i,b] of g.bots.entries()){
        b.update=()=>{};b.ability=null;b.spawnProtect=0;b.setWeaponModel('vx9')
        b.pos.set((i-2)*1.12,0,4.25);b.group.position.copy(b.pos)
        b.yaw=b.model.rotation.y=[Math.PI,Math.PI+.64,Math.PI/2,0,Math.PI-.48][i]
        b.crouch=i===4?1:0;b.applyLocomotion(.18,{crouch:b.crouch});b._updateArmIK()
      }
      advanceTime(160)
    }""")
    p.wait_for_function('__rangeGame.roundTime>2.1')
    assert p.evaluate('__rangeGame.bots.every(b=>!b.ally&&b.body.material.color.getHex()===0xff394c)')
    snapshot(p,out,'directions')
    p.evaluate('__rangeGame.mpLeaveMatch()')
    p.wait_for_selector('#menu-operator:visible')

def battle(p):
    play(p,'polar',3,'tdm')
    palette=p.evaluate("""()=>{
      const g=__rangeGame,P=g.player
      g.abilityWorld.clearAll()
      P.pos.set(0,0,8);P.yaw=0;P.pitch=-.13;P.spawnProtect=0
      for(const [i,b] of g.bots.entries()){
        const update=b.update.bind(b)
        b.update=function(dt,ctx){if(!this.alive)update(dt,ctx)}
        b.ability=null;b.spawnProtect=0
        b.pos.set([0,-1.4,1.4][i],0,3.5);b.group.position.copy(b.pos)
        b.yaw=b.model.rotation.y=[Math.PI,Math.PI+.63,Math.PI-.88][i]
        b.crouch=i===2?1:0;b.applyLocomotion(.22,{crouch:b.crouch,aiming:true});b._updateArmIK()
      }
      g.slots=['vx9','kx4'];g.setWeapon('vx9',true);g.resetAmmo();g.feel.reset()
      advanceTime(240)
      return g.bots.map(b=>[b.mpLocalTeam,b.body.material.color.getHexString(),b.head.material.color.getHexString()])
    }""")
    assert palette==[[1,'81ed46','fff9e8'],[0,'30bcff','30bcff'],[1,'81ed46','fff9e8']],palette
    p.wait_for_function('__rangeGame.roundTime>2.2')
    snapshot(p,out,'team')
    report=p.evaluate("""()=>{
      const g=__rangeGame,[b,mate]=g.bots,P=g.player,data=[]
      const rayCase=(yaw,crouch,x,y,expected)=>{
        b.crouch=crouch;b.model.rotation.y=b.yaw=yaw
        b.applyLocomotion(.1,{crouch});b._updateArmIK()
        b.shield=b.hp=100;b.spawnProtect=0
        g.feel.reset();g.aiming=true
        const eye=g.camera.position.set(0,1.63,8)
        g.camera.lookAt(x,y,b.pos.z)
        g.camera.updateMatrixWorld()
        const dir=g.camera.getWorldDirection(eye.clone()), beam=g.crAimRay()
        const incoming=g.traceBotCr(mate,eye,dir)
        const classify=(on,head)=>!on?'miss':head?'head':'body'
        const held=()=>{const {time,percent}=g.review.state();return time*percent/100}
        const before=held()
        g.review.step(1/60,0)
        const observed=held()-before>1/120
        const count=g.stats.hits,heads=g.stats.heads,random=Math.random
        let fired=false
        Math.random=()=>0
        try{fired=g.tryShoot(true)}finally{Math.random=random}
        const actual=classify(g.stats.hits>count,g.stats.heads>heads)
        const result={yaw,crouch,x,y,expected,fired,actual,observed,
          beam:classify(beam.bot===b,beam.isHead),botBeam:classify(incoming.unit===b,incoming.head)}
        data.push(result)
        g.aiming=false
        advanceTime(165)
      }
      rayCase(Math.PI,0,.201,1,'body')
      rayCase(Math.PI/2,0,.201,1,'miss')
      rayCase(Math.PI/2,0,.151,1,'body')
      rayCase(.8,0,0,.074,'body')
      rayCase(1.8,0,0,1.65,'head')
      rayCase(.2,0,.151,1.65,'miss')
      rayCase(Math.PI,1,0,1.65,'miss')
      rayCase(Math.PI,1,0,1.27,'head')
      rayCase(Math.PI/2,1,.124,1.22,'head')
      rayCase(Math.PI/2,1,.134,1.22,'miss')
      rayCase(0,.5,0,1.46,'head')
      rayCase(0,.5,0,.56,'body')
      // Facing left, the folded knee and hip extend in opposite directions.
      // Shoot both new projections and the empty space on the other side.
      for(const side of [-1,1]){
        const yaw=side*Math.PI/2
        rayCase(yaw,1,-side*.23,.414,'body')
        rayCase(yaw,1, side*.13,.414,'miss')
        rayCase(yaw,1, side*.21,.665,'body')
        rayCase(yaw,1,-side*.14,.665,'miss')
      }
      return data
    }""")
    (out/'rays.json').write_text(json.dumps(report,indent=2),encoding='utf8')
    for row in report:
        assert row['fired'] and row['beam']==row['actual']==row['botBeam']==row['expected'],row
        assert row['observed']==(row['expected']!='miss'),row
    print(len(report),'shots agree with player beam, bot beam and review. Team colours OK.',flush=True)
    p.evaluate("""()=>{
      const g=__rangeGame,[b]=g.bots
      b.crouch=0;b.model.rotation.y=b.yaw=Math.PI
      b.applyLocomotion(.3,{crouch:0,pitch:.08});b._updateArmIK()
      g.aiming=false;g.feel.reset();advanceTime(250)
    }""")
    p.wait_for_timeout(720)
    p.evaluate("""()=>{
      const g=__rangeGame,[b]=g.bots
      g.player.spawnProtect=0;g.onPlayerHit(999,b.pos,false,b)
    }""")
    p.wait_for_function('__rangeGame.mpKillcamPlay&&__rangeGame._kcVictim?.group.visible&&__rangeGame._kcSoloUnits?.size===3')
    replay=p.evaluate("""()=>{
      const g=__rangeGame,v=g._kcVictim
      return {self:v.body.material.color.getHexString(),
       others:Array.from(g._kcSoloUnits.values(),r=>[r.unit.body.material.color.getHexString(),r.unit.head.material.color.getHexString()])}
    }""")
    assert replay['self']=='30bcff' and replay['others']==[e[1:] for e in palette],replay
    p.wait_for_timeout(460)
    snapshot(p,out,'killcam')
    p.wait_for_function('__rangeGame.player.alive&&!__rangeGame.mpKillcamPlay&&!__rangeGame._kcSoloUnits')
    assert p.evaluate('__rangeGame.bots.every(b=>b.group.visible&&b.model.visible)')
    print('Replay colours and return to live actors OK.',flush=True)

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--channel',choices=['chrome','msedge'],default='chrome')
    parser.add_argument('--public',action='store_true')
    parser.add_argument('--only',choices=['world','phone','all'],default='all')
    opts=parser.parse_args()
    out=ROOT/'output/epex-v8'/(('public-' if opts.public else '')+'targets-'+opts.channel)
    out.mkdir(parents=True,exist_ok=True)
    if opts.only!='phone':
        if not opts.public:
            from lab import fresh
            with fresh(opts.channel,seed=325) as page:
                motion(page)
        with session(opts.channel,public=opts.public) as page:
            lineup(page)
            preview(page)
            battle(page)
    if opts.only!='world':
        with session(opts.channel,mobile=True,public=opts.public) as page:
            phone(page)
    print('Passed',opts.channel,'public' if opts.public else 'offline',sha256(STANDALONE.read_bytes()).hexdigest())
