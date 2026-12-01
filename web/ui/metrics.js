import { lengthOf } from '../core/measure.js';
export function metrics(target,model,segments) {
  target.replaceChildren(...[['顶点',model.vertices],['三角面',model.faces],['去重线段',segments.length],['交线长（模型单位）',lengthOf(segments).toFixed(3)]].flatMap(([label,value])=>{
    const key=document.createElement('dt'), item=document.createElement('dd');
    key.textContent=label; item.textContent=value; return [key,item];
  }));
}
