// Stable IDs preserve loadouts, animations, sounds and replay samples intact.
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

// These values drive both client and shared weapon tables during the build.
// The charge rifle applies its multiplier to every tick and to the finisher.
const headScales={vx9:1.5,tr9:1.5,kx4:2,rk9:2,p9:revolverSpec.head/revolverSpec.body,
  sg12:1,sr50:2,cr7:2,kn:1}
export const headScale=id=>headScales[id]??1
const fmt=n=>String(Math.round(n*100)/100)
export function weaponNumbers(w){
  const count=w.pellets||1,body=w.dmgBody*count,head=w.dmgHead*count
  return {body,head,bodyDps:body*w.rpm/60,headDps:head*w.rpm/60,scale:head/body}
}
export function gunStats(w){
  const {body,head}=weaponNumbers(w)
  // The spherical head and capsule are the only damaging surfaces. Lower
  // capsule hits have the same value as torso hits. Arms are visual only.
  return [
    ['头部',fmt(head)],['躯干',fmt(body)],['下半身',fmt(body)],
    [w.knife?'挥砍频率':'射速',w.rpm+(w.knife?' 次/分':' RPM')],
    ['弹量',w.knife?'—':w.mag+(w.id==='cr7'?' 格':' 发')],
    ['换弹',w.knife?'—':w.pellets?'逐发装填':fmt(w.reloadTime)+' 秒']
  ]
}
function damageNote(w){
  if(w.pellets)return '单发满喷 · '+w.pellets+' 颗弹丸 × '+w.dmgBody+' 伤害'
  if(w.id==='cr7')return '完整一束 · '+w.laserTicks+' × '+w.laserDmg+' 持续伤害 + '+w.finDmg+' 收尾 · 每束 2 格'
  if(w.knife)return '单次挥砍 · 各部位伤害相同'
  return '单发伤害 · 躯干与下半身共用命中区'
}
export function renderWeaponData(w,summary,stats){
  const n=weaponNumbers(w)
  const metric=(label,value)=>'<div><span>'+label+'</span><strong>'+value+'</strong></div>'
  summary.innerHTML='<div class="data-name"><b>'+w.name+'</b><span>'+w.role+'</span></div>'+
    metric('躯干 DPS',fmt(n.bodyDps))+metric('爆头 DPS',fmt(n.headDps))+metric('爆头倍率',fmt(n.scale)+'×')
  stats.innerHTML='<div class="data-row">'+gunStats(w).map(([lab,num])=>metric(lab,num)).join('')+
    '</div><div class="data-note">'+damageNote(w)+'</div>'
}
