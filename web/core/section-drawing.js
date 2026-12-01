import { hatchPart } from './hatching.js';
import { interiorPoint } from './geometry.js';
// 把排列结果与排线求解结果组装为与渲染器无关的图纸文档。
export function buildDrawing(arrangement,solution,{spacing,eps}) {
  const partLoops=arrangement.parts.map(part=>part.loops);
  const hatches=arrangement.parts.map((part,pi)=>{
    const angle=solution.directions[part.name];
    if(angle===null||angle===undefined) return {id:`part-${pi}`,part:part.name,angle:null,lines:[]};
    return {id:`part-${pi}`,part:part.name,angle,lines:hatchPart(part.loops,angle,spacing,eps)};
  });
  const regions=arrangement.faces.map(face=>({
    loop:face.loop, owners:face.owners.map(pi=>arrangement.parts[pi].name),
    overlap:face.overlap, label:interiorPoint(face.loop,eps),
  }));
  const overlaps=regions.filter(region=>region.overlap);
  const boundaries=arrangement.edges.filter(edge=>edge.kind!=='empty'&&edge.kind!=='seam'&&!edge.open)
    .map(edge=>({a:edge.a,b:edge.b,kind:edge.kind}));
  const interfaces=arrangement.interfaces.map(item=>({
    a:item.a,b:item.b,length:item.length,segments:item.segments,
  }));
  const chains=arrangement.chains;
  return {
    parts:arrangement.parts.map(part=>({name:part.name,loops:part.loops,openChains:part.openChains})),
    regions,overlaps,boundaries,interfaces,chains,hatches,solution,
  };
}
