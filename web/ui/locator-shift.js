// Sources coincident on one segment would overdraw each other. Give the n-th
// duplicate a small lateral offset (in pixels) so every source stays legible
// while the de-duplicated preview line keeps its true position.
export function lateralOffsets(items,step=4) {
  const seen=new Map();
  return items.map(item=>{
    const key=item.segment
      ?item.segment.map(point=>point.map(value=>value.toFixed(6)).join(',')).sort().join('/')
      :'';
    const order=seen.get(key)??0; seen.set(key,order+1);
    return order*step;
  });
}

export function offsetSegment([a,b],pixels) {
  if(!pixels) return [a,b];
  const dx=b[0]-a[0], dy=b[1]-a[1], length=Math.hypot(dx,dy)||1;
  const nx=-dy/length, ny=dx/length;
  return [[a[0]+nx*pixels,a[1]+ny*pixels],[b[0]+nx*pixels,b[1]+ny*pixels]];
}
