import { triangulate } from './triangulate.js';
// 把二维多边形沿 z 轴挤出成闭合三角网格（测试夹具，不参与页面运行）。
export function prism(polygon,depth) {
  const n=polygon.length, vertices=[];
  for(const [x,y] of polygon) vertices.push([x,y,-depth/2]);
  for(const [x,y] of polygon) vertices.push([x,y,depth/2]);
  const faces=[];
  // 底面（朝 -z）和顶面（朝 +z），多边形按 CCW 给出
  for(const [i,j,k] of triangulate(polygon)) {
    faces.push([i,k,j]);
    faces.push([n+i,n+j,n+k]);
  }
  // 侧壁（CCW 多边形朝 +z 看，外法线朝外）
  for(let index=0;index<n;index++) {
    const next=(index+1)%n;
    faces.push([index,next,n+next],[index,n+next,n+index]);
  }
  return {vertices,faces};
}
// 带两个平底脚和一处远端尖棱的工件：底边只在 [0,1] 与 [3,4] 两段贴平板，
// 右端 (6.4,-0.4) 是低于平板的尖棱，由两条斜边连接，与平板只有零面积接触。
// bumpAt=-1 把等体积加厚块放左端，bumpAt=1 放右端；接触面始终不变。
export function feetMesh(depth,bumpAt=0) {
  // 两只平底脚位于 x[0,1] 与 x[5,6]，中间用高于平板的桥连接；右端 (7.5,0) 是只落在平板上的尖棱。
  // 顶部各点高度互不相同，保证挤出盖面没有共线中间点。
  const base=[[0,0],[1,0],[1,1.1],[3,1.5],[5,1.1],[5,0],[6,0],[6,2.2],[7,2.21],[7.5,0],[8,2.22],[0,2.2]];
  if(bumpAt===0) return prism(base,depth);
  // 左/右端等面积加高块（宽 2、等高），工件外轮廓与两只脚的位置不变，仅重心移动。
  const H=16;
  const left=[[0,0],[1,0],[1,1.1],[3,1.5],[5,1.1],[5,0],[6,0],[6,2.2],[7,2.21],[7.5,0],[8,2.22],[2,2.21],[2,H],[0,H]];
  if(bumpAt<0) return prism(left,depth);
  const right=[[0,0],[1,0],[1,1.1],[3,1.5],[5,1.1],[5,0],[6,0],[6,2.2],[7,2.21],[7.5,0],[8,2.22],[8,H],[6,H],[6,2.23],[0,2.2]];
  return prism(right,depth);
}
export function polygonArea(polygon) {
  let area=0;
  for(let index=0;index<polygon.length;index++) {
    const [ax,ay]=polygon[index],[bx,by]=polygon[(index+1)%polygon.length];
    area+=ax*by-ay*bx;
  }
  return Math.abs(area/2);
}
export function polygonCentroid(polygon) {
  let area=0,cx=0,cy=0;
  for(let index=0;index<polygon.length;index++) {
    const [ax,ay]=polygon[index],[bx,by]=polygon[(index+1)%polygon.length];
    const cross=ax*by-ay*bx;
    area+=cross; cx+=(ax+bx)*cross; cy+=(ay+by)*cross;
  }
  return [cx/(3*area),cy/(3*area)];
}
