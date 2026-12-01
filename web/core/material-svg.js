import { PALETTE, MATERIAL } from './palette.js';
function points(poly) { return poly.map(p=>`${p[0].toFixed(4)},${(-p[1]).toFixed(4)}`).join(' '); }
export function materialSvg({ regions, bounds, probes, minimum, axisName }) {
  const spanX=bounds.max[0]-bounds.min[0], spanY=bounds.max[1]-bounds.min[1];
  const size=Math.max(spanX,spanY), stroke=size/600;
  const pad=size*.06;
  const viewBox=`${bounds.min[0]-pad} ${-bounds.max[1]-pad} ${spanX+2*pad} ${spanY+2*pad}`;
  const defs=Object.entries(PALETTE.fill).map(([status,fill])=>
    `<g id="region-${status}">${regions.filter(r=>r.status===status).map(r=>`<polygon points="${points(r.polygon)}"/>`).join('')}</g>`).join('');
  const styled=Object.entries(PALETTE.fill).map(([status,fill])=>
    `<use href="#region-${status}" fill="${fill}" fill-opacity="${status==='none'?0.55:0.82}" stroke="${PALETTE.stroke[status]}" stroke-width="${stroke}"/>`).join('');
  const markers=probes.map((p,i)=>`<g class="probe"><circle cx="${p.q[0].toFixed(4)}" cy="${(-p.q[1]).toFixed(4)}" r="${stroke*2.4}" fill="#ffd166" stroke="#111820" stroke-width="${stroke*0.7}"/><text x="${(p.q[0]+stroke*3).toFixed(4)}" y="${(-p.q[1]-stroke*3).toFixed(4)}" font-size="${stroke*7}" fill="#ffd166">P${i+1}</text></g>`).join('');
  const legendY=bounds.min[1]-pad+stroke*4;
  const legend=Object.values(MATERIAL).map((m,i)=>{
    const x=bounds.min[0]-pad+stroke*4+i*spanX*.3;
    return `<rect x="${x}" y="${legendY}" width="${stroke*4}" height="${stroke*4}" fill="${PALETTE.fill[m.key]}" stroke="${PALETTE.stroke[m.key]}" stroke-width="${stroke}"/><text x="${x+stroke*6}" y="${legendY+stroke*3.6}" font-size="${stroke*5.5}" fill="#e4ebf0">${m.label}</text>`;
  }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}">
<rect x="${bounds.min[0]-pad}" y="${-bounds.max[1]-pad}" width="${spanX+2*pad}" height="${spanY+2*pad}" fill="#111820"/>
<defs>${defs}</defs>${styled}${markers}${legend}
<text x="${bounds.max[0]-pad}" y="${-bounds.max[1]+stroke*4}" text-anchor="end" font-size="${stroke*5}" fill="#b5c2ce">切割轴 ${axisName} · 最低料厚 ${minimum}（模型单位）</text>
</svg>`;
}
