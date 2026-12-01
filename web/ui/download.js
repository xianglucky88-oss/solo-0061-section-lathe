import { sectionSvg, comparisonSvg } from '../core/svg.js';

function save(svg, name) {
  const url=URL.createObjectURL(new Blob([svg],{type:'image/svg+xml'}));
  const link=document.createElement('a'); link.href=url; link.download=name; link.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}

export function downloadSection(segments) {
  save(sectionSvg(segments),'section.svg');
}

// 差异标记与屏幕画布共用同一 frame，带走的 SVG 可在原图上核对返工范围。
export function downloadComparison(frame, layers, labels) {
  save(comparisonSvg(frame, layers, labels),'section-diff.svg');
}
