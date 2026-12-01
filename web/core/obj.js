import { readVertex } from './obj-vertex.js';
import { readFace } from './obj-face.js';
export function parseObj(text) {
  const vertices=[], faces=[], lines=[];
  for(const [index,raw] of text.split(/\r?\n/).entries()) {
    const [kind,...fields]=raw.split('#')[0].trim().split(/\s+/);
    if(kind==='v') vertices.push(readVertex(fields,index+1));
    if(kind==='f') { faces.push(readFace(fields,vertices.length,index+1)); lines.push(index+1); }
    if(vertices.length>80000||faces.length>80000) throw new Error('最多支持 80,000 个顶点和 80,000 个三角面。');
  }
  if(!faces.length) throw new Error('OBJ 中没有三角面。');
  return {vertices,faces,lines};
}
