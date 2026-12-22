"""Fixed-step player controls and collision tests with page-only events."""
import argparse,json
from lab import ROOT,fresh,snapshot,play
from verify_arena import leave
from verify_arsenal import RIG

def ramps(p,out):
    for field,n in [('arena',4),('forts',6)]:
        play(p,field,0)
        rows=p.evaluate("""()=>{
          const g=__rangeGame,P=g.player,rows=[]
          let now=performance.now()
          const key=down=>window.dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{code:'KeyW',key:'w'}))
          for(const hz of [30,60,144])for(const ramp of g.world.ramps){
            const {x,z,d,h,high}=ramp,s=high==='north'?-1:1
            P.reset();P.yaw=s===1?Math.PI:0;P.pitch=0
            P.pos.set(x,0,z-s*(d/2+.95));P.spawnProtect=3
            key(true)
            let maxStep=0,t=0
            for(;t<hz*4&&s*(P.pos.z-z)<d/2+1.2;t++){
              let before=P.pos.y
              g._time+=1/hz
              g.updatePlaying(1/hz,now+=1000/hz)
              maxStep=Math.max(maxStep,Math.abs(P.pos.y-before))
            }
            key(false)
            rows.push({hz,x,z,h,high,travel:s*(P.pos.z-z)-d/2,
              y:P.pos.y,step:maxStep,t:t/hz,guard:P.spawnProtect})
          }
          return rows
        }""")
        assert len(rows)==n*3
        (out/(field+'-ramps.json')).write_text(json.dumps(rows,indent=1),'utf8')
        for r in rows:
            assert r['travel']>=1 and r['step']<.48 and r['guard']==0 and abs(r['h']-r['y'])<.06,r
        print(field,n,'ramps with real movement at 30, 60, 144 Hz',flush=True)
        leave(p)

def aim(p,out):
    play(p,'court',0)
    p.evaluate(RIG)
    results=p.evaluate("""()=>{
      const g=__rangeGame,rows=[]
      for(const mode of ['hold','toggle'])for(const kind of ['reload','swap','both','empty']){
        g.settings.aimMode=mode
        gun8('vx9')
        mouse8(true,2);if(mode==='toggle')mouse8(false,2)
        step8(380,false);mouse8(true);step8(765,false);mouse8(false)
        const data=()=>({aim:g.aiming,reload:!!g.reloading,scope:g.gun.ads,
           pitch:g.camera.rotation.x,yaw:g.camera.rotation.y,id:g.gun.current,mag:g.ammo.vx9.mag})
        const before=data()
        if(kind==='reload'||kind==='both')key8('KeyR')
        if(kind==='empty'){g.ammo.vx9.mag=0;g.dropEmptySight();g.startReload()}
        if(kind==='swap')key8('Digit2')
        step8(170,false)
        const after=data()
        if(kind==='both')key8('Digit2')
        step8(600,false)
        const mid=data()
        step8(2510,false)
        const end=data()
        if(mode==='hold')mouse8(false,2)
        step8(300,false)
        if(g.aiming){mouse8(true,2);mouse8(false,2);step8(280,false)}
        mouse8(true,2);step8(220,false)
        const again=data()
        mouse8(false,2);if(mode==='toggle'){mouse8(true,2);mouse8(false,2)}
        step8(270,false)
        rows.push({mode,kind,before,after,mid,end,again})
      }
      return rows
    }""")
    (out/'aim.json').write_text(json.dumps(results,indent=1),'utf8')
    for row in results:
        a=row['before']
        assert a['aim'] and a['scope']==1 and a['mag']<27,row
        for b in [row[k] for k in ('after','mid','end')]:
            assert max(abs(a['pitch']-b['pitch']),abs(a['yaw']-b['yaw']))<1e-6,row
        assert row['again']['aim'] and row['again']['scope']==1,row
        if row['kind'] in ('reload','both','empty'):
            assert row['after']['reload'] and not row['after']['aim'] and row['after']['scope']==0,row
        if row['kind'] in ('reload','both'):
            assert not row['end']['aim'] and row['end']['scope']==0,row
        if row['kind'] in ('swap','both'):
            assert row['end']['id']=='kx4' and row['end']['mag']==27,row
    print('No camera drift in hold/toggle shot → reload, swap, reload plus swap, dry reload',flush=True)

def shield(p,out):
    play(p,'court',1)
    p.evaluate(RIG)
    p.evaluate("""()=>{
      const g=__rangeGame,P=g.player,b=g.bots[0]
      window.life=()=>[P.alive,P.hp,P.shield,P.spawnProtect,g.stats.shots,g.canEquip(),g.settings.weapon]
      window.damage=()=>g.onPlayerHit(500,b.pos,false,b)
      window.spawn=()=>{P.spawnProtect=0;damage();step8(3000);return life()}
    }""")
    assert p.evaluate('spawn()')[:4]==[True,100,100,3]
    p.evaluate('damage();step8(80)')
    assert p.evaluate('life()')[:3]==[True,100,100]
    snapshot(p,out,'shield')
    p.evaluate("key8('Digit2');step8(520);key8('Digit1');step8(520)")
    old=p.evaluate('life()')
    assert 1.85<old[3]<1.90 and old[5],old
    for gun in ('p9','vx9'):
        p.keyboard.press('b')
        assert p.is_visible('#kit-deploy')
        p.click('[data-gun="'+gun+'"]')
        p.click('#kit-deploy')
        assert abs(p.evaluate('life()[3]')-old[3])<.00001
        assert p.evaluate('life()[6]')==gun
    result=p.evaluate('''()=>{
       const g=__rangeGame,P=g.player
       step8(670,false);mouse8(true,2);step8(180,false);mouse8(false,2)
       const aim=life()
       mouse8(true);step8(35,false);mouse8(false)
       const fire=life()
       const again=spawn()
       const key=(code,on)=>window.dispatchEvent(new KeyboardEvent(on?'keydown':'keyup',{code}))
       key('KeyW',true);step8(16,false);key('KeyW',false)
       const walk=life()
       spawn();key('Space',true);step8(24,false);key('Space',false)
       const jump=life()
       spawn();step8(2990,false)
       const active=life()
       damage();step8(10,false);const timeout=life()
       damage();const hurt=life()
       step8(3000)
       return {aim,fire,again,walk,jump,active,timeout,hurt}
    }''')
    (out/'guard.json').write_text(json.dumps(result,indent=1),'utf8')
    assert result['aim'][3]>.9 and result['aim'][4]==0,result
    for key in ('fire','walk','jump'):
        assert result[key][3]==0 and not result[key][5],result
    assert result['fire'][4]==1 and result['again'][3]==3,result
    assert result['active'][3]>0 and result['active'][5] and result['timeout'][0],result
    assert result['timeout'][3]==0 and not result['timeout'][5] and not result['hurt'][0],result
    print('Three-second protection, damage, two switches, two kit edits, ADS, fire, move, jump, expiry OK',flush=True)

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--channel',default='msedge')
    parser.add_argument('--only',default='all')
    a=parser.parse_args()
    out=ROOT/'output/epex-v11'/('round-'+a.channel)
    out.mkdir(parents=True,exist_ok=True)
    for test in (ramps,aim,shield):
        if a.only in ('all',test.__name__):
            with fresh(a.channel,seed=443) as p:test(p,out)
