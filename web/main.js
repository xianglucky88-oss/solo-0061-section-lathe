import { demoMesh } from './core/demo.js';
import { meshModel } from './core/mesh.js';
import { cutPlane } from './core/plane.js';
import { section } from './core/section.js';
import { viewMatrix, canvasRayWorld } from './core/camera.js';
import { pickFace } from './core/pick.js';
import { faceState, STATE_INFO, STATE_HINTS } from './core/face-state.js';
import { validateSelection, faceSelection, segmentSelection } from './core/selection.js';
import { sourceItems, groupForFace } from './core/locate.js';
import { faceReference } from './core/reference.js';
import { glView } from './ui/gl-view.js';
import { locatorLayer } from './ui/gl-locator.js';
import { paintSection, paintLocators } from './ui/section-view.js';
import { metrics } from './ui/metrics.js';
import { readMesh } from './ui/read-file.js';
import { downloadSection } from './ui/download.js';
import { renderInspector } from './ui/inspector.js';

const el=id=>document.getElementById(id);

function canvasPoint(canvas,event) {
  const rect=canvas.getBoundingClientRect();
  return [
    (event.clientX-rect.left)*canvas.width/rect.width,
    (event.clientY-rect.top)*canvas.height/rect.height
  ];
}

let model=meshModel(demoMesh()), modelToken=0;
let groups=[], plane, draw=null, glError='';
let selection=null, viewState={items:[],highlightFace:-1,group:null}, notice='';
let sectionLookup={hit:()=>null};
let baseStatus='';

const locator=locatorLayer(el('locator'));

function message(text) { baseStatus=text; refreshStatus(); }
function refreshStatus() { el('status').textContent=[notice,baseStatus,glError].filter(Boolean).join(' '); }
try { draw=glView(el('mesh')); } catch(error) { glError=error.message; }

function currentView() { return viewMatrix(el('yaw').valueAsNumber,el('pitch').valueAsNumber); }

// Draw on the compositor's frame. Drawing outside requestAnimationFrame can
// leave a stale/empty front buffer on some GPUs and in headless capture.
let framePending=false;
function drawModel() {
  if(framePending) return;
  framePending=true;
  requestAnimationFrame(()=>{
    framePending=false;
    const yaw=el('yaw').valueAsNumber, pitch=el('pitch').valueAsNumber;
    draw?.(model,plane,yaw,pitch,viewState.highlightFace);
    locator.resize(el('mesh').clientWidth,el('mesh').clientHeight);
    locator.draw(model,el('mesh'),yaw,pitch,{selection,items:viewState.items});
  });
}

function paint() {
  const focusKey=selection?.kind==='segment'
    ?selection.groupKey
    :(selection?.kind==='face'?viewState.group?.key??null:null);
  const section=paintSection(el('section'),groups,{selectedKey:focusKey});
  sectionLookup=section;
  paintLocators(el('section'),{selection,items:viewState.items,mapping:section.mapping});
  renderInspector(el('inspect'),{
    selection,items:viewState.items,group:viewState.group,notice,
    onLocate:locateInThree
  });
  el('back').hidden=!(selection?.kind==='segment'&&selection.locatedFace!==null);
  refreshStatus();
  drawModel();
  metrics(el('metrics'),model,groups);
}

function refreshSelection({announce=true}={}) {
  const checked=validateSelection(selection,{modelToken,faceCount:model.faces,plane,groups});
  if(checked.selection!==selection&&announce&&checked.notice) notice=checked.notice;
  selection=checked.selection;
  viewState=selection
    ?sourceItems(model,plane,groups,selection,currentView())
    :{items:[],highlightFace:-1,group:null};
  paint();
}

function updateSection() {
  plane=cutPlane(model.box,Number(el('axis').value),el('offset').valueAsNumber,el('invert').checked);
  groups=section(model,plane);
  el('coordinate').textContent=plane.value.toFixed(3);
  el('export').disabled=!groups.length;
  refreshSelection();
}

function clearLocatedFace() {
  if(selection?.kind!=='segment'||selection.locatedFace===null) return;
  selection={...selection,locatedFace:null};
  notice='';
  refreshSelection({announce:false});
}

function locateInThree(faceIndex) {
  if(selection?.kind!=='segment') return;
  selection={...selection,locatedFace:faceIndex};
  const item=viewState.items.find(candidate=>candidate.faceIndex===faceIndex);
  notice=item
    ?`已定位 ${item.reference}：${STATE_INFO[item.state].label}。${item.state==='visible'?'':STATE_HINTS[item.state]}`
    :'';
  refreshSelection({announce:false});
}

function selectFaceAt(point) {
  const view=currentView();
  const hit=pickFace(model,plane,canvasRayWorld(model,view,el('mesh'),point[0],point[1]));
  if(!hit) { selection=null; notice=''; refreshSelection({announce:false}); return; }
  const state=faceState(model,plane,hit.faceIndex,{point:hit.point},view).state;
  const line=model.lines[hit.faceIndex];
  const group=groupForFace(groups,hit.faceIndex);
  if(state!=='visible') {
    notice=`点中的面在视图中${STATE_INFO[state].label}，未作为可见面定位。`;
    selection=null;
  } else {
    notice=`已定位可见面：${faceReference(model,hit.faceIndex)}${group?'，对应二维剖线上的一段交线。':'，但它不穿过当前切平面。'}`;
    selection=faceSelection({modelToken,plane,faceIndex:hit.faceIndex,line,groupKey:group?.key??null,samplePoint:hit.point});
  }
  refreshSelection({announce:false});
}

function selectSegmentAt(point) {
  const hit=sectionLookup.hit(point);
  if(!hit) { selection=null; notice=''; refreshSelection({announce:false}); return; }
  selection=segmentSelection({modelToken,plane,groupKey:hit.group.key});
  notice='';
  refreshSelection({announce:false});
}

el('back').addEventListener('click',clearLocatedFace);
el('mesh').addEventListener('click',event=>selectFaceAt(canvasPoint(el('mesh'),event)));
el('section').addEventListener('click',event=>selectSegmentAt(canvasPoint(el('section'),event)));
for(const id of ['axis','offset','invert']) el(id).addEventListener('input',()=>{ notice=''; updateSection(); });
for(const id of ['yaw','pitch']) el(id).addEventListener('input',()=>refreshSelection({announce:false}));

el('demo').addEventListener('click',()=>{
  el('file').value=''; model=meshModel(demoMesh()); modelToken++;
  selection=null; notice=''; message('已恢复样件。'); updateSection();
});
el('file').addEventListener('change',async()=>{
  const file=el('file').files[0]; if(!file) return;
  try {
    const next=await readMesh(file);
    if(el('file').files[0]!==file) return;
    model=next; modelToken++; selection=null; notice=''; message('已导入工件。'); updateSection();
  } catch(error) {
    if(el('file').files[0]===file) message(error.message);
  }
});
el('export').addEventListener('click',()=>{ if(groups.length) downloadSection(groups); });

updateSection(); message('内置样件已就绪。');
