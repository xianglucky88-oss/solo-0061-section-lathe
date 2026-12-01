export const midpoint=(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2];

export function edgeDirection(a,b) {
  const dx=b[0]-a[0], dy=b[1]-a[1], length=Math.hypot(dx,dy)||1;
  return [dx/length,dy/length];
}

export const normalOf=([x,y])=>[-y,x];

/** Fit world-space points into a pixel viewport. Sections are drawn with
 *  world +y upwards, so a counter-clockwise torque appears counter-clockwise
 *  on screen. */
export function fitTransform(points,width,height,padding=56) {
  const vertical=typeof padding==='number'?{top:padding,bottom:padding}:{top:0,bottom:0};
  const horizontal=typeof padding==='number'?{left:padding,right:padding}:padding;
  let min=[Infinity,Infinity], max=[-Infinity,-Infinity];
  for(const [x,y] of points) {
    min=[Math.min(min[0],x),Math.min(min[1],y)];
    max=[Math.max(max[0],x),Math.max(max[1],y)];
  }
  if(!points.length) { min=[0,0]; max=[1,1]; }
  const spanX=Math.max(max[0]-min[0],1e-9), spanY=Math.max(max[1]-min[1],1e-9);
  const usableWidth=Math.max(width-horizontal.left-horizontal.right,1);
  const usableHeight=Math.max(height-vertical.top-vertical.bottom,1);
  const scale=Math.min(usableWidth/spanX,usableHeight/spanY);
  const center=[(min[0]+max[0])/2,(min[1]+max[1])/2];
  const originX=horizontal.left+usableWidth/2, originY=vertical.top+usableHeight/2;
  const project=point=>[originX+(point[0]-center[0])*scale,originY-(point[1]-center[1])*scale];
  return {scale,project,center,min,max,spans:[spanX,spanY],width,height};
}

export function distanceToSegment(point,a,b) {
  const dx=b[0]-a[0], dy=b[1]-a[1];
  const lengthSquared=dx*dx+dy*dy;
  const t=lengthSquared?Math.max(0,Math.min(1,((point[0]-a[0])*dx+(point[1]-a[1])*dy)/lengthSquared)):0;
  return Math.hypot(point[0]-(a[0]+dx*t),point[1]-(a[1]+dy*t));
}
