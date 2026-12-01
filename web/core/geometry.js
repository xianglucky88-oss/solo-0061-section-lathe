// 二维平面几何基础：交点、线段切分、多边形包含与内点。
export function dot(a,b) { return a[0]*b[0]+a[1]*b[1]; }
export function cross(a,b) { return a[0]*b[1]-a[1]*b[0]; }
export function subtract(a,b) { return [a[0]-b[0],a[1]-b[1]]; }
export function add(a,b) { return [a[0]+b[0],a[1]+b[1]]; }
export function scale(a,k) { return [a[0]*k,a[1]*k]; }
export function distance(a,b) { return Math.hypot(a[0]-b[0],a[1]-b[1]); }
export function angleOf(vector) { return Math.atan2(vector[1],vector[0]); }

export function pointKey(point,eps) {
  return `${Math.round(point[0]/eps)},${Math.round(point[1]/eps)}`;
}
// 把同一量化键下的点收敛为平均位置，返回 {map,keyOf}。
export function snapPoints(points,eps) {
  const groups=new Map();
  for(const point of points) {
    const key=pointKey(point,eps);
    if(!groups.has(key)) groups.set(key,[]);
    groups.get(key).push(point);
  }
  const map=new Map();
  for(const [key,list] of groups) {
    map.set(key,[list.reduce((s,p)=>s+p[0],0)/list.length,list.reduce((s,p)=>s+p[1],0)/list.length]);
  }
  return {map,keyOf:point=>pointKey(point,eps)};
}

function onSegment(p,a,b,eps) {
  return Math.abs(cross(subtract(b,a),subtract(p,a)))<=eps
    && p[0]>=Math.min(a[0],b[0])-eps && p[0]<=Math.max(a[0],b[0])+eps
    && p[1]>=Math.min(a[1],b[1])-eps && p[1]<=Math.max(a[1],b[1])+eps;
}
// 两线段的交点（含端点接触、T 接、共线重叠），无交返回 null。共线返回重叠区间端点。
export function segmentIntersection(a,b,c,d,eps) {
  const r=subtract(b,a), s=subtract(d,c), denom=cross(r,s);
  if(Math.abs(denom)>eps) {
    const t=cross(subtract(c,a),s)/denom, u=cross(subtract(c,a),r)/denom;
    if(t>=-eps && t<=1+eps && u>=-eps && u<=1+eps) {
      // 不做 clamp：端点接触时保留真实交点，由量化键统一收敛。
      return [add(a,scale(r,t))];
    }
    return null;
  }
  const base=cross(subtract(c,a),r);
  if(Math.abs(base)>eps) return null;
  const rr=dot(r,r), ss=dot(s,s);
  if(rr<=eps*eps || ss<=eps*eps) return null;
  const t0=dot(subtract(c,a),r)/rr, t1=dot(subtract(d,a),r)/rr;
  const lo=Math.max(0,Math.min(t0,t1)), hi=Math.min(1,Math.max(t0,t1));
  if(hi<lo-eps) return null;
  const points=[add(a,scale(r,lo))];
  if(hi-lo>eps) points.push(add(a,scale(r,hi)));
  return points;
}
// 用全部两两交点切分线段，输出去重后的无交叉原子边（端点已量化）。
// 共线重叠、T 接、端点接触都会在每条线上登记切分点；几何重合边只保留一条。
export function splitSegments(segments,eps) {
  const cuts=segments.map(segment=>segment.map(point=>[...point]));
  const directions=segments.map(([a,b])=>subtract(b,a));
  for(let i=0;i<segments.length;i++) {
    const [a,b]=segments[i];
    for(let j=i+1;j<segments.length;j++) {
      const [c,d]=segments[j];
      if(Math.max(a[0],b[0])<Math.min(c[0],d[0])-eps || Math.min(a[0],b[0])>Math.max(c[0],d[0])+eps
        || Math.max(a[1],b[1])<Math.min(c[1],d[1])-eps || Math.min(a[1],b[1])>Math.max(c[1],d[1])+eps) continue;
      const hits=segmentIntersection(a,b,c,d,eps);
      if(!hits) continue;
      for(const point of hits) {
        cuts[i].push([...point]);
        cuts[j].push([...point]);
      }
    }
  }
  const unique=new Map();
  const snapped=new Map();
  const canonical=point=>{
    const key=pointKey(point,eps);
    if(!snapped.has(key)) snapped.set(key,[...point]);
    return snapped.get(key);
  };
  cuts.forEach((points,i)=>{
    // 沿该原始线段自身方向排序，保证共线切分点顺序稳定。
    const direction=directions[i];
    const anchor=segments[i][0];
    const parameter=point=>(point[0]-anchor[0])*direction[0]+(point[1]-anchor[1])*direction[1];
    // 切分点先量化收敛，避免同一交点因数值抖动产生两个键。
    const canonPoints=points.map(canonical);
    canonPoints.sort((p,q)=>parameter(p)-parameter(q));
    const kept=[];
    for(const point of canonPoints) {
      if(!kept.length || distance(point,kept[kept.length-1])>4*eps) kept.push(point);
    }
    for(let index=1;index<kept.length;index++) {
      const ka=pointKey(kept[index-1],eps), kb=pointKey(kept[index],eps);
      if(ka===kb) continue;
      const pair=ka<kb?`${ka}/${kb}`:`${kb}/${ka}`;
      if(!unique.has(pair)) unique.set(pair,[kept[index-1],kept[index]]);
    }
  });
  return [...unique.values()];
}

export function polygonArea(loop) {
  let area=0;
  for(let index=0;index<loop.length;index++) {
    const next=loop[(index+1)%loop.length];
    area+=loop[index][0]*next[1]-next[0]*loop[index][1];
  }
  return area/2;
}
// 绕数法点在多边形内；落在边界上按内部处理。对嵌套/孔洞都稳健。
export function pointInPolygon(point,loop,eps) {
  if(onSegmentAny(point,loop,eps)) return true;
  let winding=0;
  for(let index=0;index<loop.length;index++) {
    const a=loop[index], b=loop[(index+1)%loop.length];
    if(a[1]<=point[1]) {
      if(b[1]>point[1] && cross(subtract(b,a),subtract(point,a))>0) winding++;
    } else if(b[1]<=point[1] && cross(subtract(b,a),subtract(point,a))<0) winding--;
  }
  return winding!==0;
}
function onSegmentAny(point,loop,eps) {
  for(let index=0;index<loop.length;index++) {
    if(onSegment(point,loop[index],loop[(index+1)%loop.length],eps)) return true;
  }
  return false;
}
// 一个零件的多块截面（多个环，含孔）：任一环包含即为该零件实料。
export function pointInLoops(point,loops,eps) {
  return loops.some(loop=>pointInPolygon(point,loop,eps));
}
// 求环内一个有代表性的点：沿最长边中点向两侧微挪，取落在内部的一侧。
export function interiorPoint(loop,eps) {
  let best=0, bestLength=-1;
  for(let index=0;index<loop.length;index++) {
    const length=distance(loop[index],loop[(index+1)%loop.length]);
    if(length>bestLength) { bestLength=length; best=index; }
  }
  const a=loop[best], b=loop[(best+1)%loop.length];
  const mid=scale(add(a,b),0.5), direction=subtract(b,a);
  const normal=[-direction[1],direction[0]];
  const norm=Math.hypot(...normal) || 1;
  const step=scale(normal,Math.max(eps*4,bestLength*1e-4)/norm);
  const candidates=[add(mid,step),add(mid,scale(step,-1))];
  for(const point of candidates) if(pointInPolygon(point,loop,eps)) return point;
  for(let index=0;index<loop.length;index++) {
    const p=loop[index], q=loop[(index+1)%loop.length];
    const m=scale(add(p,q),0.5), dir=subtract(q,p), n2=[-dir[1],dir[0]];
    const nm=Math.hypot(...n2) || 1, st=scale(n2,Math.max(eps*4,distance(p,q)*1e-4)/nm);
    for(const point of [add(m,st),add(m,scale(st,-1))]) if(pointInPolygon(point,loop,eps)) return point;
  }
  return mid;
}
export function loopBounds(loop) {
  const min=[Infinity,Infinity], max=[-Infinity,-Infinity];
  for(const [x,y] of loop) {
    min[0]=Math.min(min[0],x); min[1]=Math.min(min[1],y);
    max[0]=Math.max(max[0],x); max[1]=Math.max(max[1],y);
  }
  return {min,max,span:[max[0]-min[0],max[1]-min[1]]};
}
