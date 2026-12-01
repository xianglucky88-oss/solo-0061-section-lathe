import { fitSection } from './fit.js';
import { drawGrid } from './grid.js';

// state: 'pending'（最新层位尚未算好）| 'empty'（已确认无交线）| 'ready'
export function sectionView(canvas, state) {
  const ctx = canvas.getContext('2d');
  drawGrid(ctx);
  canvas.setAttribute('aria-busy', state.kind === 'pending' ? 'true' : 'false');
  if (state.kind === 'pending') {
    ctx.fillStyle = '#8bbcff';
    ctx.font = '16px system-ui';
    ctx.fillText('正在计算当前剖面…', 18, 28);
    ctx.strokeStyle = 'rgba(139,188,255,.35)';
    ctx.setLineDash([6, 6]);
    ctx.strokeRect(10, 10, canvas.width - 20, canvas.height - 20);
    ctx.setLineDash([]);
    return;
  }
  if (state.kind === 'empty') {
    ctx.fillStyle = '#aabacd';
    ctx.font = '16px system-ui';
    ctx.fillText('当前平面没有交线', 18, 28);
    return;
  }
  const segments = state.segments;
  const place = fitSection(canvas, segments);
  ctx.strokeStyle = '#9ecaff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (const [a, b] of segments) {
    ctx.moveTo(...place(a));
    ctx.lineTo(...place(b));
  }
  ctx.stroke();
}
