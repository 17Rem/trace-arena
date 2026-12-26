import { outcome, shouldSettle } from './rules.mjs'
import { clearStow } from './combat.mjs'
import { matchMaps } from './fields.mjs'
import { bindLobby } from './lobby.js'
import {bindDeadeye} from './deadeye-ui.js'
import {bindScopes} from './scope-ui.js'
import { bindArmory } from './armory.js'
import { resetStim } from './stim.mjs'
import { bindReview } from './review.js'
import { view, prepareDamageEdges } from './screen.js'
import { bindSpectator } from './watch.js'

const el = id => document.getElementById(id)
const names = Object.fromEntries(Object.values(matchMaps).map(m=>[m.id,m.name]))
const fmt = n => String(n).padStart(2, '0')
const clock = n => fmt(Math.floor(n / 60)) + ':' + fmt(Math.floor(n % 60))

function refreshProfile(g) {
  g.renderProfileStats()
  const stats = g.loadLocalProfile()
  el('local-count').textContent = stats.matches
  el('local-kills').textContent = stats.kills
}

function releaseInput(g) {
  clearStow(g)
  g._shieldAnim?.cancel()
  g.menuOpen = false
  g.firing = g.aiming = g._tabUnlock = false
  g._fireDown = g._aimDown = false
  g._jumpPress = g.wheelJumpPulse = false
  g.player._kickTap = 0
  g._queuedWeaponSwitch = null
  g.mouseDX = g.mouseDY = g.touchDX = g.touchDY = 0
  g.keys.clear()
  g.combatMouse.leave()
  g.audio.stopReload?.()
  g.releaseTouchResidue()
  g._closeConfirm()
  g.stopCrBeam()
  g.hud.setLockHint(false)
  el('death').classList.remove('on')
  for (const key of ['loadout-pop', 'pause', 'settings', 'mp-scoreboard']) el(key).classList.add('hidden')
}

export function resetRound(g) {
  g.spectator?.leave()
  el('banner').classList.remove('show','sticky')
  g.armory?.reset()
  g.scopes?.hide()
  g.deadeye?.mode(false)
  g.review?.reset()
  g.matchKit=null
  resetStim(g.player)
  g._stimTap=g._stimDown=false
  g.mpLocalEnded = false
  g._goalMet = false
  g.offlineResult = null
  releaseInput(g)
  g.flushPlaytime()
  refreshProfile(g)
  el('mp-end').classList.add('hidden')
}

// Run once after the entire physics step, including damage caused by other bots.
// Training uses its own win criteria. It must not change the rules for a match.
export function checkMatch(g) {
  if (shouldSettle(g)) finishMatch(g)
}

export function finishMatch(g) {
  if (!shouldSettle(g)) return
  g.mpLocalEnded = true
  const result = outcome(g.mpMode, g.mpLocalScoreboardData(), g.goal, g.mp.selfId,g.watching)
  g.offlineResult = result
  g.mpTeamScores = result.teamScores
  releaseInput(g)
  // Reuse the game's profile and score rendering. No server ack or countdown.
  g.mpEnd(result)
  g.state = 'over'
  g.syncTouchVisibility()
  g.hud.show(false)
  const team = g.mpMode === 'tdm'
  const type = g.duelMode?'枪法死斗':team?'团队竞技':'个人竞技'
  const reason = '达到 ' + g.goal + ' 杀'
  el('mp-end').dataset.verdict = result.verdict
  el('mp-end-kicker').textContent = [type, names[g.mapId], reason, '用时 '+clock(g.roundTime)].join('　·　')
  el('mp-end-title').textContent = result.title
  el('mp-end-return').textContent = [
    team ? '你的战绩' : (result.sharedRank ? '并列第 ' : '第 ') + result.rank + ' 名',
    g.kills + ' 击杀', g.deaths + ' 阵亡', Math.round(g.stats.dmg) + ' 伤害',
    '命中率 ' + (100 * g.stats.hits / Math.max(1, g.stats.shots)).toFixed(1) + '%'
  ].join('　·　')
  el('local-review').classList.toggle('hidden',!!g.watching)
  if(g.watching){
    const b=g.bots[g.watchSlot]
    el('mp-end-return').textContent='观战 · '+b.label+'　　'+b.kills+' 击杀　·　'+b.deaths+' 阵亡'
    g.spectator.hide()
  }
  const scores = el('mp-end-scores')
  if (!team) {
    scores.querySelector('.ms-rows').insertAdjacentHTML('afterbegin',
      '<div class="ms-row ms-headrow"><span>#</span><span>玩家</span><span>击杀</span><span>死亡</span><span>助攻</span></div>')
  }
  scores.scrollTop = 0
  refreshProfile(g)
  el('local-replay').focus({preventScroll:true})
  if(!g.watching)g.review.finish()
}

// A new press skips the death view, even before the killer's camera appears.
// Consume that press through keyup so holding it cannot turn into a jump.
function bindRespawn(g){
  let held=false
  window.addEventListener('keydown',e=>{
    if(e.code!=='Space' || e.isComposing || e.target?.closest?.('input,textarea,select,[contenteditable]'))return
    if(!e.repeat)held=false
    if(!held && (g.player.alive || g.watching || !g.mpLocalSim || !g.mpActive || g.uiOpen()))return
    e.preventDefault()
    e.stopImmediatePropagation()
    if(e.repeat)return
    held=true
    g.keys.delete(e.code)
    g.respawnPlayer(true)
  },true)
  window.addEventListener('keyup',e=>{
    if(e.code!=='Space' || !held)return
    held=false
    e.preventDefault()
    e.stopImmediatePropagation()
  },true)
  window.addEventListener('blur',()=>{held=false})
  el('death-skip').onclick=()=>g.respawnPlayer(true)
}

export function bindOffline(g,weapons,abilities) {
  prepareDamageEdges()
  g.deadeye=bindDeadeye(g,weapons)
  g.scopes=bindScopes(g)
  bindArmory(g,weapons,abilities)
  bindLobby(g)
  bindReview(g,names,weapons)
  bindRespawn(g)
  const user = el('menu-nick')
  try { user.value = localStorage.getItem('epex.offline.name') || g.mp.nickname } catch {}
  const applyName = () => {
    g.mp.setNickname(user.value.trim() || 'LOCAL')
    user.value = g.mp.nickname
    g.syncHudName()
    try { localStorage.setItem('epex.offline.name', user.value) } catch {}
  }
  applyName()
  user.addEventListener('change', applyName)
  user.addEventListener('keydown',e=>{
    if(e.isComposing)return
    if(e.key==='Escape')user.value=g.mp.nickname
    if(e.key==='Enter'||e.key==='Escape'){e.preventDefault();user.blur()}
  })
  refreshProfile(g)
  el('menu-news').addEventListener('click', () => refreshProfile(g))
  const returnToMenu = replay => {
    if (!g.offlineResult) return
    const watched=g.watching
    g.mpLeaveMatch()
    g.lobby.sync()
    if(replay && watched)g.spectator.start()
    else if (replay) el('sg-start').click()
    else el('menu-solo-game').focus({preventScroll:true})
  }
  el('local-home').onclick = () => returnToMenu(false)
  el('local-replay').onclick = () => returnToMenu(true)
  window.addEventListener('keydown', e => {
    if (e.repeat || !g.offlineResult) return
    if (e.code === 'Escape') {
      e.preventDefault()
      returnToMenu(false)
    }
  })
  el('solo-pop').querySelector('.cr-hint').textContent =
    '先达击杀目标获胜　·　回放可跳过　·　复活保护 3.5 秒，移动或开火解除'
  bindSpectator(g,weapons)
  window.render_game_to_text = () => JSON.stringify({
    state:g.traceModal || (g.offlineResult ? 'results' : g.state),
    duel:g.duelMode?g.deadeye.state():undefined,
    kit:g.armory?.state(),scope:g.scopes?.state(),
    difficulty:document.querySelector('#sg-diff .on')?.dataset.v,
    map:g.mapId, mode:g.state==='menu'?document.querySelector('#sg-mode .on')?.dataset.v:g.mpLocalSim ? g.mpMode : g.settings.mode, menu:g.menuOpen,
    axes:'metres, +x right, +y up, facing -z with yaw 0',
    viewport:view,
    reticle:g.sights?.state(),
    clock:g.roundTime, duration:g.dur, goal:g.goal, tracking:g.review?.state(),
    rawInput:{enabled:g.settings.rawInput!==false,status:g.testMode?'simulated':g._rawStatus||'ready'},
    input:{sensitivity:g.settings.sens, horizontal16x9:g.settings.fov, vertical:g.camera.fov},
    slots:g.slots.map((id,i)=>({id,mag:g.hud.el.wSlots?.children[i]?.dataset.mag,stow:g._stowed?.[i]?.time})),
    score:g.mpLocalSim ? g.mpLocalScoreboardData() : null, result:g.offlineResult || null,
    watch:g.spectator?.state(),player:g.watching?null:{...unit(g.player),gun:g.settings.weapon,mag:g.ammo?.[g.settings.weapon]?.mag,
      yaw:g.player.yaw,pitch:g.player.pitch,shots:g.stats.shots,hits:g.stats.hits,
      ads:g.gun.ads,aiming:!!g.aiming,ability:g.abilityId(),cooldown:g.abilityCdLeft(),
      cycleMs:Math.max(0,(g.feel.cycles?.[g.settings.weapon]?.until||0)-performance.now()),
      respawnIn:g.player.alive?0:g.player.deathT,
      kills:g.kills,deaths:g.deaths,damage:g.stats.dmg,grapple:g.grapple?.active},
    bots:g.bots.map(unit), samples:Object.values(g.audio.samples || {}).flat().length
  }, (_,v) => typeof v === 'number' ? Math.round(v*1000)/1000 : v)
  if (g.testMode) {
    window.advanceTime = ms => {
      if(g.traceModal)return
      const n = Math.max(1, Math.ceil(ms / (1000/60)))
      const dt = ms / n / 1000
      const base = performance.now()
      for (let i=0; i<n && g.state === 'playing'; i++) {
        g._time += dt
        g.updatePlaying(dt, base+(i+1)*dt*1000)
      }
      if(g.state==='menu')g.lobby.draw()
      else g.render()
    }
  }
}

function unit(p) {
  return {id:p.index, x:p.pos.x, y:p.pos.y, z:p.pos.z, alive:p.alive, hp:p.hp, armor:p.shield, team:p.mpLocalTeam,
    tactics:p._plan?.intent,gun:p.fireWeapon,mag:p.fdMag,ability:p.ability,boost:p.stimLeft||0,
    yaw:p.yaw,pitch:p.pitch,ads:p.scope,aiming:p.aiming,action:p.action,protection:p.spawnProtect||0,
    respawnIn:p.alive?0:p.deathT??Math.max(0,3-(p.deadT||0))}
}
