import {rampHeight} from './fields.mjs'

const cell=1.25, clearance=.61, inf=Infinity
const adjacent=[[1,0],[0,1],[-1,0],[0,-1],[1,1],[1,-1],[-1,-1],[-1,1]]
export const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)

// The graph is shared by every bot on a map. Heights come from the same
// ramps and decks as the player collider. A diagonal needs both side cells,
// preventing paths that clip between two touching obstacles.
export class Navigation {
  constructor(world) {
    const b=this.bounds=world.bounds
    this.left=Math.ceil((b.minX+clearance)/cell)*cell
    this.top=Math.ceil((b.minZ+clearance)/cell)*cell
    this.columns=Math.floor((b.maxX-clearance-this.left)/cell)+1
    this.rows=Math.floor((b.maxZ-clearance-this.top)/cell)+1
    this.walls=world.obstacles.filter(o=>!['slope','deck','wall'].includes(o.kind))
    this.ramps=world.ramps||[]
    this.decks=world.obstacles.filter(o=>o.kind==='deck')
    this.nodes=new Array(this.rows*this.columns)
    this.cover=[]
    this.pads=world.botSpawns.map(([x,z])=>({x,z}))
    for(let j=0;j<this.rows;j++) for(let i=0;i<this.columns;i++) {
      const x=this.left+i*cell,z=this.top+j*cell,k=j*this.columns+i
      if(!this.clear(x,z,clearance))continue
      this.nodes[k]={x,z,y:this.height(x,z),i,j,k,edges:[]}
    }
    for(const a of this.nodes) if(a) {
      for(const [dx,dz] of adjacent) {
        const v=this.node(a.i+dx,a.j+dz)
        if(!v || Math.abs(a.y-v.y)>.48) continue
        if(dx && dz && (!this.node(a.i+dx,a.j)||!this.node(a.i,a.j+dz))) continue
        if (!this.validStep(a.x,a.z,v.x,v.z)) continue
        // A diagonal can cut into the tall side of a ramp even when the
        // two grid samples differ by less than one climbable step.
        if(dx && dz && (a.y || v.y) && !this.direct(a,v))continue
        a.edges.push(v)
      }
      if (a.edges.length>2 && a.edges.length<8 && a.i && a.j && a.i<this.columns-1 && a.j<this.rows-1) this.cover.push(a)
    }
    this.cost=new Float64Array(this.nodes.length)
    this.came=new Int32Array(this.nodes.length)
    this.closed=new Uint8Array(this.nodes.length)
  }
  clear(x,z,padding=.49) {
    const b=this.bounds
    if(x<b.minX+padding || x>b.maxX-padding || z<b.minZ+padding || z>b.maxZ-padding)return false
    for(const o of this.walls) if(Math.abs(x-o.x)<o.hw+padding && Math.abs(z-o.z)<o.hd+padding) return false
    return true
  }
  height(x,z) {
    for(const d of this.decks) if(Math.abs(x-d.x)<=d.hw && Math.abs(z-d.z)<=d.hd) return d.h
    for(const r of this.ramps) {
      const y=rampHeight(r,x,z)
      if(y>0) return y
    }
    return 0
  }
  validStep(x,z,xx,zz,y=this.height(x,z)) {
    return this.clear(xx,zz,.45) && this.height(xx,zz)<=y+.46
  }
  node(i,j) {
    if(i<0||i>=this.columns||j<0||j>=this.rows)return null
    return this.nodes[j*this.columns+i]
  }
  near(pos) {
    const i=Math.round((pos.x-this.left)/cell),j=Math.round((pos.z-this.top)/cell)
    const n=this.node(i,j)
    if(n?.edges.length && Math.abs(n.y-this.height(pos.x,pos.z))<.48)return n
    let closest=null,rank=inf
    for(let ring=1;ring<=10;ring++) {
      for(let u=-ring;u<=ring;u++) for(let v=-ring;v<=ring;v++) {
        if(Math.abs(u)<ring && Math.abs(v)<ring)continue
        const a=this.node(i+u,j+v)
        if(!a?.edges.length)continue
        const d=distance(pos,a)+2*Math.abs(a.y-this.height(pos.x,pos.z))
        if(d<rank) {rank=d;closest=a}
      }
      if(closest && rank<ring*cell)break
    }
    return closest
  }
  direct(a,b) {
    const n=Math.max(1,Math.ceil(distance(a,b)/.38))
    let y=this.height(a.x,a.z)
    for(let k=1;k<=n;k++) {
      const t=k/n,x=a.x+(b.x-a.x)*t,z=a.z+(b.z-a.z)*t
      const h=this.height(x,z)
      if(!this.clear(x,z,.505) || Math.abs(y-h)>.46) return false
      y=h
    }
    return true
  }
  // A* with a binary min heap. Reuse work buffers between infrequent replans.
  path(from,to) {
    if(this.direct(from,to))return [{x:to.x,z:to.z}]
    const start=this.near(from),end=this.near(to)
    if(!start || !end)return []
    const {cost,closed,came,nodes}=this
    cost.fill(inf);closed.fill(0);came.fill(-1)
    const heap=[]
    const push=(a,f)=>{
      let k=heap.length
      while(k>0) {
        const p=(k-1)>>1
        if(heap[p].f<=f)break
        heap[k]=heap[p];k=p
      }
      heap[k]={a,f}
    }
    const pop=()=>{
      const result=heap[0].a,last=heap.pop()
      if(heap.length) {
        let k=0
        while(k*2+1<heap.length) {
          let j=k*2+1
          if(j+1<heap.length && heap[j+1].f<heap[j].f)j++
          if(heap[j].f>=last.f)break
          heap[k]=heap[j];k=j
        }
        heap[k]=last
      }
      return result
    }
    cost[start.k]=0
    push(start,0)
    while(heap.length) {
      const a=pop()
      if(closed[a.k])continue
      if(a===end) {
        const raw=[]
        for(let k=a.k;k!==-1;k=came[k])raw.push(nodes[k])
        const path=[]
        let origin=from
        // Pull the string taut. Do not steer directly through a corner merely
        // because it is close to the next waypoint.
        for(let k=raw.length-1;k>=0;) {
          let jump=Math.max(0,k-15)
          while(jump<k && !this.direct(origin,raw[jump]))jump++
          path.push(raw[jump]);origin=raw[jump];k=jump-1
        }
        return path
      }
      closed[a.k]=1
      for (const v of a.edges) {
        if(closed[v.k])continue
        const weight=a.i===v.i || a.j===v.j?cell:cell*Math.SQRT2
        const next=cost[a.k]+weight+(v.edges.length<6?.16:0)
        if(next>=cost[v.k])continue
        cost[v.k]=next;came[v.k]=a.k
        push(v,next+distance(v,end))
      }
    }
    return []
  }
}

export function mapNavigation(world) {
  return world.navigation ||= new Navigation(world)
}
