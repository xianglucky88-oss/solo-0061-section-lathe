import { edgePoint } from './edge-plane.js';

export function trianglePlane(triangle,{axis,value,epsilon}) {
  const distances=triangle.map(point=>point[axis]-value);
  const onPlane=distances.map(distance=>Math.abs(distance)<=epsilon);
  if(onPlane.every(Boolean)) return null;
  const points=triangle.filter((_,index)=>onPlane[index]);
  for(let index=0;index<3;index++) {
    const next=(index+1)%3;
    if(!onPlane[index]&&!onPlane[next]&&distances[index]*distances[next]<0) {
      points.push(edgePoint(triangle[index],triangle[next],distances[index],distances[next]));
    }
  }
  const unique=[];
  for(const point of points) {
    if(!unique.some(other=>other.every((coordinate,index)=>Math.abs(coordinate-point[index])<=epsilon))) unique.push(point);
  }
  return unique.length===2?unique:null;
}
