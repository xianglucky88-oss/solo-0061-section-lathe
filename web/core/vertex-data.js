import { normal } from './vector.js';
export function vertexData(model) {
  const data=new Float32Array(model.faces*18);
  let offset=0;
  for(const triangle of model.triangles) {
    const n=normal(...triangle);
    for(const p of triangle) {
      data.set(p.map((value,index)=>(value-model.box.center[index])/model.box.size),offset);
      data.set(n,offset+3); offset+=6;
    }
  }
  return data;
}
