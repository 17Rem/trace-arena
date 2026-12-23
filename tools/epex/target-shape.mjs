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

// The control points describe one continuous silhouette in the actor's own
// frame. -Z is forward. Keep the feet, shoulder cap and sphere on the aim axis.
// Bend and radial scale are in units of the straight tube's radii.
export const BANDS=24
const POSES=48
const poses=[]
// Height along the barrel, centre depth, girth and mid-span fullness.
// The slight bulge through the thigh keeps the folded tube from pinching.
const keys=[
  [0,0,1,.019],[7.5,-.625,1.05,.052],[16,.49,1.034,-.024],[24,0,1,0]
]
export function bodyProfile(duck=0){
  const id=Math.round(Math.max(0,Math.min(1,duck))*POSES)
  if(!id)return null
  if(poses[id])return poses[id]
  const bend=id/POSES, z=[], size=[]
  for(let i=0,k=0;i<=BANDS;i++){
    if(i>keys[k+1][0])k++
    const a=keys[k],b=keys[k+1],f=(i-a[0])/(b[0]-a[0])
    const t=f*f*(3-2*f)
    z[i]=bend*(a[1]+(b[1]-a[1])*t)
    size[i]=1+bend*((a[2]-1)+(b[2]-a[2])*t+a[3]*Math.sin(Math.PI*f)**2)
  }
  return poses[id]={id,z,size}
}

// A horizontal cut through one band is a disk with a linearly moving centre
// and radius in normalised space. Clip to the band's height before solving the
// quadratic so rays also pass through the air behind the knees and the waist.
function bandEntry(u,v,du,dv,r,dr,span){
  const c=u*u+v*v-r*r
  if(c<=1e-12)return 0
  const b=u*du+v*dv-r*dr
  const a=du*du+dv*dv-dr*dr
  if(b>=0 && a>=0)return Infinity
  const d=b*b-a*c
  if(d < -1e-12*Math.max(1,Math.abs(a)))return Infinity
  const root=Math.sqrt(Math.max(0,d))
  const t=b>0?(-b-root)/a:c/(root-b)
  return t>=0 && t<=span+1e-12 ? Math.min(t,span) : Infinity
}

function bentEntry(profile,u,v,du,dv,y,dy,top){
  const h=CAP_HEIGHT
  let best=Infinity
  // These are hemispheres. Their hidden halves must never fill in the bend.
  if(Math.min(y,y+dy)<=h){
    const t=enter(u,(y-h)/h,v,du,dy/h,dv)
    if(t!==Infinity && y+dy*t<=h+1e-10)best=t
  }
  if(Math.max(y,y+dy)>=top){
    const t=enter(u,(y-top)/h,v,du,dy/h,dv)
    if(t<best && y+dy*t>=top-1e-10)best=t
  }
  const scale=BANDS/(top-h)
  const start=(y-h)*scale, rise=dy*scale
  const first=Math.max(0,Math.floor(Math.min(start,start+rise)))
  const last=Math.min(BANDS-1,Math.floor(Math.max(start,start+rise)))
  const {size,z}=profile
  for(let j=first;j<=last;j++){
    const i=rise<0?last-(j-first):j
    let lo=0,hi=1
    if(rise!==0){
      const a=(i-start)/rise,b=(i+1-start)/rise
      lo=Math.max(0,Math.min(a,b))
      hi=Math.min(1,Math.max(a,b))
    }
    if(lo>=best)break
    const f=start+lo*rise-i, dz=z[i+1]-z[i], dr=size[i+1]-size[i]
    const t=bandEntry(u+lo*du,v+lo*dv-z[i]-f*dz,du,dv-rise*dz,size[i]+f*dr,rise*dr,hi-lo)
    if(t!==Infinity)return Math.min(best,lo+t)
  }
  return best
}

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
  const profile=bodyProfile(crouch)
  if(profile){
    const t=bentEntry(profile,u,v,du,dv,y,dy,top)
    if(ht<t)return {t:ht,isHead:true}
    return t!==Infinity?{t,isHead:false}:null
  }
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
