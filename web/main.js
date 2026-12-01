import { demoMesh } from './core/demo.js';
import { meshModel } from './core/mesh.js';
import { cutPlane } from './core/plane.js';
import { section } from './core/section.js';
import { materialRegions, probeRay } from './core/regions.js';
import { glView } from './ui/gl-view.js';
import { sectionView } from './ui/section-view.js';
import { materialView } from './ui/material-view.js';
import { probePanel } from './ui/probe-panel.js';
import { metrics } from './ui/metrics.js';
import { readMesh } from './ui/read-file.js';
import { downloadSection } from './ui/download.js';
import { downloadMaterial } from './ui/download-material.js';

const el=id=>document.getElementById(id);
const AXIS_NAME=['X','Y','Z'];
let model=meshModel(demoMesh()), segments=[], plane, glError='';
let probes=[], material=null;
const arrangementCache=new Map();
let view;
function message(text) { el('status').textContent=[text,glError].filter(Boolean).join(' '); }
try { view=glView(el('mesh')); } catch(error) { glError=error.message; }
const map=materialView(el('material'));
function minimumValue() { const value=el('minimum').valueAsNumber; return Number.isFinite(value)&&value>=0?value:0; }
function drawModel() {
  if(!view) return;
  view.draw(model,plane,el('yaw').valueAsNumber,el('pitch').valueAsNumber);
  view.overlay(model,plane,probes,el('yaw').valueAsNumber,el('pitch').valueAsNumber);
}
function refreshProbes() {
  probes=probes.map(probe=>({ q:probe.q, ray:probeRay(probe.q,material.tris,plane,plane.epsilon) }));
}
function updateMaterial() {
  try {
    material=materialRegions(model,plane,minimumValue(),arrangementCache);
    refreshProbes();
    map.draw(material,probes);
    probePanel(el('probe-list'),probes,plane,minimumValue());
    el('export-material').disabled=false;
  } catch(error) {
    material=null; probes=[];
    map.drawEmpty?.(error.message);
    probePanel(el('probe-list'),probes,plane,minimumValue());
    el('export-material').disabled=true;
    message(error.message);
  }
}
function updateSection() {
  plane=cutPlane(model.box,Number(el('axis').value),el('offset').valueAsNumber,el('invert').checked);
  segments=section(model,plane);
  el('coordinate').textContent=plane.value.toFixed(3); el('export').disabled=!segments.length;
  el('part-count').textContent=`识别到 ${model.parts} 个独立零件，切割轴 ${AXIS_NAME[plane.axis]}。`;
  updateMaterial();
  drawModel(); sectionView(el('section'),segments); metrics(el('metrics'),model,segments);
}
for(const id of ['axis','offset','invert']) el(id).oninput=()=>{ if(id==='axis') probes=[]; updateSection(); };
el('minimum').oninput=updateMaterial;
for(const id of ['yaw','pitch']) el(id).oninput=drawModel;
el('demo').onclick=()=>{ el('file').value=''; probes=[]; arrangementCache.clear(); model=meshModel(demoMesh()); updateSection(); message('已恢复样件。'); };
el('file').onchange=async()=>{
  const file=el('file').files[0]; if(!file) return;
  try {
    const next=await readMesh(file); if(el('file').files[0]!==file) return;
    probes=[]; arrangementCache.clear(); model=next; updateSection(); message('已导入工件。');
  } catch(error) { if(el('file').files[0]===file) message(error.message); }
};
el('export').onclick=()=>{ if(segments.length) downloadSection(segments); };
el('export-material').onclick=()=>{
  if(!material) return;
  downloadMaterial({ regions:material.regions, bounds:material.bounds, probes, minimum:minimumValue(), axisName:AXIS_NAME[plane.axis] });
};
function addProbe(event) {
  if(!material) return;
  const q=map.pick(event); if(!q) return;
  if(probes.length>=12) { message('最多保留 12 个测点，请先清空。'); return; }
  const ray=probeRay(q,material.tris,plane,plane.epsilon);
  probes.push({ q, ray });
  map.draw(material,probes); probePanel(el('probe-list'),probes,plane,minimumValue()); drawModel();
}
el('material').addEventListener('click',addProbe);
el('material').addEventListener('keydown',event=>{
  if(event.key!=='Enter'&&event.key!==' ') return;
  event.preventDefault();
  addProbe({ clientX:event.target.getBoundingClientRect().left+event.target.getBoundingClientRect().width/2, clientY:event.target.getBoundingClientRect().top+event.target.getBoundingClientRect().height/2 });
});
el('clear-probes').onclick=()=>{
  probes=[];
  if(material) map.draw(material,probes);
  probePanel(el('probe-list'),probes,plane,minimumValue()); drawModel();
};
updateSection(); message('内置样件已就绪。');
