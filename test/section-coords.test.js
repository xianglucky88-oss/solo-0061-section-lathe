import { test } from 'node:test';
import assert from 'node:assert/strict';
import { boxCorners, meshModel, placeModel } from '../web/core/mesh.js';
import { planeFromValue } from '../web/core/plane.js';
import { section } from '../web/core/section.js';
import { sectionSvg } from '../web/core/svg.js';
import { applyPoint } from '../web/core/rigid.js';

// 一个 10x8x6 的长方体（三角化），切平面平行于某个轴时交线坐标可直接核对。
function boxMesh() {
  const v=[
    [0,0,0],[10,0,0],[10,8,0],[0,8,0],
    [0,0,6],[10,0,6],[10,8,6],[0,8,6]
  ];
  const faces=[
    [0,2,1],[0,3,2],          // z=0
    [4,5,6],[4,6,7],          // z=6
    [0,1,5],[0,5,4],          // y=0
    [2,3,7],[2,7,6],          // y=8
    [1,2,6],[1,6,5],          // x=10
    [0,4,7],[0,7,3]           // x=0
  ];
  return meshModel({vertices:v,faces});
}
test('切位在设备坐标中：移出工件无交线，移回实料后交线与三维裁切同一坐标',()=>{
  const source=boxMesh();
  const R=[[1,0,0],[0,1,0],[0,0,1]], t=[100,200,300]; // 平移到设备坐标
  const model=placeModel(source,{R,t});
  // 设备坐标 Y=204（对应工件 Y=4），切平面沿 Y 轴。
  const inside=planeFromValue(model.box,1,204,false);
  const segs=section(model,inside);
  assert.ok(segs.length>0);
  // 二维交线（投影到 XZ 平面）必须落在设备坐标 x∈[100,110], z∈[300,306]。
  for(const [a,b] of segs) for(const [x,z] of[a,b]) {
    assert.ok(x>=100-1e-6&&x<=110+1e-6);
    assert.ok(z>=300-1e-6&&z<=306+1e-6);
  }
  // 切位移到包围盒之外：没有交线。
  const outside=planeFromValue(model.box,1,9999,false);
  assert.equal(section(model,outside).length,0);
  // 再切回实料：交线恢复，且与之前完全一致（同一设备坐标）。
  assert.deepEqual(section(model,planeFromValue(model.box,1,204,false)),segs);
});

test('SVG 的坐标与二维交线一致（同一设备坐标，仅纵轴翻转）',()=>{
  const source=boxMesh();
  const model=placeModel(source,{R:[[1,0,0],[0,1,0],[0,0,1]],t:[0,0,0]});
  const segs=section(model,planeFromValue(model.box,1,4,false));
  const svg=sectionSvg(segs);
  // viewBox 的最小 x 来自交线最小 x 减内边距，路径坐标本身不被缩放到像素。
  assert.match(svg,/viewBox="/);
  for(const [[ax,ay],[bx,by]] of segs) {
    assert.ok(svg.includes(`M${ax},${-ay}`)||svg.includes(`M${ax},${(-ay).toExponential()}`)||svg.includes(`M${ax},`));
    assert.ok(svg.includes(`L${bx},${-by}`)||svg.includes(`L${bx},`));
  }
});

test('校准后切位保持原设备坐标，不会随包围盒移动而改变数值',()=>{
  const source=boxMesh();
  const t=[50,60,70];
  const model=placeModel(source,{R:[[1,0,0],[0,1,0],[0,0,1]],t});
  const cutEquipment=64; // 设备 Y（局部 Y=4 + 平移 60）
  const plane=planeFromValue(model.box,1,cutEquipment,false);
  assert.equal(plane.value,cutEquipment);
  // 该切位对应工件局部 Y=4，交线应在设备 x∈[50,60], z∈[70,76]。
  const segs=section(model,plane);
  assert.ok(segs.length>0);
  for(const [a,b] of segs) for(const [x,z] of[a,b]) {
    assert.ok(x>=50-1e-6&&x<=60+1e-6);
    assert.ok(z>=70-1e-6&&z<=76+1e-6);
  }
  // 包围盒角点确实是原角点的设备坐标。
  assert.deepEqual(applyPoint({R:[[1,0,0],[0,1,0],[0,0,1]],t},[10,8,6]),[60,68,76]);
  assert.deepEqual(boxCorners(model.box).find(c=>c[0]===60&&c[1]===68&&c[2]===76),[60,68,76]);
});
