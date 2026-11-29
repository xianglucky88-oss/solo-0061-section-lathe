import { sectionSvg } from '../core/svg.js';
export function downloadSection(segments) {
  const url=URL.createObjectURL(new Blob([sectionSvg(segments)],{type:'image/svg+xml'}));
  const link=document.createElement('a'); link.href=url; link.download='section.svg'; link.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
