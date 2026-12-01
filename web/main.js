import { demoMesh } from './core/demo.js';
import { meshModel } from './core/mesh.js';
import { cutPlane } from './core/plane.js';
import { section } from './core/section.js';
import { parsePoints } from './core/parse-points.js';
import { checkProfile } from './core/profile.js';
import { revolveMesh, GenerationError } from './core/revolve.js';
import { glView } from './ui/gl-view.js';
import { sectionView } from './ui/section-view.js';
import { metrics } from './ui/metrics.js';
import { readMesh } from './ui/read-file.js';
import { downloadSection } from './ui/download.js';
const el=id=>document.getElementById(id);
let model=meshModel(demoMesh()), draft=null, draftSource='', segments=[], draw=null, plane, glError='';
function message(text) { el('status').textContent=[text,glError].filter(Boolean).join(' '); }
try { draw=glView(el('mesh')); } catch(error) { glError=error.message; }
function previewMode(on) {
  document.body.style.setProperty('--accent',on?'#ffb26b':'#8bbcff');
  el('mesh-caption').textContent=on?'实时网格视口 · 试看草稿（未确认）':'实时网格视口';
  el('section-caption').textContent=on?'切平面交线 · 已确认工件':'切平面交线';
  el('cancel').disabled=!on;
}
function drawModel() {
  if(draft) draw?.(draft,{axis:1,value:draft.box.max[1]+draft.box.size,invert:false},el('yaw').valueAsNumber,el('pitch').valueAsNumber);
  else draw?.(model,plane,el('yaw').valueAsNumber,el('pitch').valueAsNumber);
}
function updateSection() {
  plane=cutPlane(model.box,Number(el('axis').value),el('offset').valueAsNumber,el('invert').checked);
  segments=section(model,plane);
  el('coordinate').textContent=plane.value.toFixed(3); el('export').disabled=!segments.length;
  drawModel(); sectionView(el('section'),segments); metrics(el('metrics'),model,segments);
}
function buildSleeve() {
  const epsilon=el('tolerance').valueAsNumber;
  if(!(epsilon>0)) throw new Error('误差上限必须是正的数值。');
  const {points}=checkProfile(parsePoints(el('points').value));
  return revolveMesh(points,epsilon);
}
function sleeveSource() { return `${el('points').value}\n${el('tolerance').value}`; }
function dropDraft() { draft=null; previewMode(false); }
el('preview').onclick=()=>{
  try {
    const mesh=buildSleeve();
    draft=meshModel(mesh); draftSource=sleeveSource();
    previewMode(true); drawModel();
    message(`试看草稿：${mesh.vertices.length.toLocaleString()} 个顶点、${mesh.faces.length.toLocaleString()} 个三角面，回转 ${mesh.slices.toLocaleString()} 等分，与理想回转面互距不超过 ${el('tolerance').value}。可旋转视角查看；确认后才用于剖切。`);
  } catch(error) { dropDraft(); drawModel(); message(error.message); }
};
el('confirm').onclick=()=>{
  try {
    if(!(draft&&draftSource===sleeveSource())) {
      const mesh=buildSleeve();
      model=meshModel(mesh);
      message(`已确认台阶套：${mesh.vertices.length.toLocaleString()} 个顶点、${mesh.faces.length.toLocaleString()} 个三角面，回转 ${mesh.slices.toLocaleString()} 等分。三维裁切、二维交线、长度和 SVG 均使用刚确认的网格。`);
    } else {
      model=draft;
      message(`已确认台阶套：${model.vertices.toLocaleString()} 个顶点、${model.faces.toLocaleString()} 个三角面。三维裁切、二维交线、长度和 SVG 均使用刚确认的网格。`);
    }
    dropDraft(); updateSection();
  } catch(error) {
    dropDraft(); drawModel();
    message(error instanceof GenerationError?`${error.message} 已确认的工件仍可继续使用。`:error.message);
  }
};
el('cancel').onclick=()=>{ dropDraft(); drawModel(); message('已取消试看，返回已确认工件的当前切位。'); };
for(const id of ['axis','offset','invert']) el(id).oninput=updateSection;
for(const id of ['yaw','pitch']) el(id).oninput=drawModel;
el('demo').onclick=()=>{ el('file').value=''; dropDraft(); model=meshModel(demoMesh()); updateSection(); message('已恢复样件。'); };
el('file').onchange=async()=>{
  const file=el('file').files[0]; if(!file) return;
  try { const next=await readMesh(file); if(el('file').files[0]!==file) return; dropDraft(); model=next; updateSection(); message('已导入工件。'); }
  catch(error) { if(el('file').files[0]===file) message(error.message); }
};
el('export').onclick=()=>{ if(segments.length) downloadSection(segments); };
previewMode(false); updateSection(); message('内置样件已就绪。');
