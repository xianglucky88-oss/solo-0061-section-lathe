import { sectionSvg } from '../core/svg.js';

// 只下载已经确认的当前层位结果；计算中或确认无交线时由按钮禁用拦截，
// 这里再按状态兜底，确保任何过时或未算好的数据都不会被导出。
export function downloadSection(state) {
  if (state.kind !== 'ready') return;
  const segments = state.segments;
  const url = URL.createObjectURL(new Blob([sectionSvg(segments)], { type: 'image/svg+xml' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'section.svg';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
