import { applyPoint, identityTransform, lineAxes, residual, rigidFit, rotateAroundLine } from './rigid.js';
// 用编号对应的工件点/设备点对校准工件在设备坐标中的刚性位置。
// 规则：
//  - 至少 5 对编号对应点；允许最多 1 对设备侧记错（离群点）。
//  - 对点偏差 <= pairTolerance 视为对上；按全部点和每一种留一组合分别配准。
//  - 取“能对上的点数”最多的姿态；同样最多时合并判定基准是否唯一。
//  - 若任意两个候选姿态让同一工件顶点（取包围盒角点）在设备中相差超过
//    vertexLimit，则基准不确定。两种失败都保留上一次确认的位置。
function subsets(n) {
  const all=Array.from({length:n},(_,i)=>i);
  const list=[all];
  for(let skip=0;skip<n;skip++) list.push(all.filter(i=>i!==skip));
  return list;
}
// 姿态在数值上是否同一，避免重复候选干扰不确定判定。
function samePose(a,b,eps) {
  for(let i=0;i<3;i++) {
    if(Math.abs(a.t[i]-b.t[i])>eps) return false;
    for(let j=0;j<3;j++) if(Math.abs(a.R[i][j]-b.R[i][j])>eps) return false;
  }
  return true;
}
export function calibrate({pairs,pairTolerance,vertexLimit,referenceCorners,previous}) {
  if(!Number.isFinite(pairTolerance)||pairTolerance<0) return {status:'invalid-input',message:'请给出非负的量测点允许偏差。',previous};
  if(!Number.isFinite(vertexLimit)||vertexLimit<0) return {status:'invalid-input',message:'请给出非负的顶点位置变动上限。',previous};
  if(pairs.length<5) return {status:'invalid-input',message:'至少需要五对编号对应的量测点。',previous};
  if(pairs.some(({part,device})=>part.some(v=>!Number.isFinite(v))||device.some(v=>!Number.isFinite(v))))
    return {status:'invalid-input',message:'量测点坐标无效，请检查输入。',previous};
  const candidates=[];
  for(const indices of subsets(pairs.length)) {
    const used=indices.map(i=>pairs[i]);
    let pose;
    try { pose=rigidFit(used); } catch { continue; }
    const matched=[];
    for(let i=0;i<pairs.length;i++) if(residual(pose,pairs[i])<=pairTolerance) matched.push(i);
    candidates.push({pose,matched,used:indices});
  }
  if(!candidates.length) return {status:'cannot-align',message:'量测点无法对齐：点分布不足，无法确定工件姿态。',previous};
  const maxMatched=Math.max(...candidates.map(c=>c.matched.length));
  const accepted=candidates.filter(c=>c.matched.length===maxMatched);
  // 允许一对记错：对上的点数至少应为 n-1，否则没有任何位置在量测偏差内对上足够多的点。
  if(maxMatched<pairs.length-1)
    return {status:'cannot-align',message:'量测点无法对齐：没有位置能在允许偏差内对上全部或仅差一对量测点。',previous};
  // 共线内点集绕自身直线的旋转不改变对上的点，却会让工件远端偏转：
  // 把这些同样合格的替代姿态也纳入基准唯一性比较。
  const probes=[];
  for(const candidate of accepted) {
    const inlierPairs=candidate.matched.map(i=>pairs[i]);
    const axes=lineAxes(inlierPairs);
    if(!axes) continue;
    for(const angle of[Math.PI/2,Math.PI]) {
      const alt=rotateAroundLine(candidate.pose,axes.axisDevice,angle);
      if(candidate.matched.every(i=>residual(alt,pairs[i])<=pairTolerance))
        probes.push({pose:alt,matched:candidate.matched.slice(),used:candidate.used});
    }
  }
  const distinct=[];
  const scale=Math.max(1,...pairs.flatMap(({part,device})=>[...part,...device]).map(Math.abs));
  const eps=Math.max(pairTolerance*1e-6,scale*1e-10);
  for(const c of[...accepted,...probes]) if(!distinct.some(d=>samePose(d.pose,c.pose,eps))) distinct.push(c);
  if(distinct.length>1) {
    let spread=0;
    for(let i=0;i<distinct.length;i++) for(let j=i+1;j<distinct.length;j++) {
      for(const corner of referenceCorners) {
        spread=Math.max(spread,Math.hypot(...applyPoint(distinct[i].pose,corner).map((v,k)=>v-applyPoint(distinct[j].pose,corner)[k])));
      }
    }
    if(spread>vertexLimit)
      return {status:'uncertain',message:`基准不确定：多个位置都能对上 ${maxMatched} 对点，远端顶点最大相差 ${spread.toFixed(3)}，超过允许变动 ${vertexLimit}。`,previous,spread};
  }
  // 基准唯一（差异在允许变动内）：选残差最小的姿态作为采用位置。
  accepted.sort((a,b)=>maxResidual(a,pairs)-maxResidual(b,pairs));
  const chosen=accepted[0];
  const matchedSet=new Set(chosen.matched);
  const unmatched=pairs.map((_,i)=>i).filter(i=>!matchedSet.has(i));
  const transform=chosen.pose;
  return {
    status:'confirmed',
    transform,
    matchedCount:chosen.matched.length,
    unmatched,
    residuals:pairs.map(pair=>residual(transform,pair)),
    message:unmatched.length
      ? `已确认位置：第 ${unmatched.map(i=>i+1).join('、')} 对量测点未对上（按设备侧记错处理）。`
      : '已确认位置：全部量测点均对上。'
  };
}
function maxResidual(candidate,pairs) {
  return Math.max(...candidate.matched.map(i=>residual(candidate.pose,pairs[i])));
}
export { identityTransform };
