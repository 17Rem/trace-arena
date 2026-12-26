import {bin,longestGap,phrases} from './tracking.mjs'

const $=id=>document.getElementById(id)
const mint='#74f5d9',orange='#ffb265',frost='#eaf6ff',muted='#9bb8cd'
const bound=(v,a,b)=>Math.max(a,Math.min(b,v))
const time=n=>n.toFixed(2)+' s'

function diagram(canvas,part,index,speeds){
  const width=canvas.clientWidth,height=canvas.clientHeight
  if(!width||!height)return
  const dpr=Math.min(2,window.devicePixelRatio||1.5)
  if(canvas.width!==Math.round(width*dpr))canvas.width=Math.round(width*dpr)
  if(canvas.height!==Math.round(height*dpr))canvas.height=Math.round(height*dpr)
  const ctx=canvas.getContext('2d')
  ctx.setTransform(dpr,0,0,dpr,0,0)
  ctx.clearRect(0,0,width,height)
  const compact=height<122||width<560
  const size=bound(Math.round(width/66),compact?9:11,16)
  const text=(msg,x,y,fill=muted,align='center',bold=false)=>{
    ctx.font=(bold?'bold ':'')+size+'px "Microsoft YaHei",sans-serif'
    ctx.fillStyle=fill;ctx.textAlign=align;ctx.textBaseline='middle'
    ctx.fillText(msg,x,y)
  }
  const rect=(x,y,w,h,color)=>{
    ctx.fillStyle=color;ctx.fillRect(x,y,w,h)
  }
  const line=(x,y,u,v,ink,w=1,dash=[])=>{
    ctx.beginPath();ctx.setLineDash(dash)
    ctx.moveTo(x,y);ctx.lineTo(u,v)
    ctx.strokeStyle=ink;ctx.lineWidth=w;ctx.stroke();ctx.setLineDash([])
  }
  const ball=(x,y,r,ink)=>{
    ctx.fillStyle=ink;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill()
  }
  const {frames,duration}=part,frame=frames[index]
  const sep=Math.round(width*.206),cx=sep/2,cy=height*.51
  const unit=height*.68/1.73,bh=frame[2]*unit,bw=frame[3]*unit,hr=.13*unit
  const bottom=cy+unit*.84,tip=bottom-bh,top=tip+2*hr+1
  const accent=frame[5]===0?mint:orange
  rect(0,0,sep,height,'#0c2234')
  line(0,cy,sep,cy,'#8ac9eb1f',1,[3,4])
  line(cx,0,cx,height,'#8ac9eb1f',1,[3,4])
  line(sep,0,sep,height,'#49728978')
  ctx.strokeStyle='#aacce1';ctx.lineWidth=1.2;ctx.fillStyle='#466985'
  ctx.beginPath();ctx.roundRect(cx-bw/2,top,bw,bottom-top,bw/2);ctx.fill();ctx.stroke()
  ball(cx,tip+hr,hr,'#c9deed')
  for(const d of [-1,1])ball(cx+hr*.34*d,tip+hr*.94,Math.max(.55,hr*.119),'#192f46')
  const project=f=>[bound(cx+f[0]*f[3]*unit,7,sep-7),bound(bottom-f[1]*f[2]*unit,8,height-8)]
  const [x,y]=project(frame)
  for(let i=Math.max(1,index-5);i<=index;i++){
    const a=project(frames[i-1]),b=project(frames[i])
    line(a[0],a[1],b[0],b[1],'rgba(255,255,255,'+(.68-(index-i)*.11)+')',1.5)
  }
  for(const [color,w] of [['#091827',3.5],[accent,1.7]]){
    for(const d of [-1,1]){
      line(x+2.5*d,y,x+7*d,y,color,w)
      line(x,y+2.5*d,x,y+7*d,color,w)
    }
  }
  ball(x,y,1.15,accent)
  if(!compact)text('准星位置',cx,height-size*.8,muted)
  const start=sep+size*3.65,end=width-size*1.35,span=end-start
  const axis=height*.435,amp=height*.226,cap=height*.725
  const when=i=>start+span*Math.min(duration,i*bin)/duration
  const pos=i=>when(i+1)
  const scale=speeds?Math.max(1,...part.mouse.map(Math.abs),...part.target.map(Math.abs)):1
  const yy=i=>axis-(speeds?part.mouse[i]/scale:bound(frames[i][0],-2,2)*.5)*amp
  const targetY=i=>axis-part.target[i]/scale*amp
  const seconds=duration>4?1:duration>1?.5:duration>.5?.2:.1
  text(speeds?'向右':'偏右',start-size*.69,axis-amp,muted,'right')
  text(speeds?'静止':'中心',start-size*.69,axis,mint,'right')
  text(speeds?'向左':'偏左',start-size*.69,axis+amp,muted,'right')
  if(!compact)text('跟住',start-size*.69,cap+height*.035,muted,'right')
  if(!speeds)rect(start,axis-amp*.25,span,amp*.5,'#1d474d88')
  line(start,axis,end,axis,'#64bcac72',1,[4,5])
  for(let t=0;t<duration-.003;t+=seconds){
    const at=start+span*t/duration
    line(at,axis-amp-3,at,cap+height*.075,'#b3d8f01f')
    if(end-at>size*3.1)text(+(t.toFixed(2))+'s',at,height-size*.95)
  }
  text(+duration.toFixed(2)+'s',end,height-size*.95,muted,'right')
  for(let i=0;i<frames.length;i++){
    const f=frames[i],at=when(i),xx=pos(i)
    const active=f[5]===0
    if(!active)rect(at,axis-amp,xx-at+.4,amp*2,'#fca05d0a')
    const H=Math.max(3,height*.067),on=(xx-at)*f[4]
    if(on>0)rect(at,cap,on+.3,H,mint)
    if(on<xx-at)rect(at+on,cap,xx-at-on+.35,H,orange)
    line(i?pos(i-1):start,yy(Math.max(0,i-1)),xx,yy(i),speeds||active?mint:orange,1.7)
    if(f[7]){
      line(at,axis-amp-2,at,cap,'#ffc975a8',1,[3,3])
      const safe=at-start>size*(speeds?9:5)&&end-at>size*(speeds?9:19)
      if(!compact&&safe)text(f[7]>0?'↱':'↰',at,size*.87,orange,'center',true)
      else ball(at,axis-amp-2,1.8,orange)
    }
    if(f[8])ball(xx,cap-3,1.6,frost)
  }
  if(speeds){
    ctx.beginPath()
    ctx.strokeStyle=orange;ctx.lineWidth=1.65;ctx.setLineDash([5,3])
    ctx.moveTo(start,targetY(0))
    for(let i=0;i<frames.length;i++)ctx.lineTo(pos(i),targetY(i))
    ctx.stroke();ctx.setLineDash([])
  }
  const slider=$('review-cursor')
  slider.style.marginLeft=(pos(0)-7)+'px'
  slider.style.width=(end-pos(0)+14)+'px'
  const cursor=pos(index)
  line(cursor,axis-amp-2,cursor,cap+height*.07,'#f4fbffce',1.4)
  ball(cursor,yy(index),3.9,'#031625')
  ball(cursor,yy(index),2.7,speeds?mint:accent)
  if(speeds){
    const rate=n=>Math.abs(n)<.05?'0°/s':(n>0?'→ ':'← ')+Math.abs(n).toFixed(1)+'°/s'
    ball(cursor,targetY(index),2.4,orange)
    text('瞄准  '+rate(part.mouse[index]),start,size,mint,'left',true)
    text('目标  '+rate(part.target[index]),end,size,orange,'right',true)
  }else if(!compact){
    text('横向偏差',start,size,'#cfdfef','left',true)
    text('绿色跟住   橙色脱靶   ↱ 换向   • 开火',end,size,muted,'right')
  }
}

export function bindPlot(){
  const canvas=$('trace-motion'),cursor=$('review-cursor'),play=$('review-play'),worst=$('review-worst')
  const compare=$('review-speed')
  let part,index=0,loop=0,start=0,gap,speeds=false
  function stop(){
    if(loop)cancelAnimationFrame(loop)
    loop=0
    play.textContent='播放'
  }
  function paint(i){
    if(!part)return
    index=bound(Math.round(i),0,part.frames.length-1)
    const f=part.frames[index],flag=f[5]
    const event=$('review-event')
    event.textContent=phrases[flag]+(f[8]?' · 开火':f[7]?' · 换向':'')
    event.dataset.off=String(!!flag)
    cursor.value=index
    const now=Math.min((index+1)*bin,part.duration)
    const stamp=time(now)+' / '+time(part.duration)
    $('review-position').textContent=stamp
    cursor.setAttribute('aria-valuetext',stamp+' '+event.textContent)
    cursor.style.setProperty('--now',100*index/Math.max(1,part.frames.length-1)+'%')
    diagram(canvas,part,index,speeds)
  }
  function tick(now){
    const next=Math.floor((now-start)/(bin*1000))
    if(next>=part.frames.length){paint(part.frames.length-1);stop();return}
    if(next!==index)paint(next)
    loop=requestAnimationFrame(tick)
  }
  play.onclick=()=>{
    if(!part)return
    if(loop){stop();return}
    if(index>=part.frames.length-1)paint(0)
    start=performance.now()-index*bin*1000
    play.textContent='暂停'
    loop=requestAnimationFrame(tick)
  }
  const worstFrame=()=>{
    const mid=Math.floor((gap.at+gap.end)*.5)
    for(let n=0;n<=gap.end-gap.at;n++){
      if(mid+n<=gap.end&&part.frames[mid+n][5])return mid+n
      if(mid-n>=gap.at&&part.frames[mid-n][5])return mid-n
    }
    return mid
  }
  compare.onclick=()=>{
    speeds=!speeds
    compare.textContent=speeds?'看偏差':'对比速度'
    compare.setAttribute('aria-pressed',String(speeds))
    paint(index)
  }
  worst.onclick=()=>{stop();paint(worstFrame())}
  cursor.oninput=()=>{stop();paint(cursor.valueAsNumber)}
  function scrub(e){
    if(!part)return
    const r=canvas.getBoundingClientRect()
    const rotated=document.documentElement.classList.contains('trace-turned')
    const u=rotated?(e.clientY-r.top)/r.height:(e.clientX-r.left)/r.width
    const size=bound(Math.round(canvas.clientWidth/66),canvas.clientHeight<122||canvas.clientWidth<560?9:11,16)
    const frac=(u-.206-size*3.65/canvas.clientWidth)/(.794-size*5/canvas.clientWidth)
    stop();paint(Math.floor(frac*part.duration/bin))
  }
  canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);scrub(e)}
  canvas.onpointermove=e=>{if(canvas.hasPointerCapture(e.pointerId))scrub(e)}
  new ResizeObserver(()=>{if(part)diagram(canvas,part,index,speeds)}).observe(canvas)
  $('review-explain').onclick=()=>{
    const el=$('review-method')
    el.hidden=!el.hidden
    $('review-explain').setAttribute('aria-expanded',String(!el.hidden))
    if(!el.hidden)el.scrollIntoView({block:'nearest'})
  }
  return {
    load(p){
      stop()
      part=p
      if(!part)return
      compare.hidden=!p.mouse||!p.target
      if(compare.hidden)speeds=false
      compare.textContent=speeds?'看偏差':'对比速度'
      compare.setAttribute('aria-pressed',String(speeds))
      gap=longestGap(p)
      worst.disabled=!gap.dt
      worst.textContent=gap.dt?'最长脱靶 '+(gap.dt<.01?Math.max(1,Math.round(gap.dt*1000))+' ms':time(gap.dt)):'全程跟住'
      cursor.max=part.frames.length-1
      paint(gap.dt?worstFrame():0)
    },
    close(){
      stop();part=null;speeds=false
      $('review-method').hidden=true
      $('review-explain').setAttribute('aria-expanded','false')
    }
  }
}
