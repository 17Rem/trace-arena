"""Render the four real target poses in the operator preview and verify live transitions."""
import argparse,base64
from pathlib import Path
from lab import fresh,ROOT,STANDALONE

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--source',type=Path,default=STANDALONE)
    parser.add_argument('--channel',default='msedge')
    args=parser.parse_args()
    folder=ROOT/'output/faces'/(args.source.stem+'-'+args.channel)
    folder.mkdir(parents=True,exist_ok=True)
    with fresh(args.channel,args.source,seed=358) as p:
        p.click('#menu-operator')
        p.wait_for_function('!!__rangeGame._opPrev')
        test=p.evaluate("""()=>{
          const g=__rangeGame, {bot,scene,camera,renderer}=g._opPrev
          renderer.setSize(1000,260,false)
          renderer.setClearColor(0x182632,1)
          camera.position.set(0,1.53,1.34);camera.lookAt(0,1.53,0)
          camera.fov=22;camera.aspect=1000/260;camera.updateProjectionMatrix()
          const poses=[{}, {sprint:true,speed:7.3}, {aiming:true}, {aiming:true,trigger:true}]
          const bots=poses.map((o,i)=>{
            const b=i?new bot.constructor(scene,i):bot
            b.group.position.set((i-1.5)*.47,0,0)
            b.model.rotation.y=Math.PI;b.applyLocomotion(.45,o)
            b._updateArmIK()
            if(o.trigger)b.botFireFX()
            return b
          })
          const result={poses:bots.map(b=>b.expression),previews:[]}
          for(const [paint,angle] of [['standard',Math.PI],['slate',Math.PI],['pearl',0]]){
            for(const b of bots){b.applyOutfit(paint);b.model.rotation.y=angle}
            renderer.render(scene,camera)
            result.previews.push(renderer.domElement.toDataURL('image/png').split(',')[1])
          }
          const b=bots[3]
          b.applyLocomotion(.25,{aiming:true})
          result.cooled=b.expression
          b.resetTarget()
          result.reset=b.expression
          return result
        }""")
        assert test['poses']==['idle','run','aim','fire'] and test['cooled']=='aim' and test['reset']=='idle'
        for n,data in zip(['actions','slate','back'],test['previews']):
            (folder/(n+'.png')).write_bytes(base64.b64decode(data))
        p.reload()
        p.wait_for_function('!!window.__rangeGame')
        p.click('#menu-watch')
        p.click('#sg-map [data-v=arena]')
        p.click('#sg-start')
        p.wait_for_function('__rangeGame.watching && __rangeGame.roundTime>.5')
        samples=p.evaluate("""()=>{
          const g=__rangeGame, stats={},dt=1/60
          for(let i=0;i<720;i++){
            g._time+=dt;g.updatePlaying(dt,performance.now())
            for(const b of g.bots)if(b.alive){
              stats[b.expression]=(stats[b.expression]||0)+1
              if(g.roundTime-b._lastTrigger<.13 && b.expression!=='fire')throw Error('late firing face')
            }
          }
          return stats
        }""")
        assert sorted(samples)==['aim','fire','idle','run'],samples
        print('Real expressions, sample count across 10 bots',samples)
if __name__=='__main__':main()
