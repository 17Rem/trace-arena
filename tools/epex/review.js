import {observer,summary,advice} from './coach.mjs'
import {modal} from './armory.js'
const $=id=>document.getElementById(id)
const set=(id,v)=>$(id).textContent=v
const key='trace.lastMatch.v1'
const percent=r=>r.percent.toFixed(1)+'%'
const seconds=n=>n.toFixed(2)+' 秒'
function restore(){
  try{
    const s=JSON.parse(localStorage.getItem(key))
    if(!s || !['ffa','tdm'].includes(s.mode) || typeof s.map!=='string' ||
       !['time','percent','streak','error','reverse'].every(k=>Number.isFinite(s[k])) ||
       !Array.isArray(s.parts)||s.parts.length>12)return null
    for(const a of s.parts)if(!Number.isFinite(a.time)||!Number.isFinite(a.duration)||
      !Number.isFinite(a.percent)||!Array.isArray(a.target)||a.target.length>160||
      !Array.isArray(a.mouse)||a.mouse.length!==a.target.length||
      !a.target.every(Number.isFinite)||!a.mouse.every(Number.isFinite))return null
    return s
  }catch{return null}
}
function chart(part){
  const {mouse,target,duration}=part
  const canvas=$('trace-motion'),ctx=canvas.getContext('2d')
  const w=canvas.width,h=canvas.height,mid=h/2,start=58,end=w-18
  ctx.clearRect(0,0,w,h)
  const peak=Math.max(20,...target.map(Math.abs),...mouse.map(Math.abs))
  const extent=Math.ceil(peak/10)*10
  const y=value=>mid-value/extent*(mid-16)
  ctx.fillStyle='#a9c2ce';ctx.font='21px Microsoft YaHei, sans-serif'
  ctx.fillText('右',17,33);ctx.fillText('左',17,h-17);ctx.fillText('0',20,mid+8)
  ctx.fillStyle='#b6c9d94d'
  ctx.fillRect(start,mid-1,end-start,2)
  ctx.fillStyle='#b6c9d92e'
  const step=duration>4?1:duration>1?.5:.1
  for(let t=0;t<duration;t+=step){
    ctx.fillRect(start+t/duration*(end-start),8,1.5,h-16)
  }
  const line=(values,color,dash)=>{
    ctx.beginPath();ctx.setLineDash(dash)
    ctx.strokeStyle=color;ctx.lineWidth=3.8;ctx.lineCap='round';ctx.lineJoin='round'
    for(let i=0;i<values.length;i++){
      const x=start+Math.min(duration,(i+.5)*.05)/duration*(end-start)
      if(!i)ctx.moveTo(x,y(values[i]))
      else ctx.lineTo(x,y(values[i]))
    }
    ctx.stroke();ctx.setLineDash([])
  }
  line(mouse,'#76f4dc',[]);line(target,'#ffb45e',[9,9])
  set('review-period','水平转速　'+(part.time>8?'末段 ':'')+seconds(duration)+'　±'+extent+'°/秒')
}
export function bindReview(g,names,weapons){
  let track=null,latest=restore(),done=null,showing=null,source='',at=0,prior
  const view=modal(g,$('match-review'),'review',close)
  const context=s=>(s.mode==='tdm'?'团队竞技':'个人竞技')+'　·　'+(names[s.map]||'竞技场')
  function history(){
    $('trace-past').hidden=!latest
    if(!latest)return
    set('trace-past-type',context(latest))
    set('trace-past-values',latest.time?'跟枪率 '+percent(latest)+'　最长连续 '+seconds(latest.streak):'未记录到跟枪片段')
  }
  function showPart(index){
    if(!showing)return
    const list=showing.parts,part=list[index]
    $('review-plot').hidden=!part
    if(!part)return
    at=index
    $('review-prev').disabled=at===0
    $('review-next').disabled=at===list.length-1
    const gun=weapons[part.gun]?.name||'旧版武器'
    set('review-target',[(at+1)+' / '+list.length,part.label,gun,seconds(part.time),'跟枪率 '+percent(part)].join('　·　'))
    chart(part)
  }
  function read(){
    return {mode:g.mpMode,map:g.mapId,input:g.pad.active||g.touchActive?'转向输入':'鼠标',
      ...track.record.report()}
  }
  function show(from){
    if(g.traceModal)return
    const s=from==='past'?latest:from==='end'?done:track&&read()
    if(!s)return
    source=from;showing=s;prior=document.activeElement
    set('review-context',context(s))
    set('review-duration','累计跟枪　'+seconds(s.time))
    set('review-percent',s.time?percent(s):'—')
    set('review-streak',s.time?seconds(s.streak):'—')
    set('review-error',s.time?s.error.toFixed(2)+'°':'—')
    set('review-reverse',s.time?s.reverse+' 次':'—')
    set('review-input',s.input||'鼠标')
    set('review-advice',advice(s))
    set('review-close',from==='live'?'返回对局菜单':from==='end'?'返回结算':'返回战绩')
    const longest=s.parts.reduce((i,r,k,arr)=>r.time>=arr[i].time?k:i,0)
    showPart(from==='live'?s.parts.length-1:longest)
    view.show()
    $('match-review').scrollTop=0
    $('review-close').focus({preventScroll:true})
  }
  function close(){
    if(!showing)return
    view.hide();showing=null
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
      try{localStorage.setItem(key,JSON.stringify(latest))}catch{}
      history()
      set('local-review',done.time?'跟枪复盘　'+percent(done):'跟枪复盘')
    },
    state(){
      const s=showing||done||(track?summary(track.record.all):null)
      if(!s)return
      const {time,streak,error,percent,reverse}=s
      return {time,streak,error,percent,reverse,source:showing?source:undefined,
        parts:s.parts?.length??track?.record.parts.length,part:showing?.parts.length?at+1:undefined}
    }
  }
}
