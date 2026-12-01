import { lengthOf } from '../core/measure.js';
const SIDE={true:'反侧',false:'正侧'};
export function metrics(target,model,segments,analysis,invert) {
  const rows=[['三角面',model.faces],['去重线段',segments.length],['交线长（模型单位）',lengthOf(segments).toFixed(3)]];
  if(analysis&&analysis.eligible) {
    rows.push(['实体体积（模型单位³）',analysis.total.toFixed(3)]);
    rows.push(['闭壳',analysis.shells.length]);
    rows.push(['保留侧',SIDE[!!invert]]);
  }
  target.replaceChildren(...rows.flatMap(([label,value])=>{
    const key=document.createElement('dt'), item=document.createElement('dd');
    key.textContent=label; item.textContent=value; return [key,item];
  }));
}
