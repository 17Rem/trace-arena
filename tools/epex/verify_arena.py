"""Offline gameplay acceptance. All input events are confined to a disposable tab."""
from lab import fresh, play, ready, event, snapshot, ROOT
import argparse
import json

def js(p,expr):
    return p.evaluate(expr)

def save(p,name):
    snapshot(p,out,name)

def deploy(p,mode="ffa",field="court",bots=0):
    p.click(f'.trace-modes [data-mode="{mode}"]')
    p.click('#menu-solo-game')
    assert p.locator('#sg-mode .on').get_attribute('data-v')==mode
    p.click(f'#sg-map [data-v="{field}"]')
    p.fill('#sg-bots',str(bots))
    p.fill('#sg-kill','20')
    p.click('#sg-start')
    assert p.is_visible('#armory')
    assert js(p,'__rangeGame.state')=='menu'
    clock=js(p,'__rangeGame.roundTime')
    js(p,'advanceTime(4500)')
    assert js(p,'__rangeGame.roundTime')==clock
    assert p.locator('#kit-weapons [data-gun]').count()==8
    assert p.locator('#kit-abilities [data-skill="dome"]').count()==int(mode=='tdm')
    assert p.locator('#kit-abilities button').count()==(5 if mode=='tdm' else 4)

def enter(p):
    p.click('#kit-deploy')
    p.wait_for_function("__rangeGame.state==='playing' && __rangeGame.roundTime>.55 && __rangeGame.switchCd<=0")
    assert not js(p,"__rangeGame.traceModal")

def leave(p):
    js(p,"__rangeGame.mpLeaveMatch()")
    p.wait_for_selector('#menu-solo-game:visible')

def kit(p):
    deploy(p,bots=7)
    p.click('#kit-back')
    assert p.is_visible('#solo-pop')
    p.click('#sg-start')
    p.keyboard.press('Escape')
    assert p.is_visible('#solo-pop')
    p.click('#sg-start')
    p.click('.kit-random')
    assert len(set(js(p,'__rangeGame.armory.state().guns')))==2
    p.click('[data-slot="0"]')
    p.click('[data-gun="rk9"]')
    p.click('[data-slot="1"]')
    p.click('[data-gun="sg12"]')
    p.click('[data-skill="stim"]')
    p.click('#kit-swap')
    assert js(p,'__rangeGame.armory.state().guns')==['sg12','rk9']
    p.click('#kit-swap')
    save(p,'kit-ffa')
    enter(p)
    assert js(p,"__rangeGame.abilityId()==='stim' && __rangeGame.slots.join()==='rk9,sg12' && __rangeGame.gun.current==='rk9'")
    assert js(p,"__rangeGame.bots.every(b=>b.ability!=='dome')&&__rangeGame.bots.some(b=>b.ability==='stim')")
    p.keyboard.press('2')
    p.wait_for_function("__rangeGame.gun.current==='sg12' && !__rangeGame.gun.swapping()")
    leave(p)
    deploy(p,'tdm',bots=7)
    p.click('[data-skill="dome"]')
    p.click('[data-slot="1"]')
    p.click('[data-gun="sr50"]')
    save(p,'kit-tdm')
    enter(p)
    assert js(p,"__rangeGame.bots.some(b=>b.ability==='dome') && __rangeGame.abilityId()==='dome'")
    js(p,"__rangeGame.bots.forEach(b=>{b.update=()=>{};b.ability=null})")
    p.keyboard.down('q')
    p.wait_for_function("__rangeGame.abilityHeld")
    p.keyboard.up('q')
    p.wait_for_function('__rangeGame.abilityWorld.domes.length>0')
    save(p,'dome')
    leave(p)
    p.reload();ready(p)
    assert p.locator('#trace-session,#drill-start,[data-path]').count()==0
    for mode,pair,skill in [('ffa',['rk9','sg12'],'stim'),('tdm',['vx9','sr50'],'dome')]:
        deploy(p,mode)
        selected=js(p,"__rangeGame.armory.state()")
        assert selected['guns']==pair and selected['ability']==skill,selected
        enter(p)
        assert js(p,"__rangeGame.abilityId()")==skill
        leave(p)
    # Tamper with the saved ability from an older build. FFA deployment
    # sanitises it and the runtime cannot throw a dome via a stale field.
    js(p,"localStorage.setItem('trace.kit.ffa',JSON.stringify({guns:['x','kx4'],ability:'dome'}))")
    p.reload();ready(p)
    deploy(p)
    assert js(p,"__rangeGame.armory.state().ability==='stim'")
    enter(p)
    assert js(p,"()=>{const g=__rangeGame;g.matchKit.ability='dome';g.settings.ability='dome';g._abilityFire();return g.abilityId()==='stim'&&g.abilityWorld.projectiles.length===0}")
    leave(p)
    print('Mode-specific loadouts, cancellation, remapping, profile reload and live TDM dome passed.',flush=True)

def stim(p):
    deploy(p)
    p.click('[data-skill="stim"]')
    enter(p)
    results=js(p,"""()=>{
      const g=__rangeGame,a=g.player,states=[]
      function press(armor,hp){
        g.keys.clear();g._stimDown=false;a.stimLeft=a.stimCd=0;a.shield=armor;a.hp=hp
        window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyQ',bubbles:true}))
        window.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyQ',bubbles:true}))
        advanceTime(100)
        states.push([a.shield,a.hp,Math.round(a.stimLeft*10),Math.round(g.abilityCdLeft()*10)])
      }
      for(const row of [[0,20],[12,8],[12,8.75],[20,1],[0,21],[8,30],[50,100]])press(...row)
      return states
    }""")
    assert results==[[0,20,0,0],[12,8,0,0],[12,8.75,0,0],[0,1,29,159],[0,1,29,159],[0,18,29,159],[30,100,29,159]],results
    p.wait_for_timeout(320)
    save(p,'stim')
    p.keyboard.press('q')
    assert js(p,"__rangeGame.player.shield===30")
    sample=js(p,"""()=>{
      const g=__rangeGame,a=g.player
      a.shield=100;a.hp=100;a.stimLeft=a.stimCd=0;g._stimDown=false
      g.world.obstacles=[];a.pos.set(0,0,6);a.yaw=0;g.keys.clear();g.keys.add('KeyD')
      advanceTime(900)
      const start={speed:a.speed,fov:g.camera.fov}
      g.keys.add('KeyQ')
      advanceTime(1000)
      const peak={speed:a.speed,fov:g.camera.fov,left:a.stimLeft}
      advanceTime(1990)
      const last=a.stimLeft
      advanceTime(10)
      const end=a.stimLeft
      g.keys.delete('KeyD')
      advanceTime(13000)
      const after=[a.shield,a.hp,g.abilityCdLeft()]
      g.keys.delete('KeyQ');advanceTime(30)
      g.keys.add('KeyQ');advanceTime(20)
      const paid=[a.shield,a.hp]
      g.keys.clear()
      return {start,peak,last,end,after,paid}
    }""")
    assert abs(sample['peak']['speed']/sample['start']['speed']-1.15)<.002,sample
    assert abs(sample['start']['fov']-sample['peak']['fov'])<.001,sample
    assert abs(sample['last']-.01)<1e-5 and sample['end']==0,sample
    assert sample['after']==[80,100,0] and sample['paid']==[60,100],sample
    js(p,"()=>{let g=__rangeGame,a=g.player;a.pos.set(0,0,16);a.spawnProtect=0;a.stimLeft=a.stimCd=0;a.hp=10;a.shield=10;advanceTime(35)}")
    p.wait_for_timeout(320)
    assert '不足' in p.locator('#ability-slot').inner_text()
    save(p,'stim-denied')
    leave(p)
    print('Quick-tap, held key, 16s cooldown, shield and HP, simulated movement',sample,flush=True)

def sights(p):
    deploy(p)
    enter(p)
    rows=js(p,"""()=>{
      const g=__rangeGame,canvas=g.canvas,out=[]
      const key=(button,down)=>canvas.dispatchEvent(new MouseEvent(down?'mousedown':'mouseup',{bubbles:true,button,buttons:down?1<<button:0}))
      const right=down=>key(2,down),left=down=>key(0,down)
      const step=n=>{for(let f=0;f<n;f++){g._time+=1/60;g.updatePlaying(1/60,performance.now()+f*1000/60)}}
      for(const mode of ['hold','toggle'])for(const id of Object.keys(g._capacity).filter(id=>id!=='kn')){
        g.settings.aimMode=mode;g.activeSlot=0;g.slots=[id,id==='vx9'?'kx4':'vx9']
        g.aiming=g._aimDown=false;g.cancelReload();g.setWeapon(id,true)
        g.resetAmmo();g.feel.reset();g.cr7CdUntil=0
        step(42)
        g.ammo[id].mag=id==='cr7'?2:1
        right(true);if(mode==='toggle')right(false)
        step(18)
        const zoomed=g.gun.ads
        const before=g.stats.shots
        left(true)
        if(id==='cr7')for(let i=0;i<120&&g._crHeld;i++)step(1)
        const empty=[g.ammo[id].mag,g.aiming||false]
        step(13)
        const unzoomed=[g.gun.ads,g.camera.fov]
        step(25)
        left(false)
        step(30)
        const reload=[!!g.reloading,g.gun.ads]
        if(id==='sg12'){for(let j=0;j<550&&g.reloading;j++)step(1)}
        else g.finishReload()
        step(16)
        const refilled=[g.ammo[id].mag,g.gun.ads]
        right(false)
        if(mode==='toggle'){
          right(true);right(false);step(15)
          if(g.gun.ads<.99)throw Error('Re-scope failed '+id)
          right(true);right(false)
        }
        step(15)
        out.push({id,mode,zoomed,empty,unzoomed,reload,refilled,shots:g.stats.shots-before})
      }
      return out
    }""")
    (out/'empty.json').write_text(json.dumps(rows,indent=2),encoding='utf8')
    assert len(rows)==16
    for r in rows:
        assert r['zoomed']==1 and r['shots']==1 and r['empty']==[0,False],r
        assert r['unzoomed'][0]==0 and abs(r['unzoomed'][1]-70.533)<.01,r
        assert r['reload']==[True,0],r
        assert r['refilled'][0]>0 and r['refilled'][1]==(1 if r['mode']=='hold' else 0),r
    unusual=js(p,"""()=>{
      const g=__rangeGame,c=g.canvas
      const press=(button,down)=>c.dispatchEvent(new MouseEvent(down?'mousedown':'mouseup',{bubbles:true,button}))
      const start=id=>{
        g.cancelReload();g.aiming=g._aimDown=false
        g.settings.aimMode='toggle';g.activeSlot=0;g.slots=[id,'kx4']
        g.setWeapon(id,true);g.resetAmmo();g.feel.reset();g.cr7CdUntil=0
        advanceTime(750);g.ammo[id].mag=1
      }
      const read=()=>[g.ammo[g.slots[0]].mag,!!g.aiming,g.gun.ads]
      start('cr7')
      press(2,true);press(2,false);advanceTime(300)
      press(0,true);advanceTime(200)
      const charging=read()
      press(0,false);advanceTime(240)
      const cancelled=read()
      start('vx9')
      const b=g.touch?.root?.querySelector('[data-tkey="aim"]')
      if(b){b.classList.add('pressed');g.touch._toggled.add('aim')}
      g.touchAction('aim',true,{key:'aim',toggle:true})
      advanceTime(340)
      const before=read()
      g.touchAction('fire',true,{key:'fire'});g.touchAction('fire',false,{key:'fire'})
      advanceTime(240)
      const after=read()
      return {charging,cancelled,before,after,touch:g._touchAimToggled.size,pressed:!!b?.classList.contains('pressed')}
    }""")
    assert unusual=={'charging':[0,True,1],'cancelled':[0,False,0],
        'before':[1,True,1],'after':[0,False,0],'touch':0,'pressed':False},unusual
    leave(p)
    print('ADS on 8 guns × hold/toggle, empty shot, shotgun inserts, short CR beam, touch toggle, re-aim passed.',flush=True)

def tactics(p):
    for mode,skill,effect in [('ffa','smoke','smokes'),('tdm','updraft','updrafts')]:
        deploy(p,mode)
        p.click(f'[data-skill="{skill}"]')
        enter(p)
        assert js(p,'__rangeGame.abilityId()')==skill
        p.keyboard.down('q')
        p.wait_for_function('__rangeGame.abilityHeld')
        p.keyboard.up('q')
        p.wait_for_function(f'__rangeGame.abilityWorld.{effect}.length>0')
        assert js(p,'__rangeGame.abilityWorld.domes.length===0 && __rangeGame.abilityCdLeft()>0')
        p.keyboard.press('F2')
        p.click('#pause-review')
        js(p,'window.timerBefore=__rangeGame.roundTime')
        p.wait_for_timeout(380)
        assert js(p,'timerBefore===__rangeGame.roundTime')
        p.click('#review-close')
        p.click('#btn-resume')
        assert js(p,'__rangeGame.abilityCdLeft()>0')
        leave(p)
    print('Smoke, updraft and live review pause passed.',flush=True)

def observation(p):
    """Test filtering against real-mode actors, geometry, smoke, shields and ADS."""
    play(p,'court',5,'tdm')
    log=js(p,"""()=>{
      const g=__rangeGame,P=g.player
      P.pos.set(0,0,16);P.yaw=0;P.pitch=-.037;P.spawnProtect=0
      for(const [i,b] of g.bots.entries()){
        b.update=()=>{};b.ability=null;b.spawnProtect=0;b.alive=true;b.hp=b.maxHp=100
        b.shield=b.maxShield=100;b.plateT=0;b.crouch=0;b.pos.set(8+i,0,5)
        b._updateSpheres();b.group.position.copy(b.pos)
      }
      const ally=g.bots.find(b=>g.mpLocalBotTeam(b)===0)
      const enemy=g.bots.find(b=>g.mpLocalBotTeam(b)===1)
      const report={}
      g.feel.reset()
      const measure=(id,dt=.4)=>{
        const {time}=g.review.state()
        advanceTime(dt*1000)
        report[id]=Math.round(1000*(g.review.state().time-time))
      }
      const button=down=>g.canvas.dispatchEvent(new MouseEvent(down?'mousedown':'mouseup',
        {bubbles:true,button:2,buttons:down?2:0}))
      ally.pos.x=0
      button(true)
      measure('teammate')
      enemy.pos.x=0;enemy.spawnProtect=2
      measure('protected')
      enemy.spawnProtect=0
      measure('enemy')
      g.world.obstacles.push({x:0,z:9,hw:2,hd:.55,h:4})
      measure('wall')
      g.world.obstacles.pop()
      g.abilityWorld.spawnDome(enemy.pos.clone(),1)
      measure('dome')
      g.abilityWorld.clearAll()
      g.abilityWorld.spawnSmoke(P.pos.clone().set(0,0,8),1.1)
      measure('smoke')
      g.onBotHit(enemy,{point:enemy.pos.clone()},false,12)
      measure('confirmed')
      enemy.plateT=0
      measure('expired')
      g.abilityWorld.clearAll()
      button(false)
      measure('idle')
      button(true)
      measure('again')
      button(false)
      report.match=g.review.state()
      return report
    }""")
    assert all(log[k]==0 for k in ['teammate','protected','wall','dome','smoke','expired','idle']),log
    assert all(log[k]==400 for k in ['enemy','confirmed','again']),log
    assert log['match']['percent']==100 and log['match']['streak']==.4,log
    js(p,'()=>{const g=__rangeGame; g.bots[0].kills=g.goal}')
    p.wait_for_selector('#mp-end:visible')
    p.click('#local-review')
    assert '团队竞技' in p.locator('#review-context').inner_text()
    assert js(p,'__rangeGame.review.state().parts')==3
    save(p,'team-review')
    p.click('#review-close')
    p.click('#local-replay')
    assert p.is_visible('#armory') and p.is_visible('[data-skill=dome]')
    enter(p)
    assert js(p,'__rangeGame.review.state().time')==0
    leave(p)
    print('TDM crosshair, ally, protection, smoke, dome and wall measurements in ms',log,flush=True)

def layout(p):
    deploy(p,'tdm',bots=5)
    sizes=[(1920,1080),(1366,768),(1024,576),(844,390),(680,650),(390,844),(320,640)]
    p.click('[data-gun="cr7"]')
    p.click('[data-slot="1"]')
    p.click('[data-gun="tr9"]')
    p.click('[data-skill="stim"]')
    def check(sel):
        for w,h in sizes:
            p.set_viewport_size({'width':w,'height':h})
            d=p.locator(sel)
            d.evaluate('e=>e.scrollTop=0')
            extra=d.evaluate("""e=>{
              const items=[e,...e.querySelectorAll('button,b,small,dd,span')]
              const rect=e.getBoundingClientRect()
              return [Math.round(rect.width),Math.round(rect.height),e.scrollHeight-e.clientHeight,
                items.filter(el=>el.clientWidth&&el.scrollWidth>el.clientWidth+1).map(el=>[el.tagName,el.id,el.scrollWidth-el.clientWidth])]
            }""")
            assert not extra[-1] and extra[0]<=w and extra[1]<=h,(sel,w,h,extra)
            if w>=680:
                assert extra[2]<2,(sel,w,h,extra)
            save(p,sel[1:]+'-'+str(w))
    check('#armory')
    p.set_viewport_size({'width':1280,'height':720})
    p.keyboard.press('Escape')
    p.click('#sg-start')
    enter(p)
    js(p,"""()=>{
      const g=__rangeGame
      for(const [i,b] of g.bots.entries()){
        b.update=()=>{}; b.ability=null; b.spawnProtect=0
        b.pos.set(i+8,0,1)
      }
      const b=g.bots.find(b=>g.mpLocalBotTeam(b)===1)
      b.pos.set(0,0,6); b._updateSpheres()
      const P=g.player
      P.pos.set(0,0,16); P.yaw=0; P.pitch=-.032; P.spawnProtect=0
      g.feel.reset()
      g.canvas.dispatchEvent(new MouseEvent('mousedown',{bubbles:true,button:2,buttons:2}))
      advanceTime(880)
      g.canvas.dispatchEvent(new MouseEvent('mouseup',{bubbles:true,button:2}))
    }""")
    p.keyboard.press('F2')
    p.click('#pause-review')
    assert p.is_visible('#trace-motion')
    check('#match-review')
    print('Loadout selection and review layout passed',sizes,flush=True)

def respawn(p):
    deploy(p,bots=3)
    enter(p)
    js(p,"""()=>{
      const g=__rangeGame
      for(const [i,b] of g.bots.entries()){
        const update=b.update.bind(b)
        b.update=function(dt,ctx){if(!this.alive)update(dt,ctx)}
        b.ability=null;b.spawnProtect=0
      }
    }""")
    p.wait_for_function('__rangeGame.roundTime>2.3')
    result=js(p,"""async()=>{
      const g=__rangeGame,P=g.player,[b0,b1]=g.bots
      g.player.spawnProtect=0
      const times={},at=performance.now(),start=g.roundTime
      g.onBotHit(b1,{point:b1.pos.clone()},false,1000)
      g.onPlayerHit(999,b0.pos,false,b0)
      times.initial=[P.deathT,b1.deadT,document.getElementById('death-timer').textContent]
      times.replay=g.mpKillcam?.clip.totalMs
      times.fatal=false
      while((!P.alive || !b1.alive) && performance.now()-at<5000){
        if(g.mpKillcam?.deadTriggered)times.fatal=true
        if(g.mpKillcamPlay)times.played=true
        await new Promise(requestAnimationFrame)
        if(P.alive&&!times.player)times.player=g.roundTime-start
        if(b1.alive&&!times.bot)times.bot=g.roundTime-start
      }
      times.wall=(performance.now()-at)/1000
      times.shields=[P.spawnProtect,b1.spawnProtect]
      times.done=!!(P.alive&&b1.alive&&!g.mpKillcam&&!g.mpKillcamPlay&&!document.querySelector('#death').classList.contains('on'))
      return times
    }""")
    print('In-game/real-time death and return',result,flush=True)
    assert result['initial']==[3,0,'3.0'] and result['replay']==3000 and result['played'] and result['fatal'],result
    assert result['done'] and all(2.99999<=result[k]<3.051 for k in ['player','bot']),result
    assert all(3.44<t<=3.5 for t in result['shields']),result
    p.wait_for_timeout(300)
    assert js(p,"+document.getElementById('kc-fade').style.opacity===0")
    # Use the real B key during the second death, while a recorded killcam is playing.
    p.wait_for_timeout(550)
    js(p,"""()=>{const g=__rangeGame;g.player.spawnProtect=0;g.onPlayerHit(999,g.bots[0].pos,false,g.bots[0])}""")
    p.wait_for_function("__rangeGame.mpKillcamPlay")
    assert p.is_hidden('#weapon-hud') and p.is_hidden('#ability-slot') and p.is_visible('#death-timer')
    assert 'BOT-' in p.inner_text('#death .ov-kicker')
    save(p,'killcam')
    p.keyboard.press('b')
    assert p.is_visible('#armory')
    assert p.locator('#kit-abilities [data-skill="dome"]').count()==0
    frozen=js(p,"__rangeGame.player.deathT")
    p.click('[data-gun="rk9"]')
    p.click('[data-slot="1"]')
    p.click('[data-gun="p9"]')
    p.click('[data-skill="grapple"]')
    save(p,'redeploy')
    js(p,"advanceTime(5500)")
    assert js(p,"__rangeGame.player.deathT")==frozen
    p.click('#kit-deploy')
    p.wait_for_function("__rangeGame.player.alive && __rangeGame.gun.current==='rk9' && __rangeGame.switchCd<=0")
    assert js(p,"__rangeGame.slots.join()==='rk9,p9' && __rangeGame.abilityId()==='grapple'")
    p.wait_for_timeout(300)
    save(p,'respawn')
    event(p,True)
    p.wait_for_function("__rangeGame.ammo.rk9.mag<__rangeGame._capacity.rk9")
    event(p,False)
    p.keyboard.press('q',delay=100)
    p.wait_for_function('__rangeGame.grapple.active||__rangeGame.abilityCdLeft()>0',timeout=2400)
    leave(p)
    # Without killcam footage or ragdoll physics, use exact simulated steps.
    deploy(p,'tdm',bots=1)
    enter(p)
    strict=js(p,"""()=>{
      const g=__rangeGame,P=g.player,b=g.bots[0],out=[]
      b.setRagdolls(false)
      for(const fps of [30,60,144,240]){
        g._kcHardReset();P.spawnProtect=b.spawnProtect=0
        g.onBotHit(b,{point:b.pos.clone()},false,1000)
        g.onPlayerHit(999,b.pos)
        let time=performance.now()
        const frame=()=>{g._time+=1/fps;g.updatePlaying(1/fps,time+=1000/fps)}
        for(let i=0;i<3*fps-1;i++)frame()
        const row=[fps,P.alive,b.alive,P.deathT,b.deadT]
        frame()
        out.push([...row,P.alive,b.alive])
      }
      return out
    }""")
    for fps,a,b,remaining,t,c,d in strict:
        assert not a and not b and abs(remaining-1/fps)<1e-5 and abs(t-3+1/fps)<1e-5 and c and d,strict
    leave(p)
    (out/'respawn.json').write_text(json.dumps({'realtime':result,'steps':strict},indent=2),encoding='utf8')
    print('Death loadout, respawn and both shot/skill input after respawn. 30/60/144/240 Hz passed.',flush=True)

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--channel',default='chrome')
    parser.add_argument('--only',default='all')
    args=parser.parse_args()
    out=ROOT/'output/epex-v8'/('arena-'+args.channel)
    out.mkdir(exist_ok=True,parents=True)
    for test in [kit,stim,sights,tactics,respawn,observation,layout]:
        if args.only not in ('all',test.__name__):continue
        with fresh(args.channel,seed=135) as p:
            try:test(p)
            except Exception:
                save(p,test.__name__+'-failure')
                raise
    print('All inputs synthetic. No external requests or device capture.')
