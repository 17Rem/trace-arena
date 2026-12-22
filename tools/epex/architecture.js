import {stencil} from './geometry.js'

// All cover stays within a few centimetres of its collision envelope. Distant
// cranes, turbines, domes and other silhouettes are outside the playable bounds.
export function architecture(kit,o,index) {
  const {mesh:m,light:l,signs:s,p,map}=kit
  const {x,z,w,d,h,kind,tone=0}=o
  const color=p.tones[tone]
  const band=(y,h,c,offset=.04,b=m)=>b.box(x,y,z,w+offset,h,d+offset,c)
  const corners=(width,c,b=m,top=h,bottom=0)=>{
    for(const i of [-1,1]) for(const j of [-1,1])
      b.box(x+i*(w/2-width*.32),(top+bottom)*.5,z+j*(d/2-width*.32),width,top-bottom,width,c)
  }
  if(kind==='wall') {
    const length=Math.max(w,d),n=Math.round(length/5)
    band(h/2,h,p.shell,0)
    band(.25,.5,p.ink)
    band(h-.23,.4,p.ink)
    band(h-.29,.065,p.lit,.09,l)
    for(let i=0;i<n;i++) {
      const t=(i+.5)*length/n-length/2
      const xx=x+(w>d?t:0),zz=z+(w>d?0:t)
      m.box(xx,h/2,zz,w>d?.33:w+.18,h+.06,d>w?.33:d+.18,p.ink)
      if(map.id==='court') {
        m.box(xx,h-.32,zz,w>d?.7:w+.27,.56,d>w?.7:d+.27,p.metal)
      } else {
        l.box(xx,h-.84,zz,w>d?.11:w+.2,.6,d>w?.11:d+.2,i%3?p.lit:p.hot)
      }
    }
    if(w>d) {
      for(const k of [-1,0,1]) {
        const a=z>0?-1:1, center=x+k*w*.28
        m.box(center,h*.51,z+a*.62,3.32,h*.66,.07,p.ink)
        stencil(s,k===0?(a===1?8:9):(k<0?10:11),center,h*.5,z+a*.67,2,h*.62,a)
      }
    }
    return
  }
  if(map.id==='court') {
    const pillar=kind==='pillar', low=kind==='altar'
    band(h/2,h,color,0)
    band(.18,.36,p.ink,.065)
    band(.4,.1,p.metal,.1)
    band(h-.16,.3,p.metal,.12)
    band(h-.37,.16,p.ink,.065)
    band(h-.37,.042,p.lit,.082,l)
    if (!low) {
      for(let y=.87;y<h-.5;y+=.81) band(y,.037,'#804a35',.012)
      corners(.3,p.metal)
      for(const a of [-1,1]) {
        const face=z+a*d/2
        const panel=pillar?w*.53:Math.min(2,w*.4)
        m.box(x,h*.49,face,panel,h*.65,.065,'#1e5352')
        for(const side of [-1,1]) {
          m.box(x+panel*.45*side,h*.49,face+a*.031,.054,h*.65,.038,'#f2b765')
          for (let k=0;k<3;k++) m.box(x+panel*.33*side,h*.31+k*.23,face+a*.045,.116,.14,.04,p.metal)
        }
        const u=panel*.26, cy=h*.59
        const diamond=[[x-u,cy],[x,cy+u*1.5],[x+u,cy],[x,cy-u*1.5]]
        for(let k=0;k<4;k++) {
          const v=diamond[k],j=diamond[(k+1)%4]
          l.beam([...v,face+a*.055],[...j,face+a*.055],.032,p.hot)
        }
        l.post(x,cy-.13,face+a*.053,.045,.045,.26,p.lit)
      }
    } else {
      corners(.22,'#976348')
      m.box(x,h+.01,z,w-.35,.025,d-.35,'#347272')
      for (const a of [-1,1]) for(let i=-w/2+.5;i<w/2;i+=.63) {
        m.box(x+i,h*.51,z+a*d/2,.28,.16,.04,'#744331')
      }
    }
    return
  }
  if(kind==='cargo') {
    const upper=h>4.8, sections=upper?2:1
    for(let k=0;k<sections;k++) {
      const hi=h/sections,y=(k+.5)*hi,c=k?p.tones[3]:color
      m.box(x,y,z,w,hi,d,c,.58)
      for(const a of [-1,1]) {
        for(let i=-w/2+.38;i<w/2-.22;i+=.38)
          m.box(x+i,y,z+a*d/2,.115,hi-.32,.115,c,.62)
        for(let i=-d/2+.38;i<d/2-.22;i+=.38)
          m.box(x+a*w/2,y,z+i,.115,hi-.32,.115,c,.62)
        const xo=x+a*(w/2-1.14),zo=z+a*(d/2+.072)
        m.box(xo,y+.05,zo,1.62,1.42,.038,p.ink)
        stencil(s,(index+k)%8,xo,y+.05,zo+a*.029,1.39,1.39,a)
        for (const i of [-1,1]) m.box(x+a*(w/2+.058),y,z+i*d*.27,.055,hi-.24,.07,p.metal)
      }
      band(k*hi+.09,.18,p.ink,.14)
      band((k+1)*hi-.09,.18,p.ink,.14)
      band((k+1)*hi-.06,.038,k?p.lit:p.hot,.15,l)
    }
    corners(.23,p.ink)
    return
  }
  if(kind==='case') {
    m.box(x,h/2-.01,z,w,h-.02,d,p.shell,.5)
    band(.11,.21,p.ink,.07)
    band(h-.085,.17,p.metal,.09)
    band(h-.24,.115,p.stripe,.055)
    corners(.2,p.ink)
    for(const a of [-1,1]) {
      m.box(x+a*w*.25,h/2,z,.14,h+.036,d+.08,p.ink)
      m.box(x,h*.52,z+a*d/2,w*.33,.30,.05,p.ink)
      l.box(x,h*.53,z+a*(d/2+.031),w*.16,.037,.02,p.lit)
    }
    return
  }
  if(kind==='deck') {
    m.box(x,h/2,z,w,h,d,p.shell,.48)
    for(const a of [-1,1]) {
      for(let i=-4.5;i<5;i++) m.box(x+a*w/2,h/2,z+i,.056,h,.08,p.ink)
      m.box(x+a*w/2,h-.31,z,.11,.52,d,p.ink)
      l.box(x+a*w/2,h-.24,z,.131,.092,d,p.lit)
      m.box(x+a*(w/2-.23),h+.012,z,.27,.02,d,p.stripe)
    }
    return
  }
  // Insulated observatory and turbine housings share a chassis. The station
  // uses horizontal vents, while the summit's relays use vertical fins.
  const hub=kind==='hub', relay=kind==='relay'
  m.box(x,h/2-.022,z,w,h-.044,d,relay?p.ink:color,.56)
  band(.29,.58,p.ink,.08)
  band(.65,.15,p.metal,.07)
  band(h-.32,.64,p.metal,.12)
  band(h-.69,.12,p.ink,.08)
  band(h-.73,.048,p.lit,.098,l)
  corners(.26,p.metal)
  for (const a of [-1,1]) {
    const zo=z+a*(d/2+.01)
    if (relay) {
      for(let i=-w/2+.48;i<w/2-.3;i+=.42) {
        m.box(x+i,h/2,zo,.21,h-.9,.095,p.shell)
        l.box(x+i,h*.54,zo+a*.062,.056,h-.9,.03,p.lit)
      }
    } else {
      m.box(x-w*.18*a,h*.48,zo,w*.47,h*.46,.05,p.ink)
      if (hub) {
        for(let k=0;k<6;k++) m.box(x+a*w*(k*.076-.37),h*.48,zo+a*.047,w*.035,h*.43,.06,p.shell)
      } else {
        for(let k=0;k<5;k++) m.box(x-w*.18*a,h*(.31+k*.08),zo+a*.053,w*.4,.09,.075,p.shell)
      }
      stencil(s,index%8,x+a*w*.242,h*.5,zo+a*.016,w*.3,h*.48,a)
    }
    const xo=x+a*w/2
    m.box(xo,h*.5,z,.06,h*.47,d*.81,p.ink)
    for(let k=0;k<4;k++) {
      m.box(xo+a*.038,h*.5,z+(k-1.5)*d*.19,.054,h*.404,d*.165,relay?color:'#315467')
      l.box(xo+a*.069,h*.672,z+(k-1.5)*d*.19,.018,.045,d*.14,k===3?p.hot:p.lit)
    }
  }
}
