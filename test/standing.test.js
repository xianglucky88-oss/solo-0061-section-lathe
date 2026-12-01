import assert from 'node:assert/strict';
import { meshModel } from '../web/core/mesh.js';
import { standingCheck } from '../web/core/standing.js';
import { convexHull,hullDistance } from '../web/core/hull.js';
import { feetMesh,polygonArea,polygonCentroid } from './prism.js';
const depth=2;
const model=bump=>meshModel(feetMesh(depth,bump));
// 与 GL 裁切一致：invert=true 保留切面正侧（本工件实体所在一侧，平板切面 y=0 之上）。
const plate=m=>({axis:1,value:0,invert:true,epsilon:m.box.size*1e-8});
const cut=(m,value,invert)=>({axis:1,value,invert,epsilon:m.box.size*1e-8});
let passed=0;
const check=(name,fn)=>{ fn(); passed++; console.log(`✓ ${name}`); };
// 1. 等体积加厚块从一端移到另一端：接触面不变，重心移动，结论随之改变。
const base=model(0), left=model(-1), right=model(1);
const rBase=standingCheck(base,plate(base)), rLeft=standingCheck(left,plate(left)), rRight=standingCheck(right,plate(right));
check('两种加厚布置体积相同',()=>{
  assert.ok(Math.abs(rLeft.volume-rRight.volume)<1e-9);
  assert.ok(rLeft.volume>rBase.volume);
});
check('加厚块移动后接触面保持原样',()=>{
  const simplify=r=>r.regions.filter(x=>x.outer).map(x=>x.loop).flat().map(p=>p.join(',')).sort();
  assert.deepEqual(simplify(rLeft),simplify(rRight));
  assert.equal(rLeft.regions.filter(x=>x.outer).length,2);
  assert.deepEqual(rLeft.hull,rRight.hull);
});
check('重心随加厚块位置移动',()=>{ assert.ok(rLeft.center[0]<rBase.center[0]); assert.ok(rRight.center[0]>rBase.center[0]); });
check('立放结论随重心变化（内站稳/外倾倒）',()=>{
  assert.equal(rLeft.kind,'inside'); assert.ok(rLeft.distance>0);
  assert.equal(rRight.kind,'outside'); assert.ok(rRight.distance<0);
});
check('尖棱只有零面积接触，不进入接触块或凸轮廓',()=>{
  for(const r of [rBase,rLeft,rRight]) {
    const xs=r.hull.map(p=>p[0]);
    assert.ok(Math.max(...xs)<=6+1e-9);
    for(const {loop} of r.regions) for(const [x] of loop) assert.ok(x>=-1e-9&&x<=6+1e-9);
  }
});
// 2. 重心投影到轮廓的有向距离：内为正、边为零、外为负。
const hull=convexHull([[0,0],[4,0],[4,2],[0,2]],1e-9);
check('凸包距离符号正确',()=>{
  assert.equal(hullDistance([2,1],hull,1e-9).kind,'inside');
  assert.ok(hullDistance([2,1],hull,1e-9).distance>0);
  assert.equal(hullDistance([4,1],hull,1e-9).kind,'edge');
  assert.equal(hullDistance([4,1],hull,1e-9).distance,0);
  assert.equal(hullDistance([5,1],hull,1e-9).kind,'outside');
  assert.ok(hullDistance([5,1],hull,1e-9).distance<0);
});
// 3. 翻转保留侧：体积与重心按新保留侧重算；切到内部无贴平面时接触结论如实无法判定。
const rInv=standingCheck(base,cut(base,3,false));
check('翻转到另一侧后重心落在该侧且无贴平面时接触无法判定',()=>{
  assert.equal(rInv.status,'unknown');
  assert.match(rInv.reason,/接触/);
  assert.ok(rInv.volume>0); assert.ok(rInv.center[1]<=3+1e-6);
});
const upper=standingCheck(base,cut(base,1.5,true));
const lower=standingCheck(base,cut(base,1.5,false));
check('切面两侧体积互补、重心分居切面两侧',()=>{
  assert.ok(Math.abs(upper.volume-lower.volume)>1e-6);
  assert.ok(upper.center[1]>=1.5-1e-6);
  assert.ok(lower.center[1]<=1.5+1e-6);
  assert.ok(Math.abs((upper.volume+lower.volume)-rBase.volume)<1e-6*rBase.volume);
});
// 4. 移动切面：全部按新保留部分重算。
const rMove=standingCheck(base,cut(base,0.5,true));
check('切面移到实体内部时按新保留体积重算',()=>{
  assert.ok(rMove.volume>0&&rMove.volume<rBase.volume);
  assert.ok(rMove.center[1]>=0.5-1e-6);
});
// 5. 切面在实体外，保留侧为空（保留 y>=30，但实体最高约 y=16）。
const rEmpty=standingCheck(base,cut(base,30,true));
check('没有保留材料时无法判定',()=>{
  assert.equal(rEmpty.status,'unknown'); assert.match(rEmpty.reason,/没有保留材料/);
});
// 6. 网格缺面。
const holedMesh=feetMesh(depth,-1);
const holed=meshModel({vertices:holedMesh.vertices,faces:holedMesh.faces.slice(0,-2)});
check('网格缺面时无法判定',()=>{
  const r=standingCheck(holed,plate(holed));
  assert.equal(r.status,'unknown'); assert.match(r.reason,/缺面|流形/);
});
// 7. 多个独立连通实体。
const a=feetMesh(depth,0), b=feetMesh(depth,0);
const verts=a.vertices.concat(b.vertices.map(p=>[p[0]+20,p[1],p[2]]));
const faces=a.faces.concat(b.faces.map(f=>f.map(i=>i+a.vertices.length)));
check('多个连通实体时无法判定',()=>{
  const r=standingCheck(meshModel({vertices:verts,faces}),plate(model(0)));
  assert.equal(r.status,'unknown'); assert.match(r.reason,/连通/);
});
// 8. 体积与重心对照二维多边形解析值（等截面挤出）。
check('体积和重心与解析解一致',()=>{
  const polyL=[[0,0],[1,0],[1,1.1],[3,1.5],[5,1.1],[5,0],[6,0],[6,2.2],[7,2.21],[7.5,0],[8,2.22],[2,2.21],[2,16],[0,16]];
  const expectedVolume=polygonArea(polyL)*depth;
  const [ex,ey]=polygonCentroid(polyL);
  assert.ok(Math.abs(rLeft.volume-expectedVolume)<1e-6*expectedVolume);
  assert.ok(Math.abs(rLeft.center[0]-ex)<1e-6);
  assert.ok(Math.abs(rLeft.center[1]-ey)<1e-6);
  assert.ok(Math.abs(rLeft.center[2])<1e-9);
});
// 9. 另一轴切面同样可判定。
check('X 轴切面的立放检查可运行',()=>{
  const r=standingCheck(base,{axis:0,value:2,invert:true,epsilon:base.box.size*1e-8});
  assert.ok(r.status==='ok'||r.status==='unknown');
});
// 10. 接触面外轮廓与孔洞的绕向区分（外轮廓为正、内孔为负）。
const { signedArea2 }=await import('../web/core/loop-from-edges.js');
check('外轮廓与内孔按有向面积区分',()=>{
  const outer=[[0,0],[4,0],[4,4],[0,4]];
  const hole=[[1,1],[1,3],[3,3],[3,1]];
  assert.ok(signedArea2(outer)>0);
  assert.ok(signedArea2(hole)<0);
});
console.log(`\n${passed} 项检查全部通过`);
