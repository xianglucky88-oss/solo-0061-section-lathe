import { materialSvg } from '../core/material-svg.js';
export function downloadMaterial(payload) {
  const url=URL.createObjectURL(new Blob([materialSvg(payload)],{type:'image/svg+xml'}));
  const link=document.createElement('a'); link.href=url; link.download='material-thickness.svg'; link.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
