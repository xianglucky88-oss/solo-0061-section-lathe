function clampFraction(fraction) { return Math.max(0,Math.min(1,fraction)); }
export function planeAtValue(box,axis,value,invert) {
  return {axis,value,invert,epsilon:box.size*1e-8};
}
export function cutPlane(box,axis,slider,invert) {
  return planeAtValue(box,axis,box.min[axis]+box.spans[axis]*clampFraction(slider/1000),invert);
}
// Slider fraction that represents a plane value.
export function fractionOfValue(box,axis,value) {
  if(!(box.spans[axis]>0)) return 0;
  return clampFraction((value-box.min[axis])/box.spans[axis]);
}

// Decimal places that make a position's sub-tick offset visible. Ticks are
// span/1000 apart, so the readout carries at least three digits finer than a
// tick while staying short for ordinary model sizes.
export function formatCoordinate(value,span) {
  const tick=Math.abs(span)/1000;
  const decimals=Math.min(12,Math.max(3,Math.ceil(-Math.log10(tick||1))+3));
  return value.toFixed(decimals);
}
