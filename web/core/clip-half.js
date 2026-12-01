import { edgePoint } from './edge-plane.js';
// 把一个三角面裁到保留半空间 sideSign*(p[axis]-value)>=0，返回 {polygon,inPlane}。
// polygon 为裁剪后位于保留侧的凸多边形（3 或 4 个顶点）；inPlane 给出切面内的原始边（整面共面时为三条）。
export function clipTriangle(triangle,{axis,value,epsilon},sideSign) {
  const distances=triangle.map(point=>sideSign*(point[axis]-value));
  const on=distances.map(distance=>Math.abs(distance)<=epsilon);
  if(on.every(Boolean)) return {polygon:triangle,inPlane:[[0,1],[1,2],[2,0]]};
  const inside=distances.map(distance=>distance>=-epsilon);
  const polygon=[];
  for(let index=0;index<3;index++) {
    const next=(index+1)%3, a=triangle[index], b=triangle[next];
    if(inside[index]) polygon.push(a);
    if(inside[index]!==inside[next]&&!on[index]&&!on[next]) polygon.push(edgePoint(a,b,distances[index],distances[next]));
  }
  const inPlane=[];
  for(let index=0;index<3;index++) {
    const next=(index+1)%3;
    if(on[index]&&on[next]) inPlane.push([index,next]);
  }
  return {polygon,inPlane};
}
