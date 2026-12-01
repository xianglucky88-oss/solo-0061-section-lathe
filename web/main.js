import { demoMesh } from './core/demo.js';
import { boxCorners, meshModel, placeModel } from './core/mesh.js';
import { planeFromValue } from './core/plane.js';
import { section } from './core/section.js';
import { calibrate } from './core/calibration.js';
import { identityTransform } from './core/rigid.js';
import { glView } from './ui/gl-view.js';
import { sectionView } from './ui/section-view.js';
import { metrics } from './ui/metrics.js';
import { readMesh } from './ui/read-file.js';
import { downloadSection } from './ui/download.js';
import { calibrationPanel } from './ui/calibration-panel.js';
const el=id=>document.getElementById(id);
let source=meshModel(demoMesh());      // 工件自身坐标的网格
let model=source;                      // 当前设备坐标中的网格
let transform=identityTransform();     // 上一次确认的位置（未校准时为恒等）
let segments=[], draw=null, plane, glError='';
let cutValue=null;                     // 切位的设备坐标绝对值
function message(text) { el('status').textContent=[text,glError].filter(Boolean).join(' '); }
try { draw=glView(el('mesh')); } catch(error) { glError=error.message; }
function sliderToValue() {
  const fraction=Math.max(0,Math.min(1,el('offset').valueAsNumber/1000));
  return model.box.min[el('axis').valueAsNumber]+model.box.spans[el('axis').valueAsNumber]*fraction;
}
function syncSlider() {
  const axis=el('axis').valueAsNumber, span=model.box.spans[axis];
  const fraction=span>0?(cutValue-model.box.min[axis])/span:0;
  el('offset').value=Math.round(Math.max(0,Math.min(1,fraction))*1000);
}
function drawModel() { draw?.(model,plane,el('yaw').valueAsNumber,el('pitch').valueAsNumber); }
function updateSection() {
  const axis=el('axis').valueAsNumber;
  if(cutValue===null) cutValue=sliderToValue();
  plane=planeFromValue(model.box,axis,cutValue,el('invert').checked);
  segments=section(model,plane);
  el('cutValue').value=plane.value.toFixed(3);
  el('coordinate').textContent=plane.value.toFixed(3);
  el('export').disabled=!segments.length;
  drawModel(); sectionView(el('section'),segments); metrics(el('metrics'),model,segments);
}
function loadMesh(next,text) {
  source=next; transform=identityTransform(); model=source;
  cutValue=null; updateSection(); message(text);
}
for(const id of ['invert']) el(id).oninput=updateSection;
el('axis').onchange=()=>{ cutValue=null; updateSection(); };
el('offset').oninput=()=>{ cutValue=sliderToValue(); updateSection(); };
el('cutValue').oninput=()=>{
  if(!Number.isFinite(el('cutValue').valueAsNumber)) return;
  cutValue=el('cutValue').valueAsNumber; syncSlider(); updateSection();
};
for(const id of ['yaw','pitch']) el(id).oninput=drawModel;
el('demo').onclick=()=>{ el('file').value=''; loadMesh(meshModel(demoMesh()),'已恢复样件。'); };
el('file').onchange=async()=>{
  const file=el('file').files[0]; if(!file) return;
  try { const next=await readMesh(file); if(el('file').files[0]!==file) return; loadMesh(next,'已导入工件。'); }
  catch(error) { if(el('file').files[0]===file) message(error.message); }
};
const panel=calibrationPanel({
  body:el('pairs').querySelector('tbody'),
  addButton:el('addPair'), removeButton:el('removePair'),
  calibrateButton:el('calibrate'), resetButton:el('resetPose'), status:el('calibStatus'),
  onCalibrate:(pairs,setStatus)=>{
    const partCorners=boxCorners(source.box);
    const result=calibrate({
      pairs,
      pairTolerance:el('pairTolerance').valueAsNumber,
      vertexLimit:el('vertexLimit').valueAsNumber,
      referenceCorners:partCorners,
      previous:transform
    });
    if(result.status==='confirmed') {
      transform=result.transform;
      model=placeModel(source,transform);
      syncSlider(); updateSection();
      setStatus(result.message,'ok');
      message(result.unmatched.length
        ? `已确认工件位置；第 ${result.unmatched.map(i=>i+1).join('、')} 对未对上，其余 ${result.matchedCount} 对在偏差内。`
        : '已确认工件位置，全部量测点均对上。');
    } else {
      // cannot-align / uncertain / invalid-input：保留上一次确认的位置。
      setStatus(result.message,'error');
      message(result.message);
    }
  },
  onReset:()=>{
    transform=identityTransform(); model=source; cutValue=null;
    updateSection();
    el('calibStatus').textContent='已复位为零件自身坐标（设备坐标等于工件坐标）。';
    el('calibStatus').dataset.kind='';
    message('工件位置已复位。');
  }
});
el('export').onclick=()=>{ if(segments.length) downloadSection(segments); };
updateSection(); message('内置样件已就绪。');
