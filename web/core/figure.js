import { fitTransform, midpoint, distanceToSegment } from './draw-geometry.js';
import { formatFlow, formatTheta, problemEdgeSet } from './diagram.js';

export const PALETTE=['#9ecaff','#f5b971','#8fe3b0','#e79bd0','#c7b3ff','#ffd166','#7fd4e8','#ff9f8a'];

export function panelColor(groups,group) {
  const index=groups.indexOf(group);
  return PALETTE[(index<0?groups.length+group.length:index)%PALETTE.length];
}

function arrowFor(wall,index,scale) {
  const [ax,ay]=wall.a, [bx,by]=wall.b;
  const sign=wall.q>0?1:-1;
  let ux=(bx-ax)*sign, uy=(by-ay)*sign;
  const length=Math.hypot(ux,uy)||1;
  ux/=length; uy/=length;
  const span=Math.hypot(bx-ax,by-ay);
  const half=Math.min(span*0.24,34);
  const mid=midpoint(wall.a,wall.b);
  const tail=[mid[0]-ux*half,mid[1]-uy*half];
  const tip=[mid[0]+ux*half,mid[1]+uy*half];
  const head=Math.min(half*0.9,12);
  const wing=Math.min(head*0.55,7);
  const base=[tip[0]-ux*head,tip[1]-uy*head];
  const path=[[base[0]-uy*wing,base[1]+ux*wing],tip,[base[0]+uy*wing,base[1]-ux*wing]];
  const normal=[-uy,ux];
  const side=index%2===0?1:-1;
  const offset=side*Math.max(15,Math.min(24,scale*0.03));
  const labelAt=[mid[0]+normal[0]*offset+ux*half*0.35,mid[1]+normal[1]*offset+uy*half*0.35];
  return {start:tail,tip,path,u:[ux,uy],normal,side,labelAt};
}

/** Lay out one section figure for both the canvas preview and the SVG
 *  download. Geometry stays in section units (millimetres); label offsets are
 *  in figure pixels so both renderers show the same drawing. */
export function figureLayout(analysis,width,height) {
  const vertices=analysis.graph.vertices;
  const problems=problemEdgeSet(analysis);
  const groups=analysis.panels.map(panel=>panel.name);
  const usedVertices=[...new Set(analysis.edges.flatMap(edge=>[edge.a,edge.b]))];
  const transform=fitTransform(usedVertices.map(index=>vertices[index]),width,height,{left:28,right:256,top:74,bottom:96});
  const project=transform.project;
  const walls=analysis.edges.map((edge,index)=>{
    const a=project(vertices[edge.a]), b=project(vertices[edge.b]);
    return {
      index,group:edge.group,color:panelColor(groups,edge.group),
      a,b,q:edge.q,thickness:edge.thickness,length:edge.length,
      problem:problems.has(index),cells:edge.cells
    };
  });
  const arrows=[];
  if(analysis.valid) {
    for(const wall of walls) {
      if(wall.q===null||Math.abs(wall.q)<1e-12) continue;
      const arrow=arrowFor(wall,wall.index,transform.scale);
      arrows.push({...arrow,edge:wall.index,group:wall.group,color:wall.color,
        q:wall.q,label:formatFlow(Math.abs(wall.q)),sign:wall.q>0?1:-1});
    }
  }
  const legend=analysis.panels.map(panel=>({
    name:panel.name,color:panelColor(groups,panel.name),
    thickness:panel.thickness,length:panel.length
  }));
  const gaps=analysis.valid?[]:gapMarks(analysis,transform);
  return {width,height,transform,project,walls,arrows,legend,groups,gaps,
    valid:analysis.valid,problems:analysis.problems,theta:analysis.theta,
    torque:analysis.torque,shearModulus:analysis.shearModulus};
}

function nearestPointOnSegment(point,a,b) {
  const dx=b[0]-a[0], dy=b[1]-a[1];
  const lengthSquared=dx*dx+dy*dy;
  const t=lengthSquared?Math.max(0,Math.min(1,((point[0]-a[0])*dx+(point[1]-a[1])*dy)/lengthSquared)):0;
  return [a[0]+dx*t,a[1]+dy*t];
}

/** Locate free wall ends that sit near another wall. In the invalid figure
 *  these marks make a real gap visible instead of hiding it. */
function gapMarks(analysis,transform) {
  const marks=[];
  const degree=new Map();
  for(const edge of analysis.edges) {
    for(const vertex of [edge.a,edge.b]) degree.set(vertex,(degree.get(vertex)??0)+1);
  }
  const unclosed=new Set(analysis.unclosedEdges??[]);
  const size=Math.max(transform.spans[0],transform.spans[1]);
  const threshold=size*0.06;
  for(const index of unclosed) {
    const edge=analysis.edges[index];
    for(const [vertex,other] of [[edge.a,edge.b],[edge.b,edge.a]]) {
      if(degree.get(vertex)!==1) continue;
      const tip=analysis.graph.vertices[vertex];
      let best=null;
      for(const candidate of analysis.edges) {
        if(candidate.index===index) continue;
        const a=analysis.graph.vertices[candidate.a], b=analysis.graph.vertices[candidate.b];
        const foot=nearestPointOnSegment(tip,a,b);
        const distance=Math.hypot(tip[0]-foot[0],tip[1]-foot[1]);
        if(distance>threshold) continue;
        if(!best||distance<best.distance) best={distance,foot};
      }
      if(!best||best.distance<1e-9) continue;
      const tipPixel=transform.project(tip), footPixel=transform.project(best.foot);
      const labelAt=[(tipPixel[0]+footPixel[0])/2+52,(tipPixel[1]+footPixel[1])/2-14];
      marks.push({tip:tipPixel,foot:footPixel,edge:index,group:edge.group,
        distance:best.distance,labelAt});
    }
  }
  return marks;
}

export function edgeAt(layout,point,pixelRadius=10) {
  let best=null, bestDistance=Infinity;
  for(const wall of layout.walls) {
    const distance=distanceToSegment(point,wall.a,wall.b);
    if(distance<=pixelRadius&&distance<bestDistance) { best=wall; bestDistance=distance; }
  }
  return best;
}

export function figureLegendText(layout) {
  return layout.valid
    ? `剪流 q（N/mm，箭头示流向）；θ = ${formatTheta(layout.theta)} rad/mm，T 逆时针为正。`
    : '剪流图已撤下：请先处理标出的壁段。';
}
