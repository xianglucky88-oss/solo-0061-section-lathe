export function readVertex(fields,line) {
  const vertex=fields.slice(0,3).map(Number);
  if(vertex.length!==3 || vertex.some(value=>!Number.isFinite(value)||Math.abs(value)>1e9)) throw new Error(`第 ${line} 行的顶点坐标无效。`);
  return vertex;
}
