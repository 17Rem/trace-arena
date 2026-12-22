import * as T from 'three'
import { canvas,texture,random } from './geometry.js'

function board(b) {
  const w=b.maxX-b.minX,d=b.maxZ-b.minZ
  const density=Math.min(40,2304/Math.max(w,d))
  const ctx=canvas(Math.round(w*density),Math.round(d*density))
  ctx.scale(ctx.canvas.width/w,ctx.canvas.height/d)
  ctx.translate(-b.minX,-b.minZ)
  return ctx
}

function floorPlane(b,group,mat,y) {
  const floor=new T.Mesh(new T.PlaneGeometry(b.maxX-b.minX,b.maxZ-b.minZ),mat)
  floor.rotation.x=-Math.PI/2
  floor.position.set((b.minX+b.maxX)/2,y,(b.minZ+b.maxZ)/2)
  group.add(floor)
  return floor
}

export function surface(map,p,group) {
  const b=map.bounds, c=board(b),r=random(354)
  const wide=b.maxX,long=b.maxZ,stone=map.id==='court'
  c.fillStyle=p.pavement
  c.fillRect(-wide,-long,wide*2,long*2)
  const coast=map.id==='forts',metro=map.id==='arena'
  const w=stone?2.6:coast?1.5:3.5,d=stone?1.35:coast?.82:3.5
  for(let i=-Math.ceil(long/d);i<=long/d;i++) {
    for(let j=-Math.ceil(wide/w)-1;j<=wide/w;j++) {
      const x=j*w+((stone||coast)&&i%2?w*.5:0),z=i*d
      c.fillStyle='rgba(10,26,40,'+r()*.105+')'
      c.fillRect(x,z,w,d)
      c.lineWidth=.031
      c.strokeStyle=stone?'#71483440':'#0d1a2b55'
      c.strokeRect(x,z,w,d)
      c.strokeStyle='#ffffff22'
      c.strokeRect(x+.05,z+.05,w-.08,d-.08)
      if(!stone&&!coast) {
        c.fillStyle='#152a303a'
        c.fillRect(x+.10,z+.10,.07,.07)
        c.fillRect(x+w-.17,z+d-.17,.07,.07)
      }
    }
  }
  if(coast) {
    for(const s of [-1,1]){
      c.save()
      if(s<0)c.rotate(Math.PI)
      c.fillStyle='#efe3c8'
      c.fillRect(23.62,-long,1.13,long*2)
      c.fillStyle='#488ea7'
      for(const x of [23.66,24.59])c.fillRect(x,-long,.09,long*2)
      for(let i=-long;i<long;i+=1.05){
        c.save();c.translate(24.18,i);c.rotate(Math.PI/4)
        c.fillRect(-.21,-.21,.42,.42);c.restore()
      }
      for(const a of [-14,0,14])for(let j=0;j<32;j++){
        c.save();c.translate(a,22);c.rotate(j*Math.PI/16)
        c.fillStyle=j%2?'#ecdfc1':'#6fabb5'
        c.fillRect(2.48,-.14,.42,.28);c.restore()
      }
      c.restore()
    }
  } else if(metro) {
    for(const side of [-1,1]){
      c.save()
      if(side<0)c.rotate(Math.PI)
      c.fillStyle='#222944';c.fillRect(-wide,-21.6,wide*2,4.25)
      for(let x=-wide;x<wide;x+=.58){
        c.fillStyle='#383d59';c.fillRect(x,-21,.27,3.13)
        c.fillStyle='#ffd47b';c.fillRect(x,-17,.36,.13)
      }
      for(const z of [-20.38,-18.54]){
        c.fillStyle='#96acc7';c.fillRect(-wide,z,wide*2,.16)
        c.fillStyle='#537088';c.fillRect(-wide,z+.16,wide*2,.13)
      }
      c.lineCap='round';c.lineWidth=.23;c.strokeStyle=side>0?p.hot:p.lit
      c.beginPath();c.moveTo(-30,8);c.lineTo(-21,8);c.lineTo(-13,14);c.lineTo(-7,14);c.lineTo(2,5);c.lineTo(2,-7);c.stroke()
      c.lineWidth=.11;c.strokeStyle='#fff'
      for(const [x,z] of [[-24,8],[-10,14],[2,4]]){
        c.fillStyle='#2c3e5b';c.beginPath();c.arc(x,z,.46,0,2*Math.PI);c.fill();c.stroke()
      }
      c.restore()
    }
  } else if(stone) {
    c.strokeStyle='#f6dcaa'
    for (const radius of [4.8,5,6.7,7.3,13.6,13.85,21.25]) {
      c.beginPath()
      c.lineWidth=radius===6.7?.25:.09
      c.arc(0,0,radius,0,Math.PI*2)
      c.stroke()
    }
    for(let i=0;i<40;i++) {
      c.save();c.rotate(i*Math.PI/20)
      c.fillStyle=p.stripe;c.translate(0,5.86);c.rotate(Math.PI/4)
      c.fillRect(-.28,-.28,.56,.56);c.restore()
    }
  } else {
    for (const dir of [-1,1]) {
      c.save()
      if (dir<0) c.rotate(Math.PI)
      const x=wide*.47
      c.fillStyle=p.stripe
      c.fillRect(x,-long,.16,long*2)
      c.fillRect(-wide+1,-long,.08,long*2)
      c.fillStyle='#ffffffb0'
      for (let i=-long;i<long;i+=2.4) c.fillRect(x+.35,i,.09,1.24)
      for (let i=-long+2;i<long;i+=5) {
        c.fillStyle='#0c223899'
        for(let k=0;k<8;k++) c.fillRect(-wide+1.27,i+k*.13,.36,.08)
      }
      c.textAlign='center'
      c.fillStyle='#f6f7eb97'
      c.font='900 1.15px Arial'
      c.fillText(map.code,0,long-4.6)
      for(const x0 of [-wide*.68,0,wide*.68]) for (let k=0;k<3;k++) {
        c.beginPath(); c.moveTo(x0-.66,long-5.7-k*.62)
        c.lineTo(x0,long-6.1-k*.62); c.lineTo(x0+.66,long-5.7-k*.62)
        c.lineWidth=.17; c.strokeStyle='#eef5ed99'; c.stroke()
      }
      c.restore()
    }
    for(const o of map.props) {
      c.strokeStyle='#ffefc076'; c.lineWidth=.08
      c.strokeRect(o.x-o.w/2-.34,o.z-o.d/2-.34,o.w+.68,o.d+.68)
    }
  }
  // Broad wear and fine grain share the colour map and require no extra pass.
  for(let i=0;i<20500;i++) {
    c.fillStyle=i%2?'#ffffff14':'#131f2912'
    c.fillRect((r()*2-1)*wide,(r()*2-1)*long,r()*.17,.025+r()*.055)
  }
  const t=texture(c)
  const mat=new T.MeshLambertMaterial({map:t})
  floorPlane(b,group,mat,0)
  return {mat,t}
}

// Parallel projection of the solid boxes onto the floor. Bake the union (no
// extra darkness at overlaps) into one RGBA texture, plus a soft contact edge.
export function bakedShadow(bounds,boxes,group,opacity=.4) {
  const c=board(bounds)
  c.fillStyle='#19213b'
  c.beginPath()
  for (const o of boxes) {
    if (o.kind==='slope') continue
    const minX=o.x-o.hw,maxX=o.x+o.hw,minZ=o.z-o.hd,maxZ=o.z+o.hd
    const dx=-o.h*20/22,dz=-o.h*14/22
    c.moveTo(minX+dx,minZ+dz)
    c.lineTo(maxX+dx,minZ+dz)
    c.lineTo(maxX,minZ)
    c.lineTo(maxX,maxZ)
    c.lineTo(minX,maxZ)
    c.lineTo(minX+dx,maxZ+dz)
    c.closePath()
  }
  c.fill()
  for(const o of boxes) {
    if (o.kind==='slope') continue
    for (const pad of [.55,.35,.20,.1]) {
      c.fillStyle='#09172f3a'
      c.fillRect(o.x-o.hw-pad,o.z-o.hd-pad,2*(o.hw+pad),2*(o.hd+pad))
    }
  }
  const tex=texture(c)
  return floorPlane(bounds,group,new T.MeshBasicMaterial({
    map:tex,transparent:true,opacity,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,
    toneMapped:false
  }),.006)
}
