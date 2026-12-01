import { edgePoint } from './edge-plane.js';

export function keptSide(plane) { return plane.invert?-1:1; }

export function isKept(point,plane) {
  return (point[plane.axis]-plane.value)*keptSide(plane)<=plane.clipEpsilon;
}

function samePoint(a,b,epsilon) {
  return a.every((value,index)=>Math.abs(value-b[index])<=epsilon);
}

export function clipPolygon(points,plane) {
  if(!points.length) return [];
  const side=keptSide(plane), tolerance=plane.clipEpsilon, kept=[];
  const signed=points.map(point=>(point[plane.axis]-plane.value)*side);
  for(let index=0;index<points.length;index++) {
    const next=(index+1)%points.length;
    const a=points[index], b=points[next];
    const insideA=signed[index]<=tolerance, insideB=signed[next]<=tolerance;
    if(insideB) {
      if(!insideA) kept.push(edgePoint(a,b,signed[index]-tolerance,signed[next]-tolerance));
      kept.push(b);
    } else if(insideA) {
      kept.push(edgePoint(a,b,signed[index]-tolerance,signed[next]-tolerance));
    }
  }
  const unique=[];
  for(const point of kept) {
    if(!unique.length||!samePoint(unique[unique.length-1],point,tolerance)) unique.push(point);
  }
  if(unique.length>1&&samePoint(unique[0],unique[unique.length-1],tolerance)) unique.pop();
  return unique;
}

// True 3D area (Newell's method). Projecting first would collapse faces that
// stand nearly perpendicular to the cut, which must still count as retained.
export function polygonArea(points) {
  if(points.length<3) return 0;
  const normal=[0,0,0];
  for(let index=0;index<points.length;index++) {
    const a=points[index], b=points[(index+1)%points.length];
    normal[0]+=(a[1]-b[1])*(a[2]+b[2]);
    normal[1]+=(a[2]-b[2])*(a[0]+b[0]);
    normal[2]+=(a[0]-b[0])*(a[1]+b[1]);
  }
  return Math.hypot(...normal)/2;
}

export function retainedPolygon(triangle,plane) {
  return clipPolygon(triangle,plane);
}

export function retainedArea(triangle,plane) {
  return polygonArea(retainedPolygon(triangle,plane));
}

export function minimumArea(plane) {
  const tolerance=plane.clipEpsilon*4;
  return tolerance*tolerance;
}

export function centroid(points) {
  if(!points.length) return [0,0,0];
  return points[0].map((_,index)=>points.reduce((sum,point)=>sum+point[index],0)/points.length);
}
