import {random,stencil} from './geometry.js'

// Coordinates along the wider face and depth across the narrow face. Keeping
// panels inside the box outline makes peeking line up with the collision hull.
function facade(kit,o){
  const X=o.w>=o.d, length=X?o.w:o.d, depth=X?o.d:o.w
  const point=(u,y,v)=>X?[o.x+u,y,o.z+v]:[o.x-v,y,o.z+u]
  function panel(u,y,v,w,h,d,color,b=kit.mesh){
    b.box(...point(u,y,v),X?w:d,h,X?d:w,color,.83)
  }
  function label(index,u,y,w,h,sign,color='#fff'){
    const uv=[(index%4)*.25+.001,.75-Math.floor(index/4)*.25+.001]
    const at=(i,j)=>point(u+i*sign*w*.5,y+j*h*.5,sign*(depth/2+.084))
    kit.signs.face(at(-1,-1),at(1,-1),at(1,1),at(-1,1),color,1,[...uv,uv[0]+.248,uv[1]+.248])
  }
  return {point,panel,label,length,depth}
}

export function metro(kit,o,i){
  const {p,mesh:m,light:l}=kit
  const {x,z,w,d,h,kind,tone=0}=o
  const {point,panel:q,label,length:L,depth:D}=facade(kit,o)
  const skin=p.tones[tone],accent=tone===1?p.hot:p.lit
  const band=(y,H,col,b=m,trim=.04)=>b.box(x,y,z,w+trim,H,d+trim,col,.78)
  band(h/2,h,p.ink,m,-.025)
  if(kind==='car'){
    // High-speed coach with recessed paired doors, window band and bogies.
    band(1.61,2.42,p.metal,m,-.02)
    band(2.93,.36,skin)
    band(.68,.39,skin)
    band(h-.055,.124,p.shell,m,-.16)
    for(let j=-2;j<=2;j++){
      q(j*L*.165,h+.02,0,L*.134,.04,1.7,p.metal)
      for(let n=-2;n<=2;n++)q(j*L*.165,h+.046,n*.25,L*.11,.02,.13,p.ink)
    }
    for(const sign of [-1,1]){
      const f=(u,y,a,b,c,layer=m,offset=.016)=>q(u,y,sign*(D/2+offset),a,b,.028,c,layer)
      f(0,1.91,L,.98,p.ink)
      f(0,1.31,L,.07,accent,l)
      for(let n=-3;n<=3;n++){
        const u=n*L/7
        if(Math.abs(n)===2){
          f(u,1.54,1.52,2.28,p.shell,m,.034)
          for(const k of [-1,1]){
            f(u+k*.36,1.55,.66,2.1,skin,m,.05)
            f(u+k*.36,1.96,.45,.61,'#132642',m,.071)
            f(u+k*.36,1.98,.40,.43,'#77c1d1',l,.087)
          }
          f(u,2.77,1.35,.082,accent,l)
        }else{
          f(u,1.96,L/8.2,.68,'#182d59',m,.038)
          f(u,2.17,L/8.4,.052,'#b2e8fe',l,.058)
          f(u,1.74,L/8.4,.08,'#357394',l,.058)
        }
      }
      q(sign*(L*.5+.02),1.99,0,.055,.92,D*.93,'#132141')
      for(const t of [-1,1])q(sign*(L*.5+.05),1.1,t*D*.31,.06,.12,.62,accent,l)
      label(12,0,.91,1.74,.53,sign,p.ink)
    }
    return
  }
  if(kind==='signal'){
    band(h*.48,h*.78,skin)
    band(h-.19,.21,p.metal)
    band(h-.45,.065,accent,l)
    band(h-.018,.055,p.shell,m,-.26)
    for(const s of [-1,1]){
      const f=(u,y,a,b,c,batch=m,e=.047)=>q(u,y,s*(D*.5+e),a,b,.035,c,batch)
      f(0,h*.53,L-.47,h*.55,p.ink)
      const u=(L*.5-1)*s
      label(i%8,u,h*.55,1.24,1.32,s,accent)
      for(let n=0;n<5;n++){
        const a=(.27+n*.095)*(L-1.8)
        f(-s*(L*.5-.38-a/2),h*.49+(n-2)*.124,a,.05,n===0?accent:'#58688c',n===0?l:m,.073)
      }
      f(0,.22,L-.22,.072,accent,l)
      for(const t of [-1,1])q(t*(L*.5-.09),h*.48,s*(D*.5-.01),.15,h*.89,.15,p.metal)
    }
    return
  }
  if(kind==='deck'){
    band(h*.4,h*.64,p.shell)
    band(h-.27,.32,p.metal)
    band(h-.5,.075,p.lit,l)
    band(h-.05,.105,skin,m,0)
    for(const s of [-1,1]){
      for(let n=-2;n<=2;n++)m.box(x+s*w*.5,h*.4,z+n*1.32,.14,h*.7,.19,p.ink)
      l.box(x+s*(w*.5-.21),h+.015,z,.11,.025,d,p.hot)
      for(let n=0;n<9;n++)m.box(x+s*(w*.5-.5),h+.015,z+(n-4)*.78,.13,.02,.44,p.stripe)
    }
    return
  }
  if(kind==='wall'){
    band(h*.42,h*.70,p.shell)
    band(h-.13,.22,skin)
    band(h-.4,.068,p.lit,l)
    const n=Math.round(L/6)
    for(let k=0;k<n;k++){
      const u=L*((k+.5)/n-.5)
      q(u,h*.5,0,.38,h,D+.08,p.ink)
      q(u,h*.52,0,.1,h*.6,D+.11,k%3===0?p.hot:p.lit,l)
      for(const dir of [-1,1])q(u+dir*1.5,1.1,0,2.44,1.1,D+.02,p.tones[k%3])
    }
    return
  }
  band(h*.5,h*.66,skin)
  band(h-.092,.15,p.metal)
  band(h*.69,.054,accent,l)
  for(let k=-1;k<=1;k++)q(k*L*.32,h*.43,0,.11,h*.74,D+.12,p.ink)
}

function transit(kit,r){
  const {mesh:m,light:l,p}=kit
  // A continuous banked line wraps the station. Its nearest point stays
  // well outside the boundary, clear of jumps and grapples.
  const at=(i,off=0,y=0)=>{
    const t=i*Math.PI/38
    return [(45+off)*Math.sin(t),9+2.4*Math.sin(2*t)+y,(39+off)*Math.cos(t)]
  }
  for(let i=0;i<76;i++){
    m.face(at(i,-2),at(i+1,-2),at(i+1,2),at(i,2),'#26254c')
    for(const s of [-1,1]){
      m.face(at(i,s*2,-1.15),at(i+1,s*2,-1.15),at(i+1,s*2),at(i,s*2),p.shell)
      l.face(at(i,s*2.03,-.35),at(i+1,s*2.03,-.35),at(i+1,s*2.03,-.18),at(i,s*2.03,-.18),i%8<4?p.lit:p.hot)
    }
    if(i%5===0){
      const [x,y,z]=at(i)
      m.post(x,-1,z,.88,.6,y+1,p.ink,8)
      for(const dir of [-1,1])m.beam([x,y-4,z],at(i+dir*.73,0,-.38),.32,p.shell)
    }
    if(i%38>=6 && i%38<=12){
      const flank=(u,v,h)=>at(i+u,v,h)
      const sheet=(a,b,w,H,col,container=m,v=-1.45)=>container.face(flank(a,v,w),flank(b,v,w),flank(b,v,H),flank(a,v,H),col)
      sheet(0,.97,.28,3.1,p.metal)
      sheet(0,.97,1.2,2.65,p.ink,m,-1.47)
      for(let t=0;t<3;t++)sheet(t*.31+.05,t*.31+.29,1.55,2.46,'#ead3ad',l,-1.5)
      sheet(0,.97,.53,.81,p.hot,l,-1.5)
      sheet(0,.97,3.1,3.32,p.shell)
    }
  }
  // A pair of monumental luminous loops gives a clear compass reference.
  for(const s of [-1,1]){
    const cx=11*s,cz=34*s
    for(let i=0;i<44;i++){
      const loop=(k,rad)=>[cx+rad*Math.sin(k*Math.PI/22),9+rad*Math.cos(k*Math.PI/22),cz]
      m.beam(loop(i,8),loop(i+1,8),.65,p.ink,5)
      l.beam(loop(i,7.47),loop(i+1,7.47),.15,s<0?p.hot:p.lit,4)
      if(i%5!==0)l.beam(loop(i,8.73),loop(i+1,8.73),.09,'#ffdc8d',4)
    }
    m.box(cx,8,cz,10,2.7,.56,p.ink)
    stencil(kit.signs,12,cx,8,cz-s*.31,8.3,2.15,-s,s===1?p.lit:p.hot)
  }
  for(let i=0;i<60;i++){
    const a=i*Math.PI/30, dist=58+r()*41
    const x=Math.sin(a)*dist,z=Math.cos(a)*dist,w=4+r()*9,h=11+r()**2*43
    m.box(x,h*.5,z,w,h,w,['#222240','#443163','#223458'][i%3],.44)
    const col=[p.hot,'#8ea9ff',p.lit,'#ffc582'][i%4]
    if(i%4===0){
      m.box(x,h+2,z,w*.62,4,w*.62,p.ink)
      l.box(x,h+4,z,w*.64,.16,w*.64,col)
    }
    const orientation=Math.abs(z)>Math.abs(x)
    for(let k=0;k<8;k++){
      const height=h-1.55-k*1.18
      if(height<4||r()<.2)continue
      const dx=orientation?0:-Math.sign(x)*(w*.5+.05),dz=orientation?-Math.sign(z)*(w*.5+.05):0
      l.box(x+dx,height,z+dz,orientation?w*.81:.12,i%3?.22:.47,orientation?.12:w*.81,col)
    }
    if(i%3===0)l.box(x-w*.51,h*.62,z+w*.5,.22,h*.72,.22,col)
  }
}

// Limewashed plaster, blue slatted shutters and terracotta coping.
export function coast(kit,o,index){
  const {mesh:m,p}=kit
  const {x,z,w,d,h,kind,tone=0}=o
  const {point,panel:q,length:L,depth:D}=facade(kit,o)
  const base=p.tones[tone],blue=['#2269ab','#1c8298','#365598'][tone]
  const band=(y,H,c,out=.035)=>m.box(x,y,z,w+out,H,d+out,c,.79)
  m.box(x,h*.5,z,w,h,d,base,.69)
  band(.16,.32,'#ccad86')
  if(kind==='villa'){
    band(h-.29,.24,blue)
    band(h-.1,.19,'#fbf1d8',.13)
    const n=Math.max(2,Math.floor(L/2.2))
    for(const sign of [-1,1]){
      const f=(u,y,a,b,c,offset=.015)=>q(u,y,sign*(D*.5+offset),a,b,.028,c)
      for(let j=0;j<n;j++){
        const u=L*((j+.5)/n-.5)
        const door=j===Math.floor(n/2)
        if(door){
          f(u,1.1,1.47,2.2,'#b28c71')
          f(u,1.03,1.22,2.06,blue,.034)
          f(u,1.08,.05,2.02,p.ink,.053)
          for(let k=0;k<2;k++)for(const t of [-1,1])f(u+.30*t,.55+.94*k,.43,.73,'#174872',.054)
          f(u+.104,.84,.065,.17,'#f6b952',.075)
          f(u,2.23,1.68,.13,'#fae3bc',.062)
        }
        const window=(y)=>{
          f(u,y,1.13,1.14,p.ink)
          f(u,y-.63,1.37,.1,'#f8eaca',.068)
          for(let t=-1;t<=1;t+=2){
            f(u+t*.24,y,.41,.94,'#527f91',.035)
            f(u+t*.728,y,.29,1.16,blue,.052)
            for(let k=0;k<4;k++)f(u+t*.728,y-.36+.21*k,.3,.056,'#104576',.076)
          }
        }
        if(!door)window(1.54)
        if(h>=4.55)window(h-1.33)
      }
      // Painted arch motif on the side with no extra collision overhang.
      const half=Math.min(1,D*.29)
      for(let j=0;j<12;j++){
        const at=(v,t)=>point(sign*(L/2+.035),1.39+Math.sin(j*Math.PI/12+t)*v*half,Math.cos(j*Math.PI/12+t)*v*half)
        m.face(at(.84,0),at(1,0),at(1,Math.PI/12),at(.84,Math.PI/12),blue)
        m.tri(at(.84,0),at(.84,Math.PI/12),at(0,0),p.ink)
      }
      for(const k of [-1,1])q(sign*(L/2+.032),.7,k*.92*half,.04,1.4,.16*half,blue)
      q(sign*(L/2+.01),.7,0,.02,1.4,1.64*half,blue)
      for(const t of [-1,1])q(sign*(L/2+.035),.72,t*half*.4,.035,1.25,.69*half,p.ink)
      if(h>4.5)for(const t of [-1,0,1]){
        q(sign*(L/2+.04),h-1.41,t*D*.29,.07,1.18,.66,blue)
        q(sign*(L/2+.09),h-2.04,t*D*.29,.16,.11,.86,'#ecd3b2')
      }
      if((index+sign)%3===0)for(let k=0;k<10;k++){
        const u=-L*.36+k*.14
        f(u,h-.43-.18*Math.sin(k*.72),.21,.4,k%2?'#347c5a':'#527840',.04)
        f(u+.035,h-.59-.22*Math.sin(k*.72),.18,.25,k%2?'#cf3a72':'#b73177',.062)
      }
    }
  }else if(kind==='deck'){
    band(h-.44,.16,'#478daf')
    band(h-.24,.26,'#f7e7c2')
    band(h-.049,.1,p.metal,0)
    for(const t of [-1,1]){
      for(let k=1;k<7;k++)m.box(x+t*w*.5,h*.41,z+(k/7-.5)*d,.09,h*.82,.22,'#c4a481')
      m.box(x+t*(w*.5-.24),h+.009,z,.16,.016,d,'#2f7e9b')
    }
    if(tone===1)for(let k=0;k<24;k++){
      const at=(angle,r)=>[x+r*Math.cos(angle),h+.015,z+r*Math.sin(angle)]
      const a=k*Math.PI/12
      m.tri(at(a,1.74),at(a+Math.PI/24,2.83),at(a+Math.PI/12,1.74),k%2?'#fbebcc':'#35799c')
    }
  }else{
    band(h-.15,.11,blue)
    band(h-.046,.11,'#fbdfba',.09)
    const count=Math.max(2,Math.round(L/2.7))
    for(let k=0;k<count;k++){
      q((k+.5)*L/count-L/2,h*.5,0,.26,h,D+.065,'#decdb1')
      if(kind==='wall' && h>2){
        q(k*L/count-L/2+.14,h*.57,0,1.25,.98,D+.035,blue)
      }
    }
  }
}

function island(kit,r){
  const {mesh:m,light:l,p}=kit
  // Coastline is below the terrace. Low parapets leave a long horizon.
  for(let k=0;k<250;k++){
    const x=(r()<.5?-1:1)*(28+r()*65),z=(r()-.5)*124
    l.box(x,-.12+r()*.02,z,.5+r()*4,.022,.06+r()*.14,k%3?'#59bece':'#b8ece7')
  }
  function mast(x,z,s){
    m.box(x,.42,z,7.6*s,.85*s,1.98*s,'#f9f3d9')
    m.box(x,.84*s,z,7.24*s,.26*s,1.8*s,p.ink)
    m.beam([x,.5,z],[x,11*s,z],.095*s,'#844f3c')
    for(const k of [1,-1]){
      const a=[x+k*.21*s,1.4*s,z],b=[x+k*.21*s,(k>0?10.84:8.4)*s,z]
      const c=[x+k*3.96*s,1.64*s,z+k*.52*s],d=[x+k*2*s,5*s,z+k*.62*s]
      m.tri(a,b,d,k>0?'#fffdf6':'#ffdfa4')
      m.tri(a,d,c,k>0?'#ffedce':'#efaf5c')
    }
    m.tri([x,11*s,z],[x,10.23*s,z],[x-1.7*s,10.55*s,z],'#e45134')
  }
  for(const t of [-1,1]){
    for(let j=0;j<6;j++)mast(t*(41+12*(j%3)),(j-2.4)*14,.64+r()*.76)
    // Crescent of houses terraced above the bay.
    for(let i=-5;i<=5;i++){
      for(let j=0;j<3;j++){
        const x=i*6+(j%2)*2,z=t*(45+j*7+r()*2),h=4+3.55*j+r()*4
        m.box(x,h*.5,z,5.76,h,6,p.tones[(i+j+6)%3],.61)
        m.box(x,h,z,5.91,.32,6.14,(i+j)%3?'#ce734d':'#2675a2')
        for(let v=-1;v<=1;v++)m.box(x+v*1.76,h-1.37,z-t*3.06,.78,1.24,.09,p.ink)
        if((i+j)%3===0){
          m.post(x,h+.2,z,1.8,1.8,.81,p.shell)
          for(let q=0;q<7;q++)m.post(x,h+1+q*.27,z,1.9*Math.sqrt(1-(q/7)**2),1.9*Math.sqrt(1-((q+1)/7)**2),.27,'#2980bd',14)
        }
      }
      const x=i*6+2.91,z=t*(40+r()*1.85),height=3.5+r()*5
      m.post(x,0,z,.16,.14,2,'#635345',7)
      m.post(x,1.4,z,.8,.18,height,'#136460',7)
    }
    const x=t*20.3,z=t*43
    m.post(x,0,z,2.2,1.57,15.4,p.shell,14)
    for(let i=0;i<3;i++)m.post(x,4.5+4.06*i,z,2.14-i*.17,2.09-i*.17,1.72,'#d65a40',14)
    m.post(x,15.4,z,2.4,2.4,.42,p.ink,14)
    l.post(x,15.82,z,1.24,1.24,2.6,'#ffe6a2',12)
    for(let k=0;k<8;k++)m.post(x+1.28*Math.cos(k*Math.PI/4),15.74,z+1.28*Math.sin(k*Math.PI/4),.09,.09,2.87,p.ink,6)
    m.post(x,18.41,z,1.88,.14,1.68,'#21618f',14)
    m.beam([x,20,z],[x,22.4,z],.07,p.ink)
    // A distant broken coastline, leaving the water visible either side.
    for(let j=0;j<10;j++)m.post(t*(78+r()*30),-.65,(j-5)*21,11+r()*14,4+r()*7,4+r()*10,'#638e9e',7)
  }
}

export function newDistrict(kit){
  const night=kit.map.id==='arena'
  kit.mesh.box(0,-.68,0,320,1,320,night?'#212745':'#1484a8')
  if(night)transit(kit,random(887))
  else island(kit,random(240))
}
