import { trianglePlane } from './triangle-plane.js';
import { projectPoint } from './project-plane.js';

function segmentKey(a,b,group,epsilon) {
  const point=point=>point.map(value=>Math.round(value/epsilon)).join(',');
  const [first,second]=[point(a),point(b)].sort();
  return `${group}|${first}/${second}`;
}

/** Split one panel's cut pieces at points where another panel's cut touches
 *  them. A web that meets an outer panel in a T is then attached exactly at
 *  its real endpoint, even when that point lies inside the other cut line,
 *  while a visible gap stays a gap. */
function splitAtTouches(pieces,epsilon) {
  const result=[];
  for(const piece of pieces) {
    const cuts=[0,1];
    const dx=piece.b[0]-piece.a[0], dy=piece.b[1]-piece.a[1];
    const lengthSquared=dx*dx+dy*dy;
    for(const other of pieces) {
      if(other.group===piece.group) continue;
      for(const point of [other.a,other.b]) {
        const crossValue=(point[0]-piece.a[0])*dy-(point[1]-piece.a[1])*dx;
        if(Math.abs(crossValue)>epsilon*Math.max(Math.sqrt(lengthSquared),1)) continue;
        const t=((point[0]-piece.a[0])*dx+(point[1]-piece.a[1])*dy)/lengthSquared;
        const length=Math.sqrt(lengthSquared);
        if(t*length>epsilon&&(1-t)*length>epsilon) cuts.push(t);
      }
    }
    const unique=cuts.sort((first,second)=>first-second).filter((value,index,list)=>index===0||value-list[index-1]>1e-12);
    for(let index=0;index+1<unique.length;index++) {
      const [t0,t1]=[unique[index],unique[index+1]];
      result.push({
        a:[piece.a[0]+dx*t0,piece.a[1]+dy*t0],
        b:[piece.a[0]+dx*t1,piece.a[1]+dy*t1],
        group:piece.group
      });
    }
  }
  return result;
}

export function sectionPanels(model,plane) {
  const seen=new Map();
  for(const [index,triangle] of model.triangles.entries()) {
    const intersection=trianglePlane(triangle,plane);
    if(!intersection) continue;
    const [a,b]=intersection.map(point=>projectPoint(point,plane.axis));
    const group=model.triangleGroups[index]??'未分组';
    const key=segmentKey(a,b,group,plane.epsilon);
    if(!seen.has(key)) seen.set(key,{a,b,group});
  }
  return splitAtTouches([...seen.values()],plane.epsilon);
}
