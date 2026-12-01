// 从有向边集合中追踪边界环；每条边存为 startKey -> {startKey,endKey,point}，project 把三维点映射到切面二维坐标。
export function loopsFromEdges(edgeMap,project) {
  const remaining=new Map(edgeMap);
  const loops=[];
  while(remaining.size) {
    const [startKey,first]=remaining.entries().next().value;
    const loop=[first.point];
    let endKey=first.endKey;
    remaining.delete(startKey);
    while(endKey!==startKey) {
      const edge=remaining.get(endKey);
      if(!edge) break;
      loop.push(edge.point);
      endKey=edge.endKey;
      remaining.delete(edge.startKey);
    }
    if(loop.length>=3) loops.push(loop.map(project));
  }
  return loops;
}
export function signedArea2(loop) {
  let area=0;
  for(let index=0;index<loop.length;index++) {
    const [ax,ay]=loop[index],[bx,by]=loop[(index+1)%loop.length];
    area+=ax*by-ay*bx;
  }
  return area/2;
}
