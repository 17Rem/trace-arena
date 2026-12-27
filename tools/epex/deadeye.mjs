// Single-weapon matches retain four rig IDs for animation and replay. Their
// definitions and meshes are installed only while a Deadeye match is running.
export const deadeye={
  kx4:{name:'流光',kind:'自动步枪',role:'连续跟枪',mag:30,body:19,rpm:540,reload:1.5,
    note:'按住左键连射，前 6 发逐渐上扬。30 米内全伤害，50 米外保留一半。',summary:'19 伤害　9 发/秒',ads:1},
  p9:{name:'落日',kind:'六发左轮',role:'精确点射',mag:6,body:70,rpm:120,reload:1.2,
    note:'左键精准单点，右键快速打空弹巢。速射有散布，爆头不加伤。',summary:'70 单点　45 速射',ads:1},
  sr50:{name:'星落',kind:'蓄力狙击枪',role:'蓄力狙击',mag:35,body:13,rpm:600,reload:1.5,
    note:'腰射全自动。右键开镜后蓄力，满蓄力需 0.9 秒，每枪最多用 5 发。',summary:'13 腰射　12–120 开镜',ads:.35,fov:30,zoomTime:.32,relative:37.89},
  rk9:{name:'白桦',kind:'杠杆步枪',role:'节奏点射',mag:12,body:35,rpm:240,reload:3.5,
    note:'逐发装填，已装的弹药会保留。按开火或瞄准可中断。',summary:'35 腰射　75 开镜',ads:.30,fov:40,zoomTime:.15,relative:51.47}
}
export const singles=Object.keys(deadeye)
export function singleKit(kit){
  const id=kit?.guns?.[0]
  return {guns:[singles.includes(id)?id:singles[0]],ability:null}
}
export function relative(id,value){
  const n=Number(value)
  return value!==''&&Number.isFinite(n)&&n>=.01&&n<=100?Math.round(n*100)/100:deadeye[id].relative
}
export function aimGain(id,percent,ads){
  if(!deadeye[id]?.fov)return 1
  return 1+(relative(id,percent)/100-1)*Math.max(0,Math.min(1,ads))
}
export function matchWeapon(base){
  const d=deadeye[base.id]
  const post=base.id==='kx4',smg=base.id==='sr50'
  const pose=base.id==='rk9'&&base.pose?{...base.pose,muzzle:[0,.008,-.47]}:base.pose
  return {...base,pose,duel:true,kind:d.kind,role:d.role,code:d.name,name:d.name,mode:post||smg?'全自动':'单发',
    duelInfo:d.summary,mag:d.mag,auto:post||smg,rpm:d.rpm,dmgBody:d.body,dmgHead:d.body*2,
    reloadTime:d.reload,adsMoveScale:d.ads,zoomTime:d.zoomTime,adsVertical:d.fov,
    spreadHip:smg?.45:0,spreadAds:0,growthHip:smg?.115:0,growthAds:0,spreadMax:smg?2.2:0,
    kickHip:post?.56:smg?.52:.86,kickAds:.25,camShakeHip:0,camShakeAds:0,
    shakePerShot:post?.012:.038,shakeMax:post?.046:.16,
    vmMuzzleRise:post?.028:smg?.035:base.vmMuzzleRise,
    vmMuzzleStiff:post?2100:base.vmMuzzleStiff,vmMuzzleDamp:post?74:base.vmMuzzleDamp,
    pattern:[[0,0]],boltTravel:smg?.004:base.boltTravel}
}
// Heavy pulse rifle. Constant fire rate and accuracy, with a six-shot
// vertical recoil ramp. Damage and cadence are shared with the bot trigger.
export function pulseKick(index){
  return .075+.095*Math.min(1,Math.max(0,(index-1)/5))
}

// Spend seconds of reload work, not wall time. A boost that expires during a
// reload accelerates only the part actually inside the three-second window.
export const boostSeconds=3, reloadBonus=.5
export function reloadWork(actor,start,now){
  const elapsed=Math.max(0,now-start)
  return elapsed+reloadBonus*Math.min(elapsed,Math.max(0,(actor.reloadBoostUntil||0)-start))
}
export function reloadDelay(actor,now,work){
  const boosted=Math.max(0,(actor.reloadBoostUntil||0)-now)
  return work-reloadBonus*Math.min(boosted,work/(1+reloadBonus))
}
export const firstRound=.75,nextRound=.25
export function loadedRounds(work){
  return Math.max(0,1+Math.floor((work-firstRound+1e-8)/nextRound))
}
export function leverPhase(work,inserted){
  const previous=inserted?firstRound+(inserted-1)*nextRound:0
  return Math.max(0,Math.min(1,(work-previous)/(inserted?nextRound:firstRound)))
}
export const chargeTime=.9
export const recoverTime=.5
export function feedCharge(level,dt,zoomed,cooldown){
  if(!zoomed)return 0
  return Math.min(1,level+Math.max(0,dt-cooldown)/chargeTime)
}
// The hit ray takes an immutable shot, never a global damage switch. This
// allows bots to fire the same model in different ways in the very same tick.
export function trigger(weapon,zoomed,level=0,fan=false){
  const id=weapon.id
  let body=weapon.dmgBody, multiplier=2, rpm=weapon.rpm, cost=1, auto=weapon.auto, cone=weapon.spreadHip
  if(id==='p9'&&fan){
    body=45;multiplier=1;rpm=500;auto=true;cone=2.65
  }else if(id==='sr50'&&zoomed){
    body=12+108*Math.min(1,Math.max(0,level));multiplier=2.5
    rpm=60/recoverTime;cost=5;auto=false;cone=0
  }else if(id==='rk9'&&zoomed){
    body=75;rpm=60/.65
  }
  return {...weapon,rpm,auto,fan,scoped:zoomed,ammoPerShot:cost,spreadHip:cone,
    crit:multiplier,dmgBody:body,dmgHead:body*multiplier}
}
export function duelDamage(shot,metres,head){
  const {id,scoped}=shot
  const [start,end]=id==='sr50'?(scoped?[50,70]:[20,40]):
    id==='p9'?[20,30]:id==='rk9'&&!scoped?[20,40]:[30,50]
  const scale=1-.5*Math.max(0,Math.min(1,(metres-start)/(end-start)))
  return Math.round((head?shot.dmgHead:shot.dmgBody)*scale*10)/10
}
