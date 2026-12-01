import { ring } from './ring.js';
import { stitch } from './stitch.js';
// 内置多零件装配演示（沿 Y 轴切面观察 XZ 截面）：
//  - 「轴」与「壳体」在 z=10 一段贴合（接合界面）；
//  - 「壳体」的凸块伸入轴内，形成一块真实重叠区域；
//  - 「端盖」在 x=20 与壳体贴合，构成需要区分方向的接合链。
function boxMesh(min,max) {
  const [x0,y0,z0]=min, [x1,y1,z1]=max;
  const vertices=[[x0,y0,z0],[x1,y0,z0],[x1,y1,z0],[x0,y1,z0],[x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1]];
  const faces=[
    [0,3,2],[0,2,1],[4,5,6],[4,6,7],
    [0,1,5],[0,5,4],[2,3,7],[2,7,6],
    [0,4,7],[0,7,3],[1,2,6],[1,6,5],
  ];
  return {vertices,faces};
}
function mergeBoxes(boxes) {
  const vertices=[], faces=[];
  for(const box of boxes) {
    const base=vertices.length;
    vertices.push(...box.vertices);
    faces.push(...box.faces.map(face=>face.map(index=>index+base)));
  }
  return {vertices,faces};
}
export function demoMesh() {
  const shaft=boxMesh([-12,-30,-10],[12,30,10]);
  const shellTop=boxMesh([-20,-30,10],[20,30,26]);
  const shellBoss=boxMesh([2,-30,2],[10,30,10]);
  const cap=boxMesh([20,-30,10],[28,30,18]);
  const shell=mergeBoxes([shellTop,shellBoss]);
  const vertices=[...shaft.vertices,...shell.vertices,...cap.vertices];
  const bases=[0,shaft.vertices.length,shaft.vertices.length+shell.vertices.length];
  const shift=(mesh,base)=>mesh.faces.map(face=>face.map(index=>index+base));
  const groups=[
    {name:'轴',faces:shift(shaft,bases[0])},
    {name:'壳体',faces:shift(shell,bases[1])},
    {name:'端盖',faces:shift(cap,bases[2])},
  ];
  return {vertices,groups};
}
// 保留单零件旋转体生成器。
export function latheMesh() {
  const count=16;
  const sections=[[23,-18],[39,-15],[39,12],[28,21],[14,21],[14,-18]];
  const vertices=sections.flatMap(([radius,y])=>ring(radius,y,count));
  const faces=[];
  for(let index=0;index<sections.length;index++) stitch(faces,index*count,((index+1)%sections.length)*count,count);
  return {vertices,faces};
}
