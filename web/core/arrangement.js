import { pointKey, splitSegments, distance, polygonArea, pointInLoops, angleOf, dot, subtract, pointInPolygon } from './geometry.js';
// 由各零件的截面环构建平面排列，区分：
//  - 单零件面（face.owners 长度 1）
//  - 重叠面（face.owners 长度 >= 2）
//  - 接合界面边（两侧各只有一个不同零件）
//  - 重叠区边界、外轮廓、开口残链
export function buildArrangement(sectionData) {
  const {parts,tol}=sectionData;
  const eps=Math.max(tol,1e-12);
  const raw=[];
  parts.forEach((part,pi)=>{
    for(const loop of part.loops) pushLoop(raw,loop,pi,false,eps);
    for(const chain of part.openChains) pushLoop(raw,chain,pi,true,eps);
  });
  if(!raw.length) return {faces:[],edges:[],interfaces:[],parts,tol,chains:[]};
  const atomicRaw=splitSegments(raw.map(item=>[item.a,item.b]),eps);
  // 全局节点表：量化键 -> 唯一节点（坐标取首次出现值），消除交点数值抖动。
  const nodeTable=new Map();
  const nodeOfPoint=point=>{
    const key=pointKey(point,eps);
    if(!nodeTable.has(key)) nodeTable.set(key,{key,point:[...point]});
    return nodeTable.get(key);
  };
  // 先用两两交点（T 接、交叉、共线重叠端点）播种全部节点。
  for(const [a,b] of atomicRaw) { nodeOfPoint(a); nodeOfPoint(b); }
  // 把每条原始边按其覆盖到的节点切分为原子边，并按无向键去重，
  // 彻底处理不同零件把同一段边分成不同数量线段、共线重叠等情形。
  const edgeMap=new Map();
  for(const item of raw) {
    const start=nodeOfPoint(item.a), end=nodeOfPoint(item.b);
    const direction=subtract(item.b,item.a);
    const length2=dot(direction,direction);
    if(length2<=eps*eps) continue;
    const parameter=node=>{
      const delta=subtract(node.point,item.a);
      return (delta[0]*direction[0]+delta[1]*direction[1])/length2;
    };
    const inside=[...nodeTable.values()].filter(node=>{
      const t=parameter(node);
      if(t<-eps||t>1+eps) return false;
      const proj=[item.a[0]+direction[0]*t,item.a[1]+direction[1]*t];
      return distance(proj,node.point)<=eps*2;
    }).sort((p,q)=>parameter(p)-parameter(q));
    let previous=null;
    for(const node of inside) {
      if(previous&&previous.key!==node.key) {
        const pair=previous.key<node.key?`${previous.key}/${node.key}`:`${node.key}/${previous.key}`;
        if(!edgeMap.has(pair)) edgeMap.set(pair,{a:previous.point,b:node.point,sources:new Set(),open:false,kind:null,left:null,right:null});
      }
      previous=node;
    }
  }
  const edges=[...edgeMap.values()];
  for(const edge of edges) {
    const mid=[(edge.a[0]+edge.b[0])/2,(edge.a[1]+edge.b[1])/2];
    for(const item of raw) {
      if(covers(item.a,item.b,mid,eps)) { edge.sources.add(item.source); if(item.open) edge.open=true; }
    }
  }
  const nodes=new Map();
  const nodeOf=point=>{
    const key=pointKey(point,eps);
    if(!nodes.has(key)) nodes.set(key,{key,point,out:[]});
    return nodes.get(key);
  };
  const halfEdges=[];
  const halfOfEdge=new Map();
  for(const edge of edges) {
    const u=nodeOf(edge.a), v=nodeOf(edge.b);
    const h1={from:u,to:v,edge,twin:null,face:null}, h2={from:v,to:u,edge,twin:null};
    h1.twin=h2; h2.twin=h1;
    u.out.push(h1); v.out.push(h2); halfEdges.push(h1,h2); halfOfEdge.set(edge,h1);
  }
  for(const node of nodes.values()) {
    node.out.sort((h1,h2)=>angleOf([h1.to.point[0]-node.point[0],h1.to.point[1]-node.point[1]])
      -angleOf([h2.to.point[0]-node.point[0],h2.to.point[1]-node.point[1]]));
    node.out.forEach((half,index)=>{ half.indexOfOut=index; });
  }
  const faces=[];
  for(const start of halfEdges) {
    if(start.face) continue;
    const face={id:faces.length,loop:null,owners:[],overlap:false};
    const loop=[];
    let half=start, guard=0;
    do {
      half.face=face;
      loop.push(half.from.point);
      const reverse=half.twin;
      const list=half.to.out;
      half=list[(reverse.indexOfOut-1+list.length)%list.length];
    } while(half!==start && ++guard<halfEdges.length+1);
    face.loop=loop; faces.push(face);
  }
  for(const face of faces) {
    face.area=Math.abs(polygonArea(face.loop));
    if(face.area<=eps*eps) { face.sliver=true; continue; }
    const sample=faceSample(face.loop,eps);
    face.sample=sample;
    face.owners=parts.map((_,pi)=>pi).filter(pi=>pointInLoops(sample,parts[pi].loops,eps));
    face.overlap=face.owners.length>=2;
  }
  for(const edge of edges) {
    const h=halfOfEdge.get(edge);
    edge.left=h.face; edge.right=h.twin.face;
    // 直接在几何两侧偏移采样判定归属，避免依赖面遍历的左右朝向约定。
    const ownersAt=sideOwners(edge,parts,eps);
    edge.sideA=ownersAt[0]; edge.sideB=ownersAt[1];
    classify(edge);
  }
  const interfaces=collectInterfaces(edges,parts,eps);
  const chains=edges.filter(edge=>edge.open).map(edge=>({a:edge.a,b:edge.b,sources:[...edge.sources]}));
  return {faces:faces.filter(face=>face.owners.length&&!face.sliver),edges,interfaces,parts,tol,chains,allFaces:faces};
}
// 在面内取一个稳健的代表点：先用面积重心；若落在边界上则沿各边法线向内偏移重试。
function faceSample(loop,eps) {
  const centroid=[0,0];
  let twiceArea=0;
  for(let index=0;index<loop.length;index++) {
    const p=loop[index], q=loop[(index+1)%loop.length];
    const crossValue=p[0]*q[1]-q[0]*p[1];
    twiceArea+=crossValue;
    centroid[0]+=(p[0]+q[0])*crossValue;
    centroid[1]+=(p[1]+q[1])*crossValue;
  }
  if(Math.abs(twiceArea)>eps*eps) {
    centroid[0]/=3*twiceArea; centroid[1]/=3*twiceArea;
    if(pointInPolygon(centroid,loop,eps)&&!onBoundary(centroid,loop,eps)) return centroid;
  }
  for(let index=0;index<loop.length;index++) {
    const p=loop[index], q=loop[(index+1)%loop.length];
    const mid=[(p[0]+q[0])/2,(p[1]+q[1])/2];
    const dir=subtract(q,p), normal=[-dir[1],dir[0]];
    const norm=Math.hypot(...normal)||1;
    const step=Math.max(eps*8,distance(p,q)*1e-3);
    for(const sign of [1,-1]) {
      const candidate=[mid[0]+normal[0]*step/norm*sign,mid[1]+normal[1]*step/norm*sign];
      if(pointInPolygon(candidate,loop,eps)&&!onBoundary(candidate,loop,eps)) return candidate;
    }
  }
  return centroid;
}
function onBoundary(point,loop,eps) {
  for(let index=0;index<loop.length;index++) {
    const a=loop[index], b=loop[(index+1)%loop.length];
    const r=subtract(b,a), t=dot(subtract(point,a),r)/(dot(r,r)||1);
    const proj=[a[0]+r[0]*t,a[1]+r[1]*t];
    if(t>=-eps&&t<=1+eps&&distance(proj,point)<=eps) return true;
  }
  return false;
}
function pushLoop(target,loop,source,open,eps) {
  for(let index=0;index<loop.length;index++) {
    const a=loop[index], b=loop[(index+1)%loop.length];
    if(distance(a,b)>4*eps) target.push({a:[...a],b:[...b],source,open});
  }
}
function covers(a,b,point,eps) {
  const vx=b[0]-a[0], vy=b[1]-a[1];
  const length2=vx*vx+vy*vy;
  if(length2<=eps*eps) return false;
  const t=((point[0]-a[0])*vx+(point[1]-a[1])*vy)/length2;
  if(t<-eps||t>1+eps) return false;
  const projx=a[0]+t*vx, projy=a[1]+t*vy;
  return Math.hypot(point[0]-projx,point[1]-projy)<=eps;
}
// 在边的几何两侧各取一个偏移点，返回两侧各自占据的零件索引集合。
function sideOwners(edge,parts,eps) {
  const direction=subtract(edge.b,edge.a);
  const norm=Math.hypot(...direction)||1;
  const normal=[-direction[1]/norm,direction[0]/norm];
  const mid=[(edge.a[0]+edge.b[0])/2,(edge.a[1]+edge.b[1])/2];
  const offset=Math.max(eps*16,norm*1e-4);
  const probe=sign=>[mid[0]+normal[0]*offset*sign,mid[1]+normal[1]*offset*sign];
  const ownerSet=point=>parts.map((_,pi)=>pi).filter(pi=>pointInLoops(point,parts[pi].loops,eps));
  return [ownerSet(probe(1)),ownerSet(probe(-1))];
}
function classify(edge) {
  if(edge.open) { edge.kind='open'; return; }
  const L=edge.sideA, R=edge.sideB;
  if(L.length===1&&R.length===1&&L[0]!==R[0]) { edge.kind='interface'; return; }
  if(L.length>=2||R.length>=2) { edge.kind='overlap'; return; }
  if(L.length===0&&R.length===0) { edge.kind='empty'; return; }
  if(L.length===1&&R.length===1&&L[0]===R[0]) { edge.kind='seam'; return; }
  // 一侧有料、另一侧为空：零件外轮廓。
  edge.kind='outline';
}
// 把接合界面边按零件对聚成链并统计长度，供方向求解与复核说明使用。
function collectInterfaces(edges,parts,eps) {
  const map=new Map();
  for(const edge of edges) {
    if(edge.kind!=='interface') continue;
    const pair=[edge.sideA[0],edge.sideB[0]].sort((a,b)=>a-b);
    const key=pair.join('/');
    if(!map.has(key)) map.set(key,{parts:pair,length:0,segments:[]});
    const item=map.get(key);
    item.length+=distance(edge.a,edge.b);
    item.segments.push([edge.a,edge.b]);
  }
  return [...map.values()].map(item=>({
    a:parts[item.parts[0]].name, b:parts[item.parts[1]].name,
    partIndices:item.parts, length:item.length, segments:item.segments,
  })).filter(item=>item.length>eps);
}
