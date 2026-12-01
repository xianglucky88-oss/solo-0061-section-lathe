export function formatFlow(q) {
  const magnitude=Math.abs(q);
  if(!Number.isFinite(q)) return '—';
  if(magnitude===0) return '0';
  if(magnitude>=100) return q.toFixed(0);
  if(magnitude>=10) return q.toFixed(1);
  if(magnitude>=1) return q.toFixed(2);
  if(magnitude>=0.01) return q.toFixed(3);
  return q.toExponential(2);
}

export function formatTheta(theta) {
  if(!Number.isFinite(theta)) return '—';
  return theta.toExponential(3);
}

export function formatTorque(torque) {
  if(!Number.isFinite(torque)) return '—';
  return Math.abs(torque)>=1e5?torque.toExponential(3):torque.toFixed(1);
}

export function formatModulus(modulus) {
  return Number.isFinite(modulus)&&modulus>0?modulus.toExponential(3):'—';
}

export function edgeFlowDirection(analysis,edge) {
  const [ax,ay]=analysis.graph.vertices[edge.a], [bx,by]=analysis.graph.vertices[edge.b];
  let [dx,dy]=[bx-ax,by-ay];
  if(edge.q<0) { dx=-dx; dy=-dy; }
  return [dx,dy];
}

export function magnitudeText(q) {
  return `${formatFlow(Math.abs(q))} N/mm`;
}

export function directionText(analysis,edge) {
  if(edge.q===null) return '—';
  if(Math.abs(edge.q)<1e-12) return '无净流动';
  const [dx,dy]=edgeFlowDirection(analysis,edge);
  const horizontal=Math.abs(dx)>=Math.abs(dy)?(dx>0?'向右':'向左'):(dy>0?'向上':'向下');
  return `沿壁线${horizontal}（图中箭头）`;
}

export function problemEdgeSet(analysis) {
  const set=new Set();
  for(const problem of analysis.problems) for(const index of problem.edges) set.add(index);
  return set;
}
