export function lengthOf(groups) {
  return groups.reduce((total,group)=>{
    const [[ax,ay],[bx,by]]=group.segment;
    return total+Math.hypot(bx-ax,by-ay);
  },0);
}
