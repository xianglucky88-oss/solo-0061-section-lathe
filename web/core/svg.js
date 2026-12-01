import { bounds } from './bounds.js';

export function sectionSvg(segments) {
  if(!segments.length) throw new Error('当前剖面没有交线。');
  const mapped=segments.map(segment=>segment.map(([x,y])=>[x,-y]));
  const {min,spans,size}=bounds(mapped.flat()), pad=size*.05;
  const viewBox=[min[0]-pad,min[1]-pad,spans[0]+2*pad,spans[1]+2*pad].join(' ');
  const path=mapped.map(([[ax,ay],[bx,by]])=>`M${ax},${ay}L${bx},${by}`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}"><path d="${path}" fill="none" stroke="#1c4f92" stroke-width="${size/500}"/></svg>`;
}

export const layerColors = {
  old: '#7fa8d8',
  new: '#8fa1b0',
  oldOnly: '#ff6b6b',
  newOnly: '#ffb454',
};

function modelPath(segments) {
  return segments.map(([[ax,ay],[bx,by]])=>`M${ax} ${ay}L${bx} ${by}`).join('');
}

// 对比叠加图：所有几何写在共享 frame 的模型坐标 group 内，
// 与屏幕画布使用同一比例和同一原点；图例和标注在像素坐标中绘制。
export function comparisonSvg(frame, { old, new: fresh, oldOnly, newOnly }, { tolerance, axisName, planeValue }) {
  const { width, height, scale, groupTransform } = frame;
  const thin = 1.4 / scale;
  const thick = 3.2 / scale;
  const layer = (segments, color, width, dash) =>
    `<path d="${modelPath(segments)}" fill="none" stroke="${color}" stroke-width="${width}"${dash ? ` stroke-dasharray="${6 / scale} ${4 / scale}"` : ''} stroke-linecap="round"/>`;
  const legend = [
    [layerColors.old, '基准版（旧）剖线'],
    [layerColors.new, '新版剖线'],
    [layerColors.oldOnly, '旧版多出（超差）'],
    [layerColors.newOnly, '新版多出（超差）'],
  ];
  const legendItems = legend.map(([color, text], index) => {
    const y = 26 + index * 22;
    return `<line x1="16" y1="${y}" x2="44" y2="${y}" stroke="${color}" stroke-width="4" stroke-linecap="round"/><text x="52" y="${y + 4}" font-size="13" fill="#e4ebf0" font-family="system-ui, sans-serif">${text}</text>`;
  }).join('');
  const note = `切轴 ${axisName}，切面位置 ${planeValue.toFixed(4)} 模型单位，允许偏差 ±${tolerance} 模型单位`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
<rect width="${width}" height="${height}" fill="#111820"/>
<g transform="${groupTransform}">
${layer(old, layerColors.old, thin)}
${layer(fresh, layerColors.new, thin, true)}
${layer(oldOnly, layerColors.oldOnly, thick)}
${layer(newOnly, layerColors.newOnly, thick)}
</g>
<g>${legendItems}</g>
<text x="16" y="${height - 12}" font-size="12" fill="#b5c2ce" font-family="system-ui, sans-serif">${note}</text>
</svg>`;
}
