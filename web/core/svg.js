import { bounds } from './bounds.js';
export function sectionSvg(groups) {
  if(!groups.length) throw new Error('当前剖面没有交线。');
  const mapped=groups.map(group=>group.segment.map(([x,y])=>[x,-y]));
  const {min,spans,size}=bounds(mapped.flat()), pad=size*.05;
  const viewBox=[min[0]-pad,min[1]-pad,spans[0]+2*pad,spans[1]+2*pad].join(' ');
  const path=mapped.map(([[ax,ay],[bx,by]])=>`M${ax},${ay}L${bx},${by}`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}"><path d="${path}" fill="none" stroke="#1c4f92" stroke-width="${size/500}"/></svg>`;
}
