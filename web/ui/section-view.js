import { sectionMapping, segmentDistance } from './fit.js';
import { drawGrid } from './grid.js';
import { lateralOffsets, offsetSegment } from './locator-shift.js';
import { STATE_INFO } from '../core/face-state.js';

const LINE='#9ecaff', SELECTED='#3ee8ff';
export const PALETTE=['#ffb85c','#7bf59b','#ff8fb1','#d0a0ff','#ffd166','#7fd8ff','#ff9d7a','#b0f0c0'];

function hitTest(groups,mapping,point,maxPixels) {
  if(!mapping) return null;
  let best=null;
  for(const group of groups) {
    const [a,b]=group.segment.map(mapping.project);
    const distance=segmentDistance(point,a,b);
    if(distance<=maxPixels&&(!best||distance<best.distance)) best={group,distance};
  }
  return best;
}

// Plain section: one line per de-duplicated segment, plus the focused segment.
export function paintSection(canvas,groups,{selectedKey=null}={}) {
  const {width,height}=canvas;
  if(canvas.clientWidth&&canvas.clientHeight&&(width!==canvas.clientWidth||height!==canvas.clientHeight)) {
    canvas.width=canvas.clientWidth; canvas.height=canvas.clientHeight;
  }
  const ctx=canvas.getContext('2d'); drawGrid(ctx);
  if(!groups.length) {
    ctx.fillStyle='#aabacd'; ctx.font='16px system-ui'; ctx.fillText('当前平面没有交线',18,28);
    return {mapping:null,hit:()=>null};
  }
  const mapping=sectionMapping(canvas,groups);
  if(selectedKey) {
    const group=groups.find(candidate=>candidate.key===selectedKey);
    if(group) {
      const [a,b]=group.segment.map(mapping.project);
      ctx.strokeStyle=SELECTED; ctx.lineWidth=7; ctx.lineCap='round';
      ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.stroke();
    }
  }
  ctx.strokeStyle=LINE; ctx.lineWidth=2; ctx.lineCap='round'; ctx.beginPath();
  for(const group of groups) {
    const [a,b]=group.segment.map(mapping.project);
    ctx.moveTo(...a); ctx.lineTo(...b);
  }
  ctx.stroke();
  return {mapping,hit:point=>hitTest(groups,mapping,point,10)};
}

export function paintLocators(canvas,{selection=null,items=[],mapping=null}={}) {
  if(!mapping||!selection||!items.length) return;
  const ctx=canvas.getContext('2d');
  const shifts=lateralOffsets(items);
  const placed=items.map((item,index)=>item.segment
    ?offsetSegment(item.segment.map(mapping.project),shifts[index])
    :null);
  ctx.save(); ctx.lineCap='round';
  for(const [index,item] of items.entries()) {
    if(!placed[index]) continue;
    const info=STATE_INFO[item.state]??STATE_INFO.occluded;
    ctx.strokeStyle=selection.kind==='segment'?PALETTE[index%PALETTE.length]:info.color;
    ctx.setLineDash(info.dashed?[7,6]:[]);
    ctx.lineWidth=item.emphasis?5:3.5;
    const [a,b]=placed[index];
    ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.stroke();
  }
  ctx.setLineDash([]);
  for(const [index,item] of items.entries()) {
    if(!placed[index]) continue;
    const [a,b]=placed[index];
    const x=(a[0]+b[0])/2, y=(a[1]+b[1])/2;
    const info=STATE_INFO[item.state]??STATE_INFO.occluded;
    const color=selection.kind==='segment'?PALETTE[index%PALETTE.length]:info.color;
    ctx.fillStyle='#0e141a'; ctx.beginPath(); ctx.arc(x,y,10,0,Math.PI*2); ctx.fill();
    ctx.strokeStyle=color; ctx.lineWidth=2; ctx.stroke();
    ctx.fillStyle=color; ctx.font='600 11px system-ui'; ctx.textAlign='center'; ctx.textBaseline='middle';
    ctx.fillText(String(item.line),x,y+0.5);
  }
  ctx.restore();
}
