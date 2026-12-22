// Stable IDs keep saved skins, animations, sounds and replay samples intact.
// Order doubles as the two rows in the loadout picker.
export const arsenal = {
  vx9:  {name:'骤雨', role:'近身快射', mode:'全自动'},
  tr9:  {name:'长河', role:'持续跟枪', mode:'全自动'},
  kx4:  {name:'止水', role:'中距跟枪', mode:'全自动'},
  rk9:  {name:'破军', role:'重弹压枪', mode:'全自动'},
  p9:   {name:'点墨', role:'重型左轮', mode:'单发'},
  sg12: {name:'惊雷', role:'泵动霰弹', mode:'泵动'},
  sr50: {name:'望月', role:'栓动重狙', mode:'栓动'},
  cr7:  {name:'亡妻', role:'持续光束', mode:'持续光束'},
  kn:   {name:'长刃', role:'近战挥砍', mode:'挥砍'}
}
export const gunIds=Object.keys(arsenal).filter(id=>id!=='kn')
export const revolverSpec=Object.freeze({mag:8,rpm:168,body:45,head:80,reload:1.8})
const legacy={uz7:'vx9',mk5:'tr9',ar77:'rk9',sc7:'rk9',bp3:'kx4'}

export function gunId(id,fallback='vx9'){
  if(gunIds.includes(id))return id
  return Object.hasOwn(legacy,id)?legacy[id]:fallback
}
export function savedPair(values){
  const [a,b]=Array.isArray(values)?values:[]
  const pair=[gunId(a),gunId(b,'kx4')]
  // Keep an intentional duplicate. Don't turn two different old guns into one.
  if(a!==b && pair[0]===pair[1]){
    const index=gunIds.includes(b)?0:1
    pair[index]=pair[0]==='rk9'?'kx4':pair[0]==='kx4'?'rk9':pair[0]==='vx9'?'tr9':'vx9'
  }
  return pair
}

export function gunSpec(w){
  if(w.knife)return '近战 · 挥砍'
  if(w.id==='p9')return '1× 红点　'+w.mag+' 发　身体 '+w.dmgBody+'　头部 '+w.dmgHead+'　腰射无散布'
  if(w.id==='cr7')return '持续光束　'+w.mag+' 格　按住 '+w.laserDur+' 秒　'+(w.laserTicks*w.laserDmg)+' + '+w.finDmg+' 伤害'
  if(w.pellets)return '泵动霰弹　'+w.mag+' 发　'+w.pellets+' × '+w.dmgBody+' 伤害　逐发装填'
  if(w.auto===false)return (w.role||w.mode+w.kind)+'　'+w.mag+' 发　身体 '+w.dmgBody+'　头部 '+w.dmgHead
  return w.kind+'　'+w.mag+' 发　'+w.rpm+' RPM　连射 '+((w.mag-1)*60/w.rpm).toFixed(2)+' 秒'
}

export function fireMode(w){
  if(w.knife)return '近战 · 挥砍'
  if(w.id==='cr7')return '持续光束 · 按住 '+w.laserDur+' 秒'
  return w.kind+' · '+w.mode+' · '+w.rpm+' RPM'
}

// The list and the preview read the same units. A full shell and a completed
// beam used to be compared as a single pellet vs an entire beam.
export function gunStats(w){
  const beam=w.id==='cr7', count=w.pellets||1
  if(w.knife)return [['伤害',w.dmgBody],['挥砍',w.rpm,w.rpm+' 次/分']]
  return [
    ['弹量',w.mag,w.mag+(beam?' 格':' 发')],
    [beam?'满束':'身体',w.dmgBody*count,w.pellets?count+' × '+w.dmgBody:String(w.dmgBody)],
    ['头部',w.dmgHead*count,w.pellets?'无加成':String(w.dmgHead)],
    beam?['蓄满',w.laserDur,w.laserDur+' 秒']:['射速',w.rpm,w.rpm+' RPM'],
    ['换弹',w.pellets?0:w.reloadTime,w.pellets?'逐发装填':w.reloadTime+' 秒']
  ]
}
export function statRows(w,weapons){
  const rows=gunStats(w)
  const all=Object.values(weapons).flatMap(gunStats)
  return rows.map(([label,value,txt])=>[
    label,value,Math.max(1,...all.filter(r=>r[0]===label).map(r=>r[1])),txt??String(value)
  ])
}
