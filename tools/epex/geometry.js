import * as T from 'three'

// Static meshes are built in world coordinates and grouped by material, so
// adding ribs, edges, towers and trim doesn't mean a draw call for each one.
export class Batch {
  points = []
  colors = []
  uvs = []
  tint = new T.Color()
  vertex(p,shade=1) {
    this.points.push(...p)
    this.colors.push(this.tint.r*shade,this.tint.g*shade,this.tint.b*shade)
  }
  tri(a,b,c,color,shade=1) {
    this.tint.set(color)
    this.vertex(a,shade)
    this.vertex(b,shade)
    this.vertex(c)
  }
  face(a,b,c,d,color,foot=1,uv=null) {
    this.tint.set(color)
    this.vertex(a,foot); this.vertex(b,foot); this.vertex(d)
    this.vertex(d); this.vertex(b,foot); this.vertex(c)
    if (uv) {
      const [u,v,s,t] = uv
      this.uvs.push(u,v,s,v,u,t, u,t,s,v,s,t)
    }
  }
  box(x,y,z,w,h,d,color,foot=1) {
    const a=x-w/2,b=x+w/2,l=y-h/2,t=y+h/2,n=z-d/2,s=z+d/2
    const sw=[a,l,s],se=[b,l,s],ne=[b,l,n],nw=[a,l,n]
    const SW=[a,t,s],SE=[b,t,s],NE=[b,t,n],NW=[a,t,n]
    this.face(sw,se,SE,SW,color,foot)
    this.face(se,ne,NE,SE,color,foot)
    this.face(ne,nw,NW,NE,color,foot)
    this.face(nw,sw,SW,NW,color,foot)
    this.face(SW,SE,NE,NW,color)
    this.face(nw,ne,se,sw,color)
  }
  post(x,y,z,base,top,h,color,n=12,foot=.65) {
    const ring=(i,r,alt) => [x+r*Math.sin(2*Math.PI*i/n),alt,z+r*Math.cos(2*Math.PI*i/n)]
    for(let i=0;i<n;i++) {
      const a=ring(i,base,y), b=ring(i+1,base,y), c=ring(i+1,top,y+h), d=ring(i,top,y+h)
      this.face(a,b,c,d,color,foot)
      if (top>0) this.tri([x,y+h,z],d,c,color)
    }
  }
  beam(a,b,r,color,n=5) {
    const u = new T.Vector3(...b).sub(new T.Vector3(...a)).normalize()
    const v = new T.Vector3(...(Math.abs(u.y)>.94?[0,0,1]:[0,1,0])).cross(u).normalize()
    const w = new T.Vector3().crossVectors(u,v)
    const ring=(p,i) => {
      const theta=2*Math.PI*i/n, c=Math.cos(theta)*r,s=Math.sin(theta)*r
      return [p[0]+v.x*c+w.x*s,p[1]+v.y*c+w.y*s,p[2]+v.z*c+w.z*s]
    }
    for(let i=0;i<n;i++) this.face(ring(a,i),ring(a,i+1),ring(b,i+1),ring(b,i),color)
  }
  mesh(group,material) {
    if (!this.points.length) { material.dispose(); return null }
    const geo = new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(this.points,3))
    geo.setAttribute('color',new T.Float32BufferAttribute(this.colors,3))
    if(this.uvs.length) geo.setAttribute('uv',new T.Float32BufferAttribute(this.uvs,2))
    geo.computeVertexNormals()
    const mesh=new T.Mesh(geo,material)
    group.add(mesh)
    this.points=[];this.uvs=[];this.colors=[]
    return mesh
  }
}

export function canvas(w,h) {
  const c = document.createElement('canvas')
  c.width=w;c.height=h
  return c.getContext('2d')
}
export function texture(context) {
  const tex = new T.CanvasTexture(context.canvas)
  tex.colorSpace=T.SRGBColorSpace
  tex.anisotropy=4
  return tex
}
export function random(seed) {
  let state = seed
  return () => ((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296)
}

export function atlas(map,palette) {
  const c = canvas(1024,1024)
  const labels = ['01','02','03','04','05','06','07','08','N','S','A','B',map.code,'TRACE','///','+']
  for (let i=0;i<labels.length;i++) {
    c.save()
    c.translate((i%4)*256,Math.floor(i/4)*256)
    c.fillStyle = '#ffffff'
    c.textAlign='center'
    c.font='900 italic 162px Arial'
    c.fillText(labels[i],127,172,222)
    c.fillStyle = palette.stripe
    c.fillRect(22,190,211,7)
    for(let j=0;j<8;j++) c.fillRect(22+j*7,205,4,10)
    c.fillStyle = '#ffffff'
    c.textAlign='right'
    c.font='bold 16px Arial'
    c.fillText(map.code,234,219)
    c.restore()
  }
  return texture(c)
}
export function stencil(batch,id,x,y,z,width,height,side=1,tint='#fff') {
  const u=(id%4)*.25+.001,v=.75-Math.floor(id/4)*.25+.001
  const a=x-side*width/2,b=x+side*width/2,t=y+height/2,l=y-height/2
  batch.face([a,l,z],[b,l,z],[b,t,z],[a,t,z],tint,1,[u,v,u+.248,v+.248])
}
