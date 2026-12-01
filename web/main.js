import { doubleCellMesh, slitMesh, branchMesh } from './core/demo.js';
import { meshModel } from './core/mesh.js';
import { cutPlane } from './core/plane.js';
import { analyseSection } from './core/shear.js';
import { glView } from './ui/gl-view.js';
import { sectionView, detailText, summaryRows, cellRows } from './ui/section-view.js';
import { readMesh } from './ui/read-file.js';
import { downloadSection } from './ui/download.js';

const el=id=>document.getElementById(id);
const DEFAULT_SETTINGS={shearModulus:80000,torque:1e6};
let model=null, plane=null, analysis=null, draw=null, glError='';
let thicknesses={}, settings={...DEFAULT_SETTINGS}, hover=null, pinned=null, view=null;
let renderedGroups='';

function message(text) { el('status').textContent=[text,glError].filter(Boolean).join(' '); }

try { draw=glView(el('mesh')); } catch(error) { glError=error.message; }

function drawModel() { draw?.(model,plane,el('yaw').valueAsNumber,el('pitch').valueAsNumber); }

function renderThicknessInputs(force=false) {
  const container=el('thickness-fields');
  const groups=analysis?analysis.panels.map(panel=>panel.name):[];
  const signature=groups.join('\u0000');
  if(!force&&signature===renderedGroups) {
    for(const input of container.querySelectorAll('input[data-group]')) {
      const value=thicknesses[input.dataset.group];
      if(document.activeElement!==input) input.value=value===undefined?'':String(value);
    }
    return;
  }
  renderedGroups=signature;
  container.replaceChildren();
  if(!groups.length) {
    const empty=document.createElement('p'); empty.className='hint';
    empty.textContent='剖面没有板件组。'; container.append(empty); return;
  }
  for(const group of groups) {
    const label=document.createElement('label');
    label.className='thickness';
    const name=document.createElement('span'); name.textContent=group;
    const input=document.createElement('input');
    input.type='number'; input.min='0'; input.step='0.1'; input.inputMode='decimal';
    input.dataset.group=group; input.value=thicknesses[group]??'';
    input.placeholder='板厚 mm';
    input.oninput=()=>{
      const value=input.valueAsNumber;
      if(input.value.trim()!==''&&Number.isFinite(value)&&value>0) thicknesses[group]=value;
      else delete thicknesses[group];
      compute({preservePinned:true});
    };
    label.append(name,input); container.append(label);
  }
}

function numberFrom(id,fallback) {
  const value=el(id).valueAsNumber;
  return Number.isFinite(value)?value:fallback;
}

function updateView() { view=sectionView(el('section'),analysis,hover,pinned); }

function compute({preservePinned=false}={}) {
  settings={shearModulus:numberFrom('shear-modulus',NaN),torque:numberFrom('torque',NaN)};
  analysis=analyseSection(model,plane,{thicknesses,...settings});
  if(!preservePinned) pinned=null;
  if(pinned!==null&&!analysis.edges.some(edge=>edge.index===pinned)) pinned=null;
  el('export').disabled=!analysis.valid;
  el('export').title=analysis.valid?'':'剖面未通过检查，暂不能下载。';
  renderThicknessInputs();
  updateView();
  renderMetrics();
  renderDetail();
  const bad=analysis.problems.map(problem=>problem.message);
  message(analysis.valid?`闭室 ${analysis.cells.length} 个，θ = ${analysis.theta.toExponential(3)} rad/mm。`:`剪流图已撤下。${bad.join(' ')}`);
}

function renderMetrics() {
  el('metrics').replaceChildren(...[...summaryRows(analysis),...cellRows(analysis)].flatMap(([label,value])=>{
    const key=document.createElement('dt'), item=document.createElement('dd');
    key.textContent=label; item.textContent=value; return [key,item];
  }));
}

function renderDetail() {
  const index=pinned!==null?pinned:hover;
  const edge=index===null||!analysis?null:analysis.edges[index]??null;
  el('detail').textContent=detailText(analysis,edge);
}

function updateSection() {
  plane=cutPlane(model.box,Number(el('axis').value),el('offset').valueAsNumber,el('invert').checked);
  el('coordinate').textContent=plane.value.toFixed(3);
  drawModel();
  // Typed thicknesses for groups that still exist are kept on purpose.
  compute({preservePinned:true});
}

function loadPreset(make,name) {
  const data=make();
  model=meshModel(data); thicknesses={...data.thicknesses}; pinned=null; hover=null; analysis=null;
  renderedGroups='\u0000reset';
  el('shear-modulus').value=String(DEFAULT_SETTINGS.shearModulus);
  el('torque').value=String(DEFAULT_SETTINGS.torque);
  updateSection();
  message(`${name}已就绪。`);
}

el('demo').onclick=()=>loadPreset(doubleCellMesh,'双室样件');
el('slit').onclick=()=>loadPreset(slitMesh,'开缝样件');
el('branch').onclick=()=>loadPreset(branchMesh,'带伸出板样件');
el('axis').oninput=()=>{
  const axis=Number(el('axis').value);
  el('offset').value='500';
  el('coordinate').textContent='';
  updateSection();
};
el('offset').oninput=updateSection;
el('invert').oninput=updateSection;
for(const id of ['yaw','pitch']) el(id).oninput=drawModel;
for(const id of ['shear-modulus','torque']) el(id).oninput=()=>compute({preservePinned:true});

const sectionCanvas=el('section');
function canvasPoint(event) {
  const rect=sectionCanvas.getBoundingClientRect();
  const scaleX=rect.width>0?sectionCanvas.width/rect.width:1;
  const scaleY=rect.height>0?sectionCanvas.height/rect.height:1;
  return [(event.clientX-rect.left)*scaleX,(event.clientY-rect.top)*scaleY];
}
sectionCanvas.onmousemove=event=>{
  if(!view) return;
  const hit=view.hitTest(canvasPoint(event));
  const next=hit?hit.index:null;
  if(next!==hover) { hover=next; updateView(); renderDetail(); }
};
sectionCanvas.onmouseleave=()=>{ if(hover!==null){ hover=null; if(pinned===null) updateView(); renderDetail(); } };
sectionCanvas.onclick=event=>{
  if(!view) return;
  const hit=view.hitTest(canvasPoint(event));
  pinned=hit?hit.index:null;
  updateView(); renderDetail();
};

el('file').onchange=async()=>{
  const file=el('file').files[0]; if(!file) return;
  try {
    const next=await readMesh(file); if(el('file').files[0]!==file) return;
    model=next; thicknesses={}; pinned=null; hover=null; renderedGroups='\u0000reset';
    updateSection(); message('已导入工件，请按板件组填写板厚。');
  } catch(error) { if(el('file').files[0]===file) message(error.message); }
};
el('export').onclick=()=>{ if(analysis?.valid) downloadSection(analysis); };

loadPreset(doubleCellMesh,'双室样件');
