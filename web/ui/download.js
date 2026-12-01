import { annotatedSectionSvg } from '../core/annotated-svg.js';

export function downloadSection(analysis) {
  const url=URL.createObjectURL(new Blob([annotatedSectionSvg(analysis)],{type:'image/svg+xml'}));
  const link=document.createElement('a'); link.href=url; link.download='shear-flow-section.svg'; link.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
