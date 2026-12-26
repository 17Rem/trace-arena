import {profiles} from './recoil.mjs'
import {handling,rangedDamage,rain,streakHits} from './balance.mjs'

// Stable IDs preserve loadouts, animations, sounds and replay samples intact.
// Order doubles as the two rows in the loadout picker.
export const arsenal = {
  vx9:  {name:'骤雨', role:'连中增伤', mode:'全自动'},
  tr9:  {name:'青弧', role:'平稳连射', mode:'全自动'},
  kx4:  {name:'止水', role:'中距跟枪', mode:'全自动'},
  rk9:  {name:'破军', role:'重弹强攻', mode:'全自动'},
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
  if(w.id==='vx9')return w.mag+' 发　'+w.rpm+' RPM　连中同一目标 '+rain.setup+' 发后增伤'
  if(w.id==='kx4')return w.mag+' 发　'+w.rpm+' RPM　开镜前 '+profiles.kx4.straight+' 发只上抬'
  if(w.id==='rk9')return w.mag+' 发　'+w.rpm+' RPM　躯干 '+w.dmgBody+'　头部 '+w.dmgHead
  if(w.id==='p9')return '1× 红点　'+w.mag+' 发　身体 '+w.dmgBody+'　头部 '+w.dmgHead+'　腰射无散布'
  if(w.id==='cr7')return '持续光束　'+w.mag+' 格　按住 '+w.laserDur+' 秒　'+(w.laserTicks*w.laserDmg)+' + '+w.finDmg+' 伤害'
  if(w.pellets)return '泵动霰弹　'+w.mag+' 发　'+w.pellets+' × '+w.dmgBody+' 伤害　逐发装填'
  if(w.auto===false)return (w.role||w.mode+w.kind)+'　'+w.mag+' 发　身体 '+w.dmgBody+'　头部 '+w.dmgHead
  return w.kind+'　'+w.mag+' 发　'+w.rpm+' RPM　连射 '+((w.mag-1)*60/w.rpm).toFixed(2)+' 秒'
}

// Reuse the weapon role line and leave the sight and hit markers unobstructed.
export function updateStreakHud(g){
  const h=g.hud
  if(h._displayedGun!=='vx9' && !h._rainHits)return
  const hits=h._displayedGun==='vx9' && g.player.alive && !g.mpKillcamPlay
    ? streakHits(g.player,g.roundTime) : 0
  if((h._rainHits||0)===hits)return
  h._rainHits=hits
  const label=h.el.wRes
  label.classList.toggle('rain-ready',hits>=rain.setup)
  if(h._displayedGun==='vx9'){
    label.textContent=!hits?arsenal.vx9.role:hits<rain.setup?'连中 '+hits+'/'+rain.setup:
      hits===rain.setup?'增伤就绪':'增伤中'
  }
}

export function fireMode(w){
  if(w.knife)return '近战 · 挥砍'
  if(w.id==='cr7')return '持续光束 · 按住 '+w.laserDur+' 秒'
  return w.kind+' · '+w.mode+' · '+w.rpm+' RPM'
}

// These values drive both client and shared weapon tables during the build.
// The charge rifle applies its multiplier to every tick and to the finisher.
const headScales={vx9:1.5,tr9:1.5,kx4:2,rk9:2,p9:revolverSpec.head/revolverSpec.body,
  sg12:1,sr50:3,cr7:2,kn:1}
export const headScale=id=>headScales[id]??1
const fmt=n=>String(Math.round(n*100)/100)
export function weaponNumbers(w,metres=0,boosted=false){
  const count=w.pellets||1
  const body=rangedDamage(w.id,w.dmgBody,metres,boosted)*count
  const head=rangedDamage(w.id,w.dmgHead,metres,boosted)*count
  return {body,head,bodyDps:body*w.rpm/60,headDps:head*w.rpm/60,scale:w.dmgHead/w.dmgBody}
}
export function gunStats(w,metres=0,boosted=false){
  const {body,head}=weaponNumbers(w,metres,boosted)
  // The spherical head and capsule are the only damaging surfaces. Lower
  // capsule hits have the same value as torso hits. Arms are visual only.
  return [
    ['头部',fmt(head)],['躯干',fmt(body)],['下半身',fmt(body)],
    [w.knife?'挥砍频率':'射速',w.rpm+(w.knife?' 次/分':' RPM')],
    ['弹量',w.knife?'—':w.mag+(w.id==='cr7'?' 格':' 发')],
    ['换弹',w.knife?'—':w.pellets?'逐发装填':fmt(w.reloadTime)+' 秒']
  ]
}
function damageNote(w,band){
  if(w.knife)return '单次挥砍 · 各部位伤害相同'
  if(band){
    const range=band.full+' 米内满伤 · '+band.end+' 米起保留 '+fmt(band.floor*100)+'%'
    return w.pellets?range+' · '+w.pellets+' 颗全中 · 双喷间隔 '+fmt(60/w.rpm)+' 秒':range+' · 中间逐步降低'
  }
  if(w.id==='cr7')return '完整一束 · '+w.laserTicks+' × '+w.laserDmg+' 持续伤害 + '+w.finDmg+' 收尾 · 每束 2 格'
  if(w.id==='kx4')return '轻型步枪 · 开镜前 '+profiles.kx4.straight+' 发只上抬 · 远近伤害相同'
  if(w.id==='rk9')return '重弹步枪 · 单发伤害高 · 远近伤害相同'
  if(w.id==='sr50')return '满血紫甲 · 躯干 3 枪，头部 1 枪 · 双狙间隔 '+fmt(60/w.rpm)+' 秒'
  if(w.id==='p9')return '腰射无散布 · 1× 红点'
  return '单发伤害 · 躯干与下半身共用命中区'
}
export function renderWeaponData(w,summary,stats){
  const band=handling[w.id]?.range
  const preview=w.id==='vx9'?'<button type="button" class="data-streak" aria-pressed="false">预览连中增伤</button>':''
  const speed=w.knife?'':'<span class="data-ads">开镜移速 '+fmt(w.adsMoveScale*100)+'%</span>'
  const slider=band?'<div class="data-distance"><label for="catalog-metres">目标距离</label><output for="catalog-metres"></output>'+
    '<input id="catalog-metres" aria-label="目标距离（米）" type="range" min="1" max="50" step="1">'+speed+'</div>':''
  stats.innerHTML='<div class="data-row"></div><div class="data-note">'+slider+
    '<div class="data-detail"><span>'+damageNote(w,band)+'</span>'+(band?preview:speed)+'</div></div>'
  const row=stats.querySelector('.data-row'),input=stats.querySelector('input'),output=stats.querySelector('output')
  const toggle=stats.querySelector('.data-streak'),note=stats.querySelector('.data-detail span')
  const metric=(label,value)=>'<div><span>'+label+'</span><strong>'+value+'</strong></div>'
  function update(){
    const metres=input?.valueAsNumber||0
    const boosted=toggle?.getAttribute('aria-pressed')==='true'
    if(toggle){
      note.textContent=boosted
        ? (metres>=rain.end?rain.end+' 米起无加成':band.full+' 米内全额加成，'+rain.end+' 米起归零')+' · 打空重算'
        : band.full+' 米内满伤 · '+band.end+' 米起保留 '+fmt(band.floor*100)+'% · 连中 '+rain.setup+' 发后增伤'
    }
    if(input){
      stats.dataset.metres=input.value
      output.value=metres+' 米'
      input.setAttribute('aria-valuetext',output.value)
      input.style.setProperty('--travel',(metres-1)*100/49+'%')
    }
    const n=weaponNumbers(w,metres,boosted)
    const role=boosted?(metres>=rain.end?'超出增伤距离':'连中第 '+(rain.setup+1)+' 发起'):w.role
    summary.innerHTML='<div class="data-name"><b>'+w.name+'</b><span>'+role+'</span></div>'+
      metric('躯干 DPS',fmt(n.bodyDps))+metric('爆头 DPS',fmt(n.headDps))+metric('爆头倍率',fmt(n.scale)+'×')
    row.innerHTML=gunStats(w,metres,boosted).map(([lab,num])=>metric(lab,num)).join('')
  }
  if(toggle)toggle.onclick=()=>{
    toggle.setAttribute('aria-pressed',String(toggle.getAttribute('aria-pressed')!=='true'))
    update()
  }
  // Keep the distance across weapon changes, and keep the slider itself in
  // place while dragging, including on a rotated touchscreen.
  if(input){
    input.value=stats.dataset.metres||'5'
    input.addEventListener('input',update)
  }
  update()
}
