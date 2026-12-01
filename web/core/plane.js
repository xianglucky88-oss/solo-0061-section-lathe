export function cutPlane(box,axis,slider,invert) {
  const fraction=Math.max(0,Math.min(1,slider/1000));
  return {
    axis,
    value:box.min[axis]+box.spans[axis]*fraction,
    invert,
    epsilon:box.size*1e-8,
    clipEpsilon:box.size*2e-7
  };
}
