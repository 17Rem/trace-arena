import test from 'node:test'
import assert from 'node:assert/strict'
import {shouldSettle,outcome} from './rules.mjs'

function game({mode='ffa',score=0, bots=[], time=0, endless=true}={}) {
  const rows = [
    {id:'me', nickname:'LOCAL', kills:score, deaths:0, team:0},
    ...bots.map((kills,i) => ({id:'b'+i,nickname:'BOT '+i,kills,deaths:i,team:1-i%2,mpLocalBot:true}))
  ]
  return { mpMode:mode, state:'playing', mpLocalSim:true, mpLocalEnded:false,
    settings:{endless}, kills:score, roundTime:time, goal:20, dur:300,
    bots:rows.slice(1), rows,
    mpLocalTeamScores:()=>[0,1].map(t=>rows.filter(r=>r.team===t).reduce((s,r)=>s+r.kills,0))
  }
}
function finish(g){
  assert.equal(shouldSettle(g),true)
  return outcome(g.mpMode,g.rows,g.goal,'me')
}

for (const endless of [true,false]) {
  test('Only the kill goal counts with practice endless='+endless,()=>{
    for (const mode of ['ffa','tdm']) {
      const g=game({mode,endless,time:299.99,bots:[16],score:19})
      assert.equal(shouldSettle(g),false)
      for(const time of [300,615,3600,86400]) {
        g.roundTime=time
        assert.equal(shouldSettle(g),false)
        assert.throws(()=>outcome(g.mpMode,g.rows,g.goal,'me'),RangeError)
      }
      assert.equal(finish(game({mode,endless,score:20,bots:[19]})).reason,'killLimit')
    }
  })
}
test('A bot can win FFA and a shared player rank uses the same kill count',()=>{
  const r=finish(game({score:7,bots:[7,20,12,0]}))
  assert.equal(r.winner,'b1')
  assert.equal(r.verdict,'loss')
  assert.equal(r.rank,3)
  assert.equal(r.sharedRank,true)
})
test('Allied and opposing bot kills count toward the correct team',()=>{
  const blue=finish(game({mode:'tdm',score:7,bots:[2,8,3,5]}))
  assert.equal(blue.winnerTeam,0)
  assert.equal(blue.verdict,'win')
  assert.deepEqual(blue.teamScores,[20,5])
  const red=finish(game({mode:'tdm',score:1,bots:[7,6,9,4,4]}))
  assert.equal(red.winnerTeam,1)
  assert.equal(red.verdict,'loss')
  assert.deepEqual(red.teamScores,[11,20])
})
test('Under-goal ties and empty maps can continue indefinitely',()=>{
  for(const g of [game({score:4,bots:[4,3,4],time:300}),
                  game({mode:'tdm',time:1200}),game({time:500})])
    assert.equal(shouldSettle(g),false)
  for(const mode of ['ffa','tdm'])for(const target of [20,37,60]){
    assert.equal(shouldSettle({...game({mode,score:target-1,time:3600}),goal:target}),false)
    assert.equal(shouldSettle({...game({mode,score:target,time:3601}),goal:target}),true)
  }
})
test('One point on the last frame takes precedence, result is a snapshot',()=>{
  const g=game({mode:'tdm',time:300,score:14,bots:[18,6]})
  const r=finish(g)
  g.rows[0].kills=0
  assert.equal(r.reason,'killLimit')
  assert.equal(r.scores[0].kills,14)
  assert.equal(r.winnerTeam,0)
})
test('Practice and finished rounds cannot be settled again',()=>{
  for(const patch of [{mpLocalSim:false},{state:'paused'},{state:'over'},{mpLocalEnded:true}]) {
    assert.equal(shouldSettle({...game({score:20,time:300}),...patch}),false)
  }
})
