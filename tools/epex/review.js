import {observer,summary} from './coach.mjs'
import {deadeye} from './deadeye.mjs'
import {bindPlot} from './review-plot.js'
import {focus,recovery,stride} from './tracking.mjs'
import {modal} from './armory.js'
const $=id=>document.getElementById(id)
const set=(id,v)=>$(id).textContent=v
const key='trace.lastMatch.v2'
const percent=r=>r.percent.toFixed(1)+'%'
const seconds=n=>n.toFixed(2)+' 秒'
function restore(){
  try{
    const s=JSON.parse(localStorage.getItem(key)||localStorage.getItem('trace.lastMatch.v1'))
    if(!s || !['ffa','tdm','duel'].includes(s.mode) || typeof s.map!=='string' ||
       !['time','percent','streak','error','reverse','held'].every(k=>Number.isFinite(s[k])) ||
       !Array.isArray(s.parts)||s.parts.length>12)return null
    if(s.version!==2)return {...s,parts:[],legacy:true}
    if(!['shots','hits','kept','losses','caught','recover','ahead','behind','left','right','above','below','steady','steadyOn']
      .every(k=>Number.isFinite(s[k])&&s[k]>=0))return null
    for(const a of s.parts)if(!Number.isFinite(a.time)||!Number.isFinite(a.duration)||a.duration<=0||a.duration>8.001||
      !Number.isFinite(a.percent)||!Array.isArray(a.frames)||a.frames.length>160||!a.frames.length||
      !a.frames.every(f=>Array.isArray(f)&&f.length===stride&&f.every(Number.isFinite)&&f[2]>0&&f[3]>0&&f[5]>=0&&f[5]<=6))return null
    for(const a of s.parts)for(const values of [a.mouse,a.target]){
      if(values!=null&&(!Array.isArray(values)||values.length!==a.frames.length||!values.every(Number.isFinite)))return null
    }
    for(const a of s.parts)if(a.gap&&
      (!Number.isFinite(a.gap.dt)||!Number.isInteger(a.gap.at)||!Number.isInteger(a.gap.end)||
      a.gap.at<0||a.gap.end>=a.frames.length||a.gap.at>a.gap.end))return null
    return s
  }catch{return null}
}
export function bindReview(g,names,weapons){
  let track=null,latest=restore(),done=null,showing=null,source='',at=0,prior
  const plot=bindPlot()
  const view=modal(g,$('match-review'),'review',close)
  const context=s=>(s.mode==='duel'?'枪法死斗':s.mode==='tdm'?'团队竞技':'个人竞技')+'　·　'+(names[s.map]||'竞技场')
  function history(){
    $('trace-past').hidden=!latest
    if(!latest)return
    set('trace-past-type',context(latest))
    set('trace-past-values',latest.time?'准星在目标上 '+percent(latest)+'　最长连续 '+seconds(latest.streak):'未记录到跟枪片段')
  }
  function showPart(index){
    if(!showing)return
    const list=showing.parts,part=list[index]
    $('review-plot').hidden=!part
    plot.load(part)
    if(!part)return
    at=index
    $('review-prev').disabled=at===0
    $('review-next').disabled=at===list.length-1
    // Replays keep a snapshot name for retired weapons. Prefer the live name for known IDs.
    const catalog=showing.mode==='duel'?deadeye:weapons
    const gun=(Object.hasOwn(catalog,part.gun)&&catalog[part.gun]?.name)||part.name||'旧版武器'
    const span=part.time>8?'末段 8 秒':seconds(part.time)
    set('review-target',[(at+1)+' / '+list.length,part.label,gun,span,'整段跟住 '+percent(part)].join('　·　'))
  }
  function read(){
    const s=track.record.report()
    for(const part of s.parts)part.name=weapons[part.gun]?.name
    return {version:2,mode:g.mpMode,map:g.mapId,shots:g.stats.shots,hits:g.stats.hits,...s}
  }
  function show(from){
    if(g.traceModal)return
    const s=from==='past'?latest:from==='end'?done:track&&read()
    if(!s)return
    source=from;showing=s;prior=document.activeElement
    set('review-context',context(s))
    set('review-duration',s.time?s.held.toFixed(2)+' / '+seconds(s.time):'未记录到跟枪')
    set('review-percent',s.time?percent(s):'—')
    set('review-streak',s.time?seconds(s.streak):'—')
    set('review-steady',s.steady>=.5?'横移跟住率 '+Math.round(100*s.steadyOn/s.steady)+'%':'持续横移不足半秒')
    set('review-accuracy',s.shots?(s.hits/s.shots*100).toFixed(1)+'%':'—')
    set('review-hits',s.shots?'命中 '+s.hits+' / '+s.shots+' 次':s.legacy?'旧版未记录':'本局尚未开枪')
    set('review-back',s.caught?recovery(s)+' 毫秒':s.losses?'未跟回':'—')
    set('review-turns',s.losses?'跟丢 '+s.losses+' 次，跟回 '+s.caught+' 次':s.kept?s.kept+' 次换向没跟丢':'换向样本不足')
    const [title,tip]=s.legacy?['这是旧版复盘','保留了跟枪时长，新对局会记录准星位置和换向。']:focus(s)
    set('review-focus',title)
    set('review-drill',tip)
    $('review-empty').hidden=!!s.parts.length
    set('review-empty',s.legacy?'旧版没有可播放的轨迹。':'开镜或开火时，把准星移到同一个可见敌人附近至少 0.2 秒，就能回看片段。')
    set('review-close',from==='live'?'返回对局菜单':from==='end'?'返回结算':'返回战绩')
    const longest=s.parts.reduce((i,r,k,arr)=>r.time>=arr[i].time?k:i,0)
    showPart(from==='live'?s.parts.length-1:longest)
    view.show()
    $('match-review').scrollTop=0
    $('review-close').focus({preventScroll:true})
  }
  function close(){
    if(!showing)return
    plot.close();view.hide();showing=null
    prior?.focus({preventScroll:true})
  }
  $('review-prev').onclick=()=>showPart(at-1)
  $('review-next').onclick=()=>showPart(at+1)
  $('review-close').onclick=close
  $('pause-review').onclick=()=>show('live')
  $('local-review').onclick=()=>show('end')
  $('past-review').onclick=()=>show('past')
  history()
  g.review={
    begin(){
      track=observer(g)
      $('pause-review').classList.remove('hidden')
    },
    step(dt,dx){track?.step(dt,dx)},
    cut(){track?.record.cut()},
    reset(){
      close();track=done=null
      $('pause-review').classList.add('hidden')
    },
    finish(){
      if(!track)return
      track.record.cut()
      done=latest=read()
      try{
        localStorage.setItem(key,JSON.stringify(latest))
      }catch{}
      history()
      set('local-review',done.time?'跟枪复盘　'+percent(done):'跟枪复盘')
    },
    state(){
      const s=showing||done||(track?summary(track.record.all):null)
      if(!s)return
      const {time,streak,error,percent,reverse,losses,caught,kept}=s
      return {time,streak,error,percent,reverse,losses,caught,kept,backMs:recovery(s),source:showing?source:undefined,
        parts:s.parts?.length??track?.record.parts.length,part:showing?.parts.length?at+1:undefined}
    }
  }
}
