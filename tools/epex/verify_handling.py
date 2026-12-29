"""Actual inputs in a private browser tab. No pointer lock, speakers or external requests."""
from pathlib import Path
import argparse
from lab import fresh,ROOT,STANDALONE,snapshot,ready
from verify_arena import deploy,enter,leave
from verify_arsenal import RIG
from verify_targets import session
from verify_phone import tap,hit,button,Hands,game,size

# One frame is a single simulation update even at low refresh rates.
FIXTURE=RIG.replace('window.step8=', '''window.frameAt=hz=>{
   const dt=1/hz
   g._time+=dt;now+=dt*1000;advance(dt,now)
 }
 window.step8=''')
PREP="""()=>{
  const g=__rangeGame
  window.resetG=(id='rk9',hp=5000)=>{
    mouse8(false);mouse8(false,2);step8(490,false)
    g.deadeye.reset()
    gun8(id,7,false,0,hp)
    g.slots=[id]
    g.settings.aimMode='hold'
    g.settings.recScale=0
  }
  window.tap8=()=>{mouse8(true);mouse8(false);step8(11,false)}
  window.setR=count=>{g.ammo[g.settings.weapon].mag=count;key8('KeyR')}
  window.report=()=>[g.stats.shots,g.ammo[g.settings.weapon].mag,g.aiming,g.reloading]
}"""

def migration(p,out):
    p.evaluate("""()=>localStorage.setItem('trace.kit.ffa',JSON.stringify({
      guns:['kx4','vx9'],optics:['bruiser','native'],clear:[true,true],ability:'smoke'
    }))""")
    deploy(p,bots=0)
    saved=p.evaluate('__rangeGame.armory.state()')
    assert saved['guns']==['kx4','vx9'] and saved['optics']==['bruiser','native'] and saved['ability']=='smoke',saved
    assert saved['clear']==[False,False]
    p.click('[data-slot="1"]')
    p.check('#kit-clear')
    enter(p)
    p.evaluate(FIXTURE)
    data=p.evaluate("""()=>{
      const g=__rangeGame
      g.settings.aimMode='hold'
      mouse8(true,2);step8(350)
      const housing=g.gun.scene.getObjectByName('Optical housing')
      const reticle=document.querySelector('#fitted-mark circle').getBoundingClientRect()
      return [g.scopes.state().frame,housing.visible,housing.geometry.attributes.position.count,
        reticle.x+reticle.width/2,reticle.y+reticle.height/2,g.scopes.hideModel('kx4')]
    }""")
    assert data[0]=='bruiser' and data[1] and data[2]>250 and data[-1] is False,data
    assert abs(data[3]-640)<.05 and abs(data[4]-360)<.05,data
    snapshot(p,out,'duals')
    assert p.evaluate("""()=>{
      const g=__rangeGame
      mouse8(false,2);step8(250,false);key8('Digit2');step8(820,false);mouse8(true,2);step8(380)
      return !g.scopes.state().frame&&g.scopes.hideModel('vx9')&&!g.gun.scene.getObjectByName('Optical housing').visible
    }""")
    leave(p)
    p.reload();ready(p)
    deploy(p,bots=0)
    assert p.evaluate('__rangeGame.armory.state().clear')==[False,True]
    p.click('#kit-back')
    print('Legacy kit acquired a visible optic. Explicit new per-slot preferences persisted.',flush=True)

def lever(p,out):
    p.click('.trace-modes [data-mode=duel]')
    p.click('#menu-solo-game')
    p.click('#sg-map [data-v=court]')
    p.fill('#sg-bots','1')
    p.fill('#sg-kill','50')
    p.click('#sg-start')
    p.click('[data-single=rk9]')
    p.wait_for_timeout(275)
    snapshot(p,out,'single-kit')
    enter(p)
    p.evaluate(FIXTURE)
    p.evaluate(PREP)
    assert p.evaluate('__rangeGame.slots')==['rk9']
    assert p.evaluate("""()=>{
      const g=__rangeGame
      g.settings.aimMode='hold'
      mouse8(true,2);step8(375)
      const rect=document.querySelector('#fitted-mark circle').getBoundingClientRect()
      return g.scopes.state().frame==='lever'&&g.gun.scene.getObjectByName('Optical housing').visible&&
        Math.abs(rect.x+rect.width/2-640)<.01&&Math.abs(rect.y+rect.height/2-360)<.01&&g.camera.fov===40
    }""")
    snapshot(p,out,'lever')
    result=p.evaluate("""()=>{
      const g=__rangeGame
      resetG();setR(0);step8(421)
      const v=g.gun,cart=v.guns.rk9.userData.lever.round
      const pos=cart.getWorldPosition(v.camera.position.clone()).project(v.camera)
      return [cart.visible,pos.x,pos.y,report(),g.scopes.state().frame]
    }""")
    assert result[0] and abs(result[1])<.8 and -.95<result[2]<0 and result[3]==[0,0,False,True] and result[4] is None,result
    snapshot(p,out,'feed')
    data=p.evaluate("""()=>{
      const rows=[],check=()=>rows.push(report()),g=__rangeGame
      step8(328,false);check();step8(2,false);check();step8(250,false);check()
      mouse8(true,2);step8(250,false);check();tap8();check()
      step8(800,false);check();mouse8(false,2)
      resetG();setR(3);step8(845,false);tap8();step8(1700,false);check()
      resetG();setR(0);step8(321,false);mouse8(true);step8(479,false);mouse8(false);check()
      resetG();setR(0);step8(321,false);tap8();step8(699,false);check()
      resetG();setR(0);step8(270,false);mouse8(true,2);step8(729,false);check()
      resetG();g.settings.aimMode='toggle';setR(0);step8(410,false)
      mouse8(true,2);mouse8(false,2);step8(550,false);check()
      resetG();mouse8(true,2);step8(270,false);tap8()
      key8('KeyR');step8(55,false);tap8();step8(240,false);check()
      return rows
    }""")
    assert data[:3]==[[0,0,False,True],[0,1,False,True],[0,2,False,True]],data
    assert data[3:7]==[[0,2,True,False],[1,1,True,False],[1,1,True,False],[1,3,False,False]],data
    assert data[7][0:2]==[1,0] and data[8]==[0,2,False,True] and data[9:11]==[[0,1,True,False]]*2,data
    assert data[11][0]==1,data
    print('Visible cartridge, exact inserts, click, empty hold, release, aim, toggle and cooldown passed.',flush=True)

def cadence(p):
    data=p.evaluate("""()=>{
      const g=__rangeGame, old=g.audio.shot.bind(g.audio)
      let samples=[]
      g.audio.shot=(id,gain,w)=>{samples.push([performance.now(),w.rpm,w.dmgBody]);return old(id,gain,w)}
      const rows=[]
      for(const hz of [30,60,75,90,120,144,165,240]){
        resetG('kx4')
        samples=[]
        mouse8(true)
        for(let i=0;i<hz*4 && g.ammo.kx4.mag;i++)frameAt(hz)
        mouse8(false)
        const n=samples.length
        if(n!==30||samples.some(([,rpm,body])=>rpm!==540||body!==19))throw Error('Pulse cadence')
        if(samples.some(([t],i)=>Math.abs(t-samples[0][0]-i*1000/9)>1000/hz+.01))throw Error('Timing drift')
        rows.push([hz,+(samples[n-1][0]-samples[0][0]).toFixed(2)])
      }
      g.audio.shot=old
      return rows
    }""")
    assert all(abs(ms-29000/9)<1000/hz+.1 for hz,ms in data)
    print('30 shots, simulated Hz and first to last shot in ms',data,flush=True)

def passive(p,out):
    timings=p.evaluate("""()=>{
      const g=__rangeGame,clock=()=>g.deadeye.loader.boost(),rows=[]
      const fire=g.audio.shot.bind(g.audio)
      const profiles=[]
      g.audio.shot=(id,gain,shot)=>{profiles.push(!!shot?.duel);fire(id,gain,shot)}
      for(const [id,base,cap] of [['kx4',1.5,30],['p9',1.2,6],['sr50',1.5,35],['rk9',3.5,12]]){
        for(const kill of [false,true]){
          resetG(id,kill?1:5000);tap8()
          if((clock()>2.9)!==kill)throw Error('Wrong elimination state '+id)
          setR(0)
          const goal=base/(kill?1.5:1)
          step8(goal*1000-2,false)
          if(!g.reloading||g.ammo[id].mag===cap)throw Error('Early completion '+id)
          step8(4,false)
          rows.push([id,kill,+goal.toFixed(3),g.ammo[id].mag,g.reloading])
          if(g.reloading||g.ammo[id].mag!==cap)throw Error('Late completion '+id)
        }
      }
      if(!profiles.every(Boolean))throw Error('Wrong shot bank')
      g.audio.shot=fire
      resetG('kx4',1);tap8();step8(2789,false)
      setR(1);step8(1398,false)
      if(!g.reloading||clock()!==0)throw Error('Boost overstayed duration')
      step8(4,false);if(g.reloading||g.ammo.kx4.mag!==30)throw Error('Boost not applied on boundary')
      resetG('rk9',1);tap8()
      gun8('rk9',7,false,0,1);tap8()
      if(!(clock()>2.97&&clock()<=3))throw Error('Elimination did not refresh')
      setR(4);step8(499,false)
      if(g.ammo.rk9.mag!==4)throw Error('Stacked boost')
      step8(171)
      if(g.ammo.rk9.mag!==6)throw Error('No per-shell boost')
      return rows
    }""")
    assert p.is_visible('#duel-haste')
    snapshot(p,out,'boost')
    assert p.evaluate("""()=>{
      const g=__rangeGame,b=g.bots[0]
      g.player.spawnProtect=0
      g.onPlayerHit(999,b.pos,false,b)
      step8(62,false);key8('Space');step8(200)
      return g.player.alive&&!g.reloading&&!g.deadeye.loader.boost()&&
        !g.gun.shellMode&&!g.gun.guns.rk9.userData.lever.round.visible&&
        g.ammo.rk9.mag===12&&document.getElementById('duel-haste').hidden
    }""")
    print('Normal and boosted reloads, mid-reload expiry, refresh without stacking, death and respawn passed.',timings,flush=True)

def phone(channel,source,out):
    with session(channel,True,source=source) as p:
        h=Hands(p)
        tap(p,'[data-mode=duel]')
        tap(p,'#menu-solo-game')
        p.fill('#sg-bots','0')
        tap(p,'#sg-start')
        tap(p,'[data-single=rk9]')
        for w,ht in [(844,390),(390,844)]:
            size(p,w,ht)
            tap(p,'#single-listen')
            assert p.evaluate("__rangeGame.audio._groups['duel-demo'].length>0")
            p.screenshot(path=out/('audition-'+str(w)+'.jpg'),scale='css',quality=94)
            tap(p,'#single-listen')
            assert not p.evaluate("__rangeGame.audio._groups['duel-demo'].length")
        tap(p,'#kit-deploy')
        p.wait_for_function('__rangeGame.roundTime>.80 && __rangeGame.state==="playing"')
        for w,ht in [(844,390),(390,844)]:
            size(p,w,ht)
            p.evaluate('()=>{__rangeGame.ammo.rk9.mag=2}')
            tap(p,button('reload'))
            p.wait_for_function('__rangeGame.reloading&&__rangeGame.ammo.rk9.mag>=3')
            h.gesture('Start',hit(p,button('aim')))
            p.wait_for_function('!__rangeGame.reloading && __rangeGame.gun.ads>.999')
            assert game(p)['scope']['frame']=='lever'
            p.screenshot(path=out/('lever-touch-'+str(w)+'.jpg'),scale='css',quality=95)
            h.gesture('End')
            p.wait_for_timeout(180)
            if game(p)['player']['aiming']:tap(p,button('aim'))
            p.wait_for_function('__rangeGame.gun.ads===0')
        print('Touch and rotated phone reload, interruption and lever sight passed.',flush=True)

if __name__=='__main__':
    cli=argparse.ArgumentParser()
    cli.add_argument('--channel',default='msedge')
    cli.add_argument('--html',default=STANDALONE,type=Path)
    a=cli.parse_args()
    out=ROOT/'output/epex-handling'/(a.html.stem+'-'+a.channel)
    out.mkdir(exist_ok=True,parents=True)
    with fresh(a.channel,a.html,seed=28) as p:migration(p,out)
    with fresh(a.channel,a.html,seed=28) as p:
        lever(p,out)
        cadence(p)
        passive(p,out)
    phone(a.channel,a.html,out)
