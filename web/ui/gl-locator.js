import { viewMatrix, projectToCanvas } from '../core/camera.js';
import { STATE_INFO } from '../core/face-state.js';
import { PALETTE } from './section-view.js';
import { lateralOffsets, offsetSegment } from './locator-shift.js';

// Transparent 2D layer over the WebGL canvas. Re-projects the same world points
// the shader draws, so locator lines sit exactly on the rendered edges.
export function locatorLayer(canvas) {
  const ctx=canvas.getContext('2d');
  return {
    resize(width,height) {
      if(width&&height&&(canvas.width!==width||canvas.height!==height)) { canvas.width=width; canvas.height=height; }
    },
    draw(model,glCanvas,yaw,pitch,{selection=null,items=[]}={}) {
      ctx.clearRect(0,0,canvas.width,canvas.height);
      if(!selection||!items.length) return;
      const view=viewMatrix(yaw,pitch);
      const project=point=>projectToCanvas(view,model,glCanvas,point);
      const shifts=lateralOffsets(items,3);
      ctx.save(); ctx.lineJoin='round'; ctx.lineCap='round';
      for(const [index,item] of items.entries()) {
        const info=STATE_INFO[item.state]??STATE_INFO.occluded;
        ctx.strokeStyle=selection.kind==='segment'?PALETTE[index%PALETTE.length]:info.color;
        ctx.setLineDash(info.dashed?[6,5]:[]);
        ctx.lineWidth=item.emphasis?3.6:2.2;
        if(item.world) {
          const [a,b]=offsetSegment(item.world.map(project),shifts[index]);
          ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.stroke();
        }
        if(item.retained&&item.retained.length>1) {
          ctx.globalAlpha=item.emphasis?0.45:0.2;
          ctx.beginPath();
          item.retained.map(project).forEach(([x,y],order)=>order?ctx.lineTo(x,y):ctx.moveTo(x,y));
          ctx.closePath(); ctx.stroke(); ctx.globalAlpha=1;
        }
      }
      ctx.restore();
    }
  };
}
