import { demoMesh } from './core/demo.js';
import { meshModel } from './core/mesh.js';
import { cutPlane } from './core/plane.js';
import { section } from './core/section.js';
import { meshView } from './ui/mesh-view.js';
import { sectionView } from './ui/section-view.js';
import { metrics } from './ui/metrics.js';
import { readMesh } from './ui/read-file.js';
import { downloadSection } from './ui/download.js';
const el=id=>document.getElementById(id);
let model=meshModel(demoMesh()), segments=[], plane, notice='';
const modeText=Object.create(null);
modeText.fallback='三维视口已降级为本地软件渲染：几何外形与前后遮挡保持可用，二维剖面与 SVG 下载不受影响。';
function message() {
  const parts=[notice,modeText[view.mode]].filter(Boolean);
  el('status').textContent=parts.join(' ');
}
const view=meshView(el('mesh'),syncViewMode);
function syncViewMode() {
  el('restore').disabled=view.mode==='gl';
  message();
}
syncViewMode();
function drawModel() { view.render(model,plane,el('yaw').valueAsNumber,el('pitch').valueAsNumber); }
function updateSection() {
  plane=cutPlane(model.box,Number(el('axis').value),el('offset').valueAsNumber,el('invert').checked);
  segments=section(model,plane);
  el('coordinate').textContent=plane.value.toFixed(3); el('export').disabled=!segments.length;
  drawModel(); sectionView(el('section'),segments); metrics(el('metrics'),model,segments);
}
for(const id of ['axis','offset','invert']) el(id).oninput=updateSection;
for(const id of ['yaw','pitch']) el(id).oninput=drawModel;
el('demo').onclick=()=>{ el('file').value=''; model=meshModel(demoMesh()); updateSection(); notice='已恢复样件。'; message(); };
el('file').onchange=async()=>{
  const file=el('file').files[0]; if(!file) return;
  try { const next=await readMesh(file); if(el('file').files[0]!==file) return; model=next; updateSection(); notice='已导入工件。'; message(); }
  catch(error) { if(el('file').files[0]===file) { notice=error.message; message(); } }
};
el('restore').onclick=()=>{
  if(view.retry()) notice='已切回正常画面。';
  else notice='图形环境仍不可用，继续使用软件降级渲染。';
  message();
};
el('export').onclick=()=>{ if(segments.length) downloadSection(segments); };
updateSection();
notice=view.mode==='gl'?'内置样件已就绪。':'';
message();
