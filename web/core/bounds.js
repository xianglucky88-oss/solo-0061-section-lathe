export function bounds(points) {
  const min=points[0].map(()=>Infinity), max=points[0].map(()=>-Infinity);
  for(const point of points) for(const [index,value] of point.entries()) {
    min[index]=Math.min(min[index],value); max[index]=Math.max(max[index],value);
  }
  const spans=max.map((value,index)=>value-min[index]);
  return {min,max,spans,center:min.map((value,index)=>value+spans[index]/2),size:Math.max(...spans)};
}
