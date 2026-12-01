import { demoMesh } from './core/demo.js';
import { meshModel } from './core/mesh.js';
import { planeAtValue, fractionOfValue, formatCoordinate } from './core/plane.js';
import { section } from './core/section.js';
import { analyseModel, reasonText } from './core/analysis.js';
import { locateKeptValue, keptFraction } from './core/locate.js';
import { glView } from './ui/gl-view.js';
import { sectionView } from './ui/section-view.js';
import { metrics } from './ui/metrics.js';
import { readMesh } from './ui/read-file.js';
import { downloadSection } from './ui/download.js';

const el=id=>document.getElementById(id);
const SLIDER_STEPS=1000;
const AXIS_NAMES=['X','Y','Z'];
let model=null, analysis=null, segments=[], draw=null, plane=null, glError='';
let fraction=0.47, axis=1, invert=false;
let value=0;              // authoritative plane coordinate
let anchor=0;             // operator's own plane, used to break ties in gaps
let positioned=false;     // true while the plane follows a requested ratio
let loadToken=0;

function message(text) { el('status').textContent=[text,glError].filter(Boolean).join(' '); }
try { draw=glView(el('mesh')); } catch(error) { glError=error.message; }

function drawModel() { if(plane) draw?.(model,plane,el('yaw').valueAsNumber,el('pitch').valueAsNumber); }

function syncReadout() {
  const slider=el('offset');
  slider.value=String(Math.round(fraction*SLIDER_STEPS));
  // The readout reports the real plane, including positions that fall between
  // the slider's ticks.
  el('coordinate').textContent=plane?formatCoordinate(plane.value,model.box.spans[plane.axis]):'';
  const note=el('locate-note');
  const locateButton=el('locate');
  const ratio=readRatio();
  if(!analysis) { locateButton.disabled=true; note.textContent=''; return; }
  if(analysis.eligible) {
    locateButton.disabled=ratio===null;
    const kept=keptFraction(analysis,axis,value,invert,model.box.center)*100;
    const target=ratio===null?'—':`${ratio.toFixed(2)}%`;
    note.textContent=`实体体积 ${analysis.total.toFixed(3)}；当前保留 ${kept.toFixed(4)}%，目标 ${target}。`;
  } else {
    locateButton.disabled=true;
    note.textContent=`${reasonText(analysis.reason)}，仍可查看普通剖面，但不能据此自动定位。`;
  }
}

function render() {
  plane=planeAtValue(model.box,axis,value,invert);
  segments=section(model,plane);
  el('export').disabled=!segments.length;
  drawModel();
  sectionView(el('section'),segments);
  metrics(el('metrics'),model,segments,analysis,invert);
  syncReadout();
}

function setModel(next) {
  model=next;
  analysis=analyseModel(model);
  // A new workpiece drops any active ratio; the plane returns to the same
  // relative position on the current axis, which is also the tie-break anchor.
  fraction=Math.max(0,Math.min(1,fraction));
  value=model.box.min[axis]+model.box.spans[axis]*fraction;
  anchor=value;
  positioned=false;
  render();
}

function readRatio() {
  const text=el('ratio').value.trim();
  if(text==='') return null;
  const ratio=Number(text);
  if(!Number.isFinite(ratio)) return null;
  return Math.max(0,Math.min(100,ratio));
}

function applyRatio() {
  if(!analysis||!analysis.eligible) {
    message(`${analysis?reasonText(analysis.reason):'尚未载入工件'}，无法按体积自动定位。`);
    return false;
  }
  const ratio=readRatio();
  if(ratio===null) { message('请输入 0 到 100 之间的保留比例。'); return false; }
  const placed=locateKeptValue(analysis,model.box,axis,ratio/100,invert,anchor);
  value=placed.value;
  fraction=fractionOfValue(model.box,axis,value);
  render();
  message(`按保留 ${ratio.toFixed(2)}% 定位，实际保留 ${(placed.kept*100).toFixed(4)}%。`);
  return true;
}

function locate() {
  if(applyRatio()) positioned=true;
}

for(const id of ['yaw','pitch']) el(id).oninput=drawModel;

el('offset').oninput=()=>{
  fraction=Math.max(0,Math.min(1,el('offset').valueAsNumber/SLIDER_STEPS));
  value=model.box.min[axis]+model.box.spans[axis]*fraction;
  // Dragging by hand makes the plane the operator's own again, and its new
  // position becomes the reference for breaking ties inside empty gaps.
  anchor=value;
  positioned=false;
  render();
};

el('axis').onchange=()=>{
  // Keep the same relative fraction on the new axis, then re-solve if a ratio
  // is active so the requested proportion still holds on the new cut.
  axis=Number(el('axis').value);
  value=model.box.min[axis]+model.box.spans[axis]*fraction;
  anchor=value;
  if(positioned) locate(); else render();
  message(`切平面轴向：${AXIS_NAMES[axis]}。`);
};

el('invert').onchange=()=>{
  // Selecting the other side is a fresh request against the side now chosen,
  // so a ratio that was applied is solved again rather than mirrored.
  invert=el('invert').checked;
  if(positioned) locate(); else render();
};

// Typing only re-solves once a ratio is already active; committing the field
// (blur or Enter) applies it even the first time, so the button is a
// convenience rather than a required second step. An empty or malformed field
// leaves the plane where it is instead of snapping it to an edge, and the note
// shows that the value is not usable yet.
el('ratio').oninput=()=>{ if(positioned&&readRatio()!==null) locate(); else syncReadout(); };
el('ratio').onchange=()=>{ if(readRatio()!==null) locate(); else syncReadout(); };
el('ratio').onkeydown=event=>{ if(event.key==='Enter'&&readRatio()!==null) locate(); };
el('locate').onclick=locate;

el('demo').onclick=()=>{
  loadToken++;
  el('file').value='';
  setModel(meshModel(demoMesh()));
  message('已恢复样件。');
};

el('file').onchange=async()=>{
  const file=el('file').files[0]; if(!file) return;
  const token=++loadToken;
  try {
    const next=await readMesh(file);
    if(token!==loadToken||el('file').files[0]!==file) return;
    setModel(next);
    message('已导入工件。');
  } catch(error) {
    if(token===loadToken&&el('file').files[0]===file) message(error.message);
  }
};

el('export').onclick=()=>{ if(segments.length) downloadSection(segments); };

setModel(meshModel(demoMesh()));
message('内置样件已就绪。');

// Small programmatic surface for scripted checks; the UI above uses the same
// functions, so it cannot drift from what the operator sees.
window.sectionLathe={
  locateByRatio(percent) {
    el('ratio').value=String(percent);
    locate();
    return positioned;
  },
  plane: () => plane && {axis:plane.axis,value:plane.value,invert:plane.invert},
  analysis: () => analysis,
  keptPercent: () => analysis&&analysis.eligible?keptFraction(analysis,axis,value,invert,model.box.center)*100:null
};
