import { liftPoint } from '../core/planar-triangle.js';
import { MATERIAL } from '../core/palette.js';
const AXIS_NAME=['X','Y','Z'];
export function probePanel(target, probes, plane, minimum) {
  const axis=plane.axis, name=AXIS_NAME[axis];
  target.replaceChildren();
  if(!probes.length) {
    const empty=document.createElement('p');
    empty.className='hint'; empty.textContent='点击料厚图添加测点，查看该垂线穿过的实料段与空气间隔。';
    target.append(empty); return;
  }
  probes.forEach((probe,index)=>{
    const card=document.createElement('div'); card.className='probe-card';
    const head=document.createElement('h3');
    const total=probe.ray.total;
    const status=total>=minimum-Math.abs(minimum)*1e-9?MATERIAL.ok:MATERIAL.thin;
    head.textContent=`P${index+1} · 平面坐标 (${probe.q[0].toFixed(3)}, ${probe.q[1].toFixed(3)}) · 合计 ${total.toFixed(3)} · ${status.label}`;
    head.style.color=status==='ok'?'#8fd6a4':'#f0b274';
    card.append(head);
    const list=document.createElement('ol');
    if(!probe.ray.segments.length) {
      const item=document.createElement('li'); item.textContent='该垂线在保留侧无实料。'; list.append(item);
    }
    probe.ray.segments.forEach(seg=>{
      const item=document.createElement('li');
      const a=liftPoint(probe.q,seg.lo,axis), b=liftPoint(probe.q,seg.hi,axis);
      item.innerHTML=`实料 · 零件 ${seg.component+1} · ${name} ${seg.lo.toFixed(3)} → ${seg.hi.toFixed(3)}（长 ${(seg.hi-seg.lo).toFixed(3)}）<br><span class="coords">起 [${a.map(v=>v.toFixed(2)).join(', ')}] 止 [${b.map(v=>v.toFixed(2)).join(', ')}]</span>`;
      list.append(item);
    });
    probe.ray.gaps.forEach(gap=>{
      if(gap.hi-gap.lo<=plane.epsilon) return;
      const item=document.createElement('li');
      item.className='air';
      item.textContent=`空气${gap.leading?'（切平面至首段实料）':''} · ${name} ${gap.lo.toFixed(3)} → ${gap.hi.toFixed(3)}（不计入）`;
      list.append(item);
    });
    card.append(list); target.append(card);
  });
}
