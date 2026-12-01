import { det3 } from './vector.js';
import { inspectMesh } from './manifold.js';
import { clipTriangle } from './clip-half.js';
import { convexHull,hullDistance } from './hull.js';
import { loopsFromEdges,signedArea2 } from './loop-from-edges.js';
const axes=[[1,2],[0,2],[0,1]];
const undetermined=reason=>({status:'unknown',reason});
export function standingCheck(model,plane) {
  const epsilon=plane.epsilon;
  // 与 GL 裁切一致：保留 (p[axis]-value)*side<=0 的一侧，invert 取 -1 保留正侧。
  const side=plane.invert?-1:1;
  const mesh=inspectMesh(model,epsilon);
  if(!mesh.ok) return undetermined(mesh.reason);
  const mergeEpsilon=Math.max(epsilon,model.box.size*1e-6);
  const [horizontal,vertical]=axes[plane.axis];
  const project=point=>[point[horizontal],point[vertical]];
  const key3=point=>point.map(value=>Math.round(value/mergeEpsilon)).join(',');
  // 原点取在切面上：切面盖的行列式恒为零，体积与一次矩只需对裁剪后的原始面求和。
  const origin=[0,0,0]; origin[plane.axis]=plane.value;
  let volume=0, moment=[0,0,0];
  // 平板接触只承认贴在切面上的原始平面（共面三角面）；跨越切面产生的截交面积不是面接触。
  const faceEdgeCount=new Map(), faceEdgePoint=new Map();
  const addEdge=(a,b)=>{
    const pair=[key3(a),key3(b)].sort().join('/');
    faceEdgeCount.set(pair,(faceEdgeCount.get(pair)||0)+1);
    faceEdgePoint.set(pair,[a,b]);
  };
  for(const triangle of model.triangles) {
    const {polygon,inPlane}=clipTriangle(triangle,plane,-side);
    if(polygon.length<3) continue;
    for(let index=1;index<polygon.length-1;index++) {
      const a=polygon[0],b=polygon[index],c=polygon[index+1];
      const va=a.map((v,i)=>v-origin[i]),vb=b.map((v,i)=>v-origin[i]),vc=c.map((v,i)=>v-origin[i]);
      const signed=det3(va,vb,vc);
      volume+=signed;
      moment=moment.map((value,i)=>value+signed*(va[i]+vb[i]+vc[i])/4);
    }
    if(inPlane.length===3) for(const [i,j] of [[0,1],[1,2],[2,0]]) addEdge(polygon[i],polygon[j]);
  }
  volume/=6;
  if(!Number.isFinite(volume)||Math.abs(volume)<=epsilon**3) return undetermined('当前切位没有保留材料。');
  moment=moment.map(value=>value/6/Math.abs(volume)).map((value,index)=>value+origin[index]);
  if(moment.some(value=>!Number.isFinite(value))) return undetermined('保留实体的重心无法计算。');
  const center=moment, retainedVolume=Math.abs(volume);
  // 接触面边界：共面三角面之间共享的边出现两次，只出现一次的边构成接触区域的外轮廓与孔洞。
  const boundaryEdges=new Map();
  for(const [pair,count] of faceEdgeCount) if(count===1) {
    const [a,b]=faceEdgePoint.get(pair);
    boundaryEdges.set(key3(a),{startKey:key3(a),endKey:key3(b),point:b});
  }
  const loops=loopsFromEdges(boundaryEdges,project);
  const areaLimit=mergeEpsilon*mergeEpsilon*100;
  const contactLoops=loops.filter(loop=>Math.abs(signedArea2(loop))>areaLimit);
  const regions=contactLoops.map(loop=>({loop,area:Math.abs(signedArea2(loop)),outer:signedArea2(loop)>0}));
  if(!regions.length) return {status:'unknown',reason:'平板上没有正面积接触，悬边或尖点不能承重。',volume:retainedVolume,center};
  const contactPoints=[];
  for(const loop of contactLoops) for(const point of loop) contactPoints.push(point);
  const hull=convexHull(contactPoints,mergeEpsilon);
  if(hull.length<2) return {status:'unknown',reason:'接触面退化为线段或点，无法形成支撑轮廓。',volume:retainedVolume,center};
  const projection=project(center);
  const verdict=hullDistance(projection,hull,mergeEpsilon);
  return {
    status:'ok',
    volume:retainedVolume,
    center,
    projection,
    regions,
    hull,
    distance:verdict.distance,
    kind:verdict.kind,
  };
}
