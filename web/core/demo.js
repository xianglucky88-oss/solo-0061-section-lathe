import { ring } from './ring.js';
import { stitch } from './stitch.js';
export function demoMesh() {
  const count=16;
  const sections=[[23,-18],[39,-15],[39,12],[28,21],[14,21],[14,-18]];
  const vertices=sections.flatMap(([radius,y])=>ring(radius,y,count));
  const faces=[];
  for(let index=0;index<sections.length;index++) stitch(faces,index*count,((index+1)%sections.length)*count,count);
  return {vertices,faces};
}
