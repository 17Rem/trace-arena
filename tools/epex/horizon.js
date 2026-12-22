import * as T from 'three'
import {Batch,random,stencil} from './geometry.js'

function harbourCrane(kit,x,z,s) {
  const {mesh:m,light:l,p}=kit
  const paint='#ed753b',black=p.ink
  const box=(a,b,c,w,h,d,t)=>m.box(x+a*s,b,z+c,w,h,d,t)
  const beam=(a,b,r,t)=>m.beam([x+a[0]*s,a[1],z+(a[2]||0)],[x+b[0]*s,b[1],z+(b[2]||0)],r,t)
  for(const k of [-1,1]) {
    for(const j of [-1,1]) {
      beam([j*5,0,k*3],[j*1.6,15,k],.66,paint)
      box(j*5,1,k*3,2.1,2,2,black)
    }
    beam([-4.3,4,k*2.3],[4.3,4,k*2.3],.5,black)
    beam([-1,15,k],[1,23,k],.26,paint)
    beam([1,23,k],[17,16,k],.075,black)
    beam([1,23,k],[-8,16,k],.075,black)
    beam([-9,15,k],[19,15,k],.24,paint)
    beam([-9,16.5,k],[19,16.5,k],.23,paint)
    for(let j=-9;j<19;j+=2) {
      beam([j,15,k],[j+1,16.5,k],.085,paint)
      beam([j+1,16.5,k],[j+2,15,k],.085,paint)
    }
    beam([13,15,k],[13,9,k],.052,black)
    l.box(x+19*s,16.5,z+k,.23,.22,.2,p.hot)
  }
  box(-6.5,15.3,0,4.1,3.5,3.8,black)
  box(.6,14,0,5.2,3.4,4,p.shell)
  box(2,14.3,0,3.5,1.56,4.2,black)
  l.box(x+2*s,14.7,z,3.53,.5,4.3,p.lit)
  box(13,8.8,0,3.6,.46,2.6,paint)
  box(13,7.7,0,4.7,1.92,2.6,p.tones[2])
  l.box(x+s,23,z,.4,.28,2.6,'#ff493b')
}

function skyline(kit,r) {
  const {mesh:m,light:l,p}=kit
  for(let i=0;i<46;i++) {
    const a=i*2*Math.PI/46,d=52+r()*45,x=Math.cos(a)*d,z=Math.sin(a)*d
    const h=r()*24+6,w=5+r()*8,b=4+r()*8
    m.box(x,h/2,z,w,h,b,i%2?p.ink:p.shell,.45)
    m.box(x,h+.7,z,w*.7,1.4,b*.76,p.ink)
    for (let y=4;y<h-.9;y+=2.3) {
      if(r()<.33) continue
      const col=r()<.18?p.hot:i%3?'#74e9ff':'#f4b3d2'
      for (let j=0;j<3;j++) {
        if(r()<.27) continue
        l.box(x+(j-1)*w*.29,y,z-Math.sign(z)*b/2,w*.22,.23,.12,col)
        l.box(x-Math.sign(x)*w/2,y,z+(j-1)*b*.29,.12,.23,b*.22,col)
      }
    }
    if(r()<.42) {
      m.post(x,h+1,z,.23,.04,5,p.ink,5)
      l.box(x,h+6,z,.28,.26,.28,'#ff655a')
    }
  }
  for (const s of [-1,1]) {
    harbourCrane(kit,-12*s,34*s,s)
    harbourCrane(kit,44*s,-17*s,-s)
    for(let i=0;i<7;i++) {
      const z=-23+i*7
      m.box(33*s,2.2,z,4,4.4,5,p.tones[i%3])
      if(i%3===0) {
        m.post(30*s,0,z,.18,.12,11,p.ink,6)
        m.box(30*s,11,z,1,1.65,4,p.ink)
        for(let k=0;k<4;k++) l.box(29.45*s,11,z+k-1.5,.16,1.08,.7,'#fff7cb')
      }
    }
  }
}

function ridges(kit,r,snow) {
  const {mesh:m}=kit
  const edge=Math.hypot(kit.map.bounds.maxX,kit.map.bounds.maxZ)
  for(let i=0;i<38;i++) {
    const a=i*2*Math.PI/38,range=62+42*r()
    const h=11+r()*31,radius=13+r()*16,dx=r()*12-6,dz=r()*12-6
    const dist=Math.max(range,edge+radius*1.19+1.5),x=Math.cos(a)*dist,z=Math.sin(a)*dist
    const top=[x+dx,h,z+dz]
    const base=[],line=[]
    for(let j=0;j<9;j++) {
      const ph=Math.PI*2*j/9,rad=radius*(.72+r()*.47),f=.46+.29*r()
      const b=[x+Math.sin(ph)*rad,-3,z+Math.cos(ph)*rad]
      base.push(b)
      line.push([b[0]*(1-f)+top[0]*f,h*f,b[2]*(1-f)+top[2]*f])
    }
    for(let j=0;j<9;j++) {
      const k=(j+1)%9
      const rock=snow?(i%2?'#7594a4':'#527a9c'):(i%2?'#446c67':'#527f79')
      m.face(base[j],base[k],line[k],line[j],rock,.55)
      m.tri(line[j],line[k],top,snow?'#e3f7fc':'#7e9c82')
    }
  }
}

function observatory(kit,r) {
  const {mesh:m,light:l,p,signs}=kit
  ridges(kit,r,true)
  for(const s of [-1,1]) {
    const x=14*s,z=56*s
    m.post(x,0,z,10,9.2,12,p.ink,16)
    m.post(x,9,z,9.7,9.7,4,p.shell,16)
    l.post(x,11,z,9.77,9.77,.23,p.lit,16)
    const dome=new T.Mesh(new T.IcosahedronGeometry(8,3),new T.MeshStandardMaterial({color:0xe2f0f7,flatShading:true}))
    dome.position.set(x,13.7,z)
    kit.group.add(dome)
    m.box(x,6.6,z-s*9.8,8,5.7,1.1,p.tones[2])
    stencil(signs,s>0?9:8,x,6.4,z-s*10.39,5,5,-s)
    for(let j=0;j<2;j++) {
      const X=(38+j*3)*s,Z=s*(-18+j*42)
      m.post(X,0,Z,3.7,2,10.4,p.ink)
      m.post(X,7,Z,2.6,2.5,1.3,p.hot)
      // Inclined parabolic receiving dish and the suspended feed horn.
      const axis=new T.Vector3(-s*.75,.75,j?-.4:.4).normalize()
      const u=new T.Vector3(0,1,0).cross(axis).normalize(),v=axis.clone().cross(u)
      const point=(i,rad,elev)=>new T.Vector3(X,10.4,Z)
        .addScaledVector(u,rad*Math.cos(i*Math.PI/10)).addScaledVector(v,rad*Math.sin(i*Math.PI/10))
        .addScaledVector(axis,elev).toArray()
      for(let k=0;k<20;k++) {
        m.tri(point(k,3,.56),point(k+1,3,.56),point(0,0,0),p.metal)
        m.face(point(k,6,2.4),point(k+1,6,2.4),point(k+1,3,.56),point(k,3,.56),'#ccddec')
        m.beam(point(k,6,2.4),point(k+1,6,2.4),.13,p.ink)
        if(k%5===0) m.beam(point(k,6,2.4),point(0,0,6.5),.091,p.ink)
      }
      m.beam(point(0,0,5.9),point(0,0,7),.52,p.hot)
    }
  }
}

function temple(kit,r) {
  const {mesh:m,light:l,p}=kit
  for(let j=0;j<38;j++) {
    const a=j*Math.PI/19,range=51+r()*33
    const h=7+r()*22,rad=7+r()*12
    const d=Math.max(range,48+rad*1.3),x=Math.cos(a)*d,z=Math.sin(a)*d
    m.post(x,-2,z,rad*1.3,rad*.72,h,'#ac5c47',7)
    m.post(x,h-2,z,rad*.76,rad*.68,1.2,'#e09a66',7)
    m.post(x,h-.8,z,rad*.6,rad*.52,2,'#be6949',7)
  }
  for(const s of [-1,1]) {
    const z=42*s
    for(const j of [-1,1]) {
      const x=j*10
      m.post(x,0,z,4.35,3.52,14,'#a45235',4)
      m.post(x,13.2,z,4.12,4.7,1.2,p.metal,4)
      m.post(x,14.4,z,2.53,1.46,7,p.ink,4)
      m.post(x,21.4,z,1.53,0,2.7,'#e6ac4d',4)
      l.post(x,19.9,z,1.8,1.73,.24,p.lit,4)
      for (const y of [4,5,8.5,12]) m.box(x,y,z,5.5,.36,5.5,p.metal)
    }
    m.box(0,12,z,22,3.7,4,p.shell)
    m.box(0,14,z,27,1.05,5.3,p.metal)
    m.box(0,11.5,z,19,1.4,4.38,'#175558')
    l.box(0,11.5,z,18,.18,4.42,p.lit)
    const coin=new T.Mesh(new T.TorusGeometry(3.4,.47,6,32),
      new T.MeshStandardMaterial({color:0xffbc54,roughness:.34,metalness:.21}))
    coin.position.set(0,17.6,z)
    kit.group.add(coin)
    for(let j=-3;j<=3;j++) {
      const x=s*40,Z=j*8
      m.post(x,0,Z,2.6,1.91,9,p.shell,8)
      m.post(x,8.6,Z,2.13,2.88,1.3,p.metal,8)
    }
    m.box(s*40,10,0,5.5,1.9,55,p.shell)
    m.box(s*40,11,0,6,.4,55,p.metal)
  }
  // Palm canopies, each with two folded surfaces per frond.
  for(let j=0;j<23;j++) {
    const a=j*2*Math.PI/23,dx=Math.cos(a),dz=Math.sin(a)
    const d=(35+r()*2)/Math.max(Math.abs(dx),Math.abs(dz))
    const x=d*dx,z=d*dz,h=5+r()*6
    m.post(x,0,z,.41,.18,h,'#57332a',7)
    for(let k=0;k<12;k++) {
      const ph=k*Math.PI/6,len=2+r()*2.6,X=Math.cos(ph),Z=Math.sin(ph)
      const root=[x,h,z],tip=[x+len*X,h+r()*2-1.9,z+len*Z]
      const mid=[x+len*.48*X,h+.76,z+len*.48*Z]
      for(const side of [-1,1]) {
        const edge=[mid[0]+Z*side*.54,mid[1]-.34,mid[2]-X*side*.54]
        const col=k%2?'#226852':'#507b40'
        m.tri(root,edge,mid,col);m.tri(mid,edge,tip,col)
      }
    }
  }
}

function turbines(kit,r) {
  const {mesh:m,light:l,p}=kit
  ridges(kit,r,false)
  for (const [x,z,h] of [[-19,51,22],[12,57,26],[-54,6,23],[20,-52,24],[-11,-58,20],[52,-8,26]]) {
    m.post(x,0,z,2.2,.73,h,p.metal,10)
    m.post(x,h*.56,z,1.43,1.4,1.08,p.shell,10)
    m.box(x,h,z,2.5,2.1,4.7,p.metal)
    l.box(x,h+1.11,z,.54,.35,.52,'#ff7541')
    const wheel = new Batch()
    for (let i=0;i<3;i++) {
      const a=i*2*Math.PI/3,dx=Math.cos(a),dy=Math.sin(a)
      const v=(len,w)=>[dx*len+dy*w,dy*len-dx*w,0]
      wheel.face(v(.55,-.33),v(.55,.48),v(4,1.2),v(4,-.28),p.metal)
      wheel.face(v(4,-.28),v(4,1.2),v(10.8,.27),v(10.8,-.31),p.metal)
      wheel.face(v(10.8,-.31),v(10.8,.27),v(12,.16),v(12,-.26),p.hot)
    }
    const fan=wheel.mesh(kit.group,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}))
    const a=Math.abs(x)>45?Math.PI*.5:.18,dir=Math.abs(x)>45?-Math.sign(x):-Math.sign(z)
    fan.position.set(x+Math.sin(a)*dir*3,h,z+Math.cos(a)*dir*3)
    fan.rotation.y=a
    fan.rotation.z=r()*Math.PI
    kit.fans.push(fan)
    const cap=fan.position.clone().add(new T.Vector3(Math.sin(a)*dir*.64,0,Math.cos(a)*dir*.64))
    m.beam([x,h,z],cap.toArray(),1.08,p.ink,12)
    const hub=new T.Mesh(new T.SphereGeometry(.99,12,8),new T.MeshLambertMaterial({color:p.metal}))
    hub.position.copy(cap)
    kit.group.add(hub)
  }
  for(const s of [-1,1]) {
    for(let i=-4;i<=4;i++) {
      const x=s*(39+r()*4),z=i*8,h=4+r()*4
      m.post(x,0,z,1.51,1.2,h,'#435856',7)
      m.post(x,h-2,z,3.5,0,7,'#315c45',7)
      m.post(x,h,z,2.7,0,6.2,'#468455',7)
    }
    for(let j=-2;j<=2;j++) {
      const x=j*12, z=35*s
      m.box(x,2.55,z,11,5.1,4,p.ink)
      m.box(x,4.8,z,11.6,.45,4.6,p.metal)
      l.box(x,4.35,z,10,.13,4.2,p.lit)
    }
  }
}

export function horizon(kit) {
  const r=random(28373)
  const base={quay:'#1e4361',court:'#c67b4d',polar:'#c2dcec',ridge:'#4f7667'}
  kit.mesh.box(0,-.66,0,352,1,352,base[kit.map.id])
  if(kit.map.id==='quay') skyline(kit,r)
  if(kit.map.id==='court') temple(kit,r)
  if(kit.map.id==='polar') observatory(kit,r)
  if(kit.map.id==='ridge') turbines(kit,r)
}
