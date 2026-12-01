import { drawGrid } from './grid.js';
import { figureLayout, edgeAt, figureLegendText } from '../core/figure.js';
import { formatTheta, formatFlow, directionText, magnitudeText } from '../core/diagram.js';

const FONT='system-ui, sans-serif';

function drawArrow(ctx,arrow) {
  ctx.strokeStyle=arrow.color; ctx.fillStyle=arrow.color;
  ctx.lineWidth=2.2;
  ctx.beginPath(); ctx.moveTo(arrow.start[0],arrow.start[1]); ctx.lineTo(arrow.tip[0],arrow.tip[1]); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(arrow.path[0][0],arrow.path[0][1]);
  ctx.lineTo(arrow.path[1][0],arrow.path[1][1]); ctx.lineTo(arrow.path[2][0],arrow.path[2][1]);
  ctx.closePath(); ctx.fill();
  ctx.font=`600 12px ${FONT}`;
  ctx.textAlign='center'; ctx.textBaseline='middle';
  ctx.fillText(arrow.label,arrow.labelAt[0],arrow.labelAt[1]);
}

function drawLegend(ctx,layout) {
  ctx.textAlign='left'; ctx.textBaseline='middle'; ctx.font=`12px ${FONT}`;
  const rows=layout.legend;
  if(!rows.length) return;
  const boxWidth=200, boxHeight=rows.length*18+12;
  const left=layout.width-boxWidth-10, top=layout.problems.length?14+layout.problems.length*17:10;
  ctx.fillStyle='rgba(17,24,32,0.82)';
  ctx.fillRect(left,top,boxWidth,boxHeight);
  let y=top+16;
  for(const row of rows) {
    ctx.fillStyle=row.color; ctx.fillRect(left+10,y-6,12,12);
    ctx.fillStyle='#dfe9f2';
    ctx.fillText(`${row.name} · t=${Number.isFinite(row.thickness)?row.thickness:'—'} mm`,left+30,y);
    y+=18;
  }
}

function drawProblems(ctx,layout) {
  ctx.textAlign='left'; ctx.textBaseline='alphabetic'; ctx.font=`600 12px ${FONT}`;
  ctx.fillStyle='#ffb3a8';
  layout.problems.forEach((problem,index)=>ctx.fillText(problem.message,16,24+index*17));
}

export function sectionView(canvas,analysis,hover=null,pinned=null) {
  const ctx=canvas.getContext('2d');
  if(!ctx) return {layout:null,hitTest:()=>null};
  drawGrid(ctx);
  const {width,height}=canvas;
  if(!analysis.segments.length) {
    ctx.fillStyle='#aabacd'; ctx.font=`16px ${FONT}`; ctx.textAlign='left'; ctx.textBaseline='alphabetic';
    ctx.fillText('当前平面没有交线',18,28);
    return {layout:null,hitTest:()=>null};
  }
  const layout=figureLayout(analysis,width,height);
  for(const wall of layout.walls) {
    ctx.strokeStyle=wall.problem?'#ff7d6b':layout.valid?wall.color:'#9fb4c8';
    ctx.lineWidth=wall.problem?4:3;
    ctx.setLineDash(wall.problem?[7,5]:[]);
    ctx.beginPath(); ctx.moveTo(wall.a[0],wall.a[1]); ctx.lineTo(wall.b[0],wall.b[1]); ctx.stroke();
  }
  ctx.setLineDash([]);
  if(layout.valid) for(const arrow of layout.arrows) drawArrow(ctx,arrow);
  const selected=pinned!==null?pinned:hover;
  const highlight=selected===null||selected===undefined?null:layout.walls.find(wall=>wall.index===selected)??null;
  if(highlight) {
    ctx.strokeStyle='#ffffff'; ctx.lineWidth=2; ctx.setLineDash([2,4]);
    ctx.beginPath(); ctx.moveTo(highlight.a[0],highlight.a[1]); ctx.lineTo(highlight.b[0],highlight.b[1]); ctx.stroke();
    ctx.setLineDash([]);
  }
  if(layout.gaps.length) {
    for(const gap of layout.gaps) {
      const nx=gap.foot[0]-gap.tip[0], ny=gap.foot[1]-gap.tip[1];
      const length=Math.hypot(nx,ny)||1;
      const ux=nx/length, uy=ny/length;
      ctx.strokeStyle='#ffd166'; ctx.lineWidth=1.6; ctx.setLineDash([3,3]);
      ctx.beginPath(); ctx.moveTo(gap.tip[0]+ux*4,gap.tip[1]+uy*4); ctx.lineTo(gap.foot[0]-ux*4,gap.foot[1]-uy*4); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle='#ffd166'; ctx.font=`600 11px ${FONT}`; ctx.textAlign='center'; ctx.textBaseline='middle';
      ctx.fillText(`实缝 ${gap.distance.toFixed(2)} mm`,gap.labelAt[0],gap.labelAt[1]-10);
    }
  }
  drawLegend(ctx,layout);
  drawProblems(ctx,layout);
  ctx.textAlign='left'; ctx.textBaseline='alphabetic';
  ctx.fillStyle=layout.valid?'#dfe9f2':'#ffb3a8';
  ctx.font=`600 13px ${FONT}`;
  ctx.fillText(figureLegendText(layout),16,height-16);
  return {layout,hitTest:point=>edgeAt(layout,point)};
}

export function detailText(analysis,wall) {
  if(!wall) return '点选壁段可核对板名、厚度与流向。';
  const thickness=Number.isFinite(wall.thickness)?`${wall.thickness} mm`:'未填';
  const flow=analysis.valid?magnitudeText(wall.q):'—（剪流图已撤下）';
  const direction=analysis.valid?directionText(analysis,wall):'—';
  const cells=wall.cells.length>1
    ? `共用壁，两侧闭室 ${wall.cells.map(index=>index+1).join('、')}`
    : wall.cells.length?`闭室 ${wall.cells[0]+1}`:'不属于任何闭室';
  return `${wall.group} · 长 ${wall.length.toFixed(3)} mm · 板厚 ${thickness} · 剪流 ${flow} · ${direction} · ${cells}`;
}

export function summaryRows(analysis) {
  const rows=[['板件组',analysis.panels.map(panel=>panel.name).join('、')||'—']];
  if(analysis.valid) {
    rows.push(['闭室数',String(analysis.cells.length)]);
    rows.push(['θ（rad/mm）',formatTheta(analysis.theta)]);
    const total=analysis.cells.reduce((sum,cell)=>sum+cell.torque,0);
    rows.push(['承担扭矩（N·mm）',total.toFixed(1)]);
  }
  return rows;
}

export function cellRows(analysis) {
  if(!analysis.valid) return [];
  return analysis.cells.map((cell,index)=>[
    `闭室 ${index+1}`,
    `${cell.area.toFixed(0)} mm² · 周 ${cell.perimeter.toFixed(1)} mm · q ${formatFlow(Math.abs(cell.q))} N/mm · 承担 2Aq ${cell.torque.toFixed(0)} N·mm`
  ]);
}
