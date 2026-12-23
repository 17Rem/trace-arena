"""Replay the actual simulated match and compare killcam rays with the fired shots."""
import argparse
import json
from lab import ROOT, fresh, play

parser=argparse.ArgumentParser()
parser.add_argument('--channel',default='msedge')
parser.add_argument('--hz',type=int,choices=[30,60,144],default=60)
args=parser.parse_args()
out=ROOT/'output/epex-v11'/('replay-'+args.channel)
out.mkdir(parents=True,exist_ok=True)
with fresh(args.channel,seed=583) as p:
    play(p,'arena',bots=7,level='hard',limit=50)
    result=p.evaluate("""hz=>{
      const g=__rangeGame
      let last=null,err=0,errPos=0,errAds=0,errRay=0,views=0,shots=0,drops=0,dies=0,scoped=0,liveShot=0,activations=0,blocked=0
      let real=performance.now(),now=real,total=0,seen=new Set(),bad=[]
      const old=g.onEnemyShot
      g.onEnemyShot=function(b,eye,dir,dmg,w,silent,target,groups){
        if(!silent){
          liveShot++
          if(w!=='sg12')errRay=Math.max(errRay,dir.distanceTo(dir.clone().set(-Math.sin(b.yaw)*Math.cos(b.pitch),Math.sin(b.pitch),-Math.cos(b.yaw)*Math.cos(b.pitch))))
          if(w==='sr50'||w==='cr7'){
            scoped++
            if(!b.aiming||b.scope<.999||b.speed>3.5)bad.push(['sniper',w,b.scope,b.speed,b.action])
          }
          if(!g.localBotSees(eye,target))blocked++
          if(b.spawnProtect>0||b.action==='sprint')bad.push(['fire',b.spawnProtect,b.action])
        }
        return old.apply(this,arguments)
      }
      // A silent player can remain behind cover for the entire match. Use
      // page events so the real hearing, stance and movement code are covered.
      const held=new Set()
      const press=(code,on)=>{
        if(held.has(code)===on)return
        if(on)held.add(code);else held.delete(code)
        if(code==='fire'){
          g.canvas.dispatchEvent(new MouseEvent(on?'mousedown':'mouseup',
            {button:0,buttons:on?1:0,bubbles:true,cancelable:true}))
        }else window.dispatchEvent(new KeyboardEvent(on?'keydown':'keyup',{code,bubbles:true,cancelable:true}))
      }
      let duckFrames=0
      const view=g.camera.position.clone()
      const dt=1/hz
      performance.now=()=>now
      try{
        for(let i=0;i<hz*150;i++){
          const t=i/hz,active=g.player.alive&&!g.mpKillcamPlay
          press('KeyW',active && t%5<2.3)
          press('KeyA',active && t%4<1.6)
          press('KeyD',active && t%4>2.2)
          press('KeyC',active && t%3>.8 && t%3<2.3)
          press('fire',active && t%2<.23)
          now+=dt*1000;g._time+=dt;g.updatePlaying(dt,now)
          if(g.state!=='playing')break
          if(!g.mpKillcamPlay){last=null;continue}
          const f=g._kcFrame,k=g.mpKillcam,e=k.killer
          if(!last)activations++
          if(last&&last.t>f.t)bad.push(['rewind',last.t,f.t])
          views++
          const self=f.entities.find(p=>p.id===k.victimId),unit=g._kcVictim
          if(!k.deadTriggered && self?.alive && unit?.model.visible && self.crouch>.3){
            duckFrames++
            if(Math.abs(unit.crouch-self.crouch)>.0001 ||
                Math.abs(unit.head.position.y-(1.60-.38*self.crouch))>.0001 ||
                unit.body.geometry.parameters.heightSegments<=1)bad.push(['stance',self.crouch,unit.crouch])
          }
          errAds=Math.max(errAds,Math.abs(g.gun.ads-e.scope))
          if(!last?.deadTriggered && k.deadTriggered)dies++
          if(g.gun.current!==e.weapon)drops++
          for(const event of f.due){
            const a=event.msg
            if(event.type!=='shot'||a.shooter!==k.killerId)continue
            seen.add(a.weapon)
            shots++
            errPos=Math.max(errPos,g.camera.position.distanceTo(view.set(a.x,a.y,a.z)))
            const dir=g.camera.getWorldDirection(view)
            err=Math.max(err,Math.hypot(dir.x-a.dx,dir.y-a.dy,dir.z-a.dz))
          }
          last={t:f.t,deadTriggered:k.deadTriggered}
        }
      }finally{
        for(const code of held)press(code,false)
        g.onEnemyShot=old;delete performance.now
      }
      return {views,shots,duckFrames,dies,activations,liveShot,scoped,blocked,err,errPos,errRay,errAds,drops,seen:[...seen],bad:bad.slice(0,4)}
    }""",args.hz)
    print(args.hz,'Hz',result,flush=True)
    (out/f'comparison-{args.hz}.json').write_text(json.dumps(result,indent=2),'utf8')
    assert not result['bad'] and not result['blocked'] and not result['drops'],result
    assert result['duckFrames']>0,result
    assert result['views']>=args.hz and result['activations']>=2 and result['dies']>=1,result
    assert result['shots']>=4 and result['liveShot']>100 and result['scoped']>=1,result
    for key in ('err','errPos','errRay','errAds'):
        assert result[key]<1e-6,(key,result)
