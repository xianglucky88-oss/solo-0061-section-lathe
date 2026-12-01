// 二维凸包（Andrew 单调链）与点到凸包的最短有向距离：内部为正、边上为零、外部为负。
function key(point,epsilon) { return point.map(value=>Math.round(value/epsilon)).join(','); }
export function convexHull(points,epsilon) {
  const unique=new Map();
  for(const point of points) if(!unique.has(key(point,epsilon))) unique.set(key(point,epsilon),point);
  const sorted=[...unique.values()].sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
  if(sorted.length<=2) return sorted.slice();
  const cross=(o,a,b)=>(a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0]);
  const lower=[];
  for(const point of sorted) {
    while(lower.length>=2&&cross(lower[lower.length-2],lower[lower.length-1],point)<=0) lower.pop();
    lower.push(point);
  }
  const upper=[];
  for(let index=sorted.length-1;index>=0;index--) {
    const point=sorted[index];
    while(upper.length>=2&&cross(upper[upper.length-2],upper[upper.length-1],point)<=0) upper.pop();
    upper.push(point);
  }
  return lower.slice(0,-1).concat(upper.slice(0,-1));
}
function distanceToSegment(point,a,b) {
  const vx=b[0]-a[0],vy=b[1]-a[1],wx=point[0]-a[0],wy=point[1]-a[1];
  const lengthSquared=vx*vx+vy*vy;
  const t=lengthSquared?Math.max(0,Math.min(1,(wx*vx+wy*vy)/lengthSquared)):0;
  const px=a[0]+vx*t-point[0],py=a[1]+vy*t-point[1];
  return Math.hypot(px,py);
}
// 返回 {distance,kind}，kind 取 inside/edge/outside；凸包按逆时针排列。
export function hullDistance(point,hull,epsilon) {
  if(hull.length===1) return {distance:-distanceToSegment(point,hull[0],hull[0]),kind:'outside'};
  if(hull.length===2) {
    const [a,b]=hull;
    const cross=(b[0]-a[0])*(point[1]-a[1])-(b[1]-a[1])*(point[0]-a[0]);
    if(Math.abs(cross)<=epsilon) {
      const dot=(point[0]-a[0])*(b[0]-a[0])+(point[1]-a[1])*(b[1]-a[1]);
      if(dot>=-epsilon&&dot<=(b[0]-a[0])**2+(b[1]-a[1])**2+epsilon) return {distance:0,kind:'edge'};
    }
    return {distance:-distanceToSegment(point,a,b),kind:'outside'};
  }
  let inside=true, nearest=Infinity;
  for(let index=0;index<hull.length;index++) {
    const a=hull[index],b=hull[(index+1)%hull.length];
    const cross=(b[0]-a[0])*(point[1]-a[1])-(b[1]-a[1])*(point[0]-a[0]);
    nearest=Math.min(nearest,distanceToSegment(point,a,b));
    if(cross<-epsilon) inside=false;
    else if(Math.abs(cross)<=epsilon) {
      const dot=(point[0]-a[0])*(b[0]-a[0])+(point[1]-a[1])*(b[1]-a[1]);
      if(dot>=-epsilon&&dot<=(b[0]-a[0])**2+(b[1]-a[1])**2+epsilon) return {distance:0,kind:'edge'};
    }
  }
  return inside?{distance:nearest,kind:'inside'}:{distance:-nearest,kind:'outside'};
}
