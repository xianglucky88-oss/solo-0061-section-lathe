export function ring(radius,y,count,angle=0) {
  return Array.from({length:count},(_,index)=>{
    const turn=angle+2*Math.PI*index/count;
    return [radius*Math.cos(turn),y,radius*Math.sin(turn)];
  });
}
