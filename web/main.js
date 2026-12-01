import { demoMesh } from './core/demo.js';
import { meshModel } from './core/mesh.js';
import { cutPlane } from './core/plane.js';
import { partSections } from './core/part-section.js';
import { buildArrangement } from './core/arrangement.js';
import { solveHatching } from './core/hatching.js';
import { buildDrawing } from './core/section-drawing.js';
import { glView } from './ui/gl-view.js';
import { sectionView } from './ui/section-view.js';
import { metrics } from './ui/metrics.js';
import { readMesh } from './ui/read-file.js';
import { downloadSection } from './ui/download.js';

const el=id=>document.getElementById(id);
let model=meshModel(demoMesh()), drawing=null, drawingMeta={}, plane, glError='', draw=null;
function message(lines) {
  el('status').replaceChildren(...[...(Array.isArray(lines)?lines:[lines]),glError].filter(Boolean).map(text=>{
    const div=document.createElement('div'); div.textContent=text; return div;
  }));
}
try { draw=glView(el('mesh')); } catch(error) { glError=error.message; }
function drawModel() { draw?.(model,plane,el('yaw').valueAsNumber,el('pitch').valueAsNumber); }

function readDirections() {
  const values=el('directions').value.split(/[，,;\s]+/).map(token=>parseFloat(token)).filter(Number.isFinite);
  return [...new Set(values.map(value=>((value%180)+180)%180))];
}
function readLocks() {
  const locks={};
  for(const pair of el('locks').value.split(/[；;\n]+/)) {
    const match=pair.match(/^\s*([^:：=]+)\s*[:：=]\s*(-?\d+(?:\.\d+)?)\s*$/);
    if(match) locks[match[1].trim()]=Number(match[2]);
  }
  return locks;
}
function updateSection() {
  plane=cutPlane(model.box,Number(el('axis').value),el('offset').valueAsNumber,el('invert').checked);
  el('coordinate').textContent=plane.value.toFixed(3);
  const notices=[];
  const sectionData=partSections(model,plane);
  notices.push(...sectionData.warnings);
  const arrangement=buildArrangement(sectionData);
  if(arrangement.chains.length) notices.push(`存在 ${arrangement.chains.length} 段未闭合残链，已用点划线标出，请复核网格。`);
  let directions, locks;
  try {
    directions=readDirections(); locks=readLocks();
    if(!directions.length) throw new Error('请至少填写一个排线方向（度）。');
  } catch(error) { notices.push(error.message); directions=[45]; }
  const solution=solveHatching(arrangement,directions,locks);
  const spacing=model.box.size/45;
  drawing=arrangement.faces.length?buildDrawing(arrangement,solution,{spacing,eps:arrangement.tol}):null;
  if(!solution.ok) notices.push('排线方向配不出：'+solution.reason.join(' '));
  notices.push(...solution.notes);
  if(!drawing) notices.push('当前切面上没有可填充的截面。');
  drawingMeta={
    title:'装配剖面图',
    plane:`${'XYZ'[plane.axis]}=${plane.value.toFixed(3)}`,
  };
  el('export').disabled=!drawing;
  drawModel();
  sectionView(el('section'),drawing,notices);
  metrics(el('metrics'),model,arrangement,solution);
  message(notices.length?notices:['装配剖面图已就绪：粗实线为接合界面，虚线为重叠区。']);
}
for(const id of ['axis','offset','invert','directions','locks']) el(id).oninput=updateSection;
for(const id of ['yaw','pitch']) el(id).oninput=drawModel;
el('demo').onclick=()=>{ el('file').value=''; model=meshModel(demoMesh()); updateSection(); message(['已恢复样件。']); };
el('file').onchange=async()=>{
  const file=el('file').files[0]; if(!file) return;
  try {
    const next=await readMesh(file);
    if(el('file').files[0]!==file) return;
    model=next; updateSection(); message(['已导入装配体。']);
  } catch(error) { if(el('file').files[0]===file) message([error.message]); }
};
el('export').onclick=()=>{ if(drawing) downloadSection(drawing,drawingMeta); };
updateSection();
