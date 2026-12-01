import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calibrate } from '../web/core/calibration.js';
import { applyPoint, identityTransform } from '../web/core/rigid.js';
import { boxCorners, meshModel, placeModel } from '../web/core/mesh.js';

function rotZ(angle) { const c=Math.cos(angle),s=Math.sin(angle); return [[c,-s,0],[s,c,0],[0,0,1]]; }
function rotX(angle) { const c=Math.cos(angle),s=Math.sin(angle); return [[1,0,0],[0,c,-s],[0,s,c]]; }
function mm(a,b){const o=Array.from({length:3},()=>[0,0,0]);for(let i=0;i<3;i++)for(let j=0;j<3;j++)for(let k=0;k<3;k++)o[i][j]+=a[i][k]*b[k][j];return o;}
function det3(m){return m[0][0]*(m[1][1]*m[2][2]-m[1][2]*m[2][1])-m[0][1]*(m[1][0]*m[2][2]-m[1][2]*m[2][0])+m[0][2]*(m[1][0]*m[2][1]-m[1][1]*m[2][0]);}
const corners=boxCorners({min:[0,0,0],max:[10,10,10]});

// 分布在工件各端的六个量测点。
const spreadPart=[[0,0,0],[10,0,0],[0,10,0],[0,0,10],[10,10,10],[-8,-6,-4]];

test('分布开的点含一对设备侧记错时仍能确认，并指出未对上的那一对',()=>{
  const R=mm(rotZ(0.6),rotX(0.35)), t=[40,-12,7];
  const truth={R,t};
  const pairs=spreadPart.map((part,index)=>{
    const device=applyPoint(truth,part);
    if(index===4) device[0]+=50; // 第 5 对设备侧记错
    return {part,device};
  });
  const result=calibrate({pairs,pairTolerance:0.05,vertexLimit:0.5,referenceCorners:corners,previous:identityTransform()});
  assert.equal(result.status,'confirmed');
  assert.equal(result.matchedCount,5);
  assert.deepEqual(result.unmatched,[4]);
  assert.ok(Math.abs(det3(result.transform.R)-1)<1e-9);
  for(let i=0;i<3;i++) for(let j=0;j<3;j++) assert.ok(Math.abs(result.transform.R[i][j]-R[i][j])<1e-7);
  for(let i=0;i<3;i++) assert.ok(Math.abs(result.transform.t[i]-t[i])<1e-7);
});

test('全部点对上时报告没有未对上的对',()=>{
  const R=rotZ(-0.4), t=[1,2,3];
  const pairs=spreadPart.map(part=>({part,device:applyPoint({R,t},part)}));
  const result=calibrate({pairs,pairTolerance:0.05,vertexLimit:0.5,referenceCorners:corners,previous:identityTransform()});
  assert.equal(result.status,'confirmed');
  assert.equal(result.matchedCount,6);
  assert.deepEqual(result.unmatched,[]);
});

test('量测点集中在一条棱附近且远端可转动时判定基准不确定，保留旧位置',()=>{
  // 五个点贴着 x 轴（同一棱），第六个点在远端。
  const edgePart=[[0,0,0],[2,0,0],[4,0,0],[6,0,0],[8,0,0],[10,10,10]];
  const R=rotX(0.0), t=[0,0,0];
  const truth={R,t};
  const pairs=edgePart.map((part,index)=>({part,device:applyPoint(truth,part)}));
  // 远端点设备侧记错：去掉它后，绕棱（x 轴）的旋转都能对上剩下的点。
  pairs[5].device=[10,-9,8];
  const previous=identityTransform();
  const result=calibrate({pairs,pairTolerance:0.05,vertexLimit:0.5,referenceCorners:corners,previous});
  assert.equal(result.status,'uncertain');
  assert.equal(result.previous,previous); // 保留上一次确认的位置
  assert.ok(result.spread>0.5);
});

test('同样集中的点但放宽顶点变动上限时可以确认（差异在允许范围内）',()=>{
  const edgePart=[[0,0,0],[2,0,0],[4,0,0],[6,0,0],[8,0,0],[10,0.2,0.2]];
  const R=rotX(0.0), t=[0,0,0];
  const pairs=edgePart.map(part=>({part,device:applyPoint({R,t},part)}));
  pairs[5].device=[10,0.9,0.2];
  const result=calibrate({pairs,pairTolerance:0.05,vertexLimit:100,referenceCorners:corners,previous:identityTransform()});
  assert.equal(result.status,'confirmed');
  assert.equal(result.matchedCount,5);
  assert.deepEqual(result.unmatched,[5]);
});

test('两个以上对不上时提示量测点无法对齐，并保留旧位置',()=>{
  const R=rotZ(0.6), t=[40,-12,7];
  const pairs=spreadPart.map((part,index)=>{
    const device=applyPoint({R,t},part);
    if(index===2||index===5) device[0]+=50; // 两对记错
    return {part,device};
  });
  const previous=identityTransform();
  const result=calibrate({pairs,pairTolerance:0.05,vertexLimit:0.5,referenceCorners:corners,previous});
  assert.equal(result.status,'cannot-align');
  assert.equal(result.previous,previous);
});

test('少于五对点直接拒绝',()=>{
  const pairs=spreadPart.slice(0,4).map(part=>({part,device:part}));
  const result=calibrate({pairs,pairTolerance:0.05,vertexLimit:0.5,referenceCorners:corners,previous:identityTransform()});
  assert.equal(result.status,'invalid-input');
});

test('校准后放置的网格保留尺寸与手性',()=>{
  const vertices=[[0,0,0],[10,0,0],[0,8,0],[0,0,6],[10,8,6]], faces=[[0,1,2],[0,1,3],[1,2,4],[0,2,3]];
  const source=meshModel({vertices,faces});
  const R=mm(rotZ(0.6),rotX(0.35)), t=[40,-12,7];
  const placed=placeModel(source,{R,t});
  assert.ok(Math.abs(det3(R)-1)<1e-9);
  // 刚性等距：任意两顶点距离保持不变（尺寸不变），det=+1 保证手性不变。
  for(let i=0;i<vertices.length;i++) for(let j=i+1;j<vertices.length;j++) {
    const d0=Math.hypot(...vertices[i].map((v,k)=>v-vertices[j][k]));
    const d1=Math.hypot(...placed.source.vertices[i].map((v,k)=>v-placed.source.vertices[j][k]));
    assert.ok(Math.abs(d0-d1)<1e-7);
  }
  // 顶点一一对应到设备坐标。
  for(let i=0;i<vertices.length;i++) {
    const expected=applyPoint({R,t},vertices[i]);
    placed.source.vertices[i].forEach((v,k)=>assert.ok(Math.abs(v-expected[k])<1e-7));
  }
});
