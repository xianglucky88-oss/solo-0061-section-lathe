const EPS=1e-9;

function angleFrom(center,point) { return Math.atan2(point[1]-center[1],point[0]-center[0]); }

export function polygonArea(points) {
  let area=0;
  for(let index=0;index<points.length;index++) {
    const next=(index+1)%points.length;
    area+=points[index][0]*points[next][1]-points[next][0]*points[index][1];
  }
  return area/2;
}

function pointOnSegment(point,a,b,epsilon) {
  const abx=b[0]-a[0], aby=b[1]-a[1];
  const apx=point[0]-a[0], apy=point[1]-a[1];
  const length=Math.hypot(abx,aby);
  if(Math.abs(abx*apy-aby*apx)>epsilon*Math.max(length,1)) return false;
  const projection=apx*abx+apy*aby;
  return projection>=-epsilon*Math.max(length,1)&&projection<=length*length+epsilon*Math.max(length,1);
}

export function pointInPolygon(point,polygon,epsilon) {
  for(let index=0;index<polygon.length;index++) {
    const next=(index+1)%polygon.length;
    if(pointOnSegment(point,polygon[index],polygon[next],epsilon)) return true;
  }
  let inside=false;
  for(let index=0,previous=polygon.length-1;index<polygon.length;previous=index++) {
    const [xi,yi]=polygon[index], [xj,yj]=polygon[previous];
    if(((yi>point[1])!==(yj>point[1]))&&(point[0]<(xj-xi)*(point[1]-yi)/(yj-yi)+xi)) inside=!inside;
  }
  return inside;
}

/** Pick a point strictly inside a simple polygon, so that containment tests
 *  between cells are not confused by shared boundary vertices. */
export function interiorPoint(polygon) {
  const xs=polygon.map(point=>point[0]), ys=polygon.map(point=>point[1]);
  const minY=Math.min(...ys), maxY=Math.max(...ys);
  const heights=[];
  for(let index=0;index<polygon.length;index++) {
    const next=(index+1)%polygon.length;
    const [y1,y2]=[polygon[index][1],polygon[next][1]];
    if(y1!==y2) heights.push((y1+y2)/2);
  }
  heights.sort((a,b)=>a-b);
  const candidates=[(minY+maxY)/2,...heights];
  for(const y of candidates) {
    if(y<=minY||y>=maxY) continue;
    const crossings=[];
    for(let index=0;index<polygon.length;index++) {
      const next=(index+1)%polygon.length;
      const [x1,y1]=polygon[index], [x2,y2]=polygon[next];
      if((y1>y)!==(y2>y)) crossings.push(x1+(y-y1)*(x2-x1)/(y2-y1));
    }
    crossings.sort((a,b)=>a-b);
    for(let index=0;index+1<crossings.length;index+=2) {
      if(crossings[index+1]-crossings[index]>1e-9) return [(crossings[index]+crossings[index+1])/2,y];
    }
  }
  return polygon.reduce((sum,point)=>[sum[0]+point[0]/polygon.length,sum[1]+point[1]/polygon.length],[0,0]);
}

const targetOf=(edges,step)=>step.direction===1?edges[step.edge].b:edges[step.edge].a;
const originOf=(edges,step)=>step.direction===1?edges[step.edge].a:edges[step.edge].b;

/** Half-edge traversal that keeps the face on the left of every directed
 *  edge. The next edge at a vertex is the first one clockwise from the
 *  reversed incoming direction, which traces the left-hand face boundary. */
export function extractLoops(vertices,edges,active) {
  const outgoing=new Map();
  for(const [index,edge] of edges.entries()) {
    if(active&&!active.has(index)) continue;
    for(const [vertex,direction] of [[edge.a,1],[edge.b,-1]]) {
      if(!outgoing.has(vertex)) outgoing.set(vertex,[]);
      outgoing.get(vertex).push({edge:index,direction});
    }
  }
  for(const [vertex,list] of outgoing) {
    list.sort((first,second)=>angleFrom(vertices[vertex],vertices[targetOf(edges,first)])-angleFrom(vertices[vertex],vertices[targetOf(edges,second)]));
  }
  const visited=new Set();
  const loops=[];
  for(let start=0;start<edges.length;start++) {
    if(active&&!active.has(start)) continue;
    for(const direction of [1,-1]) {
      const startKey=`${start}:${direction}`;
      if(visited.has(startKey)) continue;
      const tour=[];
      let currentEdge=start, currentDirection=direction, closed=false, guard=0;
      const startVertex=originOf(edges,{edge:start,direction});
      while(guard++<edges.length*4+8) {
        const step={edge:currentEdge,direction:currentDirection};
        tour.push(step);
        visited.add(`${currentEdge}:${currentDirection}`);
        const nextVertex=targetOf(edges,step);
        if(nextVertex===startVertex) { closed=true; break; }
        const candidates=outgoing.get(nextVertex)??[];
        if(!candidates.length) break;
        const reverseAngle=angleFrom(vertices[nextVertex],vertices[originOf(edges,step)]);
        let chosen=null, best=Infinity;
        for(const candidate of candidates) {
          if(candidate.edge===currentEdge) continue;
          let delta=reverseAngle-angleFrom(vertices[nextVertex],vertices[targetOf(edges,candidate)]);
          while(delta<-EPS) delta+=2*Math.PI;
          if(delta<EPS) delta+=2*Math.PI;
          if(delta<best-EPS) { best=delta; chosen=candidate; }
        }
        if(!chosen) break;
        currentEdge=chosen.edge; currentDirection=chosen.direction;
      }
      if(!closed) continue;
      loops.push({tour,area:polygonArea(tour.map(step=>vertices[originOf(edges,step)]))});
    }
  }
  return loops;
}
