const AXES=[[1,2],[0,2],[0,1]];
export function planeAxes(axis) { return AXES[axis]; }
export function liftPoint(q, depth, axis) {
  const [horizontal,vertical]=AXES[axis];
  const point=[0,0,0];
  point[axis]=depth; point[horizontal]=q[0]; point[vertical]=q[1];
  return point;
}
export function projectTriangle(triangle, axis, component, eps2) {
  const [horizontal,vertical]=AXES[axis];
  const raw=triangle.map(point=>[point[horizontal],point[vertical]]);
  const twice= (raw[1][0]-raw[0][0])*(raw[2][1]-raw[0][1])-(raw[1][1]-raw[0][1])*(raw[2][0]-raw[0][0]);
  // A face parallel to the cutting axis collapses to a line segment: the ray runs parallel to it
  // and never enters material there, so it takes part in neither the arrangement nor ray pairing.
  const edgeScale=Math.max(...raw.flat().map(Math.abs),1);
  if(Math.abs(twice)<=1e-10*edgeScale*edgeScale) {
    return { degenerate:true, points:raw, depth:{a:0,b:0,c:0}, component, bbox:{min:[0,0],max:[0,0]} };
  }
  const order=twice>0?[0,1,2]:[0,2,1];
  const points=order.map(index=>raw[index]);
  const depths=order.map(index=>triangle[index][axis]);
  const e1x=points[1][0]-points[0][0], e1y=points[1][1]-points[0][1];
  const e2x=points[2][0]-points[0][0], e2y=points[2][1]-points[0][1];
  const det=e1x*e2y-e1y*e2x;
  const d1=depths[1]-depths[0], d2=depths[2]-depths[0];
  const a=(d1*e2y-e1y*d2)/det;
  const b=(e1x*d2-d1*e2x)/det;
  const c=depths[0]-a*points[0][0]-b*points[0][1];
  const min=[Math.min(...points.map(p=>p[0])),Math.min(...points.map(p=>p[1]))];
  const max=[Math.max(...points.map(p=>p[0])),Math.max(...points.map(p=>p[1]))];
  return { points, depth:{a,b,c}, component, bbox:{min,max} };
}
export function depthAt(triangle, q) {
  return triangle.depth.a*q[0]+triangle.depth.b*q[1]+triangle.depth.c;
}
