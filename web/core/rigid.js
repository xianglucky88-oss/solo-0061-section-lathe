import { svd3 } from './svd.js';
// 工件坐标 -> 设备坐标的刚性变换：q = R * p + t。
// 只允许正常旋转（det R = +1），不缩放、不反射，因此尺寸与手性保持不变。
export function identityTransform() {
  return { R:[[1,0,0],[0,1,0],[0,0,1]], t:[0,0,0] };
}
export function applyPoint({R,t},p) {
  return [0,1,2].map(i=>R[i][0]*p[0]+R[i][1]*p[1]+R[i][2]*p[2]+t[i]);
}
function matMul(a,b) {
  const out=[[0,0,0],[0,0,0],[0,0,0]];
  for(let i=0;i<3;i++) for(let j=0;j<3;j++) {
    let sum=0;
    for(let k=0;k<3;k++) sum+=a[i][k]*b[k][j];
    out[i][j]=sum;
  }
  return out;
}
// 点是否退化为共线/近点；这种分布无法可靠确定旋转，
// 但配准仍会给出一个满足线上点的姿态，供基准不确定判定比较。
export function isDegenerate(points,eps=1e-9) {
  const origin=points[0];
  const vecs=points.slice(1).map(p=>p.map((v,i)=>v-origin[i]));
  let a=[0,0,0];
  for(const v of vecs) { const l=Math.hypot(...v); if(l>eps) { a=v.map(x=>x/l); break; } }
  if(Math.hypot(...a)===0) return true;
  let b=[0,0,0];
  for(const v of vecs) {
    const proj=v.reduce((s,x,i)=>s+x*a[i],0);
    const perp=v.map((x,i)=>x-proj*a[i]);
    const l=Math.hypot(...perp);
    if(l>eps) { b=perp.map(x=>x/l); break; }
  }
  return Math.hypot(...b)===0;
}
// Kabsch：从对应点对求最小二乘刚性变换。
// 共线点也会返回一个把该直线对齐的姿态（绕轴旋转自由），
// 由调用方通过顶点变动上限判断基准是否唯一；全部重合才无法求解。
export function rigidFit(pairs) {
  if(pairs.length<3) throw new Error('参与配准的量测点不足三对。');
  const from=pairs.map(({part})=>part), to=pairs.map(({device})=>device);
  const span=Math.max(...from.flat().map(Math.abs),...to.flat().map(Math.abs),1);
  const collapsed=points=>points.slice(1).every(p=>Math.hypot(...p.map((v,i)=>v-points[0][i]))<=span*1e-12);
  if(collapsed(from)&&collapsed(to)) throw new Error('量测点全部重合，无法确定工件姿态。');
  const cf=[0,0,0].map(()=>0), ct=[0,0,0].map(()=>0);
  for(const p of from) p.forEach((v,i)=>cf[i]+=v);
  for(const q of to) q.forEach((v,i)=>ct[i]+=v);
  cf.forEach((_,i)=>cf[i]/=pairs.length); ct.forEach((_,i)=>ct[i]/=pairs.length);
  const H=[[0,0,0],[0,0,0],[0,0,0]];
  for(let n=0;n<pairs.length;n++) {
    const p=from[n].map((v,i)=>v-cf[i]), q=to[n].map((v,i)=>v-ct[i]);
    for(let i=0;i<3;i++) for(let j=0;j<3;j++) H[i][j]+=p[j]*q[i];
  }
  const {U,S,V}=svd3(H);
  const det=det3(matMul(U,transpose(V)));
  const D=[[1,0,0],[0,1,0],[0,0,0]];
  D[2][2]=det<0?-1:1;
  // H = sum p q^T 时，Kabsch 旋转为 U D V^T。
  const R=matMul(matMul(U,D),transpose(V));
  const t=ct.map((v,i)=>v-[0,1,2].reduce((s,j)=>s+R[i][j]*cf[j],0));
  return {R,t,scale:S.slice()};
}
function transpose(m) { return m[0].map((_,j)=>m.map(row=>row[j])); }
function det3(m) {
  return m[0][0]*(m[1][1]*m[2][2]-m[1][2]*m[2][1])
    -m[0][1]*(m[1][0]*m[2][2]-m[1][2]*m[2][0])
    +m[0][2]*(m[1][0]*m[2][1]-m[1][1]*m[2][0]);
}
export function residual(transform,pair) {
  return Math.hypot(...applyPoint(transform,pair.part).map((v,i)=>v-pair.device[i]));
}
function normalize3(v){const l=Math.hypot(...v)||1;return v.map(x=>x/l);}
// 共线内点集的自由方向：工件侧直线方向与设备侧直线方向。
// 返回 {axisPart,axisDevice}，分别为两条直线的单位方向；非共线返回 null。
export function lineAxes(pairs) {
  const part=pairs.map(({part})=>part), device=pairs.map(({device})=>device);
  if(!isDegenerate(part)||!isDegenerate(device)) return null;
  const direction=points=>{
    const origin=points[0];
    for(const p of points.slice(1)) {
      const v=p.map((x,i)=>x-origin[i]);
      if(Math.hypot(...v)>1e-9) return normalize3(v);
    }
    return null;
  };
  const axisPart=direction(part), axisDevice=direction(device);
  if(!axisPart||!axisDevice) return null;
  return {axisPart,axisDevice};
}
// 绕设备侧直线方向再转 angle 得到替代姿态。
// 共线内点在该旋转下保持对上，但工件远端会移动，用于暴露基准不确定性。
export function rotateAroundLine(pose,axisDevice,angle) {
  const a=normalize3(axisDevice), c=Math.cos(angle), s=Math.sin(angle), k=1-c;
  const [x,y,z]=a;
  const Q=[
    [c+x*x*k,   x*y*k-z*s, x*z*k+y*s],
    [y*x*k+z*s, c+y*y*k,   y*z*k-x*s],
    [z*x*k-y*s, z*y*k+x*s, c+z*z*k]
  ];
  return {R:matMul(Q,pose.R),t:matVec(Q,pose.t)};
}
function matVec(m,v){return [0,1,2].map(i=>m[i][0]*v[0]+m[i][1]*v[1]+m[i][2]*v[2]);}
