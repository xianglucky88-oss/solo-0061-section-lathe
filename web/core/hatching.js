import { loopBounds, pointInPolygon } from './geometry.js';
// 方向以角度（度）表示，沿 X 轴为 0，逆时针为正。
const equivalent=(a,b)=>Math.abs(normalize(a-b))<1e-6;
function normalize(angle) {
  let value=angle%180;
  if(value<0) value+=180;
  return value;
}
// 构建接合约束：沿一段非零长度界面贴合的两件必须方向不同。
export function hatchGraph(arrangement) {
  const adjacency=arrangement.parts.map(()=>new Set());
  for(const item of arrangement.interfaces) {
    const [i,j]=item.partIndices;
    adjacency[i].add(j); adjacency[j].add(i);
  }
  return adjacency;
}
// options：有限组备选方向；locks：{零件名: 锁定角度}。
export function solveHatching(arrangement,options,locks={}) {
  const adjacency=hatchGraph(arrangement);
  const names=arrangement.parts.map(part=>part.name);
  const chosen=new Array(names.length).fill(null);
  const conflicts=[], notes=[];
  if(!options.length) throw new Error('至少需要一个排线方向。');
  for(const [name,angle] of Object.entries(locks)) {
    const index=names.indexOf(name);
    if(index<0) { notes.push(`锁定项「${name}」不在当前剖面的零件中，已忽略。`); continue; }
    if(!options.some(option=>equivalent(option,angle))) {
      conflicts.push({type:'lock-unavailable',part:name,angle,options:[...options]});
      continue;
    }
    chosen[index]=options.find(option=>equivalent(option,angle));
  }
  // 同一零件只出现一个节点；相邻且都被锁定的零件若同向即为硬冲突。
  for(let i=0;i<names.length;i++) {
    if(chosen[i]===null) continue;
    for(const j of adjacency[i]) {
      if(chosen[j]!==null&&equivalent(chosen[i],chosen[j])) {
        conflicts.push({type:'lock-clash',a:names[i],b:names[j],angle:chosen[i]});
      }
    }
  }
  const order=[...names.keys()].sort((a,b)=>(chosen[a]===null?1:0)-(chosen[b]===null?1:0)||adjacency[b].size-adjacency[a].size);
  const remaining=order.filter(index=>chosen[index]===null);
  function backtrack(position) {
    if(position===remaining.length) return true;
    const index=remaining[position];
    const used=new Set([...adjacency[index]].filter(j=>chosen[j]!==null).map(j=>normalize(chosen[j])));
    for(const option of options) {
      if(used.has(normalize(option))) continue;
      chosen[index]=option;
      if(backtrack(position+1)) return true;
      chosen[index]=null;
    }
    return false;
  }
  const ok=backtrack(0)&&!conflicts.length;
  const result={ok,options:[...options],locks:{...locks},directions:{},conflicts,notes,adjacency:adjacency.map(set=>[...set])};
  names.forEach((name,index)=>{ result.directions[name]=chosen[index]; });
  if(!ok) result.reason=explain(names,adjacency,chosen,options,conflicts);
  return result;
}
// 给出可复核的接合关系/锁定项说明，而不是只报“配不出”。
function explain(names,adjacency,chosen,options,conflicts) {
  const lines=[];
  for(const conflict of conflicts) {
    if(conflict.type==='lock-unavailable') lines.push(`零件「${conflict.part}」锁定为 ${fmt(conflict.angle)}°，但备选方向中没有该方向。`);
    if(conflict.type==='lock-clash') lines.push(`零件「${conflict.a}」与「${conflict.b}」有接合界面且都锁定为 ${fmt(conflict.angle)}°，必然同方向。`);
  }
  const degree=names.map((_,i)=>adjacency[i].size);
  const clique=findClique(names,adjacency);
  if(clique.length>options.length) {
    lines.push(`零件 ${clique.map(i=>`「${names[i]}」`).join('、')} 两两存在接合界面，需要 ${clique.length} 个不同方向，备选只有 ${options.length} 个。`);
  }
  const busiest=names.filter((_,i)=>degree[i]>=options.length&&chosen[i]===null);
  if(busiest.length&&!lines.length) {
    lines.push(`零件 ${busiest.map(n=>`「${n}」`).join('、')} 与不少于 ${options.length} 个零件相接，当前 ${options.length} 个备选方向无法同时区分。`);
  }
  lines.push('接合关系：'+names.map((name,i)=>`「${name}」→ ${[...adjacency[i]].map(j=>`「${names[j]}」`).join('、')||'无'}`).join('；'));
  return lines;
}
function findClique(names,adjacency) {
  let best=[];
  const order=[...names.keys()].sort((a,b)=>adjacency[b].size-adjacency[a].size).slice(0,12);
  const go=(current,candidates)=>{
    if(!candidates.length) { if(current.length>best.length) best=[...current]; return; }
    for(const node of candidates) {
      const nextCandidates=candidates.filter(other=>other>node&&adjacency[node].has(other));
      go([...current,node],nextCandidates);
    }
  };
  go([],order);
  return best;
}
function fmt(angle) { return Number(angle).toFixed(1).replace(/\.0$/,''); }

// 按给定方向在一个零件的所有截面环内裁剪排线，返回二维线段（偶数规则，含孔与多块）。
export function hatchPart(loops,directionDegrees,spacing,eps) {
  if(!loops.length||directionDegrees===null||directionDegrees===undefined) return [];
  const theta=directionDegrees*Math.PI/180;
  const dir=[Math.cos(theta),Math.sin(theta)];
  const normal=[-dir[1],dir[0]];
  let min=Infinity, max=-Infinity;
  const all=[];
  for(const loop of loops) {
    const box=loopBounds(loop);
    min=Math.min(min,box.min[0]*normal[0]+box.min[1]*normal[1],box.max[0]*normal[0]+box.max[1]*normal[1]);
    max=Math.max(max,box.min[0]*normal[0]+box.min[1]*normal[1],box.max[0]*normal[0]+box.max[1]*normal[1]);
    all.push(...loop);
  }
  const lines=[];
  const extent=Math.max(1,max-min);
  for(let offset=min+spacing/2;offset<max;offset+=spacing) {
    const crossings=[];
    for(const loop of loops) {
      for(let index=0;index<loop.length;index++) {
        const a=loop[index], b=loop[(index+1)%loop.length];
        const fa=a[0]*normal[0]+a[1]*normal[1]-offset;
        const fb=b[0]*normal[0]+b[1]*normal[1]-offset;
        if((fa>eps&&fb<-eps)||(fa<-eps&&fb>eps)) {
          const t=fa/(fa-fb);
          crossings.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]);
        } else if(Math.abs(fa)<=eps) {
          crossings.push([...a]);
        }
      }
    }
    const along=point=>point[0]*dir[0]+point[1]*dir[1];
    crossings.sort((p,q)=>along(p)-along(q));
    const unique=[];
    for(const point of crossings) {
      if(!unique.length||Math.abs(along(point)-along(unique[unique.length-1]))>4*eps) unique.push(point);
    }
    for(let index=0;index+1<unique.length;index+=2) {
      const mid=[(unique[index][0]+unique[index+1][0])/2,(unique[index][1]+unique[index+1][1])/2];
      let inside=false;
      for(const loop of loops) if(pointInPolygon(mid,loop,eps)) inside=!inside;
      if(inside) lines.push([unique[index],unique[index+1]]);
    }
  }
  return lines;
}
export { spacingFor };
function spacingFor(boxSize) { return Math.max(boxSize/90,1e-9); }
