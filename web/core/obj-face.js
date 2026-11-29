export function readFace(fields,vertices,line) {
  if(fields.length!==3) throw new Error(`第 ${line} 行需要三角面，请先三角化。`);
  const indices=fields.map(field=>{
    const token=field.split('/')[0];
    if(!/^-?[1-9]\d*$/.test(token)) throw new Error(`第 ${line} 行的面索引无效。`);
    const index=Number(token); return index<0?vertices+index:index-1;
  });
  if(indices.some(index=>index<0||index>=vertices)||new Set(indices).size!==3) throw new Error(`第 ${line} 行的面顶点超出范围或重复。`);
  return indices;
}
