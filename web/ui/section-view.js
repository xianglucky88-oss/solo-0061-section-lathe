import { fitSection } from './fit.js';
import { drawGrid } from './grid.js';
const verdictColor={inside:'#57d98a',edge:'#f0c657',outside:'#ff7a6e'};
const verdictText={inside:'轮廓内',edge:'压在边上',outside:'轮廓外'};
export function sectionView(canvas,segments,standing=null) {
  const ctx=canvas.getContext('2d'); drawGrid(ctx);
  if(!segments.length) { ctx.fillStyle='#aabacd'; ctx.font='16px system-ui'; ctx.fillText('当前平面没有交线',18,28); drawStandingNote(ctx,standing); return; }
  const overlayPoints=[];
  if(standing?.status==='ok') {
    for(const {loop} of standing.regions) overlayPoints.push(...loop);
    overlayPoints.push(standing.projection);
  }
  const place=fitSection(canvas,segments.flat().concat(overlayPoints));
  if(standing?.status==='ok') {
    // 平板上的正面积接触区域（evenodd 让孔洞自动留空）。
    ctx.beginPath();
    for(const {loop} of standing.regions) {
      loop.forEach((point,index)=>{ const [x,y]=place(point); index?ctx.lineTo(x,y):ctx.moveTo(x,y); });
      ctx.closePath();
    }
    ctx.fillStyle='rgba(87,217,138,.22)'; ctx.fill('evenodd');
    ctx.strokeStyle='rgba(87,217,138,.85)'; ctx.lineWidth=1.5; ctx.stroke();
    // 最小凸支撑轮廓。
    const hull=standing.hull;
    ctx.beginPath();
    hull.forEach((point,index)=>{ const [x,y]=place(point); index?ctx.lineTo(x,y):ctx.moveTo(x,y); });
    ctx.closePath();
    ctx.setLineDash([7,5]); ctx.strokeStyle='#ffd166'; ctx.lineWidth=2; ctx.stroke(); ctx.setLineDash([]);
    // 重心沿切割轴落到平板的投影。
    const [cx,cy]=place(standing.projection), color=verdictColor[standing.kind];
    ctx.strokeStyle=color; ctx.lineWidth=2; ctx.beginPath();
    ctx.moveTo(cx-9,cy); ctx.lineTo(cx+9,cy); ctx.moveTo(cx,cy-9); ctx.lineTo(cx,cy+9);
    ctx.moveTo(cx+5,cy-5); ctx.arc(cx,cy,6,0,Math.PI*2); ctx.stroke();
  }
  ctx.strokeStyle='#9ecaff'; ctx.lineWidth=2; ctx.beginPath();
  for(const [a,b] of segments) { ctx.moveTo(...place(a)); ctx.lineTo(...place(b)); }
  ctx.stroke();
  drawStandingNote(ctx,standing);
}
function drawStandingNote(ctx,standing) {
  if(!standing) return;
  ctx.font='15px system-ui';
  if(standing.status!=='ok') { ctx.fillStyle='#ff9d92'; ctx.fillText(`立放无法判定：${standing.reason}`,18,ctx.canvas.height-16); return; }
  const rows=[
    `立放：重心投影${verdictText[standing.kind]}（最短距离 ${standing.distance.toFixed(3)}）`,
    `接触面 ${standing.regions.filter(region=>region.outer).length} 块，保留体积 ${standing.volume.toFixed(3)}`,
  ];
  const legend=[['#57d98a','接触面'],['#ffd166','支撑凸轮廓'],[verdictColor[standing.kind],'重心投影']];
  rows.forEach((text,index)=>{ ctx.fillStyle=index===0?verdictColor[standing.kind]:'#b5c2ce'; ctx.fillText(text,18,ctx.canvas.height-34+index*20); });
  let x=18;
  for(const [color,label] of legend) {
    ctx.fillStyle=color; ctx.fillRect(x,ctx.canvas.height-50,12,12);
    ctx.fillStyle='#b5c2ce'; ctx.fillText(label,x+17,ctx.canvas.height-39);
    x+=17+ctx.measureText(label).width+22;
  }
}
