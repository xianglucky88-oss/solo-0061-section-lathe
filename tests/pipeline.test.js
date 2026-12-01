// 纯 Node 运行：node --test tests/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { demoMesh } from '../web/core/demo.js';
import { meshModel } from '../web/core/mesh.js';
import { cutPlane } from '../web/core/plane.js';
import { partSections } from '../web/core/part-section.js';
import { buildArrangement } from '../web/core/arrangement.js';
import { solveHatching } from '../web/core/hatching.js';
import { buildDrawing } from '../web/core/section-drawing.js';
import { drawingSvg } from '../web/core/svg.js';
import { parseObj } from '../web/core/obj.js';
import { hatchPart } from '../web/core/hatching.js';

function pipeline(directions=[45,135,0,90],locks={}) {
  const model=meshModel(demoMesh());
  const plane=cutPlane(model.box,1,500,false);
  const sections=partSections(model,plane);
  const arrangement=buildArrangement(sections);
  const solution=solveHatching(arrangement,directions,locks);
  const drawing=buildDrawing(arrangement,solution,{spacing:model.box.size/45,eps:arrangement.tol});
  return {model,plane,sections,arrangement,solution,drawing};
}
test('按对象名分出三个零件且各有闭合截面环',()=>{
  const {model,sections}=pipeline();
  assert.equal(model.partCount,3);
  assert.deepEqual(model.parts.map(p=>p.name),['轴','壳体','端盖']);
  assert.ok(sections.parts.every(part=>part.loops.length>=1));
  assert.ok(sections.parts.every(part=>part.openChains.length===0));
});
test('切出接合界面：轴/壳体、壳体/端盖，且长度非零',()=>{
  const {arrangement}=pipeline();
  const pairs=arrangement.interfaces.map(i=>[i.a,i.b].sort().join('/')).sort();
  assert.ok(pairs.includes(['壳体','轴'].sort().join('/')));
  assert.ok(pairs.includes(['壳体','端盖'].sort().join('/')));
  assert.ok(arrangement.interfaces.every(i=>i.length>0));
  // 点接触不计界面：界面在切面内各有非零长度
  const shaftShell=arrangement.interfaces.find(i=>[i.a,i.b].sort().join('/')==='壳体/轴');
  assert.ok(shaftShell.length>1);
});
test('重叠区域被单独识别并注明两个零件',()=>{
  const {arrangement,drawing}=pipeline();
  assert.ok(arrangement.faces.some(f=>f.overlap));
  const overlap=drawing.overlaps[0];
  assert.equal(overlap.owners.length,2);
  assert.ok(overlap.owners.includes('轴')&&overlap.owners.includes('壳体'));
});
test('排线：同零件各块同向、相接零件异向',()=>{
  const {solution}=pipeline();
  assert.equal(solution.ok,true);
  const d=solution.directions;
  assert.notEqual(d['轴'],d['壳体']);
  assert.notEqual(d['壳体'],d['端盖']);
});
test('锁定方向被采用',()=>{
  const {solution}=pipeline([45,135,0,90],{'轴':0});
  assert.equal(solution.ok,true);
  assert.equal(solution.directions['轴'],0);
});
test('方向不足时配不出并给出可复核关系，仍保留轮廓与重叠标记',()=>{
  const {arrangement}=pipeline();
  const solution=solveHatching(arrangement,[45],{});
  assert.equal(solution.ok,false);
  assert.ok(solution.reason.some(line=>line.includes('接合关系')));
  const drawing=buildDrawing(arrangement,solution,{spacing:1,eps:arrangement.tol});
  assert.ok(drawing.boundaries.length>0);
  assert.ok(drawing.overlaps.length>0);
});
test('冲突锁定被报告',()=>{
  const {arrangement}=pipeline();
  const solution=solveHatching(arrangement,[45,135],{'轴':45,'壳体':45});
  assert.equal(solution.ok,false);
  assert.ok(solution.conflicts.some(c=>c.type==='lock-clash'));
});
test('SVG 含独立的边界、排线、重叠和说明分组',()=>{
  const {drawing}=pipeline();
  const svg=drawingSvg(drawing,{title:'测试',plane:'Y=0'});
  for(const id of ['hatching','boundaries','joint-interfaces','overlaps','legend','labels']) {
    assert.ok(svg.includes(`id="${id}"`),id);
  }
  assert.ok(svg.includes('重叠1'));
  assert.ok(svg.includes('轴')&&svg.includes('壳体'));
  // 所有 id 必须唯一（中文零件名也不能坍缩成同名 id）。
  const ids=[...svg.matchAll(/ id="([^"]+)"/g)].map(match=>match[1]);
  assert.equal(new Set(ids).size,ids.length);
});
test('OBJ 解析按 o/g 分组',()=>{
  const text=['o 甲','v 0 0 0','v 1 0 0','v 0 1 0','f 1 2 3',
    'g 乙','v 0 0 1','v 1 0 1','v 0 1 1','f 4 5 6'].join('\n');
  const parsed=parseObj(text);
  assert.deepEqual(parsed.groups.map(g=>g.name),['甲','乙']);
  assert.equal(parsed.groups[0].faces.length,1);
});
test('同一对象多块互不相连实料产生多个外环且排线同向',()=>{
  // 两个分离方块，同名对象，切面 y=0 只穿过边、不经过顶点。
  const box=(cx,cz,half)=>{
    const x0=cx-half,x1=cx+half,z0=cz-half,z1=cz+half,y0=-1,y1=1;
    const verts=[[x0,y0,z0],[x1,y0,z0],[x1,y1,z0],[x0,y1,z0],[x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1]];
    const idx=[[0,3,2],[0,2,1],[4,5,6],[4,6,7],[0,1,5],[0,5,4],[2,3,7],[2,7,6],[0,4,7],[0,7,3],[1,2,6],[1,6,5]];
    return idx.map(face=>face.map(i=>verts[i]));
  };
  const triangles=[...box(1,0.5,1),...box(5,0.5,1)];
  const model={box:{min:[0,-1,-.5],max:[6,1,1.5],spans:[6,2,2],center:[3,0,.5],size:6},
    parts:[{name:'双块',triangles}],triangles,faces:triangles.length,partCount:1};
  const plane={axis:1,value:0,epsilon:1e-8,invert:false};
  const sections=partSections(model,plane);
  assert.equal(sections.parts[0].loops.length,2);
  assert.equal(sections.parts[0].openChains.length,0);
  const lines=hatchPart(sections.parts[0].loops,45,0.2,sections.tol);
  assert.ok(lines.length>0);
});
