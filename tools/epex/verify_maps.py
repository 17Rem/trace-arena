"""Exercise GPU resource ownership when cancelling loadout and replaying maps."""
import argparse
import json
from lab import ROOT,fresh
from verify_arena import leave,enter

parser=argparse.ArgumentParser()
parser.add_argument('--channel',choices=('msedge','chrome'),default='msedge')
args=parser.parse_args()
out=ROOT/'output/epex-v9'
out.mkdir(exist_ok=True,parents=True)
with fresh(args.channel,seed=381) as p:
    p.set_default_timeout(20000)
    get="""()=>{const g=__rangeGame,info=g.renderer.info
        return {id:g.mapId,world:g.world.group.id,linked:g.world.group.parent===g.scene&&g.player.world===g.world,
        map:g.settings.map,programs:info.programs.length,...info.memory}}"""
    rows=[]
    released=[]
    fields='quay polar ridge forts court arena random'.split()
    first=p.evaluate(get)
    print(first)
    for i in range(2):
        p.click('#menu-solo-game')
        for name in fields:
            pre=p.evaluate(get)
            p.click('#sg-map [data-v="'+name+'"]')
            p.click('#sg-start')
            selected=p.evaluate("name=>__rangeGame.mapQueue.selected(name)",name)
            assert selected in fields[:-1] and (selected==name or name=='random')
            assert p.evaluate(get)['world']==pre['world']
            if i:p.keyboard.press('Escape')
            else:p.click('#kit-back')
            assert p.is_visible('#solo-pop')
            post=p.evaluate(get)
            assert post['world']==pre['world'] and post['linked'] and post['map']==pre['map'],[pre,post]
            rows.append(dict(stage='back',**post))
        print('back',i,post)
        p.click('#solo-pop .pop-close')
        for name in fields:
            p.click('#menu-solo-game')
            p.click('#sg-map [data-v="'+name+'"]')
            p.fill('#sg-bots','0')
            p.click('#sg-start')
            selected=p.evaluate("name=>__rangeGame.mapQueue.selected(name)",name)
            enter(p)
            match=p.evaluate(get)
            assert match['id']==selected and match['linked'],match
            leave(p)
            post=p.evaluate(get)
            assert post['linked'] and post['id']==first['id'],post
            rows.append(dict(stage='leave',**post))
        print('leave',i,post)
        released.append([r for r in rows[-len(fields):] if r['id']=='arena'])
    (out/('map-reuse-'+args.channel+'.json')).write_text(json.dumps(rows,indent=2))
    # The random roll may retain the active arena. Compare fixed maps only.
    for a,b in zip(released[0][:-1],released[1][:-1]):
        for k in ('programs','geometries','textures'):
            assert b[k]<=a[k],(k,a,b)
    print('Map cancellation, random roll, collision and resource counts passed.')
