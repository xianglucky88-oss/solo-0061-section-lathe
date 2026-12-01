import { bounds } from '../core/bounds.js';
// 根据图纸上的全部点计算适配变换，返回 point -> 画布坐标（Y 轴翻转）。
export function fitDrawing(canvas,drawing) {
  const points=[
    ...drawing.boundaries.flatMap(edge=>[edge.a,edge.b]),
    ...drawing.hatches.flatMap(hatch=>hatch.lines.flat()),
    ...drawing.overlaps.flatMap(region=>region.loop),
    ...drawing.chains.flatMap(chain=>[chain.a,chain.b]),
  ];
  if(!points.length) return null;
  const {center,spans}=bounds(points);
  const scale=Math.min(spans[0]>0?(canvas.width-60)/spans[0]:Infinity,spans[1]>0?(canvas.height-80)/spans[1]:Infinity);
  const visible=Number.isFinite(scale)&&scale>0?scale:(canvas.width-60)/Math.max(...spans,1);
  return {
    place:([x,y])=>[canvas.width/2+(x-center[0])*visible,canvas.height/2-(y-center[1])*visible],
    scale:visible,
  };
}
