import { bounds } from '../core/bounds.js';

export function sectionMapping(canvas,groups) {
  const {center,spans}=bounds(groups.flatMap(group=>group.segment));
  const safe=spans.map(span=>span>0?span:1);
  const scale=Math.min((canvas.width-48)/safe[0],(canvas.height-48)/safe[1]);
  return {
    scale,
    project:([x,y])=>[canvas.width/2+(x-center[0])*scale,canvas.height/2-(y-center[1])*scale]
  };
}

export function segmentDistance(point,a,b) {
  const dx=b[0]-a[0], dy=b[1]-a[1];
  const lengthSquared=dx*dx+dy*dy;
  const t=lengthSquared?Math.max(0,Math.min(1,((point[0]-a[0])*dx+(point[1]-a[1])*dy)/lengthSquared)):0;
  return Math.hypot(point[0]-(a[0]+dx*t),point[1]-(a[1]+dy*t));
}
