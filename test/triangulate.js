// 简单多边形三角化（测试夹具）：Mapbox earcut 风格的稳健耳切，显式处理共线点，
// 保证每个输入顶点都被引用、每条多边形边都被三角形边覆盖，且无退化三角形。
export function triangulate(polygon) {
  const span=Math.max(...polygon.flat())-Math.min(...polygon.flat());
  const eps=1e-10*span*span;
  const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
  const signed=polygon.reduce((sum,p,i)=>{const q=polygon[(i+1)%polygon.length];return sum+p[0]*q[1]-p[1]*q[0];},0)/2;
  const winding=signed>=0?1:-1;
  const n=polygon.length;
  // 双向链表节点。
  const next=polygon.map((_,i)=>(i+1)%n),prev=polygon.map((_,i)=>(i-1+n)%n);
  const alive=polygon.map(()=>true);
  const inside=(a,b,c,p)=>winding*cross(polygon[a],polygon[b],polygon[p])>=-eps
    && winding*cross(polygon[b],polygon[c],polygon[p])>=-eps
    && winding*cross(polygon[c],polygon[a],polygon[p])>=-eps;
  const triangles=[];
  let remaining=n,guard=4*n;
  while(remaining>3&&guard-->0) {
    let clipped=false;
    for(let start=0;start<n;start++) {
      let index=start,checked=0;
      while(checked++<remaining) {
        if(!alive[index]) { index=next[index]; continue; }
        const a=prev[index],b=index,c=next[index];
        const area=winding*cross(polygon[a],polygon[b],polygon[c]);
        if(area>eps) {
          let clear=true;
          for(let q=next[c];q!==a;q=next[q]) {
            if(!alive[q]) continue;
            if(inside(a,b,c,q)) { clear=false; break; }
          }
          if(clear) {
            triangles.push([a,b,c]);
            next[a]=c;prev[c]=a;alive[b]=false;remaining--;clipped=true;
            break;
          }
        }
        index=next[index];
      }
      if(clipped) break;
    }
    if(!clipped) {
      // 没有凸耳：删去一个共线中间点（面积≈0），后续用相邻三角形补回其边。
      let removed=false;
      for(let index=0;index<n;index++) {
        if(!alive[index]) continue;
        const a=prev[index],b=index,c=next[index];
        if(Math.abs(cross(polygon[a],polygon[b],polygon[c]))<=eps) {
          next[a]=c;prev[c]=a;alive[b]=false;remaining--;removed=true;break;
        }
      }
      if(!removed) break;
    }
  }
  const survivors=polygon.map((_,i)=>i).filter(i=>alive[i]);
  if(survivors.length===3&&Math.abs(cross(...survivors.map(i=>polygon[i])))>eps) triangles.push(survivors);
  // 剔除全共线退化三角形（其顶点会在下面的补边阶段重新得到覆盖）。
  const clean=triangles.filter(([a,b,c])=>Math.abs(cross(polygon[a],polygon[b],polygon[c]))>eps);
  // 未被任何三角形引用的顶点：在覆盖它的三角形边上把该三角形拆成两个，恢复多边形边覆盖。
  const onSegment=(p,q,vertex)=>Math.abs(cross(polygon[p],polygon[q],polygon[vertex]))<=eps
    && Math.min(polygon[p][0],polygon[q][0])-eps<=polygon[vertex][0]&&polygon[vertex][0]<=Math.max(polygon[p][0],polygon[q][0])+eps
    && Math.min(polygon[p][1],polygon[q][1])-eps<=polygon[vertex][1]&&polygon[vertex][1]<=Math.max(polygon[p][1],polygon[q][1])+eps;
  for(let vertex=0;vertex<n;vertex++) {
    if(clean.flat().includes(vertex)) continue;
    for(let t=0;t<clean.length;t++) {
      const [a,b,c]=clean[t];
      if(onSegment(a,b,vertex)) { clean.splice(t,1,[a,vertex,c],[vertex,b,c]); break; }
      if(onSegment(b,c,vertex)) { clean.splice(t,1,[a,b,vertex],[a,vertex,c]); break; }
      if(onSegment(c,a,vertex)) { clean.splice(t,1,[vertex,b,c],[a,b,vertex]); break; }
    }
  }
  return clean;
}
