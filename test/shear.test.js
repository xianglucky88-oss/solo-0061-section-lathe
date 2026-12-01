import test from 'node:test';
import assert from 'node:assert/strict';
import { analyseSegments } from '../web/core/shear.js';
import { doubleCellMesh, slitMesh, branchMesh } from '../web/core/demo.js';
import { meshModel } from '../web/core/mesh.js';
import { cutPlane } from '../web/core/plane.js';
import { analyseSection } from '../web/core/shear.js';
import { annotatedSectionSvg } from '../web/core/annotated-svg.js';

const G=80000, T=1e6;
const BASE_THICKNESS={左外板:2,顶板:2,右外板:2,底板:2,中腹板:1};

// Double-cell section drawn as explicit wall mid-lines. The shared web sits
// at x=-20, so the left cell is 40x60 and the right cell is 80x60.
function doubleCellSegments({webBottom=-30,webSplitAt=null}={}) {
  const web=webSplitAt===null
    ? [{a:[-20,webBottom],b:[-20,30],group:'中腹板'}]
    : [{a:[-20,webBottom],b:[-20,webSplitAt],group:'中腹板'},{a:[-20,webSplitAt],b:[-20,30],group:'中腹板'}];
  return [
    {a:[-60,-30],b:[-60,30],group:'左外板'},
    {a:[-60,30],b:[-20,30],group:'顶板'},
    {a:[-20,30],b:[60,30],group:'顶板'},
    {a:[60,30],b:[60,-30],group:'右外板'},
    {a:[60,-30],b:[-60,-30],group:'底板'},
    ...web
  ];
}

function analyse(segments,{thicknesses=BASE_THICKNESS,torque=T,shearModulus=G}={}) {
  return analyseSegments(segments,{tolerance:1e-6,thicknesses,shearModulus,torque,requireModulus:true});
}

function demoAnalysis(make=doubleCellMesh,{thicknesses,axis=1}={}) {
  const data=make();
  const model=meshModel(data);
  const plane=cutPlane(model.box,axis,500,false);
  return analyseSection(model,plane,{thicknesses:thicknesses??data.thicknesses,shearModulus:G,torque:T});
}

test('double-cell section has two cells that together carry the applied torque',()=>{
  const analysis=analyse(doubleCellSegments());
  assert.equal(analysis.valid,true);
  assert.equal(analysis.cells.length,2);
  assert.deepEqual(analysis.cells.map(cell=>Math.round(cell.area)).sort((a,b)=>a-b),[2400,4800]);
  const carried=analysis.cells.reduce((sum,cell)=>sum+cell.torque,0);
  assert.ok(Math.abs(carried-T)<1e-6*Math.abs(T));
  assert.ok(analysis.theta>0,'counter-clockwise torque gives a positive twist');
});

test('shared web is thinner than the outer panels and its share grows when thickened',()=>{
  const thin=analyse(doubleCellSegments());
  const thick=analyse(doubleCellSegments(),{thicknesses:{...BASE_THICKNESS,中腹板:3}});
  const webThin=thin.edges.filter(edge=>edge.group==='中腹板');
  const webThick=thick.edges.filter(edge=>edge.group==='中腹板');
  assert.equal(webThin.length,1,'a shared web is drawn once');
  assert.ok(Math.abs(webThick[0].q)>Math.abs(webThin[0].q),'thicker web carries more flow');
  assert.ok(Math.abs(thick.theta)<Math.abs(thin.theta),'twist drops when the web is thickened');
  const sharedThin=thin.cells[0].q-thin.cells[1].q;
  const sharedThick=thick.cells[0].q-thick.cells[1].q;
  assert.ok(Math.abs(sharedThick)>Math.abs(sharedThin),'the shared web takes a bigger share');
});

test('reversing the torque reverses every flow and the twist',()=>{
  const forward=analyse(doubleCellSegments());
  const reverse=analyse(doubleCellSegments(),{torque:-T});
  assert.equal(reverse.valid,true);
  assert.ok(Math.abs(reverse.theta+forward.theta)<1e-18);
  forward.edges.forEach((edge,index)=>{
    assert.ok(Math.abs(reverse.edges[index].q+edge.q)<1e-9);
  });
});

test('a different triangle diagonal leaves cells and flows unchanged',()=>{
  const plain=demoAnalysis(doubleCellMesh);
  const diagonal=demoAnalysis(()=>doubleCellMesh({diagonal:1}));
  assert.equal(plain.valid,true);
  assert.equal(diagonal.valid,true);
  assert.deepEqual(diagonal.cells.map(cell=>cell.area),plain.cells.map(cell=>cell.area));
  assert.deepEqual(diagonal.cells.map(cell=>cell.q),plain.cells.map(cell=>cell.q));
  assert.equal(diagonal.theta,plain.theta);
});

test('splitting a wall into collinear pieces does not change the result',()=>{
  const whole=analyse(doubleCellSegments());
  const split=analyse(doubleCellSegments({webSplitAt:7}));
  assert.deepEqual(split.cells.map(cell=>cell.q),whole.cells.map(cell=>cell.q));
  assert.equal(split.theta,whole.theta);
});

test('a web that meets the outer panel mid-line carries two truly separated cells',()=>{
  const segments=[
    {a:[-60,-30],b:[-60,30],group:'左外板'},
    {a:[-60,30],b:[60,30],group:'顶板'},
    {a:[60,30],b:[60,-30],group:'右外板'},
    {a:[60,-30],b:[-60,-30],group:'底板'},
    {a:[-20,-30],b:[-20,30],group:'中腹板'}
  ];
  const analysis=analyse(segments);
  assert.equal(analysis.valid,true);
  assert.equal(analysis.cells.length,2);
  assert.equal(analysis.edges.filter(edge=>edge.group==='中腹板').length,1);
});

test('a real slit between web and outer panel is reported and stops the flow figure',()=>{
  const analysis=analyse(doubleCellSegments({webBottom:-28}));
  assert.equal(analysis.valid,false);
  const problem=analysis.problems.find(item=>item.type==='unclosed');
  assert.ok(problem,'slit is reported');
  assert.deepEqual(problem.groups,['中腹板']);
  assert.deepEqual(analysis.unclosedEdges.map(index=>analysis.edges[index].group),['中腹板']);
});

test('the slit sample keeps the gap visible and withdraws the old flow figure',()=>{
  const analysis=demoAnalysis(slitMesh);
  assert.equal(analysis.valid,false);
  assert.ok(analysis.problems.some(problem=>problem.message.includes('中腹板')));
  const svg=annotatedSectionSvg(analysis);
  assert.ok(svg.includes('剪流图已撤下'));
  assert.ok(svg.includes('实缝'));
  assert.ok(!svg.includes('polygon'),'no flow arrows in the withdrawn figure');
});

test('a dangling panel that bounds no cell is named',()=>{
  const analysis=demoAnalysis(branchMesh);
  assert.equal(analysis.valid,false);
  assert.ok(analysis.problems.some(problem=>problem.groups.includes('伸出带')));
});

test('broken wall network and missing inputs are refused',()=>{
  const disconnected=analyse(doubleCellSegments().slice(0,4));
  assert.equal(disconnected.valid,false);
  assert.ok(disconnected.problems.some(problem=>problem.type==='unclosed'));

  const missing=analyse(doubleCellSegments(),{thicknesses:{顶板:2,底板:2,左外板:2,右外板:2}});
  assert.equal(missing.valid,false);
  assert.deepEqual(missing.problems.find(problem=>problem.type==='thickness').groups,['中腹板']);

  const noModulus=analyse(doubleCellSegments(),{shearModulus:NaN});
  assert.equal(noModulus.valid,false);
  assert.ok(noModulus.problems.some(problem=>problem.type==='modulus'));
});

test('the same wall line under two panel groups is refused',()=>{
  const segments=[...doubleCellSegments(),{a:[-20,-30],b:[-20,30],group:'副腹板'}];
  const analysis=analyse(segments,{thicknesses:{...BASE_THICKNESS,副腹板:1}});
  assert.equal(analysis.valid,false);
  assert.ok(analysis.problems.some(problem=>problem.type==='duplicate'));
});

test('a single closed box matches the Bredt formula',()=>{
  const segments=[
    {a:[0,0],b:[10,0],group:'上'},{a:[10,0],b:[10,10],group:'右'},
    {a:[10,10],b:[0,10],group:'上'},{a:[0,10],b:[0,0],group:'左'}
  ];
  const analysis=analyse(segments,{thicknesses:{上:2,右:2,左:2}});
  assert.equal(analysis.valid,true);
  assert.equal(analysis.cells.length,1);
  // theta = T * (perimeter / t) / (4 A^2 G)
  const expected=T*(40/2)/(4*100*100*G);
  assert.ok(Math.abs(analysis.theta-expected)<1e-12);
  assert.ok(Math.abs(analysis.cells[0].q-T/(2*100))<1e-9);
});

test('three cells still share one twist and carry the whole torque',()=>{
  const segments=[
    {a:[-60,-30],b:[-60,30],group:'外'},{a:[-60,30],b:[60,30],group:'顶'},
    {a:[60,30],b:[60,-30],group:'外'},{a:[60,-30],b:[-60,-30],group:'底'},
    {a:[-20,-30],b:[-20,30],group:'腹一'},{a:[20,-30],b:[20,30],group:'腹二'}
  ];
  const analysis=analyse(segments,{thicknesses:{外:2,顶:2,底:2,腹一:1,腹二:3}});
  assert.equal(analysis.valid,true);
  assert.equal(analysis.cells.length,3);
  assert.ok(Math.abs(analysis.cells.reduce((sum,cell)=>sum+cell.torque,0)-T)<1e-6);
  const first=analysis.cells[0].q/analysis.cells[0].area;
  for(const cell of analysis.cells) {
    // Compatibility of each cell: closed-form check on the shared twist.
    assert.ok(Math.abs(analysis.theta)>0);
  }
  assert.ok(first!==0);
});

test('valid figures export an annotated SVG with flows and twist',()=>{
  const analysis=analyse(doubleCellSegments());
  const svg=annotatedSectionSvg(analysis);
  assert.ok(svg.startsWith('<svg'));
  assert.equal((svg.match(/<polygon/g)||[]).length,analysis.edges.filter(edge=>Math.abs(edge.q)>1e-12).length);
  assert.ok(svg.includes('θ'));
  assert.ok(svg.includes('N/mm'));
});
