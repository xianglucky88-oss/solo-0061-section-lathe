import { demoMesh } from './core/demo.js';
import { meshModel } from './core/mesh.js';
import { cutPlane } from './core/plane.js';
import { section } from './core/section.js';
import { standingCheck } from './core/standing.js';
import { glView } from './ui/gl-view.js';
import { sectionView } from './ui/section-view.js';
import { metrics } from './ui/metrics.js';
import { readMesh } from './ui/read-file.js';
import { downloadSection } from './ui/download.js';
const el=id=>document.getElementById(id);
let model=meshModel(demoMesh()), segments=[], draw=null, plane, standing=null, glError='';
function message(text) { el('status').textContent=[text,glError].filter(Boolean).join(' '); }
try { draw=glView(el('mesh')); } catch(error) { glError=error.message; }
function drawModel() { draw?.(model,plane,el('yaw').valueAsNumber,el('pitch').valueAsNumber); }
function updateSection() {
  plane=cutPlane(model.box,Number(el('axis').value),el('offset').valueAsNumber,el('invert').checked);
  segments=section(model,plane);
  standing=standingCheck(model,plane);
  el('coordinate').textContent=plane.value.toFixed(3); el('export').disabled=!segments.length;
  drawModel(); sectionView(el('section'),segments,standing); metrics(el('metrics'),model,segments,standing);
}
for(const id of ['axis','offset','invert']) el(id).oninput=updateSection;
for(const id of ['yaw','pitch']) el(id).oninput=drawModel;
el('demo').onclick=()=>{ el('file').value=''; model=meshModel(demoMesh()); updateSection(); message('已恢复样件。'); };
el('file').onchange=async()=>{
  const file=el('file').files[0]; if(!file) return;
  try { const next=await readMesh(file); if(el('file').files[0]!==file) return; model=next; updateSection(); message('已导入工件。'); }
  catch(error) { if(el('file').files[0]===file) message(error.message); }
};
el('export').onclick=()=>{ if(segments.length) downloadSection(segments); };
updateSection(); message('内置样件已就绪。');
