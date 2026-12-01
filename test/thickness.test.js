import test from 'node:test';
import assert from 'node:assert/strict';
import { meshModel } from '../web/core/mesh.js';
import { materialRegions, projectedTriangles, probeRay } from '../web/core/regions.js';
import { cutPlane } from '../web/core/plane.js';
import { thicknessAt } from '../web/core/thickness.js';
import { materialSvg } from '../web/core/material-svg.js';

const boxFaces=[
  [0,1,2],[0,2,3],[4,6,5],[4,7,6],
  [0,4,5],[0,5,1],[1,5,6],[1,6,2],
  [2,6,7],[2,7,3],[3,7,4],[3,4,0],
];
function box(x0,x1,y0,y1,z0,z1) {
  return { vertices:[
    [x0,y0,z0],[x1,y0,z0],[x1,y0,z1],[x0,y0,z1],
    [x0,y1,z0],[x1,y1,z0],[x1,y1,z1],[x0,y1,z1],
  ], faces:boxFaces };
}
function join(...parts) {
  const vertices=[], faces=[];
  for(const part of parts) {
    const offset=vertices.length;
    vertices.push(...part.vertices);
    faces.push(...part.faces.map(face=>face.map(i=>i+offset)));
  }
  return { vertices, faces };
}
// Wedge with a continuous sloped top: y_top = 2 + 0.5*x, base y=0, spanning z 0..4.
function wedge() {
  const vertices=[
    [0,0,0],[8,0,0],[8,0,4],[0,0,4],
    [0,2,4],[8,6,4],[0,2,0],[8,6,0],
  ];
  const faces=[
    [0,1,2],[0,2,3],
    [0,6,7],[0,7,1],
    [3,2,5],[3,5,4],
    [0,3,4],[0,4,6],
    [1,7,5],[1,5,2],
    [4,5,7],[4,7,6],
  ];
  return { vertices, faces };
}
function setup(mesh, axis, slider, invert=false) {
  const model=meshModel(mesh);
  const plane=cutPlane(model.box,axis,slider,invert);
  const cache=new Map();
  const result=materialRegions(model,plane,4,cache);
  return { model, plane, result, tris:result.tris };
}

test('隔空两零件投影叠合：空气不计、完全在保留侧且不碰切面的零件仍计入', ()=>{
  // Bottom box touches the cut plane y=0; top box sits at y=6..9, wholly on the kept side.
  const mesh=join(box(0,6,0,4,0,6), box(2,8,6,9,2,8));
  const { model, plane, tris, result }=setup(mesh,1,0);
  assert.equal(model.parts,2);
  // Overlap footprint: bottom 0..4 + top 6..9 = 7, air gap 4..6 excluded.
  const overlap=thicknessAt([3,3],tris,plane,plane.epsilon);
  assert.ok(Math.abs(overlap-7)<1e-6, `叠合处应合计 7，实际 ${overlap}`);
  // Bottom-only footprint: only 0..4 remains.
  const bottomOnly=thicknessAt([1,1],tris,plane,plane.epsilon);
  assert.ok(Math.abs(bottomOnly-4)<1e-6, `薄料处应为 4，实际 ${bottomOnly}`);
  // Outside both parts: no material.
  assert.equal(thicknessAt([-3,-3],tris,plane,plane.epsilon),0);
  // Probe lists two separate solid segments with an air gap between them.
  const ray=probeRay([3,3],tris,plane,plane.epsilon);
  assert.equal(ray.segments.length,2);
  assert.equal(ray.total,7);
  const air=ray.gaps.find(g=>!g.leading);
  assert.ok(air && Math.abs((air.hi-air.lo)-2)<1e-9);
  // Region count covers all three classes at minimum thickness 4.
  const statuses=new Set(result.regions.map(r=>r.status));
  assert.ok(statuses.has('none')&&(statuses.has('thin')||statuses.has('ok')));
});

test('翻转保留侧：裁掉一侧的材料不计入', ()=>{
  const mesh=box(0,6,-5,5,0,6);
  const { plane, tris }=setup(mesh,1,500,true);
  assert.ok(Math.abs(plane.value)<1e-9);
  // Inverted keeps y <= 0, so kept thickness is 5, not 10.
  assert.ok(Math.abs(thicknessAt([1,1],tris,plane,plane.epsilon)-5)<1e-6);
});

test('斜壁厚度渐变：恰好等于下限算达到，两侧区域分开', ()=>{
  const model=meshModel(wedge());
  const plane=cutPlane(model.box,1,0);
  const cache=new Map();
  const result=materialRegions(model,plane,5,cache);
  // Slope y=2+0.5x crosses T=5 at x=6 (query on an interior z away from end caps).
  const atLimit=thicknessAt([6,2],result.tris,plane,plane.epsilon);
  assert.ok(Math.abs(atLimit-5)<1e-6);
  assert.ok(thicknessAt([7,2],result.tris,plane,plane.epsilon)>5);
  assert.ok(thicknessAt([5,2],result.tris,plane,plane.epsilon)<5);
  const okRegion=result.regions.filter(r=>r.status==='ok');
  const thinRegion=result.regions.filter(r=>r.status==='thin');
  assert.ok(okRegion.length&&thinRegion.length,'斜壁上应同时存在达到与不足区域');
});

test('无料区域与 SVG 矢量输出', ()=>{
  const mesh=join(box(0,4,0,3,0,4), box(6,10,0,7,0,4));
  const { result, plane }=setup(mesh,1,0);
  assert.ok(result.regions.some(r=>r.status==='none'));
  const svg=materialSvg({ regions:result.regions, bounds:result.bounds, probes:[], minimum:4, axisName:'Y' });
  assert.ok(svg.includes('viewBox')&&svg.includes('region-thin')&&svg.includes('region-ok'));
});

test('测点实料段起止坐标与合计', ()=>{
  const mesh=join(box(0,6,0,4,0,6), box(2,8,6,9,2,8));
  const { plane, tris }=setup(mesh,1,0);
  const ray=probeRay([3,5],tris,plane,plane.epsilon);
  assert.deepEqual(ray.segments.map(s=>[s.lo,s.hi]).sort((a,b)=>a[0]-b[0]),[[0,4],[6,9]]);
  assert.equal(ray.total,7);
});

test('恰好等于下限算达到：分类阈值包含等号', ()=>{
  // Uniform box of kept thickness exactly 4. At minimum 4 it must be "ok", just above it "thin".
  const model=meshModel(box(0,6,0,4,0,6));
  const plane=cutPlane(model.box,1,0);
  const atLimit=new Set(materialRegions(model,plane,4,new Map()).regions.map(r=>r.status));
  assert.ok(atLimit.has('ok')&&!atLimit.has('thin'),'等于下限应判达标');
  const over=materialRegions(model,plane,4.0001,new Map());
  assert.ok(over.regions.every(r=>r.status!=='ok'),'高于下限即不足');
});

test('两零件叠合处达标，两旁各自薄料仍标不足', ()=>{
  // Each part alone is only 3 thick; where their footprints overlap the total 6 reaches the
  // 5-unit limit, while the single-part strips on both sides stay thin.
  const mesh=join(box(0,8,0,3,0,8), box(4,12,5,8,2,10));
  const { result, plane, tris }=setup(mesh,1,0);
  const statuses=new Set(result.regions.map(r=>r.status));
  assert.ok(statuses.has('ok')&&statuses.has('thin')&&statuses.has('none'));
  // Overlap column (x in 4..8, z in 2..8) reaches 6; single-part columns stay at 3.
  assert.ok(Math.abs(thicknessAt([6,5],tris,plane,plane.epsilon)-6)<1e-6);
  assert.ok(Math.abs(thicknessAt([2,4],tris,plane,plane.epsilon)-3)<1e-6);
  assert.ok(Math.abs(thicknessAt([10,9],tris,plane,plane.epsilon)-3)<1e-6);
});

