"""Compare the visible data sheet against health removed by the actual offline client."""
import argparse,json,math
from pathlib import Path
from lab import fresh,ROOT,STANDALONE,snapshot
from verify_arsenal import rig

# body damage per pellet (or completed beam), multiplier, shots/min, pellet count
WEAPONS={
    'vx9':(12,1.5,1020,1),'tr9':(13,1.5,950,1),
    'kx4':(13,2,900,1),'rk9':(16,2,620,1),
    'p9':(45,80/45,168,1),'sg12':(16,1,82,8),
    'sr50':(110,2,46,1),'cr7':(120,2,40,1)
}

FIRE="""rows=>{
  const g=__rangeGame,[bot]=g.bots,p=g.player,shots=[]
  const rand=Math.random
  g.settings.sound=false
  try{
    // Use a centred pellet pattern so the probe measures the weapon's full
    // potential at one body part, not the number of pellets lost to spread.
    Math.random=()=>0
    for(const [id,[body,scale,rpm,count]] of Object.entries(rows)){
      const dealt=[],received=[]
      for(const y of [1.6,1.05,.48]){
        gun8(id,3,false,0,1000)
        p.pitch=Math.atan2(y-g.camera.position.y,3)
        step8(150,false)
        mouse8(true);step8(id==='cr7'?970:20,false);mouse8(false);step8(45,false)
        dealt.push(1000-bot.hp)
        bot.setWeaponModel(id)
        bot.fireWeapon=id
        bot.yaw=Math.PI
        bot.pitch=Math.atan2(y-1.62,3)
        p.shield=0;p.hp=p.maxHp=1000;p.spawnProtect=0
        const start=bot.pos.clone().setY(1.62)
        const dir=p.pos.clone().setY(y).sub(start).normalize()
        for(let i=0;i<count;i++)g.onEnemyShot(bot,start,dir,body,id,i>0,p)
        if(id==='cr7')for(let i=0;i<60;i++)g.updateBotCrBeams(1/60)
        received.push(1000-p.hp)
      }
      shots.push({id,dealt,received})
    }
  }finally{Math.random=rand}
  return shots
}"""

def close(actual,expected):
    assert len(actual)==len(expected) and all(math.isclose(a,e,abs_tol=.00501) for a,e in zip(actual,expected)),(actual,expected)

def main():
    ap=argparse.ArgumentParser()
    ap.add_argument('--source',type=Path,default=STANDALONE)
    ap.add_argument('--channel',default='msedge')
    args=ap.parse_args()
    out=ROOT/'output/damage'/(args.source.stem+'-'+args.channel)
    out.mkdir(parents=True,exist_ok=True)
    with fresh(args.channel,args.source,seed=335) as p:
        p.evaluate("""()=>localStorage.setItem('epex.offline.settings.v2',JSON.stringify({
          ...__rangeGame.settings,skinMap:{vx9:'azure',kx4:'jade'},skin:'heirloom'}))""")
        p.reload()
        p.wait_for_function('!!window.__rangeGame')
        assert p.evaluate("!('skin' in __rangeGame.settings || 'skinMap' in __rangeGame.settings || 'setSkin' in __rangeGame.gun)")
        assert p.locator('[data-skin],#skin-row,#menu-skins').count()==0
        p.click('#menu-weapon-data')
        assert '武器数据' in p.inner_text('#catalog-pop h3')
        for gun,(body,scale,rpm,count) in WEAPONS.items():
            p.click(f'[data-catalogweapon={gun}]')
            top=[float(v.strip('×')) for v in p.locator('#weapon-summary strong').all_text_contents()]
            damage=[float(v) for v in p.locator('.data-row strong').all_text_contents()[:3]]
            assert p.locator('.data-row span').all_text_contents()[:3]==['头部','躯干','下半身']
            close(top,[body*count*rpm/60,body*count*scale*rpm/60,scale])
            close(damage,[body*count*scale,body*count,body*count])
            if gun in ['tr9','cr7','sr50']:snapshot(p,out,gun)
        p.click('#catalog-pop .pop-close')
        rig(p,1)
        shots=p.evaluate(FIRE,WEAPONS)
        (out/'hits.json').write_text(json.dumps(shots,indent=2),'utf8')
        for row in shots:
            print(row,flush=True)
            body,scale,rpm,count=WEAPONS[row['id']]
            for sample in [row['dealt'],row['received']]:
                close(sample,[body*count*scale,body*count,body*count])
        print('8 data sheets, 24 locations each direction and legacy skin removal OK')

if __name__=='__main__':main()
