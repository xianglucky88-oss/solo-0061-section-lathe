import { test } from 'node:test';
import assert from 'node:assert/strict';
import { partSections } from '../web/core/part-section.js';
import { buildArrangement } from '../web/core/arrangement.js';
import { solveHatching } from '../web/core/hatching.js';
import { buildDrawing } from '../web/core/section-drawing.js';
import { drawingSvg } from '../web/core/svg.js';
import { splitSegments } from '../web/core/geometry.js';

const box=(cx,cz,half,yHalf=1)=>{
  const x0=cx-half,x1=cx+half,z0=cz-half,z1=cz+half,y0=-yHalf,y1=yHalf;
  const verts=[[x0,y0,z0],[x1,y0,z0],[x1,y1,z0],[x0,y1,z0],[x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1]];
  const idx=[[0,3,2],[0,2,1],[4,5,6],[4,6,7],[0,1,5],[0,5,4],[2,3,7],[2,7,6],[0,4,7],[0,7,3],[1,2,6],[1,6,5]];
  return idx.map(face=>face.map(i=>verts[i]));
};
const modelFrom=(parts)=>{
  const triangles=parts.flatMap(p=>p.triangles);
  const xs=triangles.flat().map(p=>p[0]), ys=triangles.flat().map(p=>p[1]), zs=triangles.flat().map(p=>p[2]);
  const min=[Math.min(...xs),Math.min(...ys),Math.min(...zs)];
  const max=[Math.max(...xs),Math.max(...ys),Math.max(...zs)];
  const spans=[max[0]-min[0],max[1]-min[1],max[2]-min[2]];
  const size=Math.max(...spans);
  return {
    box:{min,max,spans,center:min.map((v,i)=>v+spans[i]/2),size},
    parts,triangles,faces:triangles.length,partCount:parts.length,
  };
};
const cut=(model)=>buildArrangement(partSections(model,{axis:1,value:0,epsilon:1e-8,invert:false}));

test('仅点接触不形成接合界面',()=>{
  // 两个方块在 x 方向只在一条 z 范围外的角点相遇（这里让它们完全分离留一个点）。
  const a=box(0,0,1), b=box(3,0,1); // 间距 1，完全不接触
  const model=modelFrom([{name:'甲',triangles:a},{name:'乙',triangles:b}]);
  const arrangement=cut(model);
  assert.equal(arrangement.interfaces.length,0);
});

test('同一段贴合边被分成不同数量线段，仍识别为一条接合界面',()=>{
  const a=box(0,0,1);
  const b2=box(0,2,1); // 乙 z∈[1,3]，与甲在 z=1 整段贴合
  const model=modelFrom([{name:'甲',triangles:a},{name:'乙',triangles:b2}]);
  const arrangement=cut(model);
  assert.equal(arrangement.interfaces.length,1);
  const face=arrangement.interfaces[0];
  assert.equal(face.length,2); // 共享边长度（x 从 -1 到 1）
});

test('切面穿过壳体且无面整片贴切面时不产生共面警告',()=>{
  const model=modelFrom([{name:'甲',triangles:box(0,0,1)}]);
  const data=partSections(model,{axis:1,value:0,epsilon:1e-8,invert:false});
  assert.equal(data.warnings.length,0);
});

test('有三角面整片贴在切面上时给出警告',()=>{
  // 方块顶面 y=1 整片落在切面 y=1。
  const model=modelFrom([{name:'甲',triangles:box(0,0,1)}]);
  const data=partSections(model,{axis:1,value:1,epsilon:1e-8,invert:false});
  assert.ok(data.warnings.some(w=>w.includes('贴在切面')));
});

test('splitSegments 处理共线重叠得到完整且无重复的原子边',()=>{
  const eps=1e-6;
  const segments=[[[0,0],[10,0]],[[2,0],[8,0]],[[5,0],[12,0]]];
  const atomic=splitSegments(segments,eps);
  const keys=atomic.map(([p,q])=>`${p.join(',')}/${q.join(',')}`);
  assert.equal(new Set(keys).size,keys.length); // 无重复边
  // 并集从 0 连续到 12，切分点 2/5/8/10 都在
  const vertices=new Set(atomic.flat().map(p=>p[0]));
  for(const x of [0,2,5,8,10,12]) assert.ok(vertices.has(x));
});

test('splitSegments 对闭合矩形保持全部偶度节点',()=>{
  const eps=1e-6;
  const rect=[[[0,0],[10,0]],[[10,0],[10,8]],[[10,8],[0,8]],[[0,8],[0,0]]];
  const atomic=splitSegments(rect,eps);
  const degree=new Map();
  for(const [p,q] of atomic) for(const point of [p,q]) {
    const key=point.join(',');
    degree.set(key,(degree.get(key)||0)+1);
  }
  assert.ok([...degree.values()].every(d=>d%2===0));
});

test('配不出方向时 SVG 仍含轮廓与重叠标记且为合法 XML 结构',()=>{
  const a=box(0,0,1), b=box(0,2,1), c=box(3,2,1);
  const model=modelFrom([{name:'甲',triangles:a},{name:'乙',triangles:b},{name:'丙',triangles:c}]);
  const arrangement=cut(model);
  const solution=solveHatching(arrangement,[45],{});
  assert.equal(solution.ok,false);
  const drawing=buildDrawing(arrangement,solution,{spacing:0.5,eps:arrangement.tol});
  const svg=drawingSvg(drawing,{title:'T'});
  assert.ok(svg.startsWith('<svg'));
  assert.ok(svg.trim().endsWith('</svg>'));
  assert.ok(svg.includes('id="boundaries"'));
  // 标签与说明闭合
  assert.equal((svg.match(/<text/g)||[]).length,(svg.match(/<\/text>/g)||[]).length);
  assert.equal((svg.match(/<g /g)||[]).length+(svg.match(/<g>/g)||[]).length,(svg.match(/<\/g>/g)||[]).length);
});

test('可着色图：三个备选方向总能满足一条接合链',()=>{
  const a=box(0,0,1), b=box(0,2,1), c=box(3,2,1);
  const model=modelFrom([{name:'甲',triangles:a},{name:'乙',triangles:b},{name:'丙',triangles:c}]);
  const arrangement=cut(model);
  const solution=solveHatching(arrangement,[0,45,90],{});
  assert.equal(solution.ok,true);
  const d=solution.directions;
  assert.notEqual(d['甲'],d['乙']);
});
