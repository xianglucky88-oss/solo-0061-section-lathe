export function subtract(a,b) { return a.map((value,index)=>value-b[index]); }
export function cross(a,b) { return [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]; }
export function normal(a,b,c) {
  const n=cross(subtract(b,a),subtract(c,a)), length=Math.hypot(...n);
  return length?n.map(value=>value/length):[0,0,0];
}
export function det3(a,b,c) {
  return a[0]*(b[1]*c[2]-b[2]*c[1])-a[1]*(b[0]*c[2]-b[2]*c[0])+a[2]*(b[0]*c[1]-b[1]*c[0]);
}
