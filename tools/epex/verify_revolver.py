"""Regression test for point of aim, cylinder capacity and tactical smoke.
Uses the real in-game weapon/ability simulation under a controlled page clock.
"""
import argparse
import json
import math
from lab import ROOT, ready, snapshot
from verify_arena import deploy, enter
from verify_arsenal import RIG, action
import verify_targets as targets

SIGHT="""()=>{
  const g=__rangeGame,a=g.gun.guns.p9.userData.dot,b=g.gun.camera
  const pos=a.getWorldPosition(b.position.clone()).project(b)
  return {fov:g.camera.fov,center:[pos.x,pos.y],visible:a.visible,hex:a.material.color.getHex(),wanted:g.dotHex}
}"""

def series(p,out,ads,head):
    label=('ads' if ads else 'hip')+('-head' if head else '')
    start=action(p,"gun8('p9',9.8,"+str(head).lower()+",1000,1000)")
    assert start['mag']==start['display']==8 and not start['reload']
    before=p.evaluate(SIGHT)
    assert not before['visible']
    if ads:
        action(p,'mouse8(true,2);step8(530)')
    sight=p.evaluate(SIGHT)
    assert math.isclose(before['fov'],sight['fov'],abs_tol=.01),sight
    if ads:
        assert sight['visible'] and sight['hex']==sight['wanted'],sight
        assert max(map(abs,sight['center']))<.0005,sight
    # The marker from the previous series fades on the browser's CSS clock.
    p.wait_for_timeout(270)
    snapshot(p,out,label)
    shots=[]
    for i in range(1,9):
        shot=action(p,'mouse8(true);step8(18,false);mouse8(false);step8(15,false)')
        shots.append(shot)
        assert shot['shots']==shot['hits']==i and shot['heads']==(i if head else 0),shot
        assert shot['dmg']==(80 if head else 45)*i and shot['mag']==8-i,shot
        if i<8:
            assert math.isclose(shot['refresh']+33,60000/168,abs_tol=.02),shot
            assert shot['aim']==ads and not shot['reload'],shot
            action(p,'step8(329,false)')
    assert shot['reload'] and not shot['aim'],shot
    near=action(p,'mouse8(false,2);step8(1745,false)')
    assert near['reload'] and near['mag']==0,near
    full=action(p,'step8(44)')
    assert not full['reload'] and full['mag']==full['display']==8,full
    print(label, '8/8 at 9.8 m,', shot['dmg'],'damage, FOV',round(sight['fov'],4), 'auto reload OK',flush=True)
    return {'sight':sight,'shots':shots}

# Aim counts are generated in the test page only. Both subjects move during
# each shot. The trigger interval is 44 ticks at 120 Hz (366.7 ms).
STRAFE="""(ads)=>{
  const g=__rangeGame,p=g.player,b=g.bots[0],rad=g.settings.sens*.0066*Math.PI/180
  gun8('p9',9.8,true,1000,1000)
  if(ads){mouse8(true,2);step8(500,false)}
  const key=(down,code)=>window.dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{code,bubbles:true,cancelable:true}))
  const shots=[]
  for(let n=0;n<351;n++){
    const sec=n/120
    if(n%82===0){
      const right=(n/82)%2===0
      key(false,right?'KeyA':'KeyD')
      key(true,right?'KeyD':'KeyA')
    }
    b.pos.x=2.3*Math.sin(1.9*sec)
    b._updateSpheres();b.group.position.copy(b.pos)
    const bearing=Math.atan2(b.pos.x-p.pos.x,p.pos.z-b.pos.z)
    const movementX=Math.round((bearing+p.yaw)/(rad*g.lookZoomGain(g.settings.adsSens)))
    document.dispatchEvent(new MouseEvent('mousemove',{movementX}))
    step8(1000/120,false)
    if(n%44===31){
      mouse8(true);mouse8(false)
      const s=info8()
      shots.push([s.shots,s.hits,s.heads,+p.pos.x.toFixed(2),+b.pos.x.toFixed(2),+p.speed.toFixed(2),s.mag])
    }
  }
  key(false,'KeyA');key(false,'KeyD');mouse8(false,2);step8(2200)
  return shots
}"""

def strafe(p):
    result={}
    for ads in [False,True]:
        data=p.evaluate(STRAFE,ads)
        assert len(data)==8 and all(row[:3]==[i,i,i] for i,row in enumerate(data,1)),data
        assert all(row[5]>.5 for row in data) and 5.18<=max(row[5] for row in data)<=5.21,data
        result['ads' if ads else 'hip']=data
    # The revolver must not grant movement benefits to the next gun.
    check=p.evaluate("""()=>{
      gun8('kx4')
      mouse8(true,2)
      const event=type=>window.dispatchEvent(new KeyboardEvent(type,{code:'KeyD',bubbles:true}))
      event('keydown');step8(620,false)
      const speed=__rangeGame.player.speed
      event('keyup');mouse8(false,2);step8(890,false)
      return speed
    }""")
    assert math.isclose(check,3.64,abs_tol=.025),check
    result['otherAdsSpeed']=check
    print('Moving targets and strafing: 8/8 headshots with each sight, 5.2 m/s, other weapon ADS 3.64 m/s',flush=True)
    return result

# Check skill input, both player and bot recording paths, and the regular and
# lightweight particle clocks. Live clouds use dt, replays use timestamp + age.
SMOKE="""light=>{
  const g=__rangeGame,w=g.abilityWorld,record=g._localRecAbility.bind(g),b=g.bots[0]
  const records=[]
  g._localRecAbility=(kind,which,data,bot)=>{
    if(which==='land')records.push([kind,data.dur,!!bot])
    return record(kind,which,data,bot)
  }
  w.setLightSmoke(light)
  g.player.pitch=-.24
  window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyQ',bubbles:true}))
  step8(200,false)
  const held=g.abilityHeld
  window.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyQ',bubbles:true}))
  step8(35,false)
  const cd=g.abilityCdLeft()
  b.ability='smoke';b.abilityReadyAt=0;b.hp=32;b._mpTarget=g.player
  b._aim.lock=g.player;b._aim.engaged=false;b._plan.maneuver=null
  g._localBotAbilityTick(b,.016)
  if(b.abilityReadyAt>0)throw Error('Smoke thrown before recognizing the target')
  b._aim.engaged=true
  g._localBotAbilityTick(b,.016)
  b.ability=null
  step8(2600)
  const clouds=w.smokes.map(s=>[s.t,s.dur,s.points.visible])
  w.clearAll()
  w.spawnSmoke(g.player.pos.clone(),7.9)
  step8(54,false)
  const last=w.smokes.map(s=>[s.t,s.dur,s.points.visible])
  step8(62,false)
  const expired=w.smokes.length===0
  w.spawnSmoke(g.player.pos.clone())
  // Exercise a full uninterrupted live zone without waiting on the real clock.
  for(let n=0;n<159;n++)w.update(.05,g.world)
  const alive=w.smokes.length
  w.update(.06,g.world)
  return {held,cd,records,clouds,last,expired,alive,end:w.smokes.length}
}"""

def verify(p,out):
    rows={}
    for mode in ['ffa','tdm']:
        deploy(p,mode,bots=1)
        p.click('[data-gun=p9]')
        p.click('[data-skill=smoke]')
        assert '每团持续 8 秒' in p.inner_text('#armory')
        snapshot(p,out,'kit-'+mode)
        enter(p)
        p.evaluate(RIG)
        if mode=='ffa':
            for ads in [False,True]:
                for head in [False,True]:
                    rows[(ads and 'ads' or 'hip')+('-head' if head else '')]=series(p,out,ads,head)
            rows['moving']=strafe(p)
        action(p,"gun8('p9',11,false,40,1000)")
        row=p.evaluate(SMOKE,mode=='tdm')
        assert row['held'] and 11.9<row['cd']<=12,row
        assert row['records']==[['smoke',8000,False],['smoke',8000,True]],row
        assert len(row['clouds'])==6 and all(0<t<3 and d==8 and v for t,d,v in row['clouds']),row
        assert len(row['last'])==1 and row['last'][0][2] and row['expired'],row
        assert row['alive']==1 and row['end']==0,row
        rows[mode]=row
        print(mode,'6 live clouds, 8 s lifetime, 12 s cooldown, both replay paths OK',flush=True)
        p.reload(wait_until='domcontentloaded')
        ready(p)
    (out/'measurements.json').write_text(json.dumps(rows,indent=2),'utf8')

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--channel',default='msedge')
    parser.add_argument('--public',action='store_true')
    args=parser.parse_args()
    dest=ROOT/'output/epex-v11'/(('public-' if args.public else '')+'revolver-'+args.channel)
    dest.mkdir(parents=True,exist_ok=True)
    targets.out=dest
    with targets.session(args.channel,public=args.public) as page:
        verify(page,dest)
