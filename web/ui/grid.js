export function drawGrid(ctx) {
  const {width,height}=ctx.canvas;
  ctx.clearRect(0,0,width,height);
  ctx.strokeStyle='#283b51'; ctx.beginPath();
  for(let x=width/2%25;x<width;x+=25) { ctx.moveTo(x,0); ctx.lineTo(x,height); }
  for(let y=height/2%25;y<height;y+=25) { ctx.moveTo(0,y); ctx.lineTo(width,y); }
  ctx.stroke();
}
