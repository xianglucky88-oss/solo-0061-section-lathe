import { drawingSvg } from '../core/svg.js';
export function downloadSection(drawing,meta={}) {
  const url=URL.createObjectURL(new Blob([drawingSvg(drawing,meta)],{type:'image/svg+xml'}));
  const link=document.createElement('a');
  link.href=url; link.download='assembly-section.svg'; link.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
