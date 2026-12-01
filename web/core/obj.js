import { readVertex } from './obj-vertex.js';
import { readFace } from './obj-face.js';

const DEFAULT_GROUP = '未分组';

export function parseObj(text) {
  const vertices=[], faces=[], faceGroups=[], groups=[];
  let current=DEFAULT_GROUP;
  for(const [index,raw] of text.split(/\r?\n/).entries()) {
    const [kind,...fields]=raw.split('#')[0].trim().split(/\s+/);
    if(kind==='g') {
      current=fields[0]||DEFAULT_GROUP;
      if(!groups.includes(current)) groups.push(current);
    }
    if(kind==='v') vertices.push(readVertex(fields,index+1));
    if(kind==='f') { faces.push(readFace(fields,vertices.length,index+1)); faceGroups.push(current); }
    if(vertices.length>80000||faces.length>80000) throw new Error('最多支持 80,000 个顶点和 80,000 个三角面。');
  }
  if(!faces.length) throw new Error('OBJ 中没有三角面。');
  if(!groups.length) groups.push(DEFAULT_GROUP);
  return {vertices,faces,faceGroups,groups};
}
