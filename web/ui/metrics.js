import { lengthOf } from '../core/measure.js';

function rows(target, entries) {
  target.replaceChildren(...entries.flatMap(([label,value])=>{
    const key=document.createElement('dt'), item=document.createElement('dd');
    key.textContent=label; item.textContent=value; return [key,item];
  }));
}

export function comparisonMetrics(target,{ base, revised, tolerance, axisName, planeValue, baseSegments, newSegments, diff }) {
  const entries=[
    ['切面',`${axisName} = ${planeValue.toFixed(4)}`],
    ['允许偏差',`±${Number.isFinite(tolerance)?tolerance:0} 模型单位`],
    ['基准件三角面',base.faces],
    ['基准交线 / 长度',`${baseSegments.length} 段 / ${lengthOf(baseSegments).toFixed(3)}`],
  ];
  if(revised) {
    entries.push(
      ['新版三角面',revised.faces],
      ['新版交线 / 长度',`${newSegments.length} 段 / ${lengthOf(newSegments).toFixed(3)}`],
      ['旧版多出（超差）',`${diff.oldOnly.length} 段 / ${lengthOf(diff.oldOnly).toFixed(3)} 模型单位`],
      ['新版多出（超差）',`${diff.newOnly.length} 段 / ${lengthOf(diff.newOnly).toFixed(3)} 模型单位`],
    );
  } else {
    entries.push(['新版','未载入']);
  }
  rows(target,entries);
}
