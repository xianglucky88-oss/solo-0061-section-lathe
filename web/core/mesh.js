import { bounds } from './bounds.js';
export function meshModel({ vertices,faces }) {
  const triangles=faces.map(face=>face.map(index=>vertices[index]));
  const box=bounds(triangles.flat());
  if(!(box.size>0)) throw new Error('网格范围为零。');
  return { triangles,box,faces:faces.length,vertices:vertices.length };
}
