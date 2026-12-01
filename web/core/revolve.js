import { ring } from './ring.js';
import { stitch } from './stitch.js';
import { signedArea } from './profile.js';

export const MESH_LIMIT=80000;
export class GenerationError extends Error {}

// 回转 N 等分时，网格在任一轴向位置的截面都是半径 r 的内接正 N 边形，
// 理想回转面与网格面之间任一点到另一面的最近距离都不超过 r·(1−cos(π/N))。
// 取最大半径 R，令 R·(1−cos(π/N)) ≤ epsilon 即可保证双向误差。
function slicesFor(radius,epsilon) {
  const need=Math.PI/Math.acos(Math.max(-1,1-epsilon/radius));
  if(!Number.isFinite(need)) throw new GenerationError('生成失败：误差上限过小，所需回转等分数超出可计算范围。');
  let slices=Math.max(3,Math.ceil(need));
  while(radius*(1-Math.cos(Math.PI/slices))>epsilon) slices++;
  while(slices>3&&radius*(1-Math.cos(Math.PI/(slices-1)))<=epsilon) slices--;
  return slices;
}

// 把闭合轮廓绕轴回转成三角网格。轮廓在轴上（半径为 0）的封端处生成共享中心点，
// 不留下假缝或细孔；沿轴的段本身不产生表面。
export function revolveMesh(points,epsilon) {
  if(!(epsilon>0)||!Number.isFinite(epsilon)) throw new GenerationError('误差上限必须是正的有限数值。');
  const radius=Math.max(...points.map(point=>point[1]));
  if(!(radius>0)) throw new GenerationError('轮廓半径全为 0，无法围成回转体。');
  const slices=slicesFor(radius,epsilon);
  const count=points.length, ringed=points.map(point=>point[1]>0);
  let rings=0, apexes=0, faces=0;
  for(let index=0;index<count;index++) {
    const next=(index+1)%count;
    if(ringed[index]) rings++;
    else if(ringed[next]||ringed[(index-1+count)%count]) apexes++;
    if(ringed[index]&&ringed[next]) faces+=2*slices;
    else if(ringed[index]||ringed[next]) faces+=slices;
  }
  const vertices=rings*slices+apexes;
  if(vertices>MESH_LIMIT||faces>MESH_LIMIT)
    throw new GenerationError(`生成失败：误差上限 ${epsilon} 需要 ${slices.toLocaleString()} 等分回转，网格达 ${vertices.toLocaleString()} 个顶点、${faces.toLocaleString()} 个三角面，超过 80,000 限额。请放宽误差上限。`);
  // 统一按顺时针轮廓缝合，使法线朝外
  const oriented=signedArea(points)<0?points:[...points].reverse();
  const vertexList=[], faceList=[], ringAt=new Array(count).fill(-1), apexAt=new Array(count).fill(-1);
  for(let index=0;index<count;index++)
    if(oriented[index][1]>0) {
      ringAt[index]=vertexList.length;
      vertexList.push(...ring(oriented[index][1],oriented[index][0],slices));
    }
  for(let index=0;index<count;index++) {
    const before=oriented[(index-1+count)%count][1], after=oriented[(index+1)%count][1];
    if(oriented[index][1]===0&&(before>0||after>0)) {
      apexAt[index]=vertexList.length;
      vertexList.push([0,oriented[index][0],0]);
    }
  }
  for(let index=0;index<count;index++) {
    const next=(index+1)%count, r1=oriented[index][1], r2=oriented[next][1];
    if(r1>0&&r2>0) { stitch(faceList,ringAt[index],ringAt[next],slices); continue; }
    if(r1>0) for(let k=0;k<slices;k++) faceList.push([ringAt[index]+k,apexAt[next],ringAt[index]+(k+1)%slices]);
    else if(r2>0) for(let k=0;k<slices;k++) faceList.push([apexAt[index],ringAt[next]+k,ringAt[next]+(k+1)%slices]);
  }
  return {vertices:vertexList,faces:faceList,slices};
}
