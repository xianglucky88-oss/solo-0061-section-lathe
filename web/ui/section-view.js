import { fitSection } from './fit.js';
import { drawGrid } from './grid.js';
export function sectionView(canvas,segments) {
  const ctx=canvas.getContext('2d'); drawGrid(ctx);
  if(!segments.length) { ctx.fillStyle='#aabacd'; ctx.font='16px system-ui'; ctx.fillText('当前平面没有交线',18,28); return; }
  const place=fitSection(canvas,segments);
  ctx.strokeStyle='#9ecaff'; ctx.lineWidth=2; ctx.beginPath();
  for(const [a,b] of segments) { ctx.moveTo(...place(a)); ctx.lineTo(...place(b)); }
  ctx.stroke();
}
