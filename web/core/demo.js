import { ring } from './ring.js';
import { stitch } from './stitch.js';

const count=16;
const baseSections=[[23,-18],[39,-15],[39,12],[28,21],[14,21],[14,-18]];

function build(sections) {
  const vertices=sections.flatMap(([radius,y])=>ring(radius,y,count));
  const faces=[];
  for(let index=0;index<sections.length;index++) stitch(faces,index*count,((index+1)%sections.length)*count,count);
  return {vertices,faces};
}

export function demoMesh() {
  return build(baseSections);
}

// 改模后的“新版”：中段局部外鼓（只影响该段剖切位置的偏差），其余保持同一坐标基准。
export function revisedDemoMesh() {
  const sections=baseSections.map(([radius,y])=>[radius,y]);
  sections[2]=[42,12];
  sections[3]=[31,21];
  return build(sections);
}
