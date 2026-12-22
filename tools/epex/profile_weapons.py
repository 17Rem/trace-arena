"""Replay identical views using archived releases. Draw counts are not FPS."""
import json
from hashlib import sha256
from statistics import mean
from lab import ROOT, STANDALONE, fresh, play

SAMPLE="""() => {
  const g=__rangeGame,r=g.renderer,view=g.gun
  g.abilityWorld.clearAll()
  g.settings.invincible=true
  const ids=['vx9','tr9','kx4','rk9','p9','sg12','sr50','cr7']
  const P=g.player
  P.pos.set(0,0,16);P.yaw=0;P.pitch=-.055;P.spawnProtect=0
  g.bots.forEach((b,i)=>{
    b.update=()=>{};b.ability=null;b.spawnProtect=0;b.alive=true;b.hp=b.maxHp=100
    b.shield=b.maxShield=100;b.plateT=0;b.crouch=0
    b.pos.set((i-3)*1.23,0,10-Math.abs(i-3)*.4)
    b._updateSpheres();b.group.position.copy(b.pos);b.model.rotation.y=-1.37
    b.setWeaponModel(ids[i+1]);b.applyLocomotion(.1,{aiming:true,crouch:0,speed:0,pitch:0});b._updateArmIK()
  })
  advanceTime(450)
  const before=r.info.autoReset
  r.info.autoReset=false
  const sample=fn=>{
    r.info.reset()
    fn()
    return {calls:r.info.render.calls,triangles:r.info.render.triangles}
  }
  const samples={}
  for(const id of ids){
    g.slots=[id,id==='kx4'?'vx9':'kx4'];g.activeSlot=0;g.setWeapon(id,true);g.resetAmmo()
    g.feel.reset()
    advanceTime(650)
    if(g.gun.current!==id)throw new Error('Did not switch to '+id)
    const gun=sample(()=>view.render(r))
    const all=sample(()=>g.render())
    const aim=down=>g.canvas.dispatchEvent(new MouseEvent(down?'mousedown':'mouseup',{button:2,buttons:down?2:0,bubbles:true}))
    aim(true);advanceTime(430)
    if(g.gun.ads<.99)throw new Error('Unexpected zoom '+id)
    const ads=sample(()=>g.render())
    aim(false);advanceTime(380)
    samples[id]={gun,all,ads}
  }
  r.info.autoReset=before
  return {width:r.domElement.width,height:r.domElement.height,
        botGuns:g.bots.map(b=>b._botGunId),samples}
}"""

if __name__=='__main__':
    out=ROOT/'output/epex-v8'
    out.mkdir(exist_ok=True,parents=True)
    reports={}
    sources={'v7':ROOT/'backups/epex-20261222-before-v8/EPEX单机版.html',
             'unbatched':ROOT/'backups/epex-20261222-v8-first-site/EPEX单机版.html',
             'v8':STANDALONE}
    for tag,source in sources.items():
        if tag=='unbatched' and not source.exists():continue
        with fresh(source=source,seed=527,width=1280,height=720) as page:
            play(page,'court',7,'ffa',37)
            sample=page.evaluate(SAMPLE)
            sample['sha256']=sha256(source.read_bytes()).hexdigest()
            reports[tag]=sample
            print(tag,sample['width'],sample['height'],sample['botGuns'])
            for key in ['gun','all','ads']:
                print(key,[(field,round(mean(v[key][field] for v in sample['samples'].values()),2)) for field in ['calls','triangles']])
    for report in reports.values():
        assert all(report[k]==reports['v8'][k] for k in ['width','height','botGuns'])
    if 'unbatched' in reports:
        for gun,row in reports['v8']['samples'].items():
            before=reports['unbatched']['samples'][gun]
            for mode in ['gun','all','ads']:
                assert row[mode]['calls']<before[mode]['calls'],(gun,mode,row,before)
                assert row[mode]['triangles']==before[mode]['triangles'],(gun,mode,row,before)
    (out/'draw-comparison.json').write_text(json.dumps(reports,indent=2),'utf8')
