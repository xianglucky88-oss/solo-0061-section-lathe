import { bounds } from './bounds.js';
import { applyPoint } from './rigid.js';
export function meshModel({ vertices,faces }) {
  const triangles=faces.map(face=>face.map(index=>vertices[index]));
  const box=bounds(triangles.flat());
  if(!(box.size>0)) throw new Error('网格范围为零。');
  return { triangles,box,faces:faces.length,source:{vertices,faces} };
}
// 把工件自身坐标按刚性变换搬到设备坐标；不缩放、不反射，尺寸与手性不变。
export function placeModel(model,transform) {
  const vertices=model.source.vertices.map(point=>applyPoint(transform,point));
  return meshModel({vertices,faces:model.source.faces});
}
export function boxCorners(box) {
  const corners=[];
  for(const x of[box.min[0],box.max[0]]) for(const y of[box.min[1],box.max[1]]) for(const z of[box.min[2],box.max[2]]) corners.push([x,y,z]);
  return corners;
}
