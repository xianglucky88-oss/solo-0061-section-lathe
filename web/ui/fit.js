import { bounds } from '../core/bounds.js';
export function fitSection(canvas,segments) {
  const {center,spans}=bounds(segments.flat());
  const scale=Math.min(spans[0]>0?(canvas.width-48)/spans[0]:Infinity,spans[1]>0?(canvas.height-48)/spans[1]:Infinity);
  const visible=Number.isFinite(scale)&&scale>0?scale:(canvas.width-48)/Math.max(...spans);
  return ([x,y])=>[canvas.width/2+(x-center[0])*visible,canvas.height/2-(y-center[1])*visible];
}
