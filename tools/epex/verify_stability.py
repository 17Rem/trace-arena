"""Measure sight roll, projected reticle and incoming hit response in game."""
import argparse
import json
from pathlib import Path

from lab import ROOT, STANDALONE, fresh, play, snapshot
from verify_arsenal import GUNS, RIG


POSE="""()=>{
 const g=__rangeGame,P=g.player,gun=g.gun
 g.settings.autoSprint=false
 g.settings.aimMode='hold'
 const r=g.world.ramps[0],s=r.high==='north'?-1:1
 const w=pressed=>window.dispatchEvent(new KeyboardEvent(pressed?'keydown':'keyup',{code:'KeyW'}))
 window.rampTest=(id,draw=false)=>{
   gun8(id);P.reset();P.spawnProtect=0
   const start=r.z-s*(r.d/2+.7)
   P.pos.set(r.x,0,start);P.yaw=s===1?Math.PI:0;P.pitch=.035
   mouse8(true,2)
   step8(780,false)
   const zero=gun.rig.rotation.z
   let roll=0,offset=0,climb=0,frames=0
   const dot=gun.guns[id].userData.dot
   const v=P.pos.clone()
   w(true)
   for(let i=0;i<520;i++){
     step8(8,false)
     if(P.pos.y>.04 && P.pos.y<r.h-.04){
       frames++
       roll=Math.max(roll,Math.abs(gun.rig.rotation.z-zero)*180/Math.PI)
       climb=Math.max(climb,gun.climbBlend||0)
       if(dot){
         dot.getWorldPosition(v).project(gun.camera)
         offset=Math.max(offset,Math.hypot(v.x*innerWidth,v.y*innerHeight)/2)
       }
       if(gun.ads!==1 || !P.onGround) throw Error('ADS or footing lost')
     }
     if(P.pos.y>r.h*(draw ? .58 : .94))break
   }
   w(false);if(draw)g.render()
   const result={id,frames,roll,climb,offset,hasAnchor:!!dot}
   if(!draw){mouse8(false,2);step8(265,false)}
   return result
 }
 window.damageTest=(ads,enabled)=>{
   gun8('vx9');P.spawnProtect=0;P.hp=P.shield=100
   g.settings.fireback=enabled
   if(ads)mouse8(true,2)
   step8(900,false)
   const base=g.camera.quaternion.clone()
   let peak=0,impulse=0
   for(let n=0;n<12;n++){
     g.onPlayerHit(10,{x:P.pos.x+4,z:P.pos.z-6},true)
     impulse=Math.max(impulse,Math.abs(g.feel.pitch),Math.abs(g.feel.yaw))
     for(let i=0;i<9;i++){step8(8,false);peak=Math.max(peak,base.angleTo(g.camera.quaternion))}
   }
   g.render()
   const res={ads,enabled,peak,impulse,hp:P.hp,shield:P.shield,
     directions:g.hud.dirItems.length,hurt:Number(g.hud.el.hurt.style.opacity)}
   if(ads)mouse8(false,2)
   return res
 }
}"""


def check(p,out):
    play(p,'arena',bots=0)
    p.evaluate(RIG)
    p.evaluate(POSE)
    poses=p.evaluate('ids=>ids.map(id=>rampTest(id))',GUNS)
    p.evaluate("rampTest('vx9',true)")
    snapshot(p,out,'uphill')
    p.evaluate("mouse8(false,2);step8(265,false)")
    hits=p.evaluate('()=>[damageTest(false,true),damageTest(true,true),damageTest(true,false)]')
    (out/'sight-and-damage.json').write_text(json.dumps([poses,hits],indent=1),'utf8')
    print('Max uphill roll in degrees',max(r['roll'] for r in poses),'max dot error in pixels',max(r['offset'] for r in poses),flush=True)
    print('Incoming hits',hits,flush=True)
    for hit in hits:
        assert hit['hp']==80 and hit['shield']==0 and hit['directions']>=1,hit
        assert hit['impulse']==0 and hit['peak']<1e-6,hit
        assert 0<hit['hurt']<.30 if hit['enabled'] else hit['hurt']==0,hit
    for r in poses:
        assert r['frames']>20 and r['roll']<.10 and r['offset']<.5 and r['climb']<.001,r


if __name__=='__main__':
    cli=argparse.ArgumentParser()
    cli.add_argument('--channel',default='msedge')
    cli.add_argument('--source',type=Path,default=STANDALONE)
    args=cli.parse_args()
    out=ROOT/'output'/'sight-stability'/(args.source.stem+'-'+args.channel)
    out.mkdir(exist_ok=True,parents=True)
    with fresh(args.channel,source=args.source,seed=452) as p:
        check(p,out)
