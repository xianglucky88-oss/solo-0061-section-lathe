const EPS=1e-12;

const subtract=(a,b)=>[a[0]-b[0],a[1]-b[1]];
const cross=(a,b)=>a[0]*b[1]-a[1]*b[0];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1];
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);

function splitPrepared(prepared,tolerance) {
  const cuts=[...prepared.cuts].sort((first,second)=>first-second);
  const unique=[];
  for(const cut of cuts) {
    if(!unique.length||Math.abs(cut-unique[unique.length-1])>1e-12) unique.push(cut);
  }
  const length=prepared.length;
  const parts=[];
  for(let index=0;index<unique.length-1;index++) {
    const t0=unique[index], t1=unique[index+1];
    if((t1-t0)*length<=tolerance) continue;
    parts.push({
      a:[prepared.a[0]+(prepared.b[0]-prepared.a[0])*t0,prepared.a[1]+(prepared.b[1]-prepared.a[1])*t0],
      b:[prepared.a[0]+(prepared.b[0]-prepared.a[0])*t1,prepared.a[1]+(prepared.b[1]-prepared.a[1])*t1],
      group:prepared.group
    });
  }
  return parts;
}

export function splitIntersections(segments,tolerance) {
  const seen=new Set();
  const prepared=[];
  for(const segment of segments) {
    // Guard against an exactly duplicated cut line from the same panel.
    const first=segment.a.map(value=>Math.round(value/tolerance)).join(','); 
    const second=segment.b.map(value=>Math.round(value/tolerance)).join(',');
    const key=`${segment.group}|${first<second?first+'/'+second:second+'/'+first}`;
    if(seen.has(key)) continue;
    seen.add(key);
    const length=distance(segment.a,segment.b);
    if(length<=tolerance) continue;
    prepared.push({
      ...segment,length,cuts:[0,1],
      minX:Math.min(segment.a[0],segment.b[0]),maxX:Math.max(segment.a[0],segment.b[0]),
      minY:Math.min(segment.a[1],segment.b[1]),maxY:Math.max(segment.a[1],segment.b[1])
    });
  }
  const order=prepared.map((_,index)=>index).sort((first,second)=>prepared[first].minX-prepared[second].minX);
  for(let outer=0;outer<order.length;outer++) {
    const first=prepared[order[outer]];
    for(let inner=outer+1;inner<order.length;inner++) {
      const second=prepared[order[inner]];
      if(second.minX>first.maxX+tolerance) break;
      if(second.maxX<first.minX-tolerance) continue;
      if(second.maxY<first.minY-tolerance||second.minY>first.maxY+tolerance) continue;
      const firstDir=subtract(first.b,first.a), secondDir=subtract(second.b,second.a);
      const denominator=cross(firstDir,secondDir);
      if(Math.abs(denominator)<=EPS*first.length*second.length) continue;
      const gap=subtract(second.a,first.a);
      const t=cross(gap,secondDir)/denominator;
      const u=cross(gap,firstDir)/denominator;
      const tTolerance=tolerance/Math.max(first.length,tolerance);
      const uTolerance=tolerance/Math.max(second.length,tolerance);
      if(t<-tTolerance||t>1+tTolerance||u<-uTolerance||u>1+uTolerance) continue;
      const tClamped=Math.max(0,Math.min(1,t));
      const uClamped=Math.max(0,Math.min(1,u));
      if(tClamped*first.length>tolerance&&(1-tClamped)*first.length>tolerance) first.cuts.push(tClamped);
      if(uClamped*second.length>tolerance&&(1-uClamped)*second.length>tolerance) second.cuts.push(uClamped);
    }
  }
  return prepared.flatMap(segment=>splitPrepared(segment,tolerance));
}

class DisjointSet {
  constructor() { this.parent=new Map(); }
  add(value) { if(!this.parent.has(value)) this.parent.set(value,value); }
  find(value) {
    let root=value;
    while(this.parent.get(root)!==root) root=this.parent.get(root);
    while(this.parent.get(value)!==root) { const next=this.parent.get(value); this.parent.set(value,root); value=next; }
    return root;
  }
  union(first,second) {
    const a=this.find(first), b=this.find(second);
    if(a!==b) this.parent.set(b,a);
  }
}

function clusterPoints(points,tolerance) {
  const set=new DisjointSet();
  const cellSize=tolerance>0?tolerance*2:1e-9;
  const buckets=new Map();
  const entries=[];
  const keyOf=(x,y)=>`${Math.floor(x/cellSize)}:${Math.floor(y/cellSize)}`;
  for(const point of points) {
    const id=entries.length;
    entries.push(point);
    set.add(id);
    const cx=Math.floor(point[0]/cellSize), cy=Math.floor(point[1]/cellSize);
    for(let ix=cx-1;ix<=cx+1;ix++) for(let iy=cy-1;iy<=cy+1;iy++) {
      const bucket=buckets.get(`${ix}:${iy}`);
      if(!bucket) continue;
      for(const other of bucket) {
        if(distance(point,entries[other])<=tolerance) set.union(id,other);
      }
    }
    if(!buckets.has(keyOf(point[0],point[1]))) buckets.set(keyOf(point[0],point[1]),[]);
    buckets.get(keyOf(point[0],point[1])).push(id);
  }
  const groups=new Map();
  for(let id=0;id<entries.length;id++) {
    const root=set.find(id);
    if(!groups.has(root)) groups.set(root,[]);
    groups.get(root).push(entries[id]);
  }
  const vertices=[], lookup=new Map();
  for(const [root,members] of groups) {
    const vertex=members.reduce((sum,point)=>[sum[0]+point[0],sum[1]+point[1]],[0,0]).map(value=>value/members.length);
    const index=vertices.length;
    vertices.push(vertex);
    for(const point of members) lookup.set(point,index);
  }
  return {vertices,lookup};
}

function verticesEqualKey(first,second) { return first<second?`${first}|${second}`:`${second}|${first}`; }

function coordinateOrder(vertices,first,second) {
  const [x1,y1]=vertices[first], [x2,y2]=vertices[second];
  return x1<x2||(x1===x2&&y1<y2);
}

function contractCollinear(vertices,edges) {
  const alive=edges.map((edge,index)=>({...edge,index,alive:true}));
  const adjacency=new Map();
  for(const edge of alive) {
    if(!adjacency.has(edge.a)) adjacency.set(edge.a,new Set());
    if(!adjacency.has(edge.b)) adjacency.set(edge.b,new Set());
    adjacency.get(edge.a).add(edge.index);
    adjacency.get(edge.b).add(edge.index);
  }
  let changed=true;
  while(changed) {
    changed=false;
    for(const [vertex,incident] of adjacency) {
      const live=[...incident].filter(index=>alive[index].alive);
      if(live.length!==2) { incident.clear(); for(const index of live) incident.add(index); continue; }
      const [firstIndex,secondIndex]=live;
      const first=alive[firstIndex], second=alive[secondIndex];
      if(first.group!==second.group) continue;
      const otherFirst=first.a===vertex?first.b:first.a;
      const otherSecond=second.a===vertex?second.b:second.a;
      if(otherFirst===otherSecond) continue;
      const firstDirection=subtract(vertices[otherFirst],vertices[vertex]);
      const secondDirection=subtract(vertices[otherSecond],vertices[vertex]);
      const firstLength=Math.hypot(...firstDirection), secondLength=Math.hypot(...secondDirection);
      if(firstLength<=EPS||secondLength<=EPS) continue;
      const cosine=dot(firstDirection,secondDirection)/(firstLength*secondLength);
      const sine=Math.abs(cross(firstDirection,secondDirection))/(firstLength*secondLength);
      if(sine>1e-9||cosine>-1+1e-12) continue;
      const [low,high]=coordinateOrder(vertices,otherFirst,otherSecond)?[otherFirst,otherSecond]:[otherSecond,otherFirst];
      first.a=low;
      first.b=high;
      first.length=distance(vertices[first.a],vertices[first.b]);
      second.alive=false;
      adjacency.get(otherSecond).delete(secondIndex);
      adjacency.get(vertex).clear();
      adjacency.get(otherFirst).add(firstIndex);
      adjacency.get(otherSecond).add(firstIndex);
      changed=true;
      break;
    }
  }
  return alive.filter(edge=>edge.alive&&edge.length>EPS).map(({index,...edge})=>edge);
}

export function buildWallGraph(segments,tolerance) {
  // Triangulation only subdivides the wall midline. Splitting the cut pieces
  // at their true crossings and then contracting collinear degree-two nodes
  // gives the same graph whatever diagonal the panel triangles used.
  const split=splitIntersections(segments,tolerance);
  if(!split.length) return {vertices:[],edges:[],components:0,duplicatePairs:[]};
  const points=[];
  for(const piece of split) { points.push(piece.a,piece.b); }
  const {vertices,lookup}=clusterPoints(points,tolerance);
  const edges=[], seen=new Map(), duplicatePairs=new Set();
  for(const piece of split) {
    const first=lookup.get(piece.a), second=lookup.get(piece.b);
    if(first===undefined||second===undefined||first===second) continue;
    const a=coordinateOrder(vertices,first,second)?first:second, b=a===first?second:first;
    const pair=verticesEqualKey(a,b);
    const key=`${pair}|${piece.group}`;
    if(seen.has(key)) continue;
    seen.set(key,true);
    const groupKey=seen.get(`${pair}|*`);
    if(groupKey===undefined) seen.set(`${pair}|*`,piece.group);
    else if(groupKey!==piece.group) duplicatePairs.add(pair);
    edges.push({a,b,group:piece.group,length:distance(vertices[a],vertices[b])});
  }
  const contracted=contractCollinear(vertices,edges);
  const parent=new Map();
  const find=value=>{ let root=value; while(parent.get(root)!==root) root=parent.get(root); while(parent.get(value)!==root){const next=parent.get(value);parent.set(value,root);value=next;} return root; };
  for(let index=0;index<vertices.length;index++) parent.set(index,index);
  for(const edge of contracted) {
    if(!parent.has(edge.a)) parent.set(edge.a,edge.a);
    if(!parent.has(edge.b)) parent.set(edge.b,edge.b);
    const a=find(edge.a), b=find(edge.b);
    if(a!==b) parent.set(b,a);
  }
  const used=new Set();
  for(const edge of contracted) { used.add(find(edge.a)); used.add(find(edge.b)); }
  return {vertices,edges:contracted,components:used.size,duplicatePairs:[...duplicatePairs]};
}

/** Remove leaf branches iteratively. A wall that only hangs from the rest of
 *  the section cannot bound a closed cell; keeping it out of the face
 *  traversal lets a real gap stay visible and be reported. */
export function pruneDanglingEdges(graph) {
  const adjacency=new Map();
  const alive=new Set();
  for(const [index,edge] of graph.edges.entries()) {
    alive.add(index);
    if(!adjacency.has(edge.a)) adjacency.set(edge.a,new Set());
    if(!adjacency.has(edge.b)) adjacency.set(edge.b,new Set());
    adjacency.get(edge.a).add(index);
    adjacency.get(edge.b).add(index);
  }
  const queue=[...adjacency].filter(([,set])=>set.size<=1).map(([vertex])=>vertex);
  while(queue.length) {
    const vertex=queue.pop();
    const incident=adjacency.get(vertex);
    if(!incident||incident.size>1) continue;
    for(const index of [...incident]) {
      alive.delete(index);
      const edge=graph.edges[index];
      const other=edge.a===vertex?edge.b:edge.a;
      adjacency.get(vertex).delete(index);
      const otherSet=adjacency.get(other);
      if(otherSet) {
        otherSet.delete(index);
        if(otherSet.size<=1) queue.push(other);
      }
    }
  }
  return alive;
}
