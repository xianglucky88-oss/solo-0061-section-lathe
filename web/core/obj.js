import { readVertex } from './obj-vertex.js';
import { readFace } from './obj-face.js';
// 解析 OBJ，按 o/g 对象名把三角面分组；未命名的面归入“未命名”对象。
// 返回 vertices 与 groups：[{name, faces:[[i,j,k],...]}]。
export function parseObj(text) {
  const vertices=[], groups=new Map(), order=[];
  let current='未命名';
  const open=()=>{
    if(!groups.has(current)) { groups.set(current,[]); order.push(current); }
    return groups.get(current);
  };
  for(const [index,raw] of text.split(/\r?\n/).entries()) {
    const line=raw.split('#')[0].trim();
    if(!line) continue;
    const [kind,...fields]=line.split(/\s+/);
    if(kind==='v') {
      vertices.push(readVertex(fields,index+1));
      if(vertices.length>80000) throw new Error('最多支持 80,000 个顶点和 80,000 个三角面。');
    } else if(kind==='o'||kind==='g') {
      current=fields.join(' ').trim()||'未命名';
      open();
    } else if(kind==='f') {
      const face=readFace(fields,vertices.length,index+1);
      if(vertices.length>80000) throw new Error('最多支持 80,000 个顶点和 80,000 个三角面。');
      open().push(face);
    }
  }
  const result=order.map(name=>({name,faces:groups.get(name)})).filter(group=>group.faces.length);
  if(!result.length) throw new Error('OBJ 中没有三角面。');
  return {vertices,groups:result};
}
