import { fitDrawing } from './fit.js';
import { drawGrid } from './grid.js';
// 黑白装配剖面预览：轮廓、排线、加粗接合界面、虚线重叠区与说明文字。
export function sectionView(canvas,drawing,status=[]) {
  const ctx=canvas.getContext('2d');
  drawGrid(ctx);
  if(!drawing) { note(ctx,'当前平面没有截面'); return; }
  const fitted=fitDrawing(canvas,drawing);
  if(!fitted) { note(ctx,'当前平面没有截面'); return; }
  const {place,scale}=fitted;
  ctx.clearRect(0,0,canvas.width,canvas.height);
  drawGrid(ctx);
  ctx.lineCap='butt'; ctx.lineJoin='miter';
  // 排线
  ctx.strokeStyle='#000'; ctx.lineWidth=Math.max(0.6,scale/300);
  for(const hatch of drawing.hatches) {
    if(!hatch.lines.length) continue;
    ctx.beginPath();
    for(const [a,b] of hatch.lines) { ctx.moveTo(...place(a)); ctx.lineTo(...place(b)); }
    ctx.stroke();
  }
  // 普通轮廓
  ctx.lineWidth=Math.max(1,scale/120);
  ctx.beginPath();
  for(const edge of drawing.boundaries) {
    if(edge.kind==='interface') continue;
    ctx.moveTo(...place(edge.a)); ctx.lineTo(...place(edge.b));
  }
  ctx.stroke();
  // 接合界面加粗
  ctx.lineWidth=Math.max(2,scale/55);
  ctx.beginPath();
  for(const item of drawing.interfaces) for(const [a,b] of item.segments) {
    ctx.moveTo(...place(a)); ctx.lineTo(...place(b));
  }
  ctx.stroke();
  // 重叠区虚线
  ctx.setLineDash([Math.max(4,scale/25),Math.max(3,scale/38)]);
  ctx.lineWidth=Math.max(1,scale/110);
  ctx.beginPath();
  for(const region of drawing.overlaps) {
    region.loop.forEach((point,index)=>{
      const [x,y]=place(point);
      if(index===0) ctx.moveTo(x,y); else ctx.lineTo(x,y);
    });
    const [x,y]=place(region.loop[0]); ctx.lineTo(x,y);
  }
  ctx.stroke(); ctx.setLineDash([]);
  // 开口残链点划线
  if(drawing.chains.length) {
    ctx.setLineDash([Math.max(2,scale/60),Math.max(2,scale/60)]);
    ctx.beginPath();
    for(const chain of drawing.chains) { ctx.moveTo(...place(chain.a)); ctx.lineTo(...place(chain.b)); }
    ctx.stroke(); ctx.setLineDash([]);
  }
  // 文字
  ctx.fillStyle='#000'; ctx.font=`${Math.max(11,Math.min(15,scale/30))}px system-ui, sans-serif`;
  ctx.textAlign='center'; ctx.textBaseline='middle';
  drawing.overlaps.forEach((region,index)=>{
    const [x,y]=place(region.label);
    ctx.fillText(`重叠${index+1}: ${region.owners.join('/')}`,x,y);
  });
  ctx.textAlign='left';
  let row=16;
  ctx.font='12px system-ui, sans-serif';
  for(const line of status) { ctx.fillText(line,12,row); row+=15; }
}
function note(ctx,text) {
  ctx.fillStyle='#555'; ctx.font='14px system-ui'; ctx.fillText(text,18,28);
}
