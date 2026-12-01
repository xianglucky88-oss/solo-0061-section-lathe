import { demoMesh } from './core/demo.js';
import { meshModel } from './core/mesh.js';
import { cutPlane } from './core/plane.js';
import { section } from './core/section.js';
import { encodeWorkFile } from './core/workfile.js';
import { glView } from './ui/gl-view.js';
import { sectionView } from './ui/section-view.js';
import { metrics } from './ui/metrics.js';
import { readScene } from './ui/read-file.js';
import { downloadSection, downloadWorkFile } from './ui/download.js';
const el=id=>document.getElementById(id);
let model=meshModel(demoMesh()), segments=[], draw=null, plane, glError='';
function message(text) { el('status').textContent=[text,glError].filter(Boolean).join(' '); }
try { draw=glView(el('mesh')); } catch(error) { glError=error.message; }
function drawModel() { draw?.(model,plane,el('yaw').valueAsNumber,el('pitch').valueAsNumber); }
function updateSection() {
  plane=cutPlane(model.box,Number(el('axis').value),el('offset').valueAsNumber,el('invert').checked);
  segments=section(model,plane);
  el('coordinate').textContent=plane.value.toFixed(3); el('export').disabled=!segments.length;
  drawModel(); sectionView(el('section'),segments); metrics(el('metrics'),model,segments);
}
for(const id of ['axis','offset','invert']) el(id).oninput=updateSection;
for(const id of ['yaw','pitch']) el(id).oninput=drawModel;
el('demo').onclick=()=>{ el('file').value=''; model=meshModel(demoMesh()); updateSection(); message('已恢复样件。'); };
el('savework').onclick=()=>{
  const settings={ axis:Number(el('axis').value), slider:el('offset').valueAsNumber, invert:el('invert').checked?1:0, yaw:el('yaw').valueAsNumber, pitch:el('pitch').valueAsNumber };
  downloadWorkFile(encodeWorkFile(model.source,settings));
  message('已保存工作件。');
};
el('file').onchange=async()=>{
  const file=el('file').files[0]; if(!file) return;
  try {
    const result=await readScene(file);
    if(el('file').files[0]!==file) return;
    if(result.work) {
      const { settings }=result.work;
      model=result.work.model;
      el('axis').value=String(settings.axis);
      el('offset').value=String(settings.slider);
      el('invert').checked=settings.invert!==0;
      el('yaw').value=String(settings.yaw);
      el('pitch').value=String(settings.pitch);
      updateSection(); message('已打开工作件。');
    } else {
      model=result.model; updateSection(); message('已导入工件。');
    }
  }
  catch(error) { if(el('file').files[0]===file) message(error.message); }
};
el('export').onclick=()=>{ if(segments.length) downloadSection(segments); };
updateSection(); message('内置样件已就绪。');
