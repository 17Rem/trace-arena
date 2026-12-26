"""Simulated browser key and trigger tests. Never controls the system desktop."""
import json
import argparse
from lab import fresh,play,STANDALONE,PREVIOUS,ROOT,snapshot,ready

def movement(p,out,before):
    play(p,'quay')
    tests=p.evaluate("""()=>{
      const g=__rangeGame,P=g.player;
      let now=performance.now()
      function key(code,pressed=true){
        window.dispatchEvent(new KeyboardEvent(pressed?'keydown':'keyup',{bubbles:true,cancelable:true,code}))
      }
      function step(n,fps=60){
        const dt=1/fps
        for(let i=0;i<n;i++){
          now+=dt*1000;g._time+=dt;g.updatePlaying(dt,now)
        }
      }
      function init(){
        g.keys.clear();g.crouchToggleState=false;g._crouchToggleDown=false
        P.reset();P.pos.set(0,0,17);P.yaw=P.pitch=0
        g.settings.autoSprint=true;g.sprintToggle=false;g.sprintBlock=0
        step(68)
      }
      const slide=[]
      for(const keyCode of ['KeyC','ControlLeft']){
        init()
        key('KeyW');step(31);key(keyCode);step(5)
        const groundSlide=P.slideT
        key('Space');step(2);key('Space',false);step(6)
        const jumped=!P.onGround
        key(keyCode,false);key('KeyW',false);step(5)
        const air=[P.crouchHeld,P.crouch]
        step(54)
        slide.push({keyCode,groundSlide,jumped,air,land:[P.onGround,P.crouchHeld,P.crouch,P.slideT]})
      }
      const kick=[]
      for(const fps of [30,60,144,240])for(const offset of [0,-.055,.06]){
        init()
        key('KeyW');step(Math.round(.38*fps),fps)
        // Place the runner one air arc from a real cargo wall in the map.
        P.pos.z=3.07+P.speed*.35
        key('Space');step(1,fps);key('Space',false)
        let frame=1,at=null
        while(frame<fps*.6 && !P.onGround){
          if(frame>=Math.round(.17*fps))key('KeyW',false)
          if(frame===Math.round((.36+offset)*fps)){
            at=[P.pos.z,P.pos.y,P.vy,P._wallT,P.climbState]
            key('Space')
          }
          step(1,fps)
          if(frame===Math.round((.36+offset)*fps))key('Space',false)
          frame++
        }
        kick.push({fps,offset,at,wall:P._lastKickWall?.nz??0,z:P.pos.z,y:P.pos.y,cd:P.wallKickCd})
        key('KeyW',false);key('Space',false)
      }
      return {slide,kick,bindings:[g.settings.keys.crouch,g.settings.keys.crouchToggle]}
    }""")
    (out/'movement.json').write_text(json.dumps(tests,indent=1),encoding='utf8')
    print(tests['bindings'],tests['slide'],flush=True)
    print('kick by fps',[(x['fps'],x['offset'],x['wall'],[round(i,2) if type(i)==float else i for i in x['at']] if x['at'] else None) for x in tests['kick']],flush=True)
    if not before:
        for s in tests['slide']:
            assert s['groundSlide']>0 and s['jumped'] and not s['air'][0] and s['land']==[True,False,0,0],s
        assert all(x['wall'] and x['z']>4 for x in tests['kick'])
    p.evaluate('__rangeGame.mpLeaveMatch()')

def combat(p,out):
    p.reload()
    ready(p)
    play(p,'court',2,'ffa',37)
    p.evaluate("""()=>{
      const g=__rangeGame,P=g.player, [b,other]=g.bots
      window.place=(b,x,z)=>{
        b.update=()=>{};b.ability=null;b.spawnProtect=0;b.alive=true;b.hp=b.maxHp=100
        b.shield=b.maxShield=100;b.plateT=0;b.crouch=0;b.pos.set(x,0,z)
        b._updateSpheres();b.group.position.copy(b.pos);b.model.rotation.y=Math.PI
      }
      P.pos.set(0,0,16);P.yaw=P.pitch=0;P.spawnProtect=0
      place(b,0,6);place(other,3,6)
      g.abilityWorld.clearAll()
      g.abilityWorld.spawnSmoke(P.pos.clone().set(0,0,7.5),1.1)
      g.settings.enemyPlate=true;g.feel.reset()
      P.pitch=-.04
      advanceTime(120)
    }""")
    p.wait_for_timeout(250)
    visible="Array.from(document.querySelectorAll('#plates .actor-bar')).filter(e=>getComputedStyle(e).display!=='none').map(el=>el.dataset.actor)"
    assert p.evaluate(visible)==[]
    snapshot(p,out,'smoke-before')
    p.locator('#range-canvas').dispatch_event('mousedown',{'button':0,'buttons':1})
    p.locator('#range-canvas').dispatch_event('mouseup',{'button':0,'buttons':0})
    p.wait_for_timeout(220)
    assert p.evaluate(visible)==['0']
    snapshot(p,out,'smoke-hit')
    assert p.evaluate('!__rangeGame.bots[0]._localMarkers.sprite.visible')
    # Cover is solid. Move a hit actor behind the central container and back.
    p.evaluate("""()=>{const g=__rangeGame,b=g.bots[0];b.pos.z=-14;
      g.world.obstacles.push({x:0,z:8,hw:2,hd:.5,h:4});advanceTime(48)}""")
    assert p.evaluate(visible)==[]
    p.evaluate("""()=>{const g=__rangeGame;g.world.obstacles.pop();g.bots[0].pos.z=6;advanceTime(70)}""")
    assert p.evaluate(visible)==['0']
    p.evaluate('advanceTime(2100)')
    assert p.evaluate(visible)==[]
    print('Smoke reveals only a hit opponent, expires and respects cover',flush=True)
    # The test reads layout once after positioning. The running HUD never does.
    centers=p.evaluate("""()=>{
      const g=__rangeGame,h=g.hud,[a,b]=g.bots
      h.clearDamage();g.abilityWorld.clearAll()
      place(a,-2,6);place(b,2,6)
      const pair=[a,b]
      for(const actor of pair){
        h.showDamage(actor.index,actor,20,false)
        h.showDamageFloat(actor,20,false)
      }
      advanceTime(30)
      const mid=el=>{const r=el.getBoundingClientRect();return r.x+.5*r.width}
      return pair.map(actor=>[mid(h.dmgSums.get(actor.index).el),mid(h.dmgFloats.find(f=>f.bot===actor).el)])
    }""")
    assert centers[1][0]-centers[0][0]>80 and all(abs(a-b)<1 for a,b in centers),centers
    snapshot(p,out,'damage-centers')
    # Use real trigger logic and body parts, including shotgun scatter and CR
    # ticks. Fix random spread for this timing test. The shotgun has a fixed
    # pattern with no central pellet. Aim the inner lower pellet into the
    # first target, still at 48 m, so the timing check exercises a real hit.
    results=p.evaluate("""()=>{
      const g=__rangeGame,[b,other]=g.bots,P=g.player, samples=[]
      let tm=performance.now()
      const frame=()=>{g._time+=1/60;tm+=1000/60;g.updatePlaying(1/60,tm)}
      const fire=()=>{const r=Math.random;Math.random=()=>0;try{return g.tryShoot(true)}finally{Math.random=r}}
      const originWalls=g.world.obstacles
      g.world.obstacles=[];g.abilityWorld.clearAll()
      try{
        for(const id of Object.keys(g._capacity).filter(k=>k!=='kn')){
          g.slots=[id,id==='kx4'?'vx9':'kx4'];g.activeSlot=0;g.setWeapon(id,true)
          g.resetAmmo();g.feel.reset();g.cr7CdUntil=0
          place(b,0,-24);place(other,0,-26)
          P.pos.set(0,0,24);P.yaw=0;P.pitch=-.0064
          for(let i=0;i<55;i++)frame()
          g.feel.reset()
          const yaw=id==='sg12'?-Math.atan(.105*Math.tan(2.4*Math.PI/180)):0
          g.camera.rotation.set(-.0064,yaw,0)
          const pre=g.stats.hits,was=b.hp+b.shield
          const ok=fire()
          const info={id,ok,delta:was-b.hp-b.shield,hits:g.stats.hits-pre,
            rear:other.hp+other.shield,pending:g.bullets.length}
          samples.push(info)
          if(id==='cr7')g.stopCrBeam()
          const after=b.hp+b.shield
          for(let i=0;i<16;i++)frame()
          if(after!==b.hp+b.shield)throw Error('Late damage '+id)
        }
        const checkBlocked=(type)=>{
          g.slots=['vx9','kx4'];g.activeSlot=0;g.setWeapon('vx9',true);g.resetAmmo();g.feel.reset()
          g.abilityWorld.clearAll()
          place(b,0,12);place(other,0,10)
          if(type==='shield')g.abilityWorld.spawnDome(b.pos.clone(),1)
          if(type==='wall')g.world.obstacles.push({x:0,z:17,hw:2,hd:.5,h:4})
          if(type==='spawn')b.spawnProtect=3
          if(type==='team'){g.mpMode='tdm';b.mpLocalTeam=0;other.mpLocalTeam=1}
          for(let i=0;i<58;i++)frame()
          g.feel.reset();g.camera.rotation.set(-.02,0,0)
          if(!fire())throw Error('No shot '+type)
          if(type==='wall')g.world.obstacles.pop()
          g.mpMode='ffa'
          return [b.shield,other.shield]
        }
        const blocks=['shield','wall','spawn','team'].map(checkBlocked)
        return {samples,blocks}
      }finally{g.world.obstacles=originWalls}
    }""")
    (out/'hitscan.json').write_text(json.dumps(results,indent=1))
    print('48 m trigger results',[(x['id'],x['delta'],x['hits']) for x in results['samples']],results['blocks'],flush=True)
    assert len(results['samples'])==8
    for row in results['samples']:
        assert row['ok'] and row['delta']>0 and row['hits']>=1 and row['rear']==200 and row['pending']==0,row
    assert results['blocks']==[[100,100],[100,100],[100,88],[100,88]]
    p.evaluate('__rangeGame.mpLeaveMatch()')

def run():
    parser=argparse.ArgumentParser()
    parser.add_argument('--channel',default='chrome')
    parser.add_argument('--before',action='store_true')
    parser.add_argument('--only',default='all')
    opts=parser.parse_args()
    out=ROOT/'output/epex-v8'/('actions-'+opts.channel+('-before' if opts.before else ''))
    out.mkdir(parents=True,exist_ok=True)
    with fresh(opts.channel,PREVIOUS if opts.before else STANDALONE,seed=924) as p:
        try:
            if opts.only in ('all','motion'): movement(p,out,opts.before)
            if opts.only in ('all','combat'): combat(p,out)
        except Exception:
            snapshot(p,out,'failure')
            raise
    print('Passed, all inputs synthetic.')

if __name__=='__main__':run()
