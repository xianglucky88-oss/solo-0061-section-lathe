export function edgePoint(a,b,distanceA,distanceB) {
  const t=distanceA/(distanceA-distanceB);
  return a.map((value,index)=>value+(b[index]-value)*t);
}
