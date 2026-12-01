import { normal } from '../core/vector.js';
const LIGHT=(()=>{
  const x=-.5,y=.9,z=-1,length=Math.hypot(x,y,z);
  return [x/length,y/length,z/length];
})();
const CLIP_EPS=2e-7;
const preparedCache=new WeakMap();
function prepare(model) {
  let cached=preparedCache.get(model);
  if(!cached) {
    const {center,size}=model.box;
    const points=model.triangles.map(triangle=>triangle.map(p=>p.map((value,index)=>(value-center[index])/size)));
    const normals=model.triangles.map(triangle=>normal(...triangle));
    cached={points,normals}; preparedCache.set(model,cached);
  }
  return cached;
}
export function rotatePoint(p,yaw,pitch) {
  const cx=Math.cos(pitch),sx=Math.sin(pitch),cy=Math.cos(yaw),sy=Math.sin(yaw);
  const x=cy*p[0]-sy*p[2], y=p[1], z=sy*p[0]+cy*p[2];
  return [x,cx*y+sx*z,-sx*y+cx*z];
}
export function clipTriangle(points,axis,cutoff,side) {
  const inside=p=>side*(p[axis]-cutoff)<=CLIP_EPS;
  const poly=[];
  for(let index=0;index<points.length;index++) {
    const a=points[index],b=points[(index+1)%points.length],ai=inside(a),bi=inside(b);
    if(ai) poly.push(a);
    if(ai!==bi) {
      const fa=side*(a[axis]-cutoff),fb=side*(b[axis]-cutoff);
      const t=fa/(fa-fb);
      poly.push(a.map((value,key)=>value+(b[key]-value)*t));
    }
  }
  return poly.length>=3?poly:null;
}
function area(poly) {
  let x=0,y=0,z=0;
  for(let index=0;index<poly.length;index++) {
    const a=poly[index],b=poly[(index+1)%poly.length];
    x+=a[1]*b[2]-a[2]*b[1]; y+=a[2]*b[0]-a[0]*b[2]; z+=a[0]*b[1]-a[1]*b[0];
  }
  return Math.hypot(x,y,z)/2;
}
function smoothStep(t) { return t<=0?0:t>=1?1:t*t*(3-2*t); }
function fillColor(rim,intensity) {
  const t=smoothStep(rim/.018);
  const blue=[.39*intensity,.63*intensity,.88*intensity],orange=[.96,.67,.35];
  const rgb=orange.map((value,index)=>Math.round((value+(blue[index]-value)*t)*255));
  return `rgb(${rgb.join(',')})`;
}
export function collectSurfaces(model,plane,yaw,pitch) {
  const {points,normals}=prepare(model);
  const cutoff=(plane.value-model.box.center[plane.axis])/model.box.size;
  const side=plane.invert?-1:1;
  const ya=yaw*Math.PI/180,pa=pitch*Math.PI/180;
  const surfaces=[];
  for(let index=0;index<points.length;index++) {
    const clipped=clipTriangle(points[index],plane.axis,cutoff,side);
    if(!clipped||area(clipped)<1e-12) continue;
    const viewed=clipped.map(p=>rotatePoint(p,ya,pa));
    const depth=viewed.reduce((sum,p)=>sum+p[2],0)/viewed.length;
    const n=rotatePoint(normals[index],ya,pa);
    const intensity=.32+.68*Math.abs(n[0]*LIGHT[0]+n[1]*LIGHT[1]+n[2]*LIGHT[2]);
    const rim=clipped.reduce((sum,p)=>sum+Math.abs(p[plane.axis]-cutoff),0)/clipped.length;
    surfaces.push({points:viewed,depth,fill:fillColor(rim,intensity)});
  }
  return surfaces;
}
function roundRect(ctx,x,y,width,height,radius) {
  ctx.beginPath();
  ctx.moveTo(x+radius,y);
  ctx.arcTo(x+width,y,x+width,y+height,radius);
  ctx.arcTo(x+width,y+height,x,y+height,radius);
  ctx.arcTo(x,y+height,x,y,radius);
  ctx.arcTo(x,y,x+width,y,radius);
  ctx.closePath();
}
function drawBadge(ctx) {
  const text='软件降级渲染中';
  ctx.font='600 13px system-ui, sans-serif';
  const width=ctx.measureText(text).width+20;
  roundRect(ctx,10,10,width,26,6);
  ctx.fillStyle='rgba(17,24,32,.82)'; ctx.fill();
  ctx.strokeStyle='rgba(139,188,255,.7)'; ctx.stroke();
  ctx.fillStyle='#cfe1ff'; ctx.textBaseline='middle'; ctx.fillText(text,20,23);
  ctx.textBaseline='alphabetic';
}
export function fallbackView(canvas) {
  const ctx=canvas.getContext('2d');
  if(!ctx) throw new Error('浏览器未提供二维画布，无法启用软件降级渲染。');
  return (model,plane,yaw,pitch)=>{
    ctx.fillStyle='#0e141d'; ctx.fillRect(0,0,canvas.width,canvas.height);
    const surfaces=collectSurfaces(model,plane,yaw,pitch);
    if(!surfaces.length) {
      ctx.fillStyle='#aabacd'; ctx.font='16px system-ui';
      ctx.fillText('当前切面没有保留表面',18,30);
    } else {
      const aspect=canvas.width/canvas.height;
      surfaces.sort((a,b)=>b.depth-a.depth);
      for(const surface of surfaces) {
        ctx.beginPath();
        surface.points.forEach((p,index)=>{
          const x=(p[0]*1.55/aspect*.5+.5)*canvas.width;
          const y=(1-(p[1]*1.55*.5+.5))*canvas.height;
          if(index) ctx.lineTo(x,y); else ctx.moveTo(x,y);
        });
        ctx.closePath();
        ctx.fillStyle=surface.fill; ctx.fill();
        ctx.strokeStyle='rgba(0,0,0,.28)'; ctx.lineWidth=.5; ctx.stroke();
      }
    }
    drawBadge(ctx);
  };
}
