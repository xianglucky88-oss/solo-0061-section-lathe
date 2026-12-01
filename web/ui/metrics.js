import { lengthOf } from '../core/measure.js';
const verdictText={inside:'轮廓内（可站稳）',edge:'压在边上（临界）',outside:'轮廓外（会倾倒）'};
export function metrics(target,model,segments,standing=null) {
  const rows=[['三角面',model.faces],['去重线段',segments.length],['交线长（模型单位）',lengthOf(segments).toFixed(3)]];
  if(standing) {
    if(standing.status==='ok') {
      const outer=standing.regions.filter(region=>region.outer).length;
      rows.push(['立放检查',verdictText[standing.kind]]);
      rows.push(['重心投影到支撑轮廓最短距离',`${standing.distance.toFixed(3)}（模型单位）`]);
      rows.push(['平板正面积接触块',`${outer} 块`]);
      rows.push(['保留实体体积',standing.volume.toFixed(3)]);
      rows.push(['重心坐标（模型单位）',standing.center.map(value=>value.toFixed(3)).join(', ')]);
    } else {
      rows.push(['立放检查','无法判定']);
      rows.push(['原因',standing.reason]);
    }
  }
  target.replaceChildren(...rows.flatMap(([label,value])=>{
    const key=document.createElement('dt'), item=document.createElement('dd');
    key.textContent=label; item.textContent=value; return [key,item];
  }));
}
