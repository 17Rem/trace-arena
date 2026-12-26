import {firstSecond,profiles} from './recoil.mjs'

// Use a common scale for both states of a weapon class, so moving the
// switch never makes a smaller recoil impulse look larger.
function graph(rows,top){
  const lines=rows.map(r=>{
    const points=r.points.map(([time,degrees])=>
      (time*600).toFixed(2)+','+(160*(1-degrees/top)).toFixed(2)).join(' ')
    return '<polyline points="'+points+'" fill="none" vector-effect="non-scaling-stroke"/>'
  })
  return `<div class="recoil-graph" aria-hidden="true">
    <span>${top}°</span><span>${top/2}°</span><span>0°</span>
    <svg viewBox="0 0 600 160" preserveAspectRatio="none">
      <path d="M0 0H600M0 80H600M0 160H600M150 0V160M300 0V160M450 0V160"/>
      ${lines.join('')}
    </svg>
    <div><span>0 秒</span><span>0.25</span><span>0.5</span><span>0.75</span><span>1 秒</span></div>
  </div>`
}

export function renderRecoil(w,weapons,canvas){
  let panel=canvas.parentElement.querySelector('.recoil-panel')
  if(!profiles[w.id]||w.duel){
    panel?.remove()
    canvas.classList.remove('comparing')
    return
  }
  const pair=Object.keys(profiles).map(id=>weapons[id]).filter(gun=>gun.kind===w.kind)
  if(!panel){
    panel=document.createElement('div')
    panel.className='recoil-panel'
    canvas.after(panel)
    panel.innerHTML=`<button class="recoil-toggle" type="button" aria-pressed="false">后坐力对比</button>
      <div class="recoil-content" hidden>
        <div class="recoil-head"><b>开镜连射 1 秒</b>
          <div role="group" aria-label="瞄准方式">
            <button type="button" aria-pressed="true">定点</button>
            <button type="button" aria-pressed="false">平稳横跟</button>
          </div>
        </div>
        <div class="recoil-results" aria-live="polite"></div>
      </div>`
  }
  const toggle=panel.querySelector('.recoil-toggle'),content=panel.querySelector('.recoil-content')
  const choices=Array.from(content.querySelectorAll('button'))
  function update(){
    if(content.hidden)return
    const tracking=choices[1].getAttribute('aria-pressed')==='true'
    const standing=pair.map(gun=>firstSecond(gun))
    const rows=tracking?pair.map(gun=>firstSecond(gun,true)):standing
    const top=Math.ceil(Math.max(...standing.map(r=>r.pitch)))
    const table=rows.map((r,i)=>{
      const gun=pair[i]
      return `<tr data-recoil="${gun.id}"><th scope="row">${gun.name}</th><td>${r.shots} 发</td>
        <td>${r.pitch.toFixed(2)}°</td><td>${r.peak.toFixed(3)}°</td>
        <td>${Math.round(profiles[gun.id].relief*100)}%</td></tr>`
    })
    content.querySelector('.recoil-results').innerHTML=graph(rows,top)+`
      <table class="recoil-table">
        <thead><tr><th>武器</th><th>发数</th><th>上抬</th><th>最大横摆</th><th>横跟减幅上限</th></tr></thead>
        <tbody>${table.join('')}</tbody>
      </table>
      <div class="recoil-note">${tracking?'先平稳横跟，再持续开火。曲线表示镜头上抬角度。':'固定鼠标连续开火。曲线表示镜头上抬角度。'}均不压枪，不计子弹散布。</div>`
  }
  toggle.onclick=()=>{
    content.hidden=!content.hidden
    canvas.classList.toggle('comparing',!content.hidden)
    toggle.setAttribute('aria-pressed',String(!content.hidden))
    toggle.textContent=content.hidden?'后坐力对比':'返回枪模'
    update()
  }
  for(const button of choices)button.onclick=()=>{
    for(const b of choices)b.setAttribute('aria-pressed',String(b===button))
    update()
  }
  update()
}
