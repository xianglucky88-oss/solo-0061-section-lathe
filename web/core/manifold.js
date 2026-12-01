// 检查三角网格是否为可做体积计算的单一闭合格式：无退化面、每条边恰好出现两次、绕向一致且只有一个连通实体。
// mergeEpsilon 用于合并同一空间顶点，需比切面判定容差粗，避免小尺寸模型被量化到同一桶。
function pointKey(point,epsilon) { return point.map(value=>Math.round(value/epsilon)).join(','); }
function degenerate(triangle,epsilon) {
  const [a,b,c]=triangle;
  const ab=b.map((value,index)=>value-a[index]), ac=c.map((value,index)=>value-a[index]);
  const area=Math.hypot(ab[1]*ac[2]-ab[2]*ac[1],ab[2]*ac[0]-ab[0]*ac[2],ab[0]*ac[1]-ab[1]*ac[0])/2;
  return area<=epsilon*epsilon;
}
export function inspectMesh(model,planeEpsilon) {
  const epsilon=Math.max(planeEpsilon,model.box.size*1e-6);
  if(model.triangles.some(triangle=>triangle.some(point=>point.some(value=>!Number.isFinite(value))))) return {ok:false,reason:'网格含无效坐标。'};
  if(model.triangles.some(triangle=>degenerate(triangle,epsilon))) return {ok:false,reason:'网格含退化三角面。'};
  const edges=new Map(), roots=[];
  const find=index=>{ let root=index; while(roots[root]!==root) root=roots[root]; while(roots[index]!==root) { const next=roots[index]; roots[index]=root; index=next; } return root; };
  const merge=(a,b)=>{ const ra=find(a),rb=find(b); if(ra!==rb) roots[rb]=ra; };
  const owner=new Map();
  for(const triangle of model.triangles) {
    const keys=triangle.map(point=>pointKey(point,epsilon));
    if(new Set(keys).size<3) return {ok:false,reason:'网格含重合顶点或退化三角面。'};
    for(const point of triangle) if(!owner.has(pointKey(point,epsilon))) { const index=owner.size; owner.set(pointKey(point,epsilon),index); roots.push(index); }
    for(let edge=0;edge<3;edge++) {
      const a=keys[edge],b=keys[(edge+1)%3], pair=a<b?`${a}/${b}`:`${b}/${a}`;
      const record=edges.get(pair)||{count:0,orientations:new Set()};
      record.count++; record.orientations.add(`${a}>${b}`); edges.set(pair,record);
    }
    merge(owner.get(keys[0]),owner.get(keys[1])); merge(owner.get(keys[1]),owner.get(keys[2]));
  }
  for(const {count,orientations} of edges.values()) {
    if(count!==2) return {ok:false,reason:'网格有缺面或非流形边，不是闭合实体。'};
    if(orientations.size!==2) return {ok:false,reason:'相邻三角面绕向相反，网格法线不一致。'};
  }
  const groups=new Set([...roots.keys()].map(find));
  if(groups.size!==1) return {ok:false,reason:'网格包含多个独立连通实体。'};
  return {ok:true};
}
