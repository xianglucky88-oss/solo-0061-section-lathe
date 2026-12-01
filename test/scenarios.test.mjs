import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseObj } from '../web/core/obj.js';
import { meshModel } from '../web/core/mesh.js';
import { cutPlane } from '../web/core/plane.js';
import { section } from '../web/core/section.js';
import { lengthOf } from '../web/core/measure.js';
import { viewMatrix } from '../web/core/camera.js';
import { pickFace } from '../web/core/pick.js';
import { faceState } from '../web/core/face-state.js';
import { sourceItems } from '../web/core/locate.js';
import { segmentSelection, faceSelection } from '../web/core/selection.js';
import { faceReference } from '../web/core/reference.js';
import { demoMesh } from '../web/core/demo.js';

const canvas={width:850,height:430};

// Four triangles crossing y=10 along the same chord, imported from an OBJ so
// their source lines differ even though their section segment is identical.
function coincidentObj() {
  return [
    'v -10 0 0','v 10 0 0','v 0 20 0',
    'v -10 0 0','v 10 0 0','v 0 20 0',
    'v -10 0 0','v 10 0 0','v 0 20 0',
    'v -10 0 0','v 10 0 0','v 0 20 0',
    'f 1 2 3','f 4 5 6','f 7 8 9','f 10 11 12'
  ].join('\n');
}

test('OBJ source line numbers survive parsing and grouping',()=>{
  const parsed=parseObj(coincidentObj());
  const model=meshModel(parsed);
  assert.deepEqual(model.lines,[13,14,15,16]);
  const plane=cutPlane(model.box,1,500,false);
  const groups=section(model,plane);
  assert.equal(groups.length,1);
  assert.deepEqual(groups[0].sources.map(source=>source.line),[13,14,15,16]);
});

test('coincident faces count once for preview and length but every source is listed',()=>{
  const model=meshModel(parseObj(coincidentObj()));
  const plane=cutPlane(model.box,1,500,false);
  const groups=section(model,plane);
  assert.equal(groups.length,1);
  assert.ok(Math.abs(lengthOf(groups)-10)<1e-9);
  const selection=segmentSelection({modelToken:0,plane,groupKey:groups[0].key});
  const {items}=sourceItems(model,plane,groups,selection,viewMatrix(32,26));
  assert.equal(items.length,4);
  assert.deepEqual(items.map(item=>item.line),[13,14,15,16]);
});

test('a face on the discarded side never blocks picking a retained face behind it',()=>{
  const vertices=[
    [-10,10,-10],[10,10,-10],[0,10,10],   // A, discarded
    [-10,0,-10],[10,0,-10],[0,0,10]       // B, retained
  ];
  const model=meshModel({vertices,faces:[[0,1,2],[3,4,5]]});
  const plane=cutPlane(model.box,1,500,false);
  const hit=pickFace(model,plane,{origin:[0,1000,0],direction:[0,-1,0]});
  assert.equal(hit.faceIndex,1);
});

test('occluded and cut-away source faces are reported honestly',()=>{
  const quad=(y)=>[[-10,y,-10],[10,y,-10],[10,y,10],[-10,y,10]];
  const vertices=[...quad(2),...quad(8),...quad(15)];
  const faces=[[0,1,2],[0,2,3],[4,5,6],[4,6,7],[8,9,10],[8,10,11]];
  const model=meshModel({vertices,faces});
  const plane={axis:1,value:10,invert:false,epsilon:2e-7,clipEpsilon:4e-7};
  const view=viewMatrix(0,-89); // camera above, looking down (matches the shader)
  const stateOf=y=>faces.findIndex(face=>Math.abs(vertices[face[0]][1]-y)<1e-9);
  assert.equal(faceState(model,plane,stateOf(8),{},view).state,'visible');
  assert.equal(faceState(model,plane,stateOf(2),{},view).state,'occluded');
  assert.equal(faceState(model,plane,stateOf(15),{},view).state,'removed');
});

test('a segment hidden behind a retained wall marks its sources occluded, still counted once',()=>{
  // Two coincident triangles crossing x=0, plus a wall at x=-7 that sits on the
  // retained side, fully between the camera (from -x) and the whole triangle.
  const vertices=[
    [-5,0,-10],[5,0,-10],[0,20,10],
    [-5,0,-10],[5,0,-10],[0,20,10],
    [-7,-10,-20],[-7,-10,20],[-7,30,20],[-7,30,-20]
  ];
  const faces=[[0,1,2],[3,4,5],[6,7,8],[6,8,9]];
  const model=meshModel({vertices,faces});
  const plane={axis:0,value:0,invert:false,epsilon:1e-7,clipEpsilon:1e-6};
  const groups=section(model,plane);
  const group=groups.find(candidate=>candidate.sources.length===2);
  assert.ok(group,'both coincident faces belong to one segment');
  const selection=segmentSelection({modelToken:0,plane,groupKey:group.key});
  const view=viewMatrix(270,10); // camera from -x, the wall side
  const {items,highlightFace}=sourceItems(model,plane,groups,selection,view);
  assert.equal(items.length,2);
  assert.deepEqual(items.map(item=>item.state),['occluded','occluded']);
  assert.equal(highlightFace,-1,'an occluded source must not be highlighted as visible');
});

test('face references name an OBJ line, or the sample face number for the demo',()=>{
  const demo=meshModel(demoMesh());
  assert.equal(faceReference(demo,3),'内置样件面 #4');
  const fromObj=meshModel(parseObj(coincidentObj()));
  assert.equal(faceReference(fromObj,0),'OBJ 第 13 行');
});

test('a picked visible face keeps its visible state at the clicked point',()=>{
  const quad=(y)=>[[-10,y,-10],[10,y,-10],[10,y,10],[-10,y,10]];
  const vertices=[...quad(2),...quad(8)];
  const faces=[[0,1,2],[0,2,3],[4,5,6],[4,6,7]];
  const model=meshModel({vertices,faces});
  const plane={axis:1,value:10,invert:false,epsilon:1e-7,clipEpsilon:1e-6};
  const view=viewMatrix(30,25);
  const selection=faceSelection({modelToken:1,plane,faceIndex:2,line:13,groupKey:null,samplePoint:[0,8,0]});
  const {items,highlightFace}=sourceItems(model,plane,[],selection,view);
  assert.equal(items.length,1);
  assert.equal(items[0].state,'visible');
  assert.equal(highlightFace,2);
});
