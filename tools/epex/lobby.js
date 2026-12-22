import {Studio} from './studio.js'
import {icons} from './icons.js'
import {bindTuning} from './tune.js'

const $=id=>document.getElementById(id)
const pref=(k,other)=>{try{return localStorage.getItem('trace.'+k)??other}catch{return other}}
const save=(k,v)=>{try{localStorage.setItem('trace.'+k,v)}catch{}}

// The arena and its setup panel share the same mode selection.
export function bindLobby(g){
  bindTuning(g)
  icons()
  const id=pref('localId','TR-'+Math.random().toString(36).slice(2,8).toUpperCase().padEnd(6,'0'))
  save('localId',id);$('trace-id').textContent=id
  const badge=$('trace-badge')
  let color=[0,1,2].includes(+pref('badge',0))?+pref('badge',0):0
  const paint=()=>{badge.style.color=['#6df0d6','#ffb456','#b4a7ff'][color]}
  paint();badge.onclick=()=>{color=(color+1)%3;save('badge',color);paint()}
  const studio=new Studio(g)
  const modes=Array.from(document.querySelectorAll('.trace-modes button'))
  const chips=Array.from(document.querySelectorAll('#sg-mode .chip'))
  const sync=()=>{
    const mode=chips.find(b=>b.classList.contains('on')).dataset.v
    for(const button of modes)button.setAttribute('aria-pressed',String(button.dataset.mode===mode))
    const map=document.querySelector('#sg-map .on')
    const label=map?.querySelector('b')?.textContent||'随机地图'
    const bots=+$('sg-bots').value
    $('preset-summary').textContent=[label,'人机 × '+bots,bots?$('sg-kill').value+' 杀获胜':'自由探索'].join('　·　')
    studio.load(g.armory.selection(mode).guns[0])
  }
  for(const button of modes)button.onclick=()=>chips.find(b=>b.dataset.v===button.dataset.mode).click()
  $('solo-pop').addEventListener('click',event=>{if(event.target.closest('.chip'))sync()})
  $('solo-pop').addEventListener('input',sync)
  sync()
  g.lobby={sync,draw:()=>studio.draw(g)}
}
