import { projectTriangle } from './planar-triangle.js';
import { buildArrangement, pointInTriangle } from './polygon.js';
import { evaluateCell } from './thickness.js';
import { splitHalfPlane, clean } from './polygon.js';function domainBounds(tris, box, axis, eps) {
  if(!tris.length) return { min:[box.min[0]-1,box.min[1]-1], max:[box.max[0]+1,box.max[1]+1] };
  const flat=tris.flatMap(tri=>tri.points);
  const min=[Math.min(...flat.map(p=>p[0])),Math.min(...flat.map(p=>p[1]))];
  const max=[Math.max(...flat.map(p=>p[0])),Math.max(...flat.map(p=>p[1]))];
  const pad=Math.max(Math.max(max[0]-min[0],max[1]-min[1])*.02,eps);
  return { min:[min[0]-pad,min[1]-pad], max:[max[0]+pad,max[1]+pad] };
}
function classifyPiece(polygon, affine, minimum, eps) {
  if(!affine) return [{ polygon, status:'none' }];
  const values=polygon.map(p=>Math.max(0,affine.a*p[0]+affine.b*p[1]+affine.c));
  const low=Math.min(...values), high=Math.max(...values);
  if(low+eps>=minimum) return [{ polygon, status:'ok' }];
  if(high<minimum-eps) return [{ polygon, status:high<=eps?'none':'thin' }];
  // Equal to the lower limit counts as acceptable, so the split line is exactly T = minimum.
  const part=splitHalfPlane(polygon,affine.a,affine.b,affine.c-minimum,eps);
  const regions=[];
  if(part.inside) regions.push({ polygon:part.inside, status:'ok' });
  if(part.outside) {
    const outsideValues=part.outside.map(p=>Math.max(0,affine.a*p[0]+affine.b*p[1]+affine.c));
    regions.push({ polygon:part.outside, status:Math.max(...outsideValues)<=eps?'none':'thin' });
  }
  return regions;
}
export function projectedTriangles(model, axis, eps) {
  const tris=[];
  model.triangles.forEach((triangle,index)=>{
    const tri=projectTriangle(triangle,axis,model.componentOf[index],eps);
    if(!tri.degenerate) tris.push(tri);
  });
  return tris;
}
export function materialRegions(model, plane, minimum, cache) {
  const eps=plane.epsilon;
  let entry=cache.get(model);
  if(!entry || entry.axis!==plane.axis) {
    const tris=projectedTriangles(model,plane.axis,eps);
    const cells=buildArrangement(tris,domainBounds(tris,model.box,plane.axis,eps),eps);
    entry={ axis:plane.axis, tris, cells };
    cache.set(model,entry);
  }
  const pieces=entry.cells.flatMap(cell=>evaluateCell(cell,plane,eps));
  const regions=pieces.flatMap(piece=>classifyPiece(piece.polygon,piece.affine,minimum,eps))
    .filter(region=>clean(region.polygon,eps));
  return { regions, tris:entry.tris, bounds:domainBounds(entry.tris,model.box,plane.axis,eps) };
}
// Ray for a clicked measuring point: solid segments per component plus the air gaps between them.
export function probeRay(q, tris, plane, eps) {
  const hits=new Map();
  for(const tri of tris) {
    if(!pointInTriangle(q,tri,eps)) continue;
    const list=hits.get(tri.component);
    const depth=tri.depth.a*q[0]+tri.depth.b*q[1]+tri.depth.c;
    if(list) list.push(depth); else hits.set(tri.component,[depth]);
  }
  const segments=[];
  for(const [component,list] of hits) {
    list.sort((a,b)=>a-b);
    const distinct=[];
    for(const depth of list) if(!distinct.length || Math.abs(depth-distinct[distinct.length-1])>eps) distinct.push(depth);
    for(let i=0;i+1<distinct.length;i+=2) {
      let lo=distinct[i], hi=distinct[i+1];
      if(!plane.invert) { if(hi<=plane.value+eps) continue; lo=Math.max(lo,plane.value); }
      else { if(lo>=plane.value-eps) continue; hi=Math.min(hi,plane.value); }
      if(hi-lo>eps) segments.push({ component, lo, hi });
    }
  }
  segments.sort((a,b)=>a.lo-b.lo);
  const gaps=[];
  if(segments.length) {
    gaps.push({ lo:plane.value, hi:segments[0].lo, leading:true });
    for(let i=0;i+1<segments.length;i++) gaps.push({ lo:segments[i].hi, hi:segments[i+1].lo });
  }
  return { segments, gaps, total:segments.reduce((sum,s)=>sum+(s.hi-s.lo),0) };
}
