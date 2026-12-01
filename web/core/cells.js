import { extractLoops, pointInPolygon, interiorPoint } from './loops.js';

export function loopPoints(vertices,edges,tour) {
  return tour.map(step=>vertices[step.direction===1?edges[step.edge].a:edges[step.edge].b]);
}

function boundaryGroups(tour,edges) {
  const groups=[];
  for(const step of tour) {
    const group=edges[step.edge].group;
    if(groups[groups.length-1]!==group) groups.push(group);
  }
  if(groups.length>1&&groups[0]===groups[groups.length-1]) groups.pop();
  return groups;
}

export function faceCells(graph,active) {
  const loops=extractLoops(graph.vertices,graph.edges,active);
  const regions=loops.filter(loop=>loop.area>0);
  const sorted=[...regions].sort((first,second)=>Math.abs(second.area)-Math.abs(first.area));
  const cells=[];
  for(const loop of sorted) {
    const probe=interiorPoint(loopPoints(graph.vertices,graph.edges,loop.tour));
    const inside=regions.some(other=>other!==loop&&Math.abs(other.area)>Math.abs(loop.area)+1e-9&&
      pointInPolygon(probe,loopPoints(graph.vertices,graph.edges,other.tour),1e-9));
    if(inside) continue;
    cells.push({tour:loop.tour,area:loop.area,groups:boundaryGroups(loop.tour,graph.edges)});
  }
  return cells;
}

