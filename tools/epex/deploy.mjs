// Reserve distinct starting points before the player is placed. Take every
// approach into account in FFA instead of pairing two bots on the same spot.
export function startPad(pool,actors) {
  let best = pool[0], score = -Infinity
  for(const pad of pool) {
    let nearest=200
    for (const b of actors) nearest=Math.min(nearest,Math.hypot(pad[0]-b.pos.x,pad[1]-b.pos.z))
    const v=nearest+Math.random()*1.5
    if(v>score) {score=v;best=pad}
  }
  return best
}

// Look along an open lane at deployment, with a strong bias towards mid-map.
// Low cover still permits a useful view. Forward in the game is -sin,-cos.
export function faceLane(player,world) {
  const {x,z} = player.pos
  const inward=Math.atan2(x,z)
  let yaw=inward, best=-Infinity
  for(let i=-7;i<=7;i++) {
    const a=inward+i*.16, dx=-Math.sin(a), dz=-Math.cos(a)
    let run=.5
    outer: for(;run<=20;run+=.45) {
      const px=x+dx*run,pz=z+dz*run
      for(const o of world.obstacles) {
        if(o.h>1.42 && Math.abs(px-o.x)<o.hw+.27 && Math.abs(pz-o.z)<o.hd+.27) break outer
      }
    }
    const score=run-1.32*Math.abs(i)
    if (score>best) {best=score;yaw=a}
  }
  player.yaw=yaw
  player.pitch=0
}
