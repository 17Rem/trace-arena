"""Single-weapon deathmatch. Only synthetic input in an isolated browser."""
import argparse
from lab import ROOT,STANDALONE,fresh,snapshot,event,play,ready
from verify_arsenal import RIG
from verify_arena import deploy,enter,leave

def pick(p,id):
    p.click(f'[data-single={id}]')
    p.click('#kit-deploy')

def audition(p,out):
    monitor="""()=>{const k=__rangeGame.audio
      return {group:k._groups['duel-demo']?.length||0,mode:!!k.duelMode,
        takes:Object.values(k.duelBank||{}).reduce((n,v)=>n+v.remote+v.local,0),
        selection:JSON.parse(render_game_to_text()).kit.guns,
        playing:document.querySelector('#single-listen').getAttribute('aria-pressed')}
    }"""
    listen=p.locator('#single-listen')
    for id,n in [('kx4',6),('p9',7),('rk9',2),('sr50',5)]:
        p.click('[data-single='+id+']')
        assert p.evaluate(monitor)['group']==0
        listen.click()
        status=p.evaluate(monitor)
        assert 0<status['group']<=n and status['selection']==[id],status
        assert status['playing']=='true' and not status['mode'] and status['takes']==0
        if id=='kx4':
            listen.click()
            assert not p.evaluate(monitor)['group']
        if id=='sr50':
            snapshot(p,out,'listen')
            p.wait_for_function("document.querySelector('#single-listen').getAttribute('aria-pressed')==='false'")
            assert not p.evaluate(monitor)['group']
    p.evaluate('__rangeGame.audio.localVolume=0')
    listen.click()
    assert listen.inner_text()=='当前静音' and not p.evaluate(monitor)['group']
    p.evaluate('__rangeGame.audio.localVolume=1')
    listen.click()
    p.keyboard.press('Escape')
    p.wait_for_function("!__rangeGame.audio._groups['duel-demo']?.length")
    assert p.is_visible('#solo-pop')
    p.click('#sg-start')
    print('All four loadout auditions, switching, stop, mute and Escape passed.',flush=True)

def life(p,out):
    p.click('.trace-modes [data-mode=duel]')
    p.click('#menu-solo-game')
    p.click('#sg-map [data-v=court]')
    p.fill('#sg-bots','4')
    p.click('#sg-start')
    audition(p,out)
    p.click('[data-single=sr50]')
    assert p.locator('[data-single]').count()==4 and not p.is_visible('#kit-swap')
    assert [p.input_value('#single-'+id) for id in ['sr50','rk9']]==['37.89','51.47']
    for w,h in [(568,320),(844,390),(1280,720)]:
        p.set_viewport_size({'width':w,'height':h})
        p.wait_for_timeout(120)
        assert p.evaluate("()=>{let a=document.querySelector('#armory');return a.scrollHeight<=a.clientHeight+1&&a.scrollWidth<=a.clientWidth+1}")
        snapshot(p,out,'deadeye-'+str(w))
    p.fill('#single-sr50','43.21')
    p.locator('#single-sr50').blur()
    p.click('#single-listen')
    enter(p)
    assert not p.evaluate("__rangeGame.audio._groups['duel-demo'].length")
    p.evaluate("""()=>{const g=__rangeGame
       for(const b of g.bots){b.update=()=>{};b.spawnProtect=0}
       window.single=()=>[g.duelMode,g.mpMode,g.slots,g.settings.weapon,g.ammo[g.settings.weapon].mag,g._capacity[g.settings.weapon],g.gun.current,g.abilityId()]
    }""")
    assert p.evaluate("single()")==[True,'duel',['sr50'],'sr50',35,35,'sr50',None]
    assert p.evaluate("__rangeGame.deadeye.zoom.sr50")==43.21
    assert p.evaluate("""()=>{const v=__rangeGame.gun
        return v.guns.p9.userData.revolver.chambers===6&&!!v.guns.rk9.userData.lever&&
          !v.guns.rk9.userData.mag&&v.guns.sr50.userData.display.capacity===35}""")
    assert p.is_hidden('#ability-slot') and p.is_hidden('#weapon-slots')
    p.keyboard.press('b')
    assert p.is_visible('#armory')
    p.click('[data-single=p9]')
    before=p.evaluate("[__rangeGame.ammo.sr50.mag,__rangeGame.player.spawnProtect,__rangeGame.stats.shots]")
    p.click('#single-listen')
    assert p.evaluate("__rangeGame.audio._groups['duel-demo'].length>0")
    assert before==p.evaluate("[__rangeGame.ammo.sr50.mag,__rangeGame.player.spawnProtect,__rangeGame.stats.shots]")
    pick(p,'p9')
    p.wait_for_function('__rangeGame.gun.current==="p9"&&!__rangeGame.gun.swapping()')
    for k in ['1','2','3','q','v','x']:p.keyboard.press(k)
    assert p.evaluate("single()")==[True,'duel',['p9'],'p9',6,6,'p9',None]
    assert p.evaluate("__rangeGame.player.spawnProtect>0")
    p.wait_for_function('__rangeGame.roundTime>2.6')
    p.evaluate('()=>{const g=__rangeGame;g.player.spawnProtect=0;g.onPlayerHit(999,g.bots[0].pos,false,g.bots[0])}')
    p.wait_for_function('__rangeGame.mpKillcamPlay')
    p.keyboard.press('b')
    assert p.evaluate('__rangeGame.armory.state().afterDeath')
    pick(p,'rk9')
    p.keyboard.press("Space")
    p.wait_for_function("__rangeGame.player.alive && __rangeGame.switchCd<=0")
    assert p.evaluate("single()")==[True,'duel',['rk9'],'rk9',12,12,'rk9',None]
    event(p,True);p.wait_for_timeout(70);event(p,False);p.keyboard.press("b")
    assert not p.is_visible('#armory') and p.evaluate('__rangeGame.player.spawnProtect===0')
    leave(p)
    assert p.evaluate("""()=>{const v=__rangeGame.gun
        return v.guns.p9.userData.revolver.chambers===8&&!!v.guns.rk9.userData.mag&&
          !v.guns.rk9.userData.lever&&v.guns.sr50.userData.display.capacity===5}""")
    p.reload();ready(p)
    assert p.input_value('#duel-sens-sr50')=='43.21'
    p.click('#btn-settings')
    p.fill('#tune-search','高倍狙')
    p.locator('#tune-results button').first.click()
    p.fill('#duel-sens-sr50','37.89')
    p.locator('#duel-sens-sr50').blur()
    p.click('#btn-settings-close')
    assert p.input_value('#single-sr50')=='37.89'
    deploy(p,'ffa',bots=1)
    assert p.evaluate('__rangeGame.armory.state().guns')==['vx9','kx4']
    p.click('[data-gun=sr50]')
    enter(p)
    assert p.evaluate("""()=>{const g=__rangeGame
      return !g.duelMode&&g._capacity.sr50===5&&g.ammo.sr50.mag===5&&g.abilityId()==='stim'}""")
    leave(p)
    print('Death, protection, one-gun lock, separate kits, settings search and restoration passed.')

def shooting(p,out):
    play(p,mode='duel',field='court',bots=1)
    assert p.evaluate('__rangeGame.slots')==['rk9']
    p.evaluate(RIG)
    data=p.evaluate("""()=>{
      const g=__rangeGame,read=()=>[g.stats.shots,g.stats.dmg,g.ammo[g.settings.weapon].mag,g.aiming,g.reloading]
      const voices=[],sample=g.audio._sample.bind(g.audio)
      g.audio._sample=(buf,opt)=>{
        if(opt.shaped&&!opt.pos)voices.push(Object.keys(g.audio.duelBank).find(k=>g.audio.duelBank[k].buffers.includes(buf)))
        return sample(buf,opt)
      }
      const pose=()=>[g.camera.fov,g.lookZoomGain(.7),g.deadeye.state().level]
      const tap=()=>{mouse8(true);mouse8(false);step8(20,false)}
      const release=()=>{mouse8(false);mouse8(false,2);step8(400,false)}
      gun8('kx4',5,false,0,3000);mouse8(true,2);step8(240,false);mouse8(true);step8(965,false)
      const rifle=read();release()
      gun8('p9',5,true,0,3000);tap()
      const crit=read()
      step8(505,false);mouse8(true,2);step8(50,false);mouse8(false,2);step8(510,false)
      const fan=read();step8(1600,false)
      const full=read();release()
      gun8('sr50',3,false,0,3000);mouse8(true);step8(485,false)
      const smg=read();release()
      gun8('sr50',8,true,0,3000);mouse8(true,2);step8(1310,false)
      const sniper=pose();tap();const head=read()
      step8(330,false);tap();const lock=read()
      step8(590,false);const partial=pose();release()
      gun8('rk9',5,false,0,3000);tap();const hip=read()
      step8(92,false);const pivot=g.gun.guns.rk9.userData.lever.pivot
      if(pivot.rotation.x<.5)throw Error('Lever failed to open')
      mouse8(true,2);step8(268,false);if(Math.abs(pivot.rotation.x)>.001)throw Error('Lever failed to close')
      const lever=pose();tap();const aim=read();release()
      g.ammo.rk9.mag=5;key8('KeyR');step8(810,false);const first=read()
      step8(250,false);const next=read();tap();const cancel=read()
      g.audio._sample=sample
      const heard=voices.filter((v,i)=>v!==voices[i-1])
      if(heard.join(',')!=='kx4,p9,fan,burst,sr50,rk9')throw Error('Wrong routed samples: '+heard)
      return {heard,rifle,crit,fan,full,smg,sniper,head,lock,partial,hip,lever,aim,first,next,cancel}
    }""")
    print(data)
    assert data['rifle']==[9,171,21,False,False]
    assert data['crit'][:3]==[1,140,5]
    assert data['fan'][0]==6 and data['fan'][2]==0 and data['full'][2]==6
    assert data['smg'][0]==5 and data['smg'][2]==30
    assert data['sniper']==[30,.3789,1] and data['head'][:3]==[1,300,30]
    assert data['lock']==data['head'] and .4<data['partial'][2]<.6
    assert data['hip'][:3]==[1,35,11] and data['aim'][:3]==[2,110,10]
    assert data['lever'][0]==40 and abs(data['lever'][1]-.5147)<1e-8
    assert data['first'][2:]==[6,False,True] and data['next'][2]==7 and data['cancel'][2:]==[6,False,False]
    p.evaluate('gun8("sr50",12,false,0,300);mouse8(true,2);step8(1110)')
    snapshot(p,out,'charge')
    print('Direct scoped gains, charge, ammo, cooldown, single shot and interruptible reload passed.')

def bots(p):
    play(p,mode="duel",field="court",bots=8,limit=20,level="hard")
    p.evaluate(RIG.replace("if(bot){bot.ability=null;bot.update=()=>{};bot.spawnProtect=0}",""))
    stats=p.evaluate("""()=>{const g=__rangeGame,rows={}
      const fire=g.onEnemyShot.bind(g)
      g.onEnemyShot=(b,...args)=>{
        const s=b._duelShot
        if(!s||b.mpLoadout.length!==1||b.ability||b.fireWeapon!==s.id)throw Error('Unexpected bot loadout')
        if(s.id==='sr50'&&(!s.scoped||b.scope<.99||s.dmgBody>120||s.ammoPerShot!==5))throw Error('Invalid scope')
        if(!s.adsVertical&&b.aiming)throw Error('Hip weapon zoomed')
        rows[s.id]=(rows[s.id]||0)+1
        return fire(b,...args)
      }
      for(let i=0;i<1600&&!g.offlineResult;i++)step8(350,false)
      return [g.roundTime,rows,g.mpMode,g.offlineResult,Math.max(...g.bots.map(b=>b.kills))]
    }""")
    print('Bot match',stats[:3],stats[-1])
    assert set(stats[1])==set(['kx4','p9','sr50','rk9']) and min(stats[1].values())>0
    assert stats[2]=='duel' and stats[3] and stats[4]==20,stats

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--channel',default='msedge')
    parser.add_argument('--html',default=STANDALONE)
    args=parser.parse_args()
    out=ROOT/'output/epex-deadeye'
    out.mkdir(parents=True,exist_ok=True)
    with fresh(args.channel,args.html,seed=23) as p:
        life(p,out)
        shooting(p,out)
    with fresh(args.channel,args.html,seed=220) as p:bots(p)
