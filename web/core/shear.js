import { sectionPanels } from './section-panels.js';
import { buildWallGraph, pruneDanglingEdges } from './wall-graph.js';
import { faceCells, loopPoints } from './cells.js';
import { polygonArea } from './loops.js';

const DEFAULT_TOLERANCE_RATIO=1e-7;

function isPositive(value) { return Number.isFinite(value)&&value>0; }

function pruneCell(cell) {
  const directions=new Map();
  for(const step of cell.tour) {
    if(!directions.has(step.edge)) directions.set(step.edge,new Set());
    directions.get(step.edge).add(step.direction);
  }
  const dead=new Set();
  for(const [edge,set] of directions) if(set.size>1) dead.add(edge);
  return cell.tour.filter(step=>!dead.has(step.edge));
}

function groupsAlong(steps,edges) {
  const groups=[];
  for(const step of steps) {
    const group=edges[step.edge].group;
    if(groups[groups.length-1]!==group) groups.push(group);
  }
  if(groups.length>1&&groups[0]===groups[groups.length-1]) groups.pop();
  return groups;
}

function solveLinear(matrix,vector) {
  const size=matrix.length;
  const work=matrix.map((row,index)=>[...row,vector[index]]);
  for(let column=0;column<size;column++) {
    let pivot=column, magnitude=Math.abs(work[column][column]);
    for(let row=column+1;row<size;row++) {
      const candidate=Math.abs(work[row][column]);
      if(candidate>magnitude) { magnitude=candidate; pivot=row; }
    }
    if(!Number.isFinite(magnitude)||magnitude<=1e-14) return null;
    if(pivot!==column) { const swap=work[pivot]; work[pivot]=work[column]; work[column]=swap; }
    const lead=work[column][column];
    for(let row=column+1;row<size;row++) {
      const factor=work[row][column]/lead;
      if(factor===0) continue;
      for(let inner=column;inner<=size;inner++) work[row][inner]-=factor*work[column][inner];
    }
  }
  const solution=new Array(size).fill(0);
  for(let row=size-1;row>=0;row--) {
    let sum=work[row][size];
    for(let column=row+1;column<size;column++) sum-=work[row][column]*solution[column];
    solution[row]=sum/work[row][row];
    if(!Number.isFinite(solution[row])) return null;
  }
  return solution;
}

function componentLabels(graph) {
  const parent=graph.vertices.map((_,index)=>index);
  const find=value=>{ let root=value; while(parent[root]!==root) root=parent[root]; while(parent[value]!==root){const next=parent[value];parent[value]=root;value=next;} return root; };
  for(const edge of graph.edges) {
    const a=find(edge.a), b=find(edge.b);
    if(a!==b) parent[b]=a;
  }
  return graph.edges.map(edge=>find(edge.a));
}

/** Analyse one planar section. Segments are mid-surface cut lines, each
 *  carrying the panel (OBJ group) name. Cells, flows and twist are found from
 *  the wall-line topology, so a different triangulation of a panel gives the
 *  same answer. */
export function analyseSegments(segments,settings={}) {
  const tolerance=settings.tolerance??1e-6;
  const graph=buildWallGraph(segments,tolerance);
  const thicknesses=settings.thicknesses??{};
  const shearModulus=settings.shearModulus;
  const torque=settings.torque;

  const edges=graph.edges.map((edge,index)=>({
    index,a:edge.a,b:edge.b,group:edge.group,length:edge.length,thickness:null,
    q:null,cells:[]
  }));
  const active=pruneDanglingEdges(graph);
  const cells=[];
  for(const raw of faceCells(graph,active)) {
    const steps=pruneCell(raw);
    if(steps.length<3) continue;
    const points=loopPoints(graph.vertices,graph.edges,steps);
    const area=polygonArea(points);
    if(!(area>tolerance*tolerance)) continue;
    const cellIndex=cells.length;
    const cell={index:cellIndex,area,perimeter:0,groups:groupsAlong(steps,graph.edges),steps,q:null,torque:null};
    for(const step of steps) {
      const edge=edges[step.edge];
      cell.perimeter+=edge.length;
      if(!edge.cells.includes(cellIndex)) edge.cells.push(cellIndex);
    }
    cells.push(cell);
  }

  const usedEdges=new Set();
  for(const cell of cells) for(const step of cell.steps) usedEdges.add(step.edge);
  const unclosedEdges=edges.filter(edge=>!usedEdges.has(edge.index)).map(edge=>edge.index);

  const problems=[];
  if(!segments.length) {
    problems.push({type:'empty',message:'当前剖面没有交线。',edges:[],groups:[]});
  }
  const labels=componentLabels(graph);
  const componentLength=new Map();
  for(const [index,label] of labels.entries()) {
    if(unclosedEdges.includes(index)) continue;
    componentLength.set(label,(componentLength.get(label)??0)+edges[index].length);
  }
  if(componentLength.size>1) {
    const largest=[...componentLength.entries()].sort((first,second)=>second[1]-first[1])[0][0];
    problems.push({
      type:'disconnected',
      message:`壁网断开：闭室壁线分成 ${componentLength.size} 段互不相连的壁网。`,
      edges:edges.filter((edge,index)=>labels[index]!==largest&&!unclosedEdges.includes(index)).map(edge=>edge.index)
    });
  }
  if(graph.duplicatePairs.length) {
    const allEdges=[];
    for(const pair of graph.duplicatePairs) {
      const [aText,bText]=pair.split('|');
      const [a,b]=[Number(aText),Number(bText)];
      for(const edge of edges) if((edge.a===a&&edge.b===b)||(edge.a===b&&edge.b===a)) allEdges.push(edge.index);
    }
    problems.push({
      type:'duplicate',
      message:'同一壁线被多个板件组共用，请改用共用板件组命名。',
      edges:allEdges,
      groups:[...new Set(allEdges.map(index=>edges[index].group))]
    });
  }

  const panelOrder=[];
  const panelLength=new Map();
  for(const edge of edges) {
    if(!panelLength.has(edge.group)) { panelLength.set(edge.group,0); panelOrder.push(edge.group); }
    panelLength.set(edge.group,panelLength.get(edge.group)+edge.length);
  }
  for(const edge of edges) edge.thickness=isPositive(thicknesses[edge.group])?thicknesses[edge.group]:null;
  const missingGroups=panelOrder.filter(group=>!isPositive(thicknesses[group]));
  if(missingGroups.length) {
    problems.push({
      type:'thickness',
      message:`缺少有效板厚：${missingGroups.join('、')}。`,
      groups:missingGroups,
      edges:edges.filter(edge=>missingGroups.includes(edge.group)).map(edge=>edge.index)
    });
  }
  if(settings.requireModulus&&!isPositive(shearModulus)) {
    problems.push({type:'modulus',message:'剪切模量需要大于 0 的数值（MPa）。',groups:[],edges:[]});
  }
  if(settings.requireModulus&&!Number.isFinite(torque)) {
    problems.push({type:'torque',message:'纯扭矩需要有效数值（N·mm）。',groups:[],edges:[]});
  }
  if(!cells.length&&edges.length) {
    problems.push({type:'unclosed',message:'壁线没有围成闭室。',edges:edges.map(edge=>edge.index),groups:[...new Set(edges.map(edge=>edge.group))]});
  } else if(unclosedEdges.length) {
    const groups=[...new Set(unclosedEdges.map(index=>edges[index].group))];
    problems.push({
      type:'unclosed',
      message:`板段未围成任何闭室：${groups.join('、')}（共 ${unclosedEdges.length} 段壁线）。`,
      edges:unclosedEdges,
      groups
    });
  }

  const base={
    valid:false,
    segments,
    graph,
    edges,
    cells,
    problems,
    tolerance,
    thicknesses,
    shearModulus,
    torque,
    theta:null,
    totalTorque:null,
    unclosedEdges,
    panels:panelOrder.map(group=>({
      name:group,
      length:panelLength.get(group),
      thickness:isPositive(thicknesses[group])?thicknesses[group]:null,
      edges:edges.filter(edge=>edge.group===group).map(edge=>edge.index)
    }))
  };
  if(problems.length) return base;

  // Bredt compatibility for every cell: the net flow on each wall, measured
  // along this cell's traversal, divided by G*t, integrates to 2*A*theta.
  const cellCount=cells.length;
  const matrix=Array.from({length:cellCount+1},()=>new Array(cellCount+1).fill(0));
  const vector=new Array(cellCount+1).fill(0);
  for(const cell of cells) {
    const row=cell.index;
    for(const step of cell.steps) {
      const edge=edges[step.edge];
      const weight=edge.length/(shearModulus*edge.thickness);
      const ownSign=step.direction===1?1:-1;
      for(const other of cells) {
        const otherStep=other.steps.find(candidate=>candidate.edge===edge.index);
        if(!otherStep) continue;
        matrix[row][other.index]+=ownSign*(otherStep.direction===1?1:-1)*weight;
      }
    }
    matrix[row][cellCount]-=2*cell.area;
  }
  const torqueRow=cellCount;
  for(const cell of cells) matrix[torqueRow][cell.index]=2*cell.area;
  vector[torqueRow]=torque;

  const solution=solveLinear(matrix,vector);
  if(!solution) {
    return {...base,problems:[{type:'singular',message:'闭室方程无法求解，请检查壁厚与闭室拓扑。',groups:[],edges:[]}]};
  }
  const theta=solution[cellCount];
  for(const cell of cells) cell.q=solution[cell.index];
  for(const edge of edges) {
    let q=0;
    for(const cellIndex of edge.cells) {
      const cell=cells[cellIndex];
      const step=cell.steps.find(candidate=>candidate.edge===edge.index);
      if(step) q+=(step.direction===1?1:-1)*cell.q;
    }
    edge.q=q;
  }
  for(const cell of cells) cell.torque=2*cell.area*cell.q;
  const totalTorque=cells.reduce((sum,cell)=>sum+cell.torque,0);
  return {...base,valid:true,theta,totalTorque};
}

export function analyseSection(model,plane,settings={}) {
  const segments=sectionPanels(model,plane);
  const tolerance=sectionTolerance(model,plane);
  return analyseSegments(segments,{...settings,tolerance,requireModulus:true});
}

export function sectionTolerance(model,plane) {
  return Math.max(plane.epsilon*8,model.box.size*DEFAULT_TOLERANCE_RATIO);
}
