import { demoMesh } from './core/demo.js';
import { bracketMesh } from './core/bracket-demo.js';
import { meshModel } from './core/mesh.js';
import { cutPlane } from './core/plane.js';
import { bentPlane } from './core/bent-plane.js';
import { section } from './core/section.js';
import { bentSection } from './core/bent-section.js';
import { glView } from './ui/gl-view.js';
import { sectionView } from './ui/section-view.js';
import { metrics } from './ui/metrics.js';
import { readMesh } from './ui/read-file.js';
import { downloadSection } from './ui/download.js';

const el=id=>document.getElementById(id);
const axisNames=['X','Y','Z'];
const axisPairs=[['Y','Z'],['X','Z'],['X','Y']];
let model=meshModel(demoMesh()), segments=[], cut=null, glError='';
function message(text) { el('status').textContent=[text,glError].filter(Boolean).join(' '); }
let draw;
try { draw=glView(el('mesh')); } catch(error) { glError=error.message; }
function drawModel() { draw?.(model,cut,el('yaw').valueAsNumber,el('pitch').valueAsNumber); }

function mode() { return document.querySelector('input[name="cutmode"]:checked').value; }
function updateAxisLabels() {
  const [h0,h1]=axisPairs[Number(el('baxis').value)];
  el('lblBend0').firstChild.textContent=`折点 ${h0} `;
  el('lblBend1').firstChild.textContent=`折点 ${h1} `;
  el('lblFirst0').firstChild.textContent=`第一方向点 ${h0} `;
  el('lblFirst1').firstChild.textContent=`第一方向点 ${h1} `;
  el('lblSecond0').firstChild.textContent=`第二方向点 ${h0} `;
  el('lblSecond1').firstChild.textContent=`第二方向点 ${h1} `;
}
function clearSection(text) {
  cut=null; segments=[]; el('coordinate').textContent=''; el('bentInfo').textContent='';
  el('export').disabled=true; drawModel(); sectionView(el('section'),[]);
  metrics(el('metrics'),model,[]); if(text) message(text);
}
function updateSection() {
  const invert=el('invert').checked;
  if(mode()==='plane') {
    const plane=cutPlane(model.box,Number(el('axis').value),el('offset').valueAsNumber,invert);
    cut=plane; segments=section(model,plane);
    el('coordinate').textContent=plane.value.toFixed(3); el('bentInfo').textContent='';
  } else {
    let plane;
    try {
      plane=bentPlane(model.box,{
        axis:Number(el('baxis').value),
        bend:[el('bend0').valueAsNumber,el('bend1').valueAsNumber],
        first:[el('first0').valueAsNumber,el('first1').valueAsNumber],
        second:[el('second0').valueAsNumber,el('second1').valueAsNumber],
      });
    } catch(error) { clearSection(error.message); return; }
    plane.invert=invert; cut=plane; segments=bentSection(model,plane);
    el('bentInfo').textContent=`两翼夹角 ${(plane.angle*180/Math.PI).toFixed(2)}°（高度轴 ${axisNames[plane.axis]}）`;
    el('coordinate').textContent='';
  }
  el('export').disabled=!segments.length;
  drawModel(); sectionView(el('section'),segments); metrics(el('metrics'),model,segments);
}
function switchMode() {
  const bent=mode()==='bent';
  el('planeControls').hidden=bent;
  el('bentControls').hidden=!bent;
  updateSection();
}
for(const radio of document.querySelectorAll('input[name="cutmode"]')) radio.onchange=switchMode;
for(const id of ['axis','offset','invert','baxis','bend0','bend1','first0','first1','second0','second1']) el(id).oninput=updateSection;
for(const id of ['yaw','pitch']) el(id).oninput=drawModel;
el('baxis').oninput=()=>{ updateAxisLabels(); updateSection(); };
el('demo').onclick=()=>{
  el('file').value=''; model=meshModel(demoMesh());
  document.querySelector('input[name="cutmode"][value="plane"]').checked=true; switchMode();
  message('已恢复样件。');
};
el('bracket').onclick=()=>{
  el('file').value='';
  const built=bracketMesh();
  const {preset}=built;
  model=meshModel(built);
  el('baxis').value=String(preset.axis);
  el('bend0').value=String(preset.bend[0]); el('bend1').value=String(preset.bend[1]);
  el('first0').value=String(preset.first[0]); el('first1').value=String(preset.first[1]);
  el('second0').value=String(preset.second[0]); el('second1').value=String(preset.second[1]);
  updateAxisLabels();
  document.querySelector('input[name="cutmode"][value="bent"]').checked=true; switchMode();
  message('已载入锐角折角样件，两翼各穿过一孔。');
};
el('file').onchange=async()=>{
  const file=el('file').files[0]; if(!file) return;
  try { const next=await readMesh(file); if(el('file').files[0]!==file) return; model=next; updateSection(); message('已导入工件。'); }
  catch(error) { if(el('file').files[0]===file) clearSection(error.message); }
};
el('export').onclick=()=>{ if(segments.length) downloadSection(segments); };
updateAxisLabels();
updateSection(); message('内置样件已就绪。');
