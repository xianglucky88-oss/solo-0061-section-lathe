// 闭合折线轮廓校验：点列按（轴向位置，半径）给出，末点自动连回首点。
// 自交轮廓指出相交段，无面积轮廓说明原因，两者都不能确认。

export function signedArea(points) {
  let area=0;
  for(let index=0;index<points.length;index++) {
    const [a1,r1]=points[index], [a2,r2]=points[(index+1)%points.length];
    area+=a1*r2-a2*r1;
  }
  return area/2;
}

function scaleOf(points) {
  let scale=1;
  for(const point of points) for(const value of point) scale=Math.max(scale,Math.abs(value));
  return scale;
}

const same=(a,b)=>a[0]===b[0]&&a[1]===b[1];
const format=value=>String(Math.round(value*1e6)/1e6);

// 找出所有相交（含相接、共线重叠）的段对。段 k 连接点 k 与点 k+1，末段连回点 1。
function crossings(points) {
  const count=points.length, epsilon=1e-9*scaleOf(points), hits=[];
  const point=index=>points[index%count];
  const orient=(a,b,p)=>(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]);
  for(let i=0;i<count;i++) for(let j=i+1;j<count;j++) {
    const adjacent=j===i+1||(i===0&&j===count-1);
    const a=point(i), b=point(i+1), c=point(j), d=point(j+1);
    const ab=[b[0]-a[0],b[1]-a[1]], cd=[d[0]-c[0],d[1]-c[1]];
    const lengthAB=Math.hypot(...ab), lengthCD=Math.hypot(...cd);
    const o1=orient(a,b,c), o2=orient(a,b,d), o3=orient(c,d,a), o4=orient(c,d,b);
    const on1=Math.abs(o1)<=epsilon*lengthAB, on2=Math.abs(o2)<=epsilon*lengthAB;
    const on3=Math.abs(o3)<=epsilon*lengthCD, on4=Math.abs(o4)<=epsilon*lengthCD;
    const within=(p,from,delta,length)=>{
      const t=(p[0]-from[0])*delta[0]+(p[1]-from[1])*delta[1];
      return t>=-epsilon*length&&t<=length*length+epsilon*length;
    };
    if(on1&&on2&&on3&&on4) {
      // 四端共线：比较两段在 ab 上的参数区间
      const tc=((c[0]-a[0])*ab[0]+(c[1]-a[1])*ab[1])/(lengthAB*lengthAB);
      const td=((d[0]-a[0])*ab[0]+(d[1]-a[1])*ab[1])/(lengthAB*lengthAB);
      const low=Math.max(0,Math.min(tc,td)), high=Math.min(1,Math.max(tc,td));
      const slack=epsilon/lengthAB;
      if(high<low-slack) continue;
      const overlap=high-low;
      if(adjacent&&overlap<=slack) continue; // 相邻段正常共用端点
      const mid=(low+high)/2;
      hits.push({i,j,kind:overlap>slack?'共线重叠':'端点相接',point:[a[0]+ab[0]*mid,a[1]+ab[1]*mid]});
      continue;
    }
    if(!on1&&!on2&&!on3&&!on4&&o1*o2<0&&o3*o4<0) {
      if(adjacent) continue;
      const t=((c[0]-a[0])*cd[1]-(c[1]-a[1])*cd[0])/(ab[0]*cd[1]-ab[1]*cd[0]);
      hits.push({i,j,kind:'相交',point:[a[0]+ab[0]*t,a[1]+ab[1]*t]});
      continue;
    }
    if(adjacent) continue;
    if(on1&&within(c,a,ab,lengthAB)) { hits.push({i,j,kind:'相接',point:[...c]}); continue; }
    if(on2&&within(d,a,ab,lengthAB)) { hits.push({i,j,kind:'相接',point:[...d]}); continue; }
    if(on3&&within(a,c,cd,lengthCD)) { hits.push({i,j,kind:'相接',point:[...a]}); continue; }
    if(on4&&within(b,c,cd,lengthCD)) { hits.push({i,j,kind:'相接',point:[...b]}); continue; }
  }
  return hits;
}

function collinear(points,epsilon) {
  const a=points[0];
  let b=points[1], farthest=0;
  for(const p of points) {
    const distance=Math.hypot(p[0]-a[0],p[1]-a[1]);
    if(distance>farthest) { farthest=distance; b=p; }
  }
  if(!farthest) return true;
  return points.every(p=>Math.abs((b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]))<=epsilon*farthest);
}

export function checkProfile(raw) {
  if(raw.length<3) throw new Error('轮廓至少需要 3 个点。');
  const points=[];
  for(const [index,[axis,radius]] of raw.entries()) {
    if(!Number.isFinite(axis)||!Number.isFinite(radius)) throw new Error(`第 ${index+1} 个点的数值无效。`);
    if(radius<0) throw new Error(`第 ${index+1} 个点的半径为负：半径必须非负。`);
    points.push([axis,radius]);
  }
  while(points.length>1&&same(points[points.length-1],points[0])) points.pop(); // 允许重复首点来闭合
  if(points.length<3) throw new Error('轮廓闭合后不足 3 个不同的点。');
  const count=points.length;
  for(let index=0;index<count;index++)
    if(same(points[index],points[(index+1)%count]))
      throw new Error(`第 ${index+1} 段长度为零：点 ${index+1} 与点 ${(index+1)%count+1} 重复。`);
  const scale=scaleOf(points);
  if(collinear(points,1e-9*scale))
    throw new Error('轮廓围成的面积为零，不能确认：所有点几乎共线，无法围成区域。');
  const hits=crossings(points);
  if(hits.length) {
    const shown=hits.slice(0,3).map(({i,j,kind,point})=>
      `段 ${i+1} 与段 ${j+1} ${kind}于（轴向 ${format(point[0])}，半径 ${format(point[1])}）`).join('；');
    const more=hits.length>3?`；另有 ${hits.length-3} 处`:'';
    throw new Error(`轮廓自交，不能确认：${shown}${more}。`);
  }
  const area=signedArea(points);
  if(Math.abs(area)<=1e-12*scale*scale)
    throw new Error('轮廓围成的面积为零，不能确认：边界往返重合或正负区域相抵，净面积为零。');
  return {points,area};
}
