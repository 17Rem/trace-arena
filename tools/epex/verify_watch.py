"""Synthetic watch tests. No device input. Public mode verifies the exact artifact first."""
import argparse,json
from lab import ROOT,snapshot,play
from verify_targets import session
from verify_phone import game,size,hit,tap

def start(p,mode,field,mobile=False):
    click=tap if mobile else lambda p,s:p.click(s)
    click(p,'#menu-watch')
    assert p.input_value('#sg-bots')=='10'
    assert p.get_attribute('#sg-bots','min')=='2'
    for key,opt in [('mode',mode),('map',field),('diff','hard')]:
        click(p,'#sg-'+key+' [data-v='+opt+']')
    click(p,'#sg-start')
    p.wait_for_function("__rangeGame.watching && __rangeGame.roundTime>.38")
    s=game(p)
    assert s['mode']==mode and s['map']==field and s['state']=='playing' and s['player'] is None,s['state']
    assert len(s['score'])==len(s['bots'])==10 and all(v['bot'] for v in s['score'])
    assert s['watch']['index']==0 and s['watch']['firstPerson']
    assert not p.is_visible('#spawn-shield') and not p.is_visible('#death.on')
    assert not p.is_visible('#kit-deploy') and not p.is_visible('#lockhint')
    if mode=='tdm':
        assert [sum(b['team']==x for b in s['score']) for x in [0,1]]==[5,5]
    assert p.evaluate('!__rangeGame.player.alive&&!__rangeGame.mpEntities.has(__rangeGame.mp.selfId)')

def camera(p,i):
    result=p.evaluate("""i=>{
      const g=__rangeGame,b=g.bots[i],cam=g.camera,dir=cam.getWorldDirection(b.pos.clone())
      const expected=b.pos.clone().set(-Math.sin(b.yaw)*Math.cos(b.pitch),Math.sin(b.pitch),-Math.cos(b.yaw)*Math.cos(b.pitch))
      const dist=cam.position.distanceTo(b.pos.clone().setY(b.pos.y+1.62-.46*b.crouch))
      return [g.watchSlot,dir.distanceTo(expected),dist,b.group.visible,g.gun.current,b.fireWeapon,
        b.alive,g.gun.ads-b.scope,g.bots.filter(a=>a.alive && !a.group.visible).map(x=>x.index)]
    }""",i)
    assert result[0]==i and max(result[1:3])<1e-7 and not result[3],result
    if result[6]:
        assert result[4]==result[5] and abs(result[7])<1e-7 and result[8]==[i],result

def desktop(p,out):
    before=p.evaluate("()=>__rangeGame.loadLocalProfile()")
    snapshot(p,out,'home')
    start(p,'ffa','arena')
    for key in [2,3,4,5,6,7,8,9,0,1]:
        p.keyboard.press(str(key))
        camera(p,(key+9)%10)
    p.keyboard.press('Numpad0')
    camera(p,9)
    p.keyboard.press('b')
    p.keyboard.press('r')
    assert not p.is_visible('#kit-deploy')
    p.click('#watch-keys [data-index="4"]')
    camera(p,4)
    snapshot(p,out,'watch')
    p.keyboard.down('Tab')
    p.wait_for_selector('#mp-scoreboard:visible')
    assert p.inner_text('#ms-rows').count('BOT-')==10
    snapshot(p,out,'table')
    p.keyboard.up('Tab')
    p.wait_for_selector('#mp-scoreboard',state='hidden')
    p.keyboard.press('F2')
    assert not p.is_visible('#pause-review')
    p.click('#btn-pause-settings')
    p.fill('#tune-search','开镜')
    p.keyboard.press('0')
    assert game(p)['watch']['index']==4
    p.keyboard.press('Escape')
    p.keyboard.press('Escape')
    p.keyboard.press('Escape')
    assert not p.is_visible('#pause')
    # An actual damage event, then fixed match steps right across the timer.
    data=p.evaluate("""()=>{
      const g=__rangeGame,b=g.bots[g.watchSlot],a=g.bots[0]
      // The watched actor may already have died while the menu was open.
      // Let the normal tick restore the body and first-person camera together.
      const dt=1/60,step=()=>g.updatePlaying(dt,performance.now())
      for(let i=0;!b.alive && i<181;i++)step()
      if(!b.alive||b.group.visible)throw Error('Watch did not resume on its own')
      b.spawnProtect=0
      b.damage(1000,false,null)
      g.onBotKilledByBot(b,a)
      const v=()=>[g.watchSlot,b.alive,b.deadT,b.spawnProtect,b.group.visible,g.player.alive,!!g.mpKillcam]
      const states=[v()]
      for(const type of ['keydown','keyup'])window.dispatchEvent(new KeyboardEvent(type,{code:'Space',bubbles:true}))
      if(b.alive||g.player.alive||g.watchSlot!==4)throw Error('Space changed the watched life')
      for(let i=0;i<179;i++)step()
      states.push(v())
      step()
      states.push(v())
      for(let i=0;i<60;i++)step()
      states.push(v())
      return states
    }""")
    assert all(x[0]==4 and not any(x[4:]) for x in data),data
    assert not data[1][1] and 2.97<data[1][2]<3 and data[2][1] and data[2][3]==3.5,data
    p.keyboard.press('Space')
    assert p.evaluate('__rangeGame.watching && !__rangeGame.player.alive && __rangeGame.watchSlot===4')
    assert data[3][3]==0,data
    camera(p,4)
    p.evaluate("""()=>{
        const g=__rangeGame,b=g.bots[4]
        b.damage(999,false,null);g.onBotKilledByBot(b,g.bots[3])
    }""")
    p.wait_for_function("document.documentElement.classList.contains('watch-down')")
    snapshot(p,out,'waiting')
    p.keyboard.press('1')
    camera(p,0)
    # Real elimination score path. The host is absent even in the final rows.
    p.evaluate("""()=>{const g=__rangeGame;g.bots[1].kills=g.goal-1
      g.onBotKilledByBot(g.bots[7],g.bots[1]);g.updatePlaying(1/60,performance.now())}""")
    p.wait_for_selector('#mp-end:visible')
    s=game(p)
    assert s['result']['watching'] and s['result']['winner']=='bot-1' and len(s['result']['scores'])==10,s['result']
    assert not p.is_visible('#local-review') and not p.is_visible('#spectator')
    snapshot(p,out,'end')
    p.click('#local-replay')
    p.wait_for_function("__rangeGame.watching && __rangeGame.state==='playing'")
    assert game(p)['watch']['index']==0 and len(game(p)['bots'])==10
    p.evaluate('__rangeGame.mpLeaveMatch()')
    assert p.evaluate("()=>__rangeGame.loadLocalProfile()")==before
    assert not p.is_visible('#spectator') and p.input_value('#sg-bots')=='7'
    assert p.get_attribute('#sg-bots','min')=='0'
    start(p,'tdm','forts')
    # Natural finish, no modified score. Validate every shot and line of sight.
    data=p.evaluate("""()=>{
      const g=__rangeGame,shot=g.onEnemyShot
      let fired=0,sniped=0,error=0,illegal=0,through=0,respawn=0,protection=0
      const b0=g.bots[0]
      g.onEnemyShot=function(b,eye,dir,dmg,w,silent,target){
        if(!silent){
          fired++
          if(!g.localBotSees(eye,target))through++
          if(w!=='sg12')error=Math.max(error,Math.hypot(dir.x+Math.sin(b.yaw)*Math.cos(b.pitch),dir.y-Math.sin(b.pitch),dir.z+Math.cos(b.yaw)*Math.cos(b.pitch)))
          if(w==='sr50'||w==='cr7'){
            sniped++
            if(!b.aiming || b.scope<.999 || b.speed>3.51)illegal++
          }
          if(b.spawnProtect>0||b.action==='sprint'||!b.alive||target.spawnProtect>0||b.mpLocalTeam===target.mpLocalTeam)illegal++
        }
        return shot.apply(this,arguments)
      }
      const dt=1/60
      let prior=b0.alive
      try{
        for(let frame=0;g.state==='playing' && frame<60*480;frame++){
          g._time+=dt;g.updatePlaying(dt,performance.now())
          if(!prior && b0.alive)respawn++
          prior=b0.alive
          if(b0.spawnProtect>0 && b0.speed>.01)protection++
          if(g.watchSlot!==0||g.player.alive||g.mpKillcam)illegal++
        }
      }finally{g.onEnemyShot=shot}
      return {time:g.roundTime,fired,sniped,error,illegal,through,respawn,protection,score:g.mpTeamScores}
    }""")
    print('TDM',data,flush=True)
    s=game(p)
    assert s['state']=='results' and max(data['score'])==s['goal'] and data['sniped']>0,data
    assert data['illegal']==data['protection']==data['through']==0 and data['error']<1e-7,data
    snapshot(p,out,'end-teams')
    (out/'tdm.json').write_text(json.dumps(data,indent=2),'utf8')
    p.click('#local-home')
    p.wait_for_selector('#menu-watch:visible')
    assert p.evaluate("()=>__rangeGame.loadLocalProfile()")==before
    play(p,'forts',bots=10,level='normal')
    assert not game(p)['watch'] and len(game(p)['score'])==11
    assert game(p)['player']['alive'] and p.is_visible('#weapon-hud')
    p.keyboard.press('F2')
    assert p.is_visible('#pause-review')
    print('FFA and TDM, 10 camera keys, death lock, 3.5s shield, results, profile, resume playable with 10 bots.',flush=True)

def mobile(p,out):
    size(p,390,844)
    start(p,'tdm','forts',True)
    for w,h in [(390,844),(844,390),(667,375),(740,360)]:
        size(p,w,h)
        for i in [0,9,4]:
            tap(p,'#watch-keys [data-index="'+str(i)+'"]')
            camera(p,i)
        snapshot(p,out,'touch-'+str(w))
    tap(p,'#watch-score')
    p.wait_for_selector('#mp-scoreboard:visible')
    tap(p,'#ms-close')
    tap(p,'#watch-menu')
    p.wait_for_selector('#pause:visible')
    tap(p,'#btn-mp-leave')
    tap(p,'#btn-confirm-ok')
    p.wait_for_selector('#menu-watch:visible')
    print('Touch and rotated portrait watch UI OK',flush=True)

if __name__=='__main__':
    cli=argparse.ArgumentParser()
    cli.add_argument('--channel',default='msedge')
    cli.add_argument('--public',action='store_true')
    cli.add_argument('--mobile',action='store_true')
    args=cli.parse_args()
    out=ROOT/'output/epex-v11'/('watch-'+args.channel+('-live' if args.public else ''))
    out.mkdir(parents=True,exist_ok=True)
    with session(args.channel,mobile=args.mobile,public=args.public) as p:
        (mobile if args.mobile else desktop)(p,out)
