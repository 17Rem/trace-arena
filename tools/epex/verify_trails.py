"""Check sniper trails in the real renderer, with browser-local controls."""
import argparse
from pathlib import Path

from lab import STANDALONE, ROOT, fresh, play, snapshot
from verify_arsenal import RIG


def verify(p,out):
    play(p,'court',0)
    p.evaluate(RIG)
    result=p.evaluate("""()=>{
      const g=__rangeGame
      g.settings.gfx.tracers=true
      gun8('sr50')
      mouse8(true,2);step8(520)
      mouse8(true);mouse8(false)
      step8(98)
      const line=g.sniperTrails?.active?.[0]
      return {shots:g.stats.shots,ads:g.gun.ads,visible:!!line,plain:g.mpTracerBatch.active.length,
        distance:line?.from.distanceTo(line.to),end:line?.to.toArray(),life:line?.life}
    }""")
    snapshot(p,out,'scope')
    print('98 ms',result,flush=True)
    assert result['shots']==1 and result['ads']==1 and result['visible'] and result['plain']==0,result
    assert abs(result['end'][2]+21.7)<.02 and result['distance']>36,result
    p.evaluate("step8(90)")
    snapshot(p,out,'fading')
    checks=p.evaluate("""()=>{
      const g=__rangeGame,t=g.sniperTrails
      const fade=t.active.length===1 && t.active[0].life<.15
      step8(160)
      const expired=!t.active.length && !t.mesh.visible
      mouse8(false,2);gun8('vx9');mouse8(true);mouse8(false)
      const normal=!t.active.length && g.mpTracerBatch.active.length>0
      step8(210)
      const from=g.camera.position.clone().add({x:-6,y:.1,z:-10})
      const to=g.camera.position.clone().add({x:6,y:.1,z:-10})
      g.mpTracer(from,to,0xffac64,'sr50',false)
      step8(48)
      const enemy=t.active.length===1 && t.active[0].to.equals(to) && t.active[0].from.equals(from)
      return {fade,expired,normal,enemy}
    }""")
    snapshot(p,out,'crossing')
    assert all(checks.values()),checks
    replay=p.evaluate("""()=>{
      const g=__rangeGame,t=g.sniperTrails
      g.clearMpTracers()
      const eye=g.camera.position.clone()
      const from=eye.clone().add({x:.2,y:-.18,z:-.6})
      const msg={weapon:'sr50',shooter:'peer',dx:0,dy:0,dz:-1,wallT:12}
      g._drawMpShotTracers(msg,eye,from)
      const correct=t.active.length===1 && Math.abs(eye.distanceTo(t.active[0].to)-12)<1e-6
      g.clearMpTracers()
      const cleared=t.active.length===0 && !t.mesh.visible
      g.settings.gfx.tracers=false
      g._drawMpShotTracers(msg,eye,from)
      gun8('sr50');mouse8(true);mouse8(false);step8(65)
      return {correct,cleared,off:t.active.length===0 && !t.mesh.visible,shots:g.stats.shots}
    }""")
    assert all(replay.values()),replay
    print('trail checks',checks,replay,flush=True)


if __name__=='__main__':
    cli=argparse.ArgumentParser()
    cli.add_argument('--channel',default='msedge')
    cli.add_argument('--source',type=Path,default=STANDALONE)
    a=cli.parse_args()
    out=ROOT/'output'/'trails'/(a.source.stem+'-'+a.channel)
    out.mkdir(exist_ok=True,parents=True)
    with fresh(a.channel,source=a.source,seed=816) as p:
        verify(p,out)
