import { clippedSignedVolume } from './volume.js';

// Kept volume that differs from the target by less than this fraction of the
// total solid counts as an exact match. The value is only there to absorb
// floating-point noise in the clipped-volume sums; it is orders of magnitude
// tighter than the 0.01 percentage-point requirement.
const VOLUME_TOLERANCE=1e-9;
const BISECTION_STEPS=52;

function lowSideVolume(shells,axis,value,anchor) {
  let volume=0;
  for(const shell of shells) volume+=shell.sign*clippedSignedVolume(shell.triangles,axis,value,anchor);
  return volume;
}

function lowestAtLeast(measure,low,high,threshold) {
  if(measure(low)>=threshold) return low;
  if(measure(high)<threshold) return high;
  for(let step=0;step<BISECTION_STEPS;step++) {
    const middle=(low+high)/2;
    if(measure(middle)>=threshold) high=middle; else low=middle;
  }
  return high;
}

function highestAtMost(measure,low,high,threshold) {
  if(measure(high)<=threshold) return high;
  if(measure(low)>threshold) return low;
  for(let step=0;step<BISECTION_STEPS;step++) {
    const middle=(low+high)/2;
    if(measure(middle)<=threshold) low=middle; else high=middle;
  }
  return low;
}

export function keptFraction(analysis,axis,value,invert,anchor) {
  const low=lowSideVolume(analysis.shells,axis,value,anchor)/analysis.total;
  return invert?1-low:low;
}

// Move an axial plane so the selected side keeps the requested proportion of
// the effective solid volume. The kept volume is flat wherever the plane
// crosses a gap with no material, so every matching position forms one
// interval; the position nearest the operator's previous plane is returned.
// Choosing the "keep the other side" option is a fresh request against the
// selected side, not a mirror of the previous answer.
export function locateKeptValue(analysis,box,axis,proportion,invert,originalValue) {
  const wanted=Math.max(0,Math.min(1,proportion));
  const target=analysis.total*(invert?1-wanted:wanted);
  const tolerance=analysis.total*VOLUME_TOLERANCE;
  const minimum=box.min[axis], maximum=box.max[axis];
  const measure=value=>lowSideVolume(analysis.shells,axis,value,box.center);
  const start=lowestAtLeast(measure,minimum,maximum,target-tolerance);
  const end=highestAtMost(measure,minimum,maximum,target+tolerance);
  const low=Math.min(start,end), high=Math.max(start,end);
  const value=Math.max(low,Math.min(high,originalValue));
  const keptLow=measure(value);
  return {value,kept:invert?1-keptLow/analysis.total:keptLow/analysis.total,target:wanted};
}
