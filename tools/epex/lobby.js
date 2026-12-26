import {Studio} from './studio.js'
import {icons} from './icons.js'
import {bindTuning} from './tune.js'
import {skills,skillIndex} from './bot-skill.mjs'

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
  const difficulty=Array.from(document.querySelectorAll('#sg-diff .chip'))
  const remembered=pref('difficulty','normal')
  for(const [i,button] of difficulty.entries())button.classList.toggle('on',i===skillIndex(remembered))
  const sync=()=>{
    const mode=chips.find(b=>b.classList.contains('on')).dataset.v
    for(const button of modes)button.setAttribute('aria-pressed',String(button.dataset.mode===mode))
    const map=document.querySelector('#sg-map .on')
    const label=map?.querySelector('b')?.textContent||'随机地图'
    const bots=+$('sg-bots').value
    const chosen=difficulty.find(button=>button.classList.contains('on'))
    const skill=skills[skillIndex(chosen?.dataset.v)]
    for(const button of difficulty)button.setAttribute('aria-pressed',String(button===chosen))
    $('sg-skill-note').textContent=bots?skill.note:'人数为零时可自由探索地图'
    $('preset-summary').textContent=[label,bots?skill.name+' × '+bots:'人机 × 0',bots?$('sg-kill').value+' 杀获胜':'自由探索'].join('　·　')
    document.querySelector('.trace-rail p').textContent=mode==='duel'?'四选一，每条命用一把枪，率先达标获胜。':'击杀回满紫甲，枪械击杀再装满另一把枪。'
    studio.load(g.armory.selection(mode).guns[0])
  }
  for(const button of modes)button.onclick=()=>chips.find(b=>b.dataset.v===button.dataset.mode).click()
  $('solo-pop').addEventListener('click',event=>{
    const skill=event.target.closest('#sg-diff .chip')
    if(skill)save('difficulty',skill.dataset.v)
    if(event.target.closest('.chip'))sync()
  })
  $('solo-pop').addEventListener('input',sync)
  sync()
  g.lobby={sync,draw:()=>studio.draw(g)}
}
