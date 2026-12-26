import {cycleLeft} from './balance.mjs'

// OW's horizontal angle is quoted at 16:9. Three expects vertical degrees.
const half = Math.PI / 360
export const hipVertical = horizontal => Math.atan(Math.tan(horizontal * half) * 9/16) / half
export const mouseRadians = sensitivity => sensitivity * 0.0066 * Math.PI / 180
export function scopeVertical(hip, oldTier, fallback = 1) {
  // Match the source game's optical magnifications across the new projection.
  if (!oldTier) return hip * fallback
  return Math.atan(Math.tan(hip * half) * Math.tan(oldTier * half) / Math.tan(104 * half)) / half
}

// Move only the part of the kick the player has already countered into the
// base heading. The rendered angle (base + kick) is unchanged this frame.
// Only unpaid recoil can spring back, including while the trigger is up.
export function counterRecoil(player,feel,previousPitch,previousYaw) {
  const pitch=player.pitch-previousPitch, yaw=player.yaw-previousYaw
  if(pitch*feel.pitch<0){
    const paid=Math.sign(feel.pitch)*Math.min(Math.abs(pitch),Math.abs(feel.pitch))
    player.pitch+=paid
    feel.pitch-=paid
  }
  if(yaw*feel.yaw<0){
    const paid=Math.sign(feel.yaw)*Math.min(Math.abs(yaw),Math.abs(feel.yaw))
    player.yaw+=paid
    feel.yaw-=paid
  }
}

export const STOW_SECONDS = 2.5

// The original inventory is keyed by gun model. When two slots carry the
// same model, swap the live magazine reference (even when coming from knife).
export function selectMagazine(g, next, previous) {
  const id = g.slots[next]
  if (next === previous || id !== g.slots[previous]) return
  g._slotMagSave ||= {}
  const held = g.ammo[id]
  g._slotMagSave[previous] = held
  g.ammo[id] = g._slotMagSave[next] || {mag: g._capacity[id], reserve:held.reserve}
  delete g._slotMagSave[next]
}

export function slotMagazine(g, index) {
  const id = g.slots[index]
  if (index !== g.activeSlot && id === g.slots[g.activeSlot]) {
    return g._slotMagSave?.[index]
  }
  return g.ammo[id]
}

export function clearStow(g) {
  g._stowed = [null,null]
  g._dryAfter = null
}

export function tickMagazines(g, dt) {
  const alive = g.player.alive && g.state === 'playing'
  const slots = g.hud?.el?.wSlots?.children
  const guns = g.slots
  if (!guns || !g._capacity) return
  if (!alive || !g._stowed) clearStow(g)
  for (let index=0;index<2;index++) {
    const id = guns[index], cap = g._capacity[id]
    const active = index === g.activeSlot && g.settings.weapon === id
    const clip = slotMagazine(g,index)
    let job = g._stowed[index]
    let ready = false
    if (!alive || active || !clip || !cap || clip.mag >= cap || (!g.infAmmoActive() && clip.reserve <= 0)) {
      job = null
    } else {
      if (job?.clip !== clip || job.id !== id) job = {id,clip,time:0}
      job.time += dt
      if (job.time >= STOW_SECONDS - 1e-7) {
        const missing = cap - clip.mag
        const added = g.infAmmoActive() ? missing : Math.min(clip.reserve, missing)
        clip.mag += added
        if (!g.infAmmoActive()) clip.reserve -= added
        ready = added > 0
        job = null
      }
    }
    g._stowed[index] = job
    const node = slots?.[index]
    if (node) {
      const mag = String(clip?.mag ?? cap)
      if (node.dataset.mag !== mag) node.dataset.mag = mag
      if (node.classList.contains('loading') !== !!job) node.classList.toggle('loading',!!job)
      if (job) {
        const pct = Math.floor(100*job.time/STOW_SECONDS)
        if (node._pct !== pct) {
          node._pct = pct
          node.style.setProperty('--progress', pct + '%')
        }
      }
      // Keep the cyan stow indicator separate from the amber fire interval.
      const remaining=alive && active && !g.reloading && clip?.mag>0 ?
        cycleLeft(g.feel,id,performance.now()) : 0
      if (remaining>0 || node._cycle) {
        const pct=Math.ceil(remaining*100)
        if(node._cycle!==pct){
          node._cycle=pct
          node.classList.toggle('cycling',pct>0)
          node.style.setProperty('--cycle',pct+'%')
        }
      }
      if (ready) {
        node.animate?.([{boxShadow:'0 0 12px #60ffda',color:'#95ffe0'}, {boxShadow:'none'}],420)
      }
    }
  }
  // Auto reload belongs to the currently held magazine and uses game time.
  // There is no pending setTimeout left behind on switching guns or dying.
  const id = g.settings.weapon, clip = g.ammo[id]
  if (!alive || g._emptyHeld || g._crHeld || id === 'kn' || !clip || clip.mag > 0 || g.reloading ||
      (!g.infAmmoActive() && !clip.reserve)) {
    g._dryAfter = null
    return
  }
  if (g._dryAfter?.clip !== clip) g._dryAfter = {clip, wait:id === 'cr7' ? .38 : .22}
  g._dryAfter.wait -= dt
  if (g._dryAfter.wait <= 0 && g.switchCd <= 0) g.startReload()
}

export function rewardArmor(g, killer) {
  if (!g.mpLocalSim || !killer?.alive || killer.hp <= 0 || !killer.maxShield) return 0
  const gain = Math.max(0,killer.maxShield-killer.shield)
  killer.shield = killer.maxShield
  if (killer === g.player && gain > 0) {
    g.hud.setVitals(killer.shield,killer.hp)
    const cue = document.getElementById('armor-return')
    if (cue) {
      cue.textContent = '击杀回甲  +' + Math.round(gain)
      g._shieldAnim?.cancel()
      g._shieldAnim = cue.animate([
        {opacity:0, transform:'translateY(6px)'},
        {opacity:1, transform:'translateY(0)',offset:.10},
        {opacity:1, transform:'translateY(0)',offset:.70},
        {opacity:0, transform:'translateY(-6px)'}
      ], {duration:1450,easing:'ease-out'})
    }
  }
  return gain
}
