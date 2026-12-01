import { test } from 'node:test';
import assert from 'node:assert/strict';
import { svd3 } from '../web/core/svd.js';
import { applyPoint, identityTransform, isDegenerate, lineAxes, residual, rigidFit, rotateAroundLine } from '../web/core/rigid.js';

function rotZ(angle) {
  const c=Math.cos(angle), s=Math.sin(angle);
  return [[c,-s,0],[s,c,0],[0,0,1]];
}
function rotX(angle) {
  const c=Math.cos(angle), s=Math.sin(angle);
  return [[1,0,0],[0,c,-s],[0,s,c]];
}
function matMul(a,b) {
  const out=Array.from({length:3},()=>[0,0,0]);
  for(let i=0;i<3;i++) for(let j=0;j<3;j++) for(let k=0;k<3;k++) out[i][j]+=a[i][k]*b[k][j];
  return out;
}
function det3(m) {
  return m[0][0]*(m[1][1]*m[2][2]-m[1][2]*m[2][1])
    -m[0][1]*(m[1][0]*m[2][2]-m[1][2]*m[2][0])
    +m[0][2]*(m[1][0]*m[2][1]-m[1][1]*m[2][0]);
}
const partPoints=[[0,0,0],[10,0,0],[0,12,0],[0,0,14],[7,-5,3],[-4,6,-8]];

test('SVD 重构原矩阵且奇异值非负',()=>{
  const M=[[3,1,2],[1,4,-1],[2,-1,5]];
  const {U,S,V}=svd3(M);
  for(const s of S) assert.ok(s>=-1e-12);
  const recon=matMul(matMul(U,S.map((v,i)=>[0,1,2].map(j=>i===j?v:0))),V.map((_,j)=>V.map(row=>row[j])));
  for(let i=0;i<3;i++) for(let j=0;j<3;j++) assert.ok(Math.abs(recon[i][j]-M[i][j])<1e-9);
});

test('刚性配准恢复已知旋转平移，旋转行列式为 +1',()=>{
  const R=matMul(rotZ(0.7),rotX(-0.4));
  const t=[120,-35,8.5];
  const pairs=partPoints.map(part=>({part,device:applyPoint({R,t},part)}));
  const fit=rigidFit(pairs);
  assert.ok(Math.abs(det3(fit.R)-1)<1e-9);
  for(let i=0;i<3;i++) for(let j=0;j<3;j++) assert.ok(Math.abs(fit.R[i][j]-R[i][j])<1e-8);
  for(let i=0;i<3;i++) assert.ok(Math.abs(fit.t[i]-t[i])<1e-8);
  for(const pair of pairs) assert.ok(residual(fit,pair)<1e-7);
});

test('含噪声点仍在最小二乘意义下配准，尺寸不缩放',()=>{
  const R=rotZ(0.3), t=[5,5,5];
  const pairs=partPoints.map((part,i)=>({
    part,
    device:applyPoint({R,t},part).map((v,k)=>v+(i===0?(k===0?0.3:0):0))
  }));
  const fit=rigidFit(pairs);
  assert.ok(Math.abs(det3(fit.R)-1)<1e-9);
  assert.ok(Math.abs(fit.R[0][0]-R[0][0])<0.02);
});

test('镜像对应不会被反射拟合：仍返回正常旋转',()=>{
  // 把设备点的 x 翻转，制造手性相反的点云。
  const reflected=partPoints.map(p=>[-p[0],p[1],p[2]]);
  const pairs=partPoints.map((part,i)=>({part,device:reflected[i]}));
  const fit=rigidFit(pairs);
  assert.ok(Math.abs(det3(fit.R)-1)<1e-9);
});

test('共线点仍给出把直线对齐的姿态，重合点才判为无法求解',()=>{
  assert.ok(isDegenerate([[0,0,0],[1,0,0],[2,0,0],[3,0,0]]));
  assert.ok(isDegenerate([[1,1,1],[1,1,1],[1,1,1]]));
  assert.ok(!isDegenerate([[0,0,0],[1,0,0],[0,1,0],[0,0,1]]));
  // 共线对应：姿态有效且把线上点对齐（绕轴自由度交给基准不确定判定）。
  const fit=rigidFit([{part:[0,0,0],device:[5,0,0]},{part:[1,0,0],device:[6,0,0]},{part:[2,0,0],device:[7,0,0]}]);
  assert.ok(Math.abs(det3(fit.R)-1)<1e-9);
  assert.deepEqual(applyPoint(fit,[1,0,0]),[6,0,0]);
  // 绕直线的探测旋转仍是正常旋转（det=+1），且线上点保持对上、远端点发生移动。
  const pairs=[{part:[0,0,0],device:[5,0,0]},{part:[1,0,0],device:[6,0,0]},{part:[2,0,0],device:[7,0,0]}];
  const axes=lineAxes(pairs);
  const alt=rotateAroundLine(fit,axes.axisDevice,Math.PI/2);
  assert.ok(Math.abs(det3(alt.R)-1)<1e-9);
  assert.deepEqual(applyPoint(alt,[2,0,0]),[7,0,0]);
  assert.ok(Math.hypot(...applyPoint(alt,[2,3,0]).map((v,i)=>v-applyPoint(fit,[2,3,0])[i]))>1);
  // 两侧都全部重合：无法确定姿态。
  assert.throws(()=>rigidFit([{part:[0,0,0],device:[1,0,0]},{part:[0,0,0],device:[1,0,0]},{part:[0,0,0],device:[1,0,0]}]));
});

test('恒等变换保持坐标不变',()=>{
  const id=identityTransform();
  assert.deepEqual(applyPoint(id,[3,-7,2]),[3,-7,2]);
});
