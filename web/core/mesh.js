import { bounds } from './bounds.js';

export function meshModel({ vertices,faces,faceGroups,groups }) {
  const triangles=faces.map(face=>face.map(index=>vertices[index]));
  const box=bounds(triangles.flat());
  if(!(box.size>0)) throw new Error('网格范围为零。');
  const triangleGroups=faceGroups?[...faceGroups]:faces.map(()=> '未分组');
  if(triangleGroups.length!==faces.length) throw new Error('三角面的板件组数量不一致。');
  const panelGroups=groups?[...groups]:[...new Set(triangleGroups)];
  for(const group of triangleGroups) if(!panelGroups.includes(group)) panelGroups.push(group);
  return { triangles,box,faces:faces.length,triangleGroups,groups:panelGroups };
}
