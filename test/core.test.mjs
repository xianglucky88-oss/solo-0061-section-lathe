import assert from 'node:assert/strict';
import { test } from 'node:test';
import { demoMesh } from '../web/core/demo.js';
import { meshModel } from '../web/core/mesh.js';
import { cutPlane } from '../web/core/plane.js';
import { section } from '../web/core/section.js';
import { lengthOf } from '../web/core/measure.js';
import { viewMatrix, canvasRayWorld, projectToCanvas } from '../web/core/camera.js';
import { pickFace } from '../web/core/pick.js';
import { faceState } from '../web/core/face-state.js';
import { groupForFace, sourceItems } from '../web/core/locate.js';
import { validateSelection, faceSelection, segmentSelection } from '../web/core/selection.js';
import { retainedArea } from '../web/core/clip.js';
import { trianglePlane } from '../web/core/triangle-plane.js';

const canvas={width:850,height:430};
const model=meshModel(demoMesh());
const plane=cutPlane(model.box,1,470,false);
const view=viewMatrix(32,26);

test('section groups unique segments and keeps source line numbers',()=>{
  const groups=section(model,plane);
  assert.ok(groups.length>0);
  for(const group of groups) {
    assert.equal(new Set(group.sources.map(s=>s.faceIndex)).size,group.sources.length);
    for(const source of group.sources) assert.equal(source.line,model.lines[source.faceIndex]);
  }
  const total=groups.reduce((n,g)=>n+g.sources.length,0);
  assert.ok(total>=groups.length);
  assert.ok(lengthOf(groups)>0);
});

test('invert keeps the same cross-section length',()=>{
  const a=section(model,plane), b=section(model,{...plane,invert:true});
  assert.ok(a.length>0&&b.length>0);
  assert.ok(Math.abs(lengthOf(a)-lengthOf(b))<1e-6);
});

test('picking returns nearest retained face and it reads visible',()=>{
  const center=projectToCanvas(view,model,canvas,model.box.center);
  const hit=pickFace(model,plane,canvasRayWorld(model,view,canvas,center[0],center[1]));
  assert.ok(hit);
  assert.equal(faceState(model,plane,hit.faceIndex,{point:hit.point},view).state,'visible');
});

test('clicking a visible participating face resolves to the segment it contributes',()=>{
  const groups=section(model,plane);
  const midpoint=([a,b])=>a.map((value,index)=>(value+b[index])/2);
  let checked=0;
  for(const group of groups) for(const source of group.sources) {
    if(faceState(model,plane,source.faceIndex,{segment:source.world},view).state!=='visible') continue;
    const pixel=projectToCanvas(view,model,canvas,midpoint(source.world));
    const hit=pickFace(model,plane,canvasRayWorld(model,view,canvas,pixel[0],pixel[1]));
    assert.ok(hit,'a visible section midpoint must be pickable on the retained side');
    assert.equal(groupForFace(groups,hit.faceIndex)?.key,group.key);
    checked++; if(checked>12) return;
  }
  assert.ok(checked>0);
});

test('segment selection lists every source and never marks a hidden source visible incorrectly',()=>{
  const groups=section(model,plane);
  for(const group of groups) {
    const selection=segmentSelection({modelToken:1,plane,groupKey:group.key});
    const {items,highlightFace}=sourceItems(model,plane,groups,selection,view);
    assert.equal(items.length,group.sources.length);
    for(const item of items) assert.ok(['visible','occluded','removed'].includes(item.state));
    if(highlightFace>=0) {
      const picked=items.find(item=>item.faceIndex===highlightFace);
      assert.equal(picked.state,'visible');
    }
  }
});

test('selection is invalidated by plane move, axis change, and model swap',()=>{
  const groups=section(model,plane);
  const sel=segmentSelection({modelToken:7,plane,groupKey:groups[0].key});
  assert.deepEqual(validateSelection(sel,{modelToken:7,faceCount:model.faces,plane,groups}).selection,sel);
  const moved={...plane,value:plane.value+1e-3};
  assert.equal(validateSelection(sel,{modelToken:7,faceCount:model.faces,plane:moved,groups:section(model,moved)}).selection,null);
  assert.equal(validateSelection(sel,{modelToken:7,faceCount:model.faces,plane:{...plane,axis:0},groups}).selection,null);
  assert.equal(validateSelection(sel,{modelToken:8,faceCount:model.faces,plane,groups}).selection,null);
  const face=faceSelection({modelToken:7,plane,faceIndex:0,line:1,groupKey:null,samplePoint:null});
  assert.deepEqual(validateSelection(face,{modelToken:7,faceCount:model.faces,plane,groups}).selection,face);
  assert.equal(validateSelection(face,{modelToken:7,faceCount:0,plane,groups}).selection,null);
});

test('clipping drops the cut-away half',()=>{
  const triangle=[[0,0,0],[10,0,0],[0,0,10]];
  const yPlane={axis:1,value:0,invert:false,epsilon:1e-8,clipEpsilon:1e-7};
  assert.ok(Math.abs(retainedArea(triangle,yPlane)-50)<1e-6);
  const fullyAway=triangle.map(p=>[p[0],5,p[2]]);
  assert.equal(retainedArea(fullyAway,yPlane),0);
});
