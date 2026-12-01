import { trianglePlane } from './triangle-plane.js';
import { projectPoint } from './project-plane.js';
import { groupSegments } from './segments.js';

export function section(model,plane) {
  const entries=[];
  for(const [faceIndex,triangle] of model.triangles.entries()) {
    const intersection=trianglePlane(triangle,plane);
    if(!intersection) continue;
    entries.push({
      faceIndex,
      line:model.lines[faceIndex],
      segment:intersection.map(point=>projectPoint(point,plane.axis)),
      world:intersection
    });
  }
  return groupSegments(entries,plane.epsilon);
}
