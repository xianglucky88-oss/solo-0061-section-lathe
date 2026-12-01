import { lengthOf } from '../core/measure.js';

// 尚未算好的指标以“计算中…”呈现，与已确认的零交线明确区分。
export function metrics(target, model, state) {
  const rows = [['三角面', String(model.faces)]];
  if (state.kind === 'pending') {
    rows.push(['去重线段', '计算中…'], ['交线长（模型单位）', '计算中…']);
  } else if (state.kind === 'empty') {
    rows.push(['去重线段', '0'], ['交线长（模型单位）', '0.000']);
  } else {
    rows.push(
      ['去重线段', String(state.segments.length)],
      ['交线长（模型单位）', lengthOf(state.segments).toFixed(3)],
    );
  }
  target.replaceChildren(...rows.flatMap(([label, value]) => {
    const key = document.createElement('dt');
    const item = document.createElement('dd');
    key.textContent = label;
    item.textContent = value;
    if (state.kind === 'pending' && label !== '三角面') item.classList.add('pending');
    return [key, item];
  }));
}
