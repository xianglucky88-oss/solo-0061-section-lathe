import { normal } from './vector.js';
const STRIDE=7;
export function vertexData(model) {
  const data=new Float32Array(model.faces*3*STRIDE);
  let offset=0;
  for(const [faceIndex,triangle] of model.triangles.entries()) {
    const n=normal(...triangle);
    for(const p of triangle) {
      data.set(p.map((value,index)=>(value-model.box.center[index])/model.box.size),offset);
      data.set(n,offset+3);
      data[offset+6]=faceIndex;
      offset+=STRIDE;
    }
  }
  return data;
}
