"""Measure the live camera with synthetic input and compare with the armoury."""
import argparse,json
from pathlib import Path
from lab import ROOT,STANDALONE,play,ready,snapshot,fresh
from verify_arsenal import rig
from verify_phone import size,tap,button,Hands,hit
from verify_targets import session


MEASURE="""()=>{
 const g=__rangeGame,p=g.player,f=g.feel,deg=180/Math.PI,rows={}
 const move=(x,y=0)=>document.dispatchEvent(new MouseEvent('mousemove',{movementX:x,movementY:y}))
 for(const id of ['kx4','rk9','vx9','tr9']){
   rows[id]={}
   for(const kind of ['still','left','right','shake','flick']){
     gun8(id);g.settings.sens=4
     mouse8(true,2);step8(350,false)
     const gain=.0066*4*g.lookZoomGain(g.settings.adsSens)
     const pan=kind==='left'?-12:kind==='right'?12:0
     const yaw=p.yaw
     let counts=0,peak=0,early=0,maxStep=0
     // Warm up the sweep before the first shot, exactly like the chart.
     // Sample on the last frame before t=1.000, which starts the next
     // second and can fire one more shot on guns with integral shots/s.
     for(let i=-40;i<124;i++){
       if(i===0)mouse8(true)
       const target=kind==='shake'?(i%2?.3:0):kind==='flick'?(i>=31?20:0):pan*(i+41)*.008
       const next=Math.round(target/gain)
       if(next!==counts)move(next-counts)
       counts=next
       const start=f.pitch
       step8(8,false)
       const offset=Math.abs((p.yaw+f.yaw-yaw)*deg+counts*gain)
       if(i<0 && offset>1e-5)throw Error('Unrequested camera input')
       if(i<=0)continue
       if(f.shots<=6)early=Math.max(early,offset)
       peak=Math.max(peak,offset)
       maxStep=Math.max(maxStep,(f.pitch-start)*deg)
     }
     const pitch=f.pitch*deg,shots=f.shots
     mouse8(false);step8(8,false)
     rows[id][kind]={shots,pitch,early,peak,maxStep,after:f.pitch*deg,tail:f.kickTime}
     mouse8(false,2);step8(300,false)
   }
 }
 // Auto reload and a final shot can arrive during the same look frame.
 gun8('kx4');g.ammo.kx4.mag=2
 mouse8(true,2);step8(360,false)
 mouse8(true);step8(64,false)
 const c=g.camera.rotation,pre=[c.y,c.x],gain=.0066*4*g.lookZoomGain(g.settings.adsSens)/deg
 move(11,-7);step8(8,false)
 const dry=[(pre[0]-c.y)/gain,(c.x-pre[1])/gain,g.reloading,g.aiming,f.kickTime]
 mouse8(false);mouse8(false,2)
 return {rows,dry}
}"""


def catalogue(p,out):
    p.click('#menu-weapon-data')
    result={}
    for index,gun in enumerate(['kx4','tr9']):
        p.click('[data-catalogweapon='+gun+']')
        if not index:
            p.click('.recoil-toggle')
        for i,state in enumerate(['still','right']):
            p.locator('.recoil-head button').nth(i).click()
            assert p.locator('.recoil-graph polyline').count()==2
            for row in p.locator('[data-recoil]').all():
                name=row.get_attribute('data-recoil')
                data=[float(t.strip(' °发%')) for t in row.locator('td').all_text_contents()]
                result.setdefault(name,{})[state]=data
            snapshot(p,out,gun+'-'+state)
    p.click('[data-catalogweapon=sr50]')
    assert p.locator('.recoil-toggle').count()==0
    assert p.locator('.data-row strong').all_text_contents()[:3]==['225','75','75']
    p.click('[data-catalogweapon=rk9]')
    assert p.locator('.recoil-toggle').get_attribute('aria-pressed')=='false'
    p.click('#catalog-pop .pop-close')
    return result


def compare(readings,chart):
    for name,row in readings['rows'].items():
        for key in ('still','right'):
            count,pitch,peak,reduction=chart[name][key]
            v=row[key]
            assert v['shots']==count and abs(v['pitch']-pitch)<.02,(name,v,chart[name])
            assert abs(v['peak']-peak)<.003,(name,v,chart[name])
        ratio=row['right']['pitch']/row['still']['pitch']
        assert abs(ratio-1+reduction/100)<1e-5,row
        assert abs(row['left']['pitch']-row['right']['pitch'])<1e-5,row
        for key in ('shake','flick'):
            assert abs(row[key]['pitch']-row['still']['pitch'])<1e-5,row
        assert all(v['tail']==0 and v['after']<=v['pitch'] for v in row.values()),row
    light=readings['rows']['kx4']['still']
    heavy=readings['rows']['rk9']['still']
    assert light['early']<1e-5 and 1.35<light['pitch']<1.4 and light['maxStep']<.05,light
    assert 2.2<heavy['pitch']<2.35 and light['peak']<.65*heavy['peak'],heavy
    x,y,reload,aim,tail=readings['dry']
    assert abs(x-11)<1e-5 and abs(y-7)<1e-5 and reload and not aim and tail==0,readings['dry']
    print('All four automatic weapons match the chart. Left/right, flick, jitter, dry reload and release OK.')


def mobile(channel,source,out):
    with session(channel,True,source=source) as p:
        tap(p,'#menu-weapon-data')
        p.wait_for_function('!!__rangeGame._catalogPrev?.gun')
        tap(p,'[data-catalogweapon=vx9]')
        tap(p,'.recoil-toggle')
        for width,height in [(844,390),(320,568),(568,320)]:
            size(p,width,height)
            for i in (1,2):
                tap(p,'.recoil-head button:nth-child('+str(i)+')')
                assert p.locator('.recoil-content').evaluate("""e=>
                   e.scrollWidth<=e.clientWidth+1 && e.scrollHeight<=e.clientHeight+1 &&
                   e.querySelectorAll('tbody tr').length===2""")
            p.screenshot(path=out/('phone-'+str(width)+'.jpg'),quality=93,scale='css')
        tap(p,'.recoil-toggle')
        hit(p,'#catalog-preview')
        tap(p,'#catalog-pop .pop-close')
        size(p,844,390)
        tap(p,'#menu-solo-game')
        p.fill('#sg-bots','0')
        tap(p,'#sg-start')
        tap(p,'#kit-deploy')
        p.wait_for_function("__rangeGame.state==='playing'&&__rangeGame.roundTime>.7")
        h=Hands(p)
        aim=hit(p,button('aim'))
        h.gesture('Start',aim)
        p.wait_for_function('__rangeGame.gun.ads>.99')
        h.gesture('Start',aim,hit(p,button('swap')))
        p.wait_for_function('__rangeGame.activeSlot===1&&__rangeGame.switchCd===0&&!__rangeGame.gun.swapping()')
        p.wait_for_timeout(300)
        assert p.evaluate('!__rangeGame.aiming&&__rangeGame.gun.ads===0')
        h.gesture('End')
        h.gesture('Start',aim)
        p.wait_for_function('__rangeGame.gun.ads>.99')
        h.gesture('End')
        print('Small, rotated and landscape charts, model return and simultaneous touch aim/swap OK.')


def main():
    ap=argparse.ArgumentParser()
    ap.add_argument('--html',type=Path,default=STANDALONE)
    ap.add_argument('--channel',default='msedge')
    args=ap.parse_args()
    out=ROOT/'output'/'recoil'/(args.html.stem+'-'+args.channel)
    out.mkdir(parents=True,exist_ok=True)
    with fresh(args.channel,args.html,seed=325) as p:
        chart=catalogue(p,out)
        # Simulate old, mismatched range presets. Do not mutate stored prefs.
        p.evaluate("""()=>localStorage.setItem('epex.offline.settings.v2',JSON.stringify({
            ...__rangeGame.settings,armor:'white',botArmor:'red'}))""")
        for mode in ('tdm','ffa'):
            p.reload()
            ready(p)
            if mode=='tdm':
                play(p,'court',1,mode)
            else:
                rig(p,1)
            assert p.evaluate("""()=>{const g=__rangeGame;return [g.settings.armor,g.settings.botArmor,
                g.player.maxShield,g.bots[0].maxShield]}""")==['white','red',100,100]
        data=p.evaluate(MEASURE)
        (out/'angles.json').write_text(json.dumps(dict(chart=chart,live=data),indent=2),'utf8')
        compare(data,chart)
    mobile(args.channel,args.html,out)


if __name__=='__main__':
    main()
