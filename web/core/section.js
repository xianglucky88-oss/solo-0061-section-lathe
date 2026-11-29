import { trianglePlane } from './triangle-plane.js';
import { projectPoint } from './project-plane.js';
import { uniqueSegments } from './segments.js';
export function section(model,plane) {
  const segments=[];
  for(const triangle of model.triangles) {
    const intersection=trianglePlane(triangle,plane);
    if(intersection) segments.push(intersection.map(point=>projectPoint(point,plane.axis)));
  }
  return uniqueSegments(segments,plane.epsilon);
}
