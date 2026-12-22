"""Guard the number of scene transforms and HUD edits, independent of the host FPS."""
import argparse
from lab import fresh,play,STANDALONE
from profile_edge import V8

CHECK="""async ()=>{
  const g=__rangeGame,r=g.renderer,view=g.gun
  const counters={hidden:0,active:0,pooled:0,awake:0}
  function count(root,key){
    root.traverse(o=>{
      const work=o.updateMatrix
      o.updateMatrix=function(...args){counters[key]++;return work.apply(this,args)}
    })
  }
  const pool=g.scene.children.filter(o=>!o.visible && (o.isSprite||o.isMesh||o.isGroup))
  const spark=pool.find(o=>o.isSprite)
  for(const o of pool)count(o,'pooled')
  for(const [id,o] of Object.entries(view.guns))count(o,id===view.current?'active':'hidden')
  g.render()
  const test={...counters,pool:pool.length}
  spark.visible=true
  spark.position.set(1,2,3)
  g.scene.updateMatrixWorld(true)
  spark.visible=false
  test.awake=spark.matrixWorld.elements.slice(12,15).join(',')==='1,2,3'
  const node=g.hud.el.spawnShieldT
  const observer=new MutationObserver(()=>{})
  observer.observe(node,{childList:true,characterData:true,subtree:true})
  for(let i=0;i<180;i++)g.hud.setSpawnShield(1.8-i/120)
  test.edits=observer.takeRecords().length
  observer.disconnect()
  // Request each world variant on the actual context without waiting on the
  // driver. No new program should appear at first throw, reload or zoom.
  // Check before disposal. Removing a temporary mesh can immediately discard
  // the program and would otherwise hide a real compilation in this test.
  const added=(...args)=>{
    const n=r.info.programs.length
    r.compile(...args)
    return r.info.programs.length-n
  }
  const abilities=g.abilityWorld
  test.throws=0
  for(const kind of ['updraft','dome','smoke']){
    abilities.spawnProjectile(kind,g.camera.position,g.player.pos.clone().setScalar(0),()=>{})
    const i=abilities.projectiles.length-1
    test.throws+=added(abilities.projectiles[i].mesh,g.camera,g.scene)
    abilities.removeProjectile(i)
  }
  const mags=Object.values(view.guns).map(o=>o.userData.mag).filter(Boolean)
  test.reload=0
  for(const mag of mags)test.reload+=added(mag,g.camera,g.scene)
  test.magazines=mags.length
  test.blur=g.settings.gfx.adsBlur&&!g.softwareRenderer?added(g.vmBlur.quad,g.vmBlur.quadCam):0
  return test
}"""

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--before',action='store_true')
    parser.add_argument('--channel',default='msedge')
    opts=parser.parse_args()
    with fresh(opts.channel,V8 if opts.before else STANDALONE,seed=106) as p:
        play(p,'arena',7,'ffa',45)
        if not opts.before:
            edges=p.evaluate("""()=>['hurt','blueflash','redflash'].map(id=>{
              const el=document.getElementById(id),c=el.querySelector('canvas'),ctx=c.getContext('2d')
              const alpha=n=>ctx.getImageData(n,n,1,1).data[3]
              return [c.width,c.clientWidth===el.clientWidth,c.clientHeight===el.clientHeight,
                getComputedStyle(el).backgroundImage,alpha(c.width/2),alpha(0)]
            })""")
            for size,w,h,background,center,edge in edges:
                assert size<=256 and w and h and background=='none' and center==0 and 120<edge<145,edges
        cost=p.evaluate(CHECK)
        print(cost,flush=True)
        assert cost['active']>0 and cost['awake'] and cost['pool']>100,cost
        assert cost['hidden']==0 and cost['pooled']<16 and cost['edits']<=17,cost
        assert cost['magazines']==6 and cost['throws']==cost['reload']==cost['blur']==0,cost
