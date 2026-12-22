// Shared by rendering, the two sides of local hitscan, beam weapons and review.
// X is across the shoulders, -Z is forward. Feet are at local y = 0.
// The two hemispheres meet the barrel tangentially and never stretch to duck.
export const RADIUS_X = .21
export const RADIUS_Z = .16
export const CAP_HEIGHT = .20
export const HEAD_RADIUS = .13
export const headY = (duck = 0) => 1.60 - .38 * Math.min(1, Math.max(0, duck))
export const topCenter = duck => headY(duck) - HEAD_RADIUS - CAP_HEIGHT
export const plateY = duck => headY(duck) + .40
export const widthScale = actor => .7 + .3 * (actor.botW || 1)

// Earliest time on a finite segment inside a unit sphere (or a cylinder
// when y = dy = 0). The alternative quadratic form keeps near hits accurate.
function enter(x, y, z, dx, dy, dz) {
  const c = x*x + y*y + z*z - 1
  if (c <= 1e-12) return 0
  const b = x*dx + y*dy + z*dz
  if (b >= 0) return Infinity
  const a = dx*dx + dy*dy + dz*dz
  const d = b*b - a*c
  if (d < -1e-12*a) return Infinity
  const t = c / (Math.sqrt(Math.max(0, d)) - b)
  return t <= 1 + 1e-12 ? Math.min(1, t) : Infinity
}

export function targetHit(from, to, actor) {
  const { pos, crouch } = actor
  const x = from.x-pos.x, y = from.y-pos.y, z = from.z-pos.z
  const dx = to.x-from.x, dy = to.y-from.y, dz = to.z-from.z
  const head = headY(crouch), r = HEAD_RADIUS
  // Reject by height before rotating or testing the four surfaces.
  if (Math.min(y, y+dy) > head+r || Math.max(y, y+dy) < 0) return null
  const ht = enter(x/r, (y-head)/r, z/r, dx/r, dy/r, dz/r)
  // Use the displayed angle. In range drills it can lag the AI heading.
  const yaw = actor.model?.rotation.y ?? actor.yaw ?? 0
  const s = Math.sin(yaw), c = Math.cos(yaw)
  const w = widthScale(actor), rx = RADIUS_X*w, rz = RADIUS_Z*w
  const u = (c*x-s*z)/rx, v = (s*x+c*z)/rz
  const du = (c*dx-s*dz)/rx, dv = (s*dx+c*dz)/rz
  const h = CAP_HEIGHT, top = head - r - h
  let t = enter(u, 0, v, du, 0, dv)
  if (t !== Infinity) {
    const at = y + dy*t
    if (at < h || at > top) {
      // If the first entry into the infinite cylinder is outside its span,
      // the first real contact can only be with the nearer cap.
      t = enter(u, (y-(at < h ? h : top))/h, v, du, dy/h, dv)
    }
  }
  if (ht < t) return {t:ht, isHead:true}
  return t !== Infinity ? {t, isHead:false} : null
}
