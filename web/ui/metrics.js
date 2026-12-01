import { lengthOf } from '../core/measure.js';
export function metrics(target,model,groups) {
  const sources=groups.reduce((count,group)=>count+group.sources.length,0);
  target.replaceChildren(...[
    ['三角面',model.faces],
    ['去重线段',groups.length],
    ['交线长（模型单位）',lengthOf(groups).toFixed(3)],
    ['来源面（含同段重合）',sources]
  ].flatMap(([label,value])=>{
    const key=document.createElement('dt'), item=document.createElement('dd');
    key.textContent=label; item.textContent=value; return [key,item];
  }));
}
