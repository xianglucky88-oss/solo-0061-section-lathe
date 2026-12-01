import { PALETTE } from '../core/palette.js';
import { drawGrid } from './grid.js';
export function materialView(canvas) {
  let frame=null;
  function prepare(result) {
    const { bounds }=result;
    const spanX=bounds.max[0]-bounds.min[0], spanY=bounds.max[1]-bounds.min[1];
    const scale=Math.min((canvas.width-40)/spanX,(canvas.height-40)/spanY);
    const ox=canvas.width/2-(bounds.min[0]+spanX/2)*scale;
    const oy=canvas.height/2+(bounds.min[1]+spanY/2)*scale;
    frame={ scale, ox, oy, place:q=>[ox+q[0]*scale,oy-q[1]*scale], unplace:p=>[(p[0]-ox)/scale,(oy-p[1])/scale] };
  }
  function draw(result, probes) {
    const ctx=canvas.getContext('2d');
    drawGrid(ctx);
    prepare(result);
    for(const region of result.regions) {
      ctx.beginPath();
      region.polygon.forEach((p,i)=>{ const [x,y]=frame.place(p); i?ctx.lineTo(x,y):ctx.moveTo(x,y); });
      ctx.closePath();
      ctx.fillStyle=PALETTE.fill[region.status];
      ctx.globalAlpha=region.status==='none'?0.55:0.85;
      ctx.fill(); ctx.globalAlpha=1;
      ctx.strokeStyle=PALETTE.stroke[region.status]; ctx.lineWidth=1; ctx.stroke();
    }
    probes.forEach((probe,i)=>{
      const [x,y]=frame.place(probe.q);
      ctx.strokeStyle='#ffd166'; ctx.fillStyle='#ffd166'; ctx.lineWidth=2;
      ctx.beginPath(); ctx.arc(x,y,5,0,Math.PI*2); ctx.stroke();
      ctx.font='bold 12px system-ui'; ctx.fillText(`P${i+1}`,x+8,y-7);
    });
  }
  function drawEmpty(reason) {
    const ctx=canvas.getContext('2d');
    drawGrid(ctx);
    ctx.fillStyle='#e0a23a'; ctx.font='15px system-ui';
    (reason||'料厚图不可用。').match(/.{1,26}/g).forEach((line,i)=>ctx.fillText(line,20,34+i*22));
  }
  function pick(event) {
    if(!frame) return null;
    const rect=canvas.getBoundingClientRect();
    const px=(event.clientX-rect.left)*canvas.width/rect.width;
    const py=(event.clientY-rect.top)*canvas.height/rect.height;
    return frame.unplace([px,py]);
  }
  return { draw, drawEmpty, pick };
}
