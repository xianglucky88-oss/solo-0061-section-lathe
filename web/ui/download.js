import { sectionSvg } from '../core/svg.js';
import { WORK_FILE_NAME } from '../core/workfile.js';
function download(blob,name) {
  const url=URL.createObjectURL(blob);
  const link=document.createElement('a'); link.href=url; link.download=name; link.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
export function downloadSection(segments) {
  download(new Blob([sectionSvg(segments)],{type:'image/svg+xml'}),'section.svg');
}
export function downloadWorkFile(bytes) {
  download(new Blob([bytes],{type:'application/octet-stream'}),WORK_FILE_NAME);
}
