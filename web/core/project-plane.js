const axes=[[1,2],[0,2],[0,1]];
export function projectPoint(point,axis) {
  const [horizontal,vertical]=axes[axis];
  return [point[horizontal],point[vertical]];
}
