import { demoMesh } from './core/demo.js';
import { meshModel } from './core/mesh.js';
import { cutPlane } from './core/plane.js';
import { glView } from './ui/gl-view.js';
import { sectionView } from './ui/section-view.js';
import { metrics } from './ui/metrics.js';
import { readMesh } from './ui/read-file.js';
import { downloadSection } from './ui/download.js';
import { sectionStore } from './ui/section-store.js';

const el = (id) => document.getElementById(id);
let model = meshModel(demoMesh());
let plane;
let glError = '';
function message(text) {
  el('status').textContent = [text, glError].filter(Boolean).join(' ');
}
let draw = null;
try {
  draw = glView(el('mesh'));
} catch (error) {
  glError = error.message;
}

// 后台剖面计算与三态（计算中 / 确认无交线 / 已确认交线）协调。
const store = sectionStore(new URL('../core/section-worker.js', import.meta.url));
store.subscribe((state) => {
  sectionView(el('section'), state);
  metrics(el('metrics'), model, state);
  // 计算中与确认无交线都不能下载；只有已确认的当前层位可导出。
  el('export').disabled = state.kind !== 'ready';
});

function drawModel() {
  draw?.(model, plane, el('yaw').valueAsNumber, el('pitch').valueAsNumber);
}

// 拖动期间每一帧最多发起一次剖面请求，3D 裁切随每个输入事件即时刷新，
// 不再等待几何计算完成。
let frameQueued = false;
function scheduleSection() {
  plane = cutPlane(model.box, Number(el('axis').value), el('offset').valueAsNumber, el('invert').checked);
  el('coordinate').textContent = plane.value.toFixed(3);
  drawModel();
  if (frameQueued) return;
  frameQueued = true;
  requestAnimationFrame(() => {
    frameQueued = false;
    store.request(plane);
  });
}

for (const id of ['axis', 'offset', 'invert']) el(id).oninput = scheduleSection;
for (const id of ['yaw', 'pitch']) el(id).oninput = drawModel;

el('demo').onclick = () => {
  el('file').value = '';
  model = meshModel(demoMesh());
  store.setModel(model);
  scheduleSection();
  message('已恢复样件。');
};
el('file').onchange = async () => {
  const file = el('file').files[0];
  if (!file) return;
  try {
    const next = await readMesh(file);
    if (el('file').files[0] !== file) return;
    model = next;
    store.setModel(model);
    scheduleSection();
    message('已导入工件。');
  } catch (error) {
    if (el('file').files[0] === file) message(error.message);
  }
};
el('export').onclick = () => downloadSection(store.getState());

store.setModel(model);
scheduleSection();
message('内置样件已就绪。');
