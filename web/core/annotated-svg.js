import { figureLayout } from './figure.js';
import { formatTheta, formatTorque, formatModulus } from './diagram.js';

const escapeText=value=>String(value).replace(/[&<>"']/g,character=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[character]));

/** Render the same figure layout as the on-screen preview. The SVG keeps the
 *  section in millimetres through an explicit scale so it can be measured
 *  after download. */
export function annotatedSectionSvg(analysis,{width=1000,height=720}={}) {
  const layout=figureLayout(analysis,width,height);
  const {transform}=layout;
  const parts=[];
  parts.push(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" font-family="system-ui, sans-serif">`);
  parts.push(`<style>text{font-family:system-ui,-apple-system,"Segoe UI",sans-serif}</style>`);
  parts.push(`<rect width="${width}" height="${height}" fill="#111820"/>`);
  parts.push(`<g stroke="#26384c" stroke-width="1">`);
  for(let x=50;x<width;x+=50) parts.push(`<line x1="${x}" y1="0" x2="${x}" y2="${height}"/>`);
  for(let y=50;y<height;y+=50) parts.push(`<line x1="0" y1="${y}" x2="${width}" y2="${y}"/>`);
  parts.push('</g>');
  for(const wall of layout.walls) {
    const stroke=wall.problem?'#ff7d6b':layout.valid?wall.color:'#9fb4c8';
    parts.push(`<line x1="${wall.a[0].toFixed(2)}" y1="${wall.a[1].toFixed(2)}" x2="${wall.b[0].toFixed(2)}" y2="${wall.b[1].toFixed(2)}" stroke="${stroke}" stroke-width="${wall.problem?4:3}"${wall.problem?' stroke-dasharray="7 5"':''} stroke-linecap="round"/>`);
  }
  for(const gap of layout.gaps) {
    const nx=gap.foot[0]-gap.tip[0], ny=gap.foot[1]-gap.tip[1];
    const length=Math.hypot(nx,ny)||1, ux=nx/length, uy=ny/length;
    parts.push(`<line x1="${(gap.tip[0]+ux*4).toFixed(2)}" y1="${(gap.tip[1]+uy*4).toFixed(2)}" x2="${(gap.foot[0]-ux*4).toFixed(2)}" y2="${(gap.foot[1]-uy*4).toFixed(2)}" stroke="#ffd166" stroke-width="1.6" stroke-dasharray="3 3"/>`);
    parts.push(`<text x="${gap.labelAt[0].toFixed(2)}" y="${(gap.labelAt[1]-10).toFixed(2)}" fill="#ffd166" font-family="system-ui, sans-serif" font-size="11" font-weight="600" text-anchor="middle">${escapeText(`实缝 ${gap.distance.toFixed(2)} mm`)}</text>`);
  }
  if(layout.valid) for(const arrow of layout.arrows) {
    parts.push(`<line x1="${arrow.start[0].toFixed(2)}" y1="${arrow.start[1].toFixed(2)}" x2="${arrow.tip[0].toFixed(2)}" y2="${arrow.tip[1].toFixed(2)}" stroke="${arrow.color}" stroke-width="2.2"/>`);
    const points=arrow.path.map(point=>`${point[0].toFixed(2)},${point[1].toFixed(2)}`).join(' ');
    parts.push(`<polygon points="${points}" fill="${arrow.color}"/>`);
    parts.push(`<text x="${arrow.labelAt[0].toFixed(2)}" y="${arrow.labelAt[1].toFixed(2)}" fill="${arrow.color}" font-family="system-ui, sans-serif" font-size="12" font-weight="600" text-anchor="middle" dominant-baseline="middle">${escapeText(arrow.label)}</text>`);
  }
  parts.push(`<text x="16" y="${height-42}" fill="#b5c2ce" font-family="system-ui, sans-serif" font-size="12">${escapeText(`T = ${formatTorque(layout.torque)} N·mm（逆时针为正），G = ${formatModulus(layout.shearModulus)} MPa。`)}</text>`);
  parts.push(`<text x="16" y="${height-18}" fill="${layout.valid?'#dfe9f2':'#ffb3a8'}" font-family="system-ui, sans-serif" font-size="13" font-weight="600">${escapeText(layout.valid
    ? `剪流 q（N/mm，箭头示流向）；θ = ${formatTheta(layout.theta)} rad/mm，逆时针为正。`
    : '剪流图已撤下：请先处理标出的壁段。')}</text>`);
  // Panel legend, panel name + thickness.
  const legendLeft=width-16-210, legendTop=84, legendHeight=layout.legend.length*18+12;
  parts.push(`<rect x="${legendLeft-10}" y="${legendTop}" width="210" height="${legendHeight}" rx="6" fill="#111820" fill-opacity="0.86" stroke="#364353"/>`);
  parts.push(`<g font-family="system-ui, sans-serif" font-size="12">`);
  let y=legendTop+18;
  for(const row of layout.legend) {
    parts.push(`<rect x="${legendLeft}" y="${y-11}" width="12" height="12" fill="${row.color}"/>`);
    parts.push(`<text x="${legendLeft+20}" y="${y}" fill="#dfe9f2">${escapeText(row.name)} · t=${Number.isFinite(row.thickness)?row.thickness:'—'} mm</text>`);
    y+=18;
  }
  parts.push('</g>');
  if(layout.problems.length) {
    parts.push(`<g font-family="system-ui, sans-serif" font-size="12" fill="#ffb3a8">`);
    layout.problems.forEach((problem,index)=>{
      parts.push(`<text x="16" y="${44+index*17}">${escapeText(problem.message)}</text>`);
    });
    parts.push('</g>');
  }
  parts.push(`<g font-family="system-ui, sans-serif" font-size="11" fill="#8fa3b8">`);
  parts.push(`<text x="16" y="${height-2}">比例 1:${(1/transform.scale).toFixed(3)}（图面像素 : mm），坐标单位 mm。</text>`);
  parts.push('</g>');
  parts.push('</svg>');
  return parts.join('\n');
}
