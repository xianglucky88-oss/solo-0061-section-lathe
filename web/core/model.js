import { bounds } from './bounds.js';
// 组装模型：保留按对象名区分的零件，同时给出整体三角面供三维视口使用。
export function buildModel({vertices,groups}) {
  const parts=groups.map(group=>({
    name:group.name,
    faces:group.faces,
    triangles:group.faces.map(face=>face.map(index=>vertices[index])),
  }));
  const triangles=parts.flatMap(part=>part.triangles);
  const box=bounds(triangles.flat());
  if(!(box.size>0)) throw new Error('网格范围为零。');
  return {vertices,parts,triangles,box,faces:triangles.length,partCount:parts.length};
}
