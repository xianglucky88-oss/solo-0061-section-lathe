function pointKey(point,epsilon) { return point.map(value=>Math.round(value/epsilon)).join(','); }

export function segmentKey(segment,epsilon) {
  const [a,b]=segment.map(point=>pointKey(point,epsilon));
  if(a===b) return null;
  return a<b?`${a}/${b}`:`${b}/${a}`;
}

export function groupSegments(entries,epsilon) {
  const groups=new Map();
  for(const entry of entries) {
    const key=segmentKey(entry.segment,epsilon);
    if(!key) continue;
    let group=groups.get(key);
    if(!group) { group={key,segment:entry.segment,sources:[]}; groups.set(key,group); }
    group.sources.push({
      faceIndex:entry.faceIndex,
      line:entry.line,
      segment:entry.segment,
      world:entry.world
    });
  }
  return [...groups.values()];
}
