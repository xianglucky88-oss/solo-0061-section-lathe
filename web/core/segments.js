function key(point,epsilon) { return point.map(value=>Math.round(value/epsilon)).join(','); }
export function uniqueSegments(segments,epsilon) {
  const unique=new Map();
  for(const segment of segments) {
    const [a,b]=segment.map(point=>key(point,epsilon));
    if(a===b) continue;
    const pair=a<b?`${a}/${b}`:`${b}/${a}`;
    if(!unique.has(pair)) unique.set(pair,segment);
  }
  return [...unique.values()];
}
