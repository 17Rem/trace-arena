"""Compare identical offline builds in a fresh headless instance. No desktop input."""
from lab import ROOT,PREVIOUS,STANDALONE,fresh,play,snapshot
import argparse
import json

parser=argparse.ArgumentParser()
parser.add_argument('--before',action='store_true')
parser.add_argument('--channel',default='chrome')
parser.add_argument('--frames',default=150,type=int)
parser.add_argument('--height',default=720,type=int)
parser.add_argument('--name',default='')
parser.add_argument('--fixed',action='store_true',help='Repeat the same seven positions, hit feedback and two smoke clouds')
opts=parser.parse_args()
folder=ROOT/'output'/('epex-profile-'+opts.channel)
folder.mkdir(parents=True,exist_ok=True)
tag=opts.name or ('before' if opts.before else 'after')
with fresh(opts.channel,PREVIOUS if opts.before else STANDALONE,width=round(opts.height*16/9),height=opts.height,seed=2471) as p:
    play(p,'court',7,'tdm',60)
    info=p.evaluate("""fixed=>{
      const g=__rangeGame, gl=g.renderer.getContext(), gpu=gl.getExtension('WEBGL_debug_renderer_info')
      g.player.spawnProtect=500;g.player.pos.set(0,0,16);g.player.yaw=0;g.player.pitch=-.045
      if(fixed){
        g.abilityWorld.clearAll()
        g.settings.invincible=true
        g.bots.forEach((b,i)=>{
          b.update=()=>{};b.ability=null;b.spawnProtect=0;b.alive=true;b.hp=b.maxHp=100
          b.shield=b.maxShield=100;b.plateT=0;b.crouch=0
          b.pos.set([-4,-2.4,-1.3,0,1.3,2.4,4][i],0,8-Math.abs(i-3))
          b._updateSpheres();b.group.position.copy(b.pos);b.model.rotation.y=Math.PI
        })
        // Benchmark combat text, not many random AI decisions between frames.
        const hud=g.hud,target=g.bots[3],run=g.updatePlaying
        let next=0
        g.updatePlaying=function(dt,...args){
          if(window.firePulse){
            next-=dt
            if(next<=0){
              next+=1/15
              target.hp=100;target.shield=82;target.plateT=2;target.plateOn=true
              hud.hit(false,false);hud.showDamage('bench',target,18,false)
              hud.showDamageFloat(target,18,false)
            }
          }
          run.call(g,dt,...args)
        }
      }
      const count={};window.count=count
      const wrap=(o,fn,name=fn)=>{
        if(!o?.[fn])return
        const orig=o[fn]
        o[fn]=function(...args){const s=performance.now();try{return orig.apply(this,args)}
          finally{count[name]=(count[name]||0)+(performance.now()-s)}}
      }
      for(const k of ['updatePlaying','_renderWorld','_prepareActorRender','_localBotMarkersTick','updateHUD',
        '_localRecSnap','updateBullets','mpHudTop','localBotSees','updateCrLasers','updateMpTracers','render'])wrap(g,k)
      for(const k of ['setVitals','drawRadar','updateDamage','setWeapon'])wrap(g.hud,k)
      for(const b of g.bots)wrap(b,'update','bots')
      for(const k of ['gun','abilityWorld','effects','player'])wrap(g[k],'update',k)
      wrap(g.gun,'render','gunDraw');wrap(g.renderer,'render','draw')
      g.renderer.info.autoReset=false
      window.rows=[]
      const render=g.render
      g.render=function(){
        g.renderer.info.reset()
        render.call(this)
        const {calls,triangles,points}=g.renderer.info.render
        rows.push({...count,ms:g._rawDt*1000,calls,triangles,points,ratio:g.renderer.getPixelRatio(),
          geometries:g.renderer.info.memory.geometries,textures:g.renderer.info.memory.textures})
        for(const k of Object.keys(count))count[k]=0
      }
      return {gpu:gpu&&gl.getParameter(gpu.UNMASKED_RENDERER_WEBGL),gfx:g.settings.gfx}
    }""",opts.fixed)
    print(info,flush=True)
    report={'info':info}
    for case in ['crowd','action','smoke']:
        p.evaluate("""([name,fixed])=>{
          const g=__rangeGame, canvas=g.renderer.domElement
          if(fixed)window.firePulse=name!=='crowd'
          if(name==='action'&&!fixed){
            canvas.dispatchEvent(new MouseEvent('mousedown',{button:0,buttons:1,bubbles:true}))
          }else if(name==='smoke'){
            canvas.dispatchEvent(new MouseEvent('mouseup',{button:0,buttons:0,bubbles:true}))
            canvas.dispatchEvent(new MouseEvent('mousedown',{button:2,buttons:2,bubbles:true}))
            const a=g.abilityWorld;a.clearAll()
            a.spawnSmoke(g.player.pos.clone().add({x:0,y:0,z:-4}),1.3)
            a.spawnSmoke(g.player.pos.clone().add({x:5,y:0,z:-12}),1)
          }
          rows.length=0
        }""",[case,opts.fixed])
        p.wait_for_function('n=>rows.length>=n',arg=opts.frames+24,timeout=120000)
        report[case]=p.evaluate("""n=>{
          const list=rows.slice(24,24+n),stats={}
          for(const key of Object.keys(list.at(-1))){
            const a=list.map(v=>v[key]||0).sort((a,b)=>a-b)
            stats[key]=[a.reduce((s,v)=>s+v,0)/n,a[n>>1],a[Math.floor(.95*n)],a[n-1],a[Math.floor(.99*n)]].map(x=>+x.toFixed(3))
          }
          stats.above8=list.filter(x=>x.ms>8.5).length
          stats.above16=list.filter(x=>x.ms>16.8).length
          return stats
        }""",opts.frames)
        snapshot(p,folder,tag+'-'+case)
        print(case,{k:v for k,v in report[case].items() if k in ('ms','render','calls','triangles','points','ratio','updatePlaying','bots','_localBotMarkersTick')},flush=True)
        (folder/(tag+'.json')).write_text(json.dumps(report,indent=1),encoding='utf8')
