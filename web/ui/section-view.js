import { fitSection } from './fit.js';
import { drawGrid } from './grid.js';
import { layerColors } from '../core/svg.js';

export function sectionView(canvas,segments) {
  const ctx=canvas.getContext('2d'); drawGrid(ctx);
  if(!segments.length) { ctx.fillStyle='#aabacd'; ctx.font='16px system-ui'; ctx.fillText('当前平面没有交线',18,28); return; }
  const place=fitSection(canvas,segments);
  ctx.strokeStyle='#9ecaff'; ctx.lineWidth=2; ctx.beginPath();
  for(const [a,b] of segments) { ctx.moveTo(...place(a)); ctx.lineTo(...place(b)); }
  ctx.stroke();
}

function strokeLayer(ctx, segments, place) {
  ctx.beginPath();
  for(const [a,b] of segments) { ctx.moveTo(...place(a)); ctx.lineTo(...place(b)); }
  ctx.stroke();
}

// 双版叠加：几何按共享 frame 的同一比例与原点绘制，与导出 SVG 完全对应。
export function overlayView(canvas, frame, { old, new: fresh, oldOnly, newOnly }) {
  const ctx=canvas.getContext('2d');
  drawGrid(ctx);
  const { place }=frame;
  ctx.lineJoin='round'; ctx.lineCap='round';

  ctx.setLineDash([]); ctx.strokeStyle=layerColors.old; ctx.lineWidth=1.4;
  strokeLayer(ctx, old, place);
  ctx.setLineDash([6,4]); ctx.strokeStyle=layerColors.new; ctx.lineWidth=1.4;
  strokeLayer(ctx, fresh, place);
  ctx.setLineDash([]);
  ctx.strokeStyle=layerColors.oldOnly; ctx.lineWidth=3.2;
  strokeLayer(ctx, oldOnly, place);
  ctx.strokeStyle=layerColors.newOnly; ctx.lineWidth=3.2;
  strokeLayer(ctx, newOnly, place);
  ctx.setLineDash([]);

  const legend=[
    [layerColors.old,'基准版（旧）剖线',false],
    [layerColors.new,'新版剖线',true],
    [layerColors.oldOnly,'旧版多出（超差）',false],
    [layerColors.newOnly,'新版多出（超差）',false],
  ];
  ctx.font='13px system-ui';
  legend.forEach(([color,text,dashed],index)=>{
    const y=20+index*20;
    ctx.fillStyle='rgba(17,24,32,.72)';
    ctx.fillRect(8,y-10,178,18);
    ctx.setLineDash(dashed?[6,4]:[]); ctx.strokeStyle=color; ctx.lineWidth=4;
    ctx.beginPath(); ctx.moveTo(16,y); ctx.lineTo(44,y); ctx.stroke();
    ctx.setLineDash([]); ctx.fillStyle='#e4ebf0'; ctx.fillText(text,52,y+4);
  });
}
