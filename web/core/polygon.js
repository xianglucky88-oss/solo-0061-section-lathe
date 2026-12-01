function area(poly) {
  let sum=0;
  for(let i=0;i<poly.length;i++) {
    const a=poly[i], b=poly[(i+1)%poly.length];
    sum+=a[0]*b[1]-b[0]*a[1];
  }
  return sum/2;
}
export function clean(poly, eps) {
  const out=[];
  for(const p of poly) {
    const last=out[out.length-1];
    if(!last || Math.hypot(p[0]-last[0],p[1]-last[1])>eps) out.push(p);
  }
  while(out.length>1 && Math.hypot(out[0][0]-out[out.length-1][0],out[0][1]-out[out.length-1][1])<=eps) out.pop();
  return out.length>=3?out:null;
}
export function centroid(poly) {
  let x=0,y=0,weight=0;
  for(let i=0;i<poly.length;i++) {
    const a=poly[i], b=poly[(i+1)%poly.length];
    const cross=a[0]*b[1]-b[0]*a[1];
    x+=(a[0]+b[0])*cross; y+=(a[1]+b[1])*cross; weight+=cross;
  }
  if(Math.abs(weight)<1e-12) {
    x=poly.reduce((s,p)=>s+p[0],0); y=poly.reduce((s,p)=>s+p[1],0);
    return [x/poly.length,y/poly.length];
  }
  return [x/(3*weight),y/(3*weight)];
}
// Split a convex polygon by line a*x+b*y+c=0. Side >= -eps goes into `inside`, the rest into `outside`.
export function splitHalfPlane(poly, a, b, c, eps) {
  const inside=[], outside=[];
  const n=poly.length;
  const value=p=>a*p[0]+b*p[1]+c;
  const inter=(p,q,vp,vq)=>{
    const t=vp/(vp-vq);
    return [p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t];
  };
  for(let i=0;i<n;i++) {
    const p=poly[i], q=poly[(i+1)%n], vp=value(p), vq=value(q);
    const pin=vp>=-eps, qin=vq>=-eps;
    if(pin) inside.push(p);
    else outside.push(p);
    if(pin!==qin) {
      const hit=inter(p,q,vp,vq);
      inside.push(hit); outside.push(hit);
    }
  }
  return { inside:clean(inside,eps), outside:clean(outside,eps) };
}
// Bounding-box quick rejection before exact containment tests.
function bboxContains(bbox, q, pad) {
  return q[0]>=bbox.min[0]-pad && q[0]<=bbox.max[0]+pad && q[1]>=bbox.min[1]-pad && q[1]<=bbox.max[1]+pad;
}
export function pointInTriangle(q, tri, eps, strict=false) {
  if(!bboxContains(tri.bbox,q,eps)) return false;
  const [a,b,c]=tri.points;
  const cross=(p,r,s)=>(r[0]-p[0])*(s[1]-p[1])-(r[1]-p[1])*(s[0]-p[0]);
  const d1=cross(q,a,b), d2=cross(q,b,c), d3=cross(q,c,a);
  if(strict) return d1>eps&&d2>eps&&d3>eps;
  const hasNeg=d1<-eps||d2<-eps||d3<-eps, hasPos=d1>eps||d2>eps||d3>eps;
  return !(hasNeg&&hasPos);
}
function edgeLine(tri, edge) {
  const p=tri.points[edge], q=tri.points[(edge+1)%3];
  // Projected triangles are ordered CCW, so the interior is on the LEFT of each directed edge;
  // negate the right-side cross product so inside points evaluate to a*x+b*y+c >= 0.
  const rx=q[1]-p[1], ry=p[0]-q[0];
  return { a:-rx, b:-ry, c:rx*p[0]+ry*p[1] };
}
function polygonBbox(polygon) {
  const min=[Infinity,Infinity], max=[-Infinity,-Infinity];
  for(const p of polygon) p.forEach((v,i)=>{ min[i]=Math.min(min[i],v); max[i]=Math.max(max[i],v); });
  return { min,max };
}
function withBbox(polygon, covers) { return { polygon, covers, bbox:polygonBbox(polygon) }; }
function disjoint(cellBbox, triBbox, eps) {
  return cellBbox.max[0]<triBbox.min[0]-eps || cellBbox.min[0]>triBbox.max[0]+eps ||
         cellBbox.max[1]<triBbox.min[1]-eps || cellBbox.min[1]>triBbox.max[1]+eps;
}
// Clip a convex cell against one projected triangle using three half-plane intersections.
// Bounding-box and strict-containment fast paths avoid the full Sutherland-Hodgman sweep.
function clipCellByTriangle(cell, tri, eps) {
  if(cell.bbox && disjoint(cell.bbox,tri.bbox,eps)) return { inside:null, outside:[cell] };
  // Cell fully inside the triangle: every vertex is strictly on the inner side of all edges.
  if(cell.polygon.every(q=>pointInTriangle(q,tri,eps,true))) {
    return { inside:{ polygon:cell.polygon, bbox:cell.bbox, covers:[...cell.covers,tri] }, outside:[] };
  }
  const outside=[];
  let remaining=cell.polygon;
  for(let edge=0;edge<3&&remaining;edge++) {
    const { a,b,c }=edgeLine(tri,edge);
    const part=splitHalfPlane(remaining,a,b,c,eps);
    if(part.outside) outside.push(withBbox(part.outside,cell.covers));
    remaining=part.inside;
  }
  const inside=remaining?withBbox(remaining,[...cell.covers,tri]):null;
  // No inside fragment: the triangle does not overlap this cell; keep the cell unchanged once.
  if(!inside) return { inside:null, outside:[cell] };
  return { inside, outside };
}
// Cap on arrangement cells: beyond this the planar subdivision has degenerated (typically tens
// of thousands of near-coincident projected edges); callers surface a clear error instead of hanging.
export const MAX_CELLS=120000;
// Incremental planar arrangement built from projected faces with real 2D area. Constant-depth
// cap faces introduce no edge (their gradient is zero) but still cover cells like any triangle;
// faces whose projection degenerates to a segment are excluded because rays never meet them.
export function buildArrangement(tris, bounds, eps) {
  const usable=tris.filter(tri=>!tri.degenerate);
  let cells=[withBbox(
    [[bounds.min[0],bounds.min[1]],[bounds.max[0],bounds.min[1]],[bounds.max[0],bounds.max[1]],[bounds.min[0],bounds.max[1]]],
    [])];
  for(const tri of usable) {
    const next=[];
    for(const cell of cells) {
      const { inside, outside }=clipCellByTriangle(cell,tri,eps);
      next.push(...outside);
      if(inside) next.push(inside);
    }
    cells=next;
    if(cells.length>MAX_CELLS) throw new Error('投影排列过于密集，请减少三角面数量或改用更简单的工件。');
  }
  return cells;
}
