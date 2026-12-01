export function subtract(a,b) { return a.map((value,index)=>value-b[index]); }
export function dot(a,b) { return a.reduce((sum,value,index)=>sum+value*b[index],0); }
export function cross(a,b) { return [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]; }
export function normal(a,b,c) {
  const n=cross(subtract(b,a),subtract(c,a)), length=Math.hypot(...n);
  return length?n.map(value=>value/length):[0,0,0];
}
