import { centroid, splitHalfPlane, pointInTriangle } from './polygon.js';
import { depthAt } from './planar-triangle.js';
import { probeRay } from './regions.js';
// Pair entry/exit faces per component. Each returned interval carries the faces producing its
// low and high endpoints, so clipped terms know exactly which depth gradient to follow.
function collectIntervals(cell, q, eps) {
  const hits=new Map();
  for(const tri of cell.covers) {
    if(!pointInTriangle(q,tri,eps)) continue;
    const list=hits.get(tri.component);
    const entry={ depth:depthAt(tri,q), tri };
    if(list) list.push(entry); else hits.set(tri.component,[entry]);
  }
  const intervals=[];
  for(const list of hits.values()) {
    list.sort((a,b)=>a.depth-b.depth);
    const distinct=[];
    for(const entry of list) {
      const last=distinct[distinct.length-1];
      if(!last || Math.abs(entry.depth-last.depth)>eps) distinct.push(entry);
    }
    for(let i=0;i+1<distinct.length;i+=2) {
      intervals.push({ lo:distinct[i].depth, hi:distinct[i+1].depth, loTri:distinct[i].tri, hiTri:distinct[i+1].tri });
    }
  }
  return intervals;
}
// Clip solid intervals to the kept side of the cut plane; air and cut-away material never enter.
// Each surviving term keeps an explicit affine contribution (constant offset plus gradient).
function keptTerms(intervals, plane, eps) {
  const terms=[];
  for(const interval of intervals) {
    const { lo, hi, loTri, hiTri }=interval;
    if(!plane.invert) {
      if(hi<=plane.value+eps) continue;              // fully on the cut-away side
      // Full only when the low endpoint is strictly inside the kept side; if it coincides with
      // the cut plane, the kept thickness runs plane -> hi and must follow hi's depth gradient.
      if(lo>plane.value+eps) terms.push({ kind:'full', interval });
      else terms.push({ kind:'clipLow', tri:hiTri, endpoint:hi });
    } else {
      if(lo>=plane.value-eps) continue;
      if(hi<plane.value-eps) terms.push({ kind:'full', interval });
      else terms.push({ kind:'clipHigh', tri:loTri, endpoint:lo });
    }
  }
  return terms;
}
function affineOf(cell, plane, eps) {
  const q=centroid(cell.polygon);
  const terms=keptTerms(collectIntervals(cell,q,eps),plane,eps);
  if(!terms.length) return null;
  let a=0,b=0,c=0;
  for(const term of terms) {
    if(term.kind==='full') { c+=term.interval.hi-term.interval.lo; continue; }
    const tri=term.tri;
    if(term.kind==='clipLow') {
      // T = depth(hiTri) - plane.value
      a+=tri.depth.a; b+=tri.depth.b; c+=tri.depth.c-plane.value;
    } else {
      // T = plane.value - depth(loTri)
      a-=tri.depth.a; b-=tri.depth.b; c+=plane.value-tri.depth.c;
    }
  }
  return { a,b,c };
}
function kinks(cell, plane, eps) {
  const q=centroid(cell.polygon);
  const lines=[];
  for(const tri of cell.covers) {
    const depth=depthAt(tri,q);
    if(Math.abs(depth-plane.value)<=eps*100) continue;
    const line={ a:tri.depth.a, b:tri.depth.b, c:tri.depth.c-plane.value };
    if(Math.hypot(line.a,line.b)<=eps) continue;
    const values=cell.polygon.map(p=>line.a*p[0]+line.b*p[1]+line.c);
    if(Math.min(...values)<-eps && Math.max(...values)>eps) lines.push(line);
  }
  return lines;
}
// Inside one arrangement cell the intersected face set is fixed; thickness is piecewise affine,
// with kinks exactly where a face crosses the cut plane. Split along every such line first.
export function evaluateCell(cell, plane, eps, depth=0) {
  const affine=affineOf(cell,plane,eps);
  if(!affine) return [{ polygon:cell.polygon, affine:null }];
  if(depth>64) return [{ polygon:cell.polygon, affine }];
  const lines=kinks(cell,plane,eps);
  if(!lines.length) return [{ polygon:cell.polygon, affine }];
  const line=lines[0];
  const part=splitHalfPlane(cell.polygon,line.a,line.b,line.c,eps);
  const pieces=[];
  if(part.inside) pieces.push(...evaluateCell({ polygon:part.inside, covers:cell.covers },plane,eps,depth+1));
  if(part.outside) pieces.push(...evaluateCell({ polygon:part.outside, covers:cell.covers },plane,eps,depth+1));
  return pieces.length?pieces:[{ polygon:cell.polygon, affine }];
}
export function thicknessAt(q, tris, plane, eps) {
  return probeRay(q,tris,plane,eps).total;
}
