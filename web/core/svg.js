import { bounds } from './bounds.js';
import { lengthOf } from './measure.js';
// 黑白装配剖面 SVG：独立分组的矢量边界、排线、重叠标记、接合界面与零件说明。
export function drawingSvg(drawing,meta={}) {
  const outlinePoints=drawing.boundaries.flatMap(edge=>[edge.a,edge.b]);
  const hatchPoints=drawing.hatches.flatMap(hatch=>hatch.lines.flat());
  const allPoints=(outlinePoints.length?outlinePoints:hatchPoints).concat(hatchPoints);
  if(!allPoints.length) throw new Error('当前剖面没有可绘制内容。');
  const box=bounds(allPoints.map(([x,y])=>[x,-y]));
  const pad=box.size*0.08;
  const minX=box.min[0]-pad, minY=box.min[1]-pad;
  const width=box.spans[0]+2*pad, height=box.spans[1]+2*pad;
  const unit=box.size;
  const pt=value=>Number(value.toFixed(5));
  const P=([x,y])=>`${pt(x)},${pt(-y)}`;
  const loopPath=loop=>'M'+loop.map(P).join('L')+'Z';
  const linePath=lines=>lines.map(([a,b])=>`M${P(a)}L${P(b)}`).join('');
  const groups=[];
  // 排线：每个零件一组，失败（未配出方向）时该组留空并在说明中注明。
  groups.push('<g id="hatching" stroke="#000" fill="none" stroke-width="'+pt(unit/900)+'">');
  for(const hatch of drawing.hatches) {
    const angle=hatch.angle===null||hatch.angle===undefined?'未分配':`${pt(hatch.angle)}度`;
    groups.push(`<g id="hatch-${hatch.id}" data-part="${escape(hatch.part)}" data-angle="${angle}">`);
    if(hatch.lines.length) groups.push(`<path d="${linePath(hatch.lines)}"/>`);
    groups.push('</g>');
  }
  groups.push('</g>');
  // 轮廓边界：外轮廓/普通边界实线。
  groups.push('<g id="boundaries" fill="none" stroke="#000">');
  const normal=drawing.boundaries.filter(edge=>edge.kind==='outline'||edge.kind==='overlap');
  groups.push(`<g id="part-boundaries" stroke-width="${pt(unit/350)}"><path d="${linePath(normal.map(e=>[e.a,e.b]))}"/></g>`);
  // 接合界面：加粗实线，区别于普通轮廓。
  const interfaceLines=drawing.interfaces.flatMap(item=>item.segments);
  groups.push(`<g id="joint-interfaces" stroke-width="${pt(unit/180)}"><path d="${linePath(interfaceLines)}"/></g>`);
  groups.push('</g>');
  // 重叠区域：单独圈出（虚线矩形感的闭合虚线环）。
  groups.push('<g id="overlaps" fill="none" stroke="#000" stroke-width="'+pt(unit/300)+'" stroke-dasharray="'+pt(unit/60)+' '+pt(unit/90)+'">');
  drawing.overlaps.forEach((region,index)=>{
    groups.push(`<path id="overlap-${index+1}" d="${loopPath(region.loop)}" data-parts="${escape(region.owners.join('、'))}"/>`);
  });
  groups.push('</g>');
  // 开口残链（网格未闭合时的复核线索）。
  if(drawing.chains.length) {
    groups.push('<g id="open-chains" fill="none" stroke="#000" stroke-width="'+pt(unit/300)+'" stroke-dasharray="'+pt(unit/120)+'">');
    groups.push(`<path d="${linePath(drawing.chains.flatMap(chain=>[[chain.a,chain.b]]))}"/></g>`);
  }
  // 文字说明。
  const fontSize=unit/38, text=[];
  text.push(`<g id="labels" font-family="sans-serif" font-size="${pt(fontSize)}" fill="#000">`);
  drawing.overlaps.forEach((region,index)=>{
    const [x,y]=region.label;
    text.push(`<text x="${pt(x)}" y="${pt(-y)}" text-anchor="middle" data-overlap="${index+1}">重叠${index+1}: ${escape(region.owners.join('、'))}</text>`);
  });
  text.push('</g>');
  // 图例与零件说明放在视图下方。
  const legendY=minY+height+fontSize*1.2;
  const legend=[`<g id="legend" font-family="sans-serif" font-size="${pt(fontSize*0.9)}" fill="#000">`];
  legend.push(`<text x="${pt(minX)}" y="${pt(legendY)}">${escape(meta.title||'装配剖面图')}${meta.plane?` （切面 ${escape(meta.plane)}）`:''}</text>`);
  drawing.hatches.forEach((hatch,index)=>{
    const angle=hatch.angle===null||hatch.angle===undefined?'未分配':`${pt(hatch.angle)}°`;
    legend.push(`<text x="${pt(minX)}" y="${pt(legendY+fontSize*1.3*(index+1))}">零件 ${escape(hatch.part)}：排线方向 ${angle}</text>`);
  });
  drawing.interfaces.forEach((item,index)=>{
    legend.push(`<text x="${pt(minX)}" y="${pt(legendY+fontSize*1.3*(drawing.hatches.length+index+1))}">接合界面：${escape(item.a)} / ${escape(item.b)}，长度 ${pt(item.length)}</text>`);
  });
  legend.push('</g>');
  const legendHeight=fontSize*1.3*(drawing.hatches.length+drawing.interfaces.length+2);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${pt(minX)} ${pt(minY)} ${pt(width)} ${pt(height+legendHeight)}" width="${pt(width)}" height="${pt(height+legendHeight)}">`
    +'<title>'+escape(meta.title||'装配剖面图')+'</title>'
    +groups.join('')+text.join('')+legend.join('')+'</svg>';
}
// 兼容旧调用：仅有线段时输出简单线框。
export function sectionSvg(segments) {
  if(!segments.length) throw new Error('当前剖面没有交线。');
  const mapped=segments.map(segment=>segment.map(([x,y])=>[x,-y]));
  const {min,spans,size}=bounds(mapped.flat()), pad=size*.05;
  const viewBox=[min[0]-pad,min[1]-pad,spans[0]+2*pad,spans[1]+2*pad].join(' ');
  const path=mapped.map(([[ax,ay],[bx,by]])=>`M${ax},${ay}L${bx},${by}`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}"><path d="${path}" fill="none" stroke="#000" stroke-width="${size/500}"/></svg>`;
}
function escape(text) {
  return String(text).replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[char]));
}
export { lengthOf };
