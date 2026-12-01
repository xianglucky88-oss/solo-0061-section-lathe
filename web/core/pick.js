import { isKept } from './clip.js';

export function intersectTriangle(ray,triangle) {
  const [a,b,c]=triangle;
  const e1=b.map((value,index)=>value-a[index]), e2=c.map((value,index)=>value-a[index]);
  const h=[
    ray.direction[1]*e2[2]-ray.direction[2]*e2[1],
    ray.direction[2]*e2[0]-ray.direction[0]*e2[2],
    ray.direction[0]*e2[1]-ray.direction[1]*e2[0]
  ];
  const det=e1[0]*h[0]+e1[1]*h[1]+e1[2]*h[2];
  if(Math.abs(det)<1e-14) return null;
  const inverse=1/det;
  const s=ray.origin.map((value,index)=>value-a[index]);
  const u=(s[0]*h[0]+s[1]*h[1]+s[2]*h[2])*inverse;
  if(u<0||u>1) return null;
  const q=[s[1]*e1[2]-s[2]*e1[1],s[2]*e1[0]-s[0]*e1[2],s[0]*e1[1]-s[1]*e1[0]];
  const v=(ray.direction[0]*q[0]+ray.direction[1]*q[1]+ray.direction[2]*q[2])*inverse;
  if(v<0||u+v>1) return null;
  return (e2[0]*q[0]+e2[1]*q[1]+e2[2]*q[2])*inverse;
}

// Nearest triangle hit among the retained (not clipped-away) side only, so an
// already-discarded half can never swallow the click.
export function pickFace(model,plane,ray) {
  let best=null;
  for(const [faceIndex,triangle] of model.triangles.entries()) {
    const distance=intersectTriangle(ray,triangle);
    if(distance===null||distance<=0) continue;
    const point=ray.origin.map((value,index)=>value+ray.direction[index]*distance);
    if(!isKept(point,plane)) continue;
    if(!best||distance<best.distance) best={faceIndex,distance,point};
  }
  return best;
}

// True when any retained geometry sits between `origin` and the camera. Faces
// coplanar with the probe (including twins of the same surface, which register
// at distance ~0) do not count as occluders.
export function occluded(model,plane,origin,direction,maxDistance,excludeFace,minDistance) {
  const ray={origin,direction};
  for(const [faceIndex,triangle] of model.triangles.entries()) {
    if(faceIndex===excludeFace) continue;
    const distance=intersectTriangle(ray,triangle);
    if(distance===null||distance<=minDistance||distance>=maxDistance) continue;
    const point=origin.map((value,index)=>value+direction[index]*distance);
    if(!isKept(point,plane)) continue;
    return true;
  }
  return false;
}
