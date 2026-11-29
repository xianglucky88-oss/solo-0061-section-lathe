export function lengthOf(segments) {
  return segments.reduce((length,[[ax,ay],[bx,by]])=>length+Math.hypot(bx-ax,by-ay),0);
}
