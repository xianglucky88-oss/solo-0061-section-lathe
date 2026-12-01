import { demoMesh, revisedDemoMesh } from './core/demo.js';
import { meshModel } from './core/mesh.js';
import { explicitPlane, sliderToValue, valueToSlider } from './core/plane.js';
import { section } from './core/section.js';
import { sectionDifference } from './core/difference.js';
import { sharedFrame } from './core/frame.js';
import { lengthOf } from './core/measure.js';
import { glView } from './ui/gl-view.js';
import { sectionView, overlayView } from './ui/section-view.js';
import { comparisonMetrics } from './ui/metrics.js';
import { readMesh } from './ui/read-file.js';
import { downloadSection, downloadComparison } from './ui/download.js';

const el=id=>document.getElementById(id);
const axisNames=['X','Y','Z'];
let base=meshModel(demoMesh()), revised=null;
let planeValue=0;
let baseSegments=[], newSegments=[], diff={ oldOnly:[], newOnly:[] }, frame=null;
let glError='';
function message(text) { el('status').textContent=[text,glError].filter(Boolean).join(' '); }

let draw=null;
try { draw=glView(el('mesh')); } catch(error) { glError=error.message; }

function inRange(model) {
  const axis=Number(el('axis').value), span=model.box.spans[axis];
  return span<=0 || (planeValue>=model.box.min[axis]&&planeValue<=model.box.max[axis]);
}

function syncSlider() {
  el('offset').value=valueToSlider(base.box,Number(el('axis').value),planeValue);
  el('planeValue').value=planeValue.toFixed(4);
}

function refresh() {
  const axis=Number(el('axis').value), invert=el('invert').checked;
  const basePlane=explicitPlane(axis,planeValue,invert,base.box);
  baseSegments=section(base,basePlane);
  newSegments=revised?section(revised,explicitPlane(axis,planeValue,invert,revised.box)):[];
  const tolerance=el('tolerance').valueAsNumber;
  if(revised) diff=sectionDifference(baseSegments,newSegments,Number.isFinite(tolerance)?tolerance:0,Math.max(basePlane.epsilon, revised.box.size*1e-8));
  else diff={ oldOnly:[], newOnly:[] };

  const canvas=el('section');
  if(!revised) {
    sectionView(canvas,baseSegments);
    frame=null;
  } else {
    frame=sharedFrame([baseSegments,newSegments],canvas.width,canvas.height);
    if(frame) overlayView(canvas,frame,{ old:baseSegments, new:newSegments, oldOnly:diff.oldOnly, newOnly:diff.newOnly });
    else sectionView(canvas,[]);
  }

  const baseInside=inRange(base), newInside=revised?inRange(revised):true;
  el('planeNote').textContent=[
    baseInside?null:'切面已超出基准件范围，基准交线为空（坐标未夹取）。',
    revised&&!newInside?'切面已超出新版范围，新版交线为空（坐标未夹取）。':null,
  ].filter(Boolean).join(' ');

  comparisonMetrics(el('metrics'),{
    base, revised, tolerance, axisName:axisNames[axis], planeValue,
    baseSegments, newSegments, diff,
  });
  el('export').disabled=!baseSegments.length&&!newSegments.length;
  draw?.(base,basePlane,el('yaw').valueAsNumber,el('pitch').valueAsNumber);
}

// 滑块与数字框都直接编辑同一模型坐标 planeValue。
el('offset').oninput=()=>{ planeValue=sliderToValue(base.box,Number(el('axis').value),el('offset').valueAsNumber); syncSlider(); refresh(); };
el('planeValue').oninput=()=>{ const v=el('planeValue').valueAsNumber; if(Number.isFinite(v)){ planeValue=v; syncSlider(); refresh(); } };
el('axis').oninput=()=>{ planeValue=sliderToValue(base.box,Number(el('axis').value),470); syncSlider(); refresh(); };
el('invert').oninput=refresh;
el('tolerance').oninput=refresh;
el('yaw').oninput=()=>draw?.(base,explicitPlane(Number(el('axis').value),planeValue,el('invert').checked,base.box),el('yaw').valueAsNumber,el('pitch').valueAsNumber);
el('pitch').oninput=()=>draw?.(base,explicitPlane(Number(el('axis').value),planeValue,el('invert').checked,base.box),el('yaw').valueAsNumber,el('pitch').valueAsNumber);

el('demo').onclick=()=>{ el('file').value=''; base=meshModel(demoMesh()); planeValue=sliderToValue(base.box,Number(el('axis').value),470); syncSlider(); refresh(); message('已恢复基准样件。'); };
el('demo2').onclick=()=>{ el('file2').value=''; revised=meshModel(revisedDemoMesh()); refresh(); message('已载入改模样件（新版）。'); };

el('file').onchange=async()=>{
  const file=el('file').files[0]; if(!file) return;
  try { const next=await readMesh(file); if(el('file').files[0]!==file) return; base=next; planeValue=sliderToValue(base.box,Number(el('axis').value),470); syncSlider(); refresh(); message('已导入基准件 OBJ。'); }
  catch(error) { if(el('file').files[0]===file) message(error.message); }
};
el('file2').onchange=async()=>{
  const file=el('file2').files[0]; if(!file) return;
  try { const next=await readMesh(file); if(el('file2').files[0]!==file) return; revised=next; refresh(); message('已导入新版 OBJ。'); }
  catch(error) { if(el('file2').files[0]===file) message(error.message); }
};

el('export').onclick=()=>{
  if(revised&&frame) {
    downloadComparison(frame,
      { old:baseSegments, new:newSegments, oldOnly:diff.oldOnly, newOnly:diff.newOnly },
      { tolerance:Number.isFinite(el('tolerance').valueAsNumber)?el('tolerance').valueAsNumber:0,
        axisName:axisNames[Number(el('axis').value)], planeValue });
  } else if(baseSegments.length) {
    downloadSection(baseSegments);
  }
};

planeValue=sliderToValue(base.box,Number(el('axis').value),470);
syncSlider();
refresh();
message('内置样件已就绪，可载入新版查看容差差异。');
