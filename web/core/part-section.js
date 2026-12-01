import { trianglePlane } from './triangle-plane.js';
import { projectPoint } from './project-plane.js';
import { pointKey, polygonArea, distance, angleOf } from './geometry.js';
// 对每个零件求切面交线并组装为闭合环。
// 同一对象名的多块互不相连实料会产生多个外环；环内可含孔环。
// 返回 {parts:[{name,loops,openChains}], warnings:[...]}。
export function partSections(model,plane) {
  const tol=model.box.size*1e-7;
  const warnings=[];
  const parts=model.parts.map(part=>{
    const segments=[], raw=[];
    let coplanar=0;
    for(const triangle of part.triangles) {
      const distances=triangle.map(point=>point[plane.axis]-plane.value);
      if(distances.every(d=>Math.abs(d)<=plane.epsilon)) { coplanar++; continue; }
      const hit=trianglePlane(triangle,plane);
      if(hit) {
        const segment=hit.map(point=>projectPoint(point,plane.axis));
        segments.push(segment); raw.push(segment);
      }
    }
    if(coplanar) warnings.push(`零件「${part.name}」有 ${coplanar} 个三角面整片贴在切面上，本版不展开共面轮廓。`);
    const {loops,openChains}=assemble(segments,tol);
    return {name:part.name,loops,openChains,segmentCount:raw.length};
  }).filter(part=>part.loops.length||part.openChains.length);
  return {parts,warnings,tol};
}

function assemble(segments,eps) {
  const nodes=new Map();
  const addNode=point=>{
    const key=pointKey(point,eps);
    if(!nodes.has(key)) nodes.set(key,{key,point:[...point],edges:[]});
    return nodes.get(key);
  };
  const edges=[];
  for(const [pa,pb] of segments) {
    if(distance(pa,pb)<=4*eps) continue;
    const a=addNode(pa), b=addNode(pb);
    const edge={a,b,used:false};
    a.edges.push(edge); b.edges.push(edge); edges.push(edge);
  }
  const loops=[], openChains=[];
  for(const startEdge of edges) {
    if(startEdge.used) continue;
    const chain=[];
    let edge=startEdge, enter=startEdge.a;
    let guard=0, closed=false;
    do {
      edge.used=true;
      const exit=edge.a===enter?edge.b:edge.a;
      chain.push(enter.point);
      const incoming=[exit.point[0]-enter.point[0],exit.point[1]-enter.point[1]];
      const options=exit.edges.filter(e=>!e.used);
      enter=exit;
      if(!options.length) {
        if(exit===startEdge.a||exit===startEdge.b) closed=true;
        edge=null; break;
      }
      edge=straightest(options,exit,incoming);
      if(edge===startEdge) { closed=true; break; }
    } while(++guard<edges.length+1);
    if(closed) {
      const loop=simplify(chain,eps);
      if(loop.length>=3 && Math.abs(polygonArea(loop))>eps*eps) loops.push(loop);
    } else {
      const chain2=simplify(chain,eps);
      if(chain2.length>=2) openChains.push(chain2);
    }
  }
  return {loops,openChains};
}
// 节点上有多条边时取与来向夹角最小（最接近直行）的一条。
function straightest(options,node,incoming) {
  const inAngle=angleOf(incoming);
  let best=options[0], bestScore=Infinity;
  for(const edge of options) {
    const other=edge.a===node?edge.b:edge.a;
    const out=[other.point[0]-node.point[0],other.point[1]-node.point[1]];
    let turn=Math.abs(angleOf(out)-inAngle);
    if(turn>Math.PI) turn=2*Math.PI-turn;
    if(turn<bestScore) { bestScore=turn; best=edge; }
  }
  return best;
}
// 合并相邻共线点，去掉重复首点。
function simplify(points,eps) {
  const out=[];
  for(const point of points) {
    const last=out[out.length-1];
    if(last && distance(last,point)<=4*eps) continue;
    out.push([...point]);
  }
  for(let pass=0;pass<2;pass++) {
    for(let index=0;index<out.length;) {
      const prev=out[(index-1+out.length)%out.length], next=out[(index+1)%out.length], point=out[index];
      const v1=[point[0]-prev[0],point[1]-prev[1]], v2=[next[0]-point[0],next[1]-point[1]];
      const collinear=Math.abs(v1[0]*v2[1]-v1[1]*v2[0])<=eps*(Math.hypot(...v1)+Math.hypot(...v2)+eps);
      if(collinear && out.length>3) out.splice(index,1); else index++;
    }
  }
  return out;
}
