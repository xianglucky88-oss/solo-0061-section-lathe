import { signedVolume } from './volume.js';

// Merge vertices that share a position so topology is judged on geometry, not
// on duplicated OBJ indices. The tolerance is tiny relative to the model, so
// genuinely distinct corners are never joined, yet coordinates that differ only
// by float printing or truncation still weld into one corner.
export function weldVertices(vertices,box) {
  const epsilon=Math.max(box.size*1e-7,Number.MIN_VALUE);
  const origin=box.min;
  const cells=new Map(), positions=[], remap=new Array(vertices.length);
  const cellOf=value=>Math.floor(value/epsilon);
  for(let index=0;index<vertices.length;index++) {
    const vertex=vertices[index];
    const cx=cellOf(vertex[0]-origin[0]), cy=cellOf(vertex[1]-origin[1]), cz=cellOf(vertex[2]-origin[2]);
    let welded=-1;
    for(let dx=-1;dx<=1&&welded<0;dx++) for(let dy=-1;dy<=1&&welded<0;dy++) for(let dz=-1;dz<=1&&welded<0;dz++) {
      const bucket=cells.get(`${cx+dx}/${cy+dy}/${cz+dz}`);
      if(!bucket) continue;
      for(const candidate of bucket) {
        const other=positions[candidate];
        if(Math.abs(other[0]-vertex[0])<=epsilon&&Math.abs(other[1]-vertex[1])<=epsilon&&Math.abs(other[2]-vertex[2])<=epsilon) { welded=candidate; break; }
      }
    }
    if(welded<0) {
      welded=positions.length;
      positions.push([vertex[0],vertex[1],vertex[2]]);
      const key=`${cx}/${cy}/${cz}`;
      let bucket=cells.get(key);
      if(!bucket) { bucket=[]; cells.set(key,bucket); }
      bucket.push(welded);
    }
    remap[index]=welded;
  }
  return {positions,remap};
}

// Split a triangle soup into edge-connected shells and propagate a consistent
// orientation across every shared edge. The input winding may be mixed or
// globally reversed; the propagated orientation makes signed volumes and
// containment meaningful either way.
export function buildShells(triangles,vertexIds) {
  const edges=new Map();
  for(let index=0;index<triangles.length;index++) {
    const ids=vertexIds[index];
    for(let corner=0;corner<3;corner++) {
      const from=ids[corner], to=ids[(corner+1)%3];
      const key=from<to?`${from}:${to}`:`${to}:${from}`;
      let edge=edges.get(key);
      if(!edge) { edge={halfEdges:[]}; edges.set(key,edge); }
      edge.halfEdges.push({triangle:index,from,to});
    }
  }
  for(const edge of edges.values()) {
    if(edge.halfEdges.length===1) return {closed:false,reason:'open',shells:[]};
    if(edge.halfEdges.length!==2) return {closed:false,reason:'nonmanifold',shells:[]};
  }
  // Two shells stitched together merely by sharing an edge cannot be given one
  // consistent orientation, so that case is treated as non-manifold rather than
  // letting the consistency check below report a misleading winding error.
  const neighbours=triangles.map(()=>[]);
  for(const edge of edges.values()) {
    const [first,second]=edge.halfEdges;
    const flip=first.from===second.from;
    neighbours[first.triangle].push({triangle:second.triangle,flip});
    neighbours[second.triangle].push({triangle:first.triangle,flip});
  }
  const flip=new Int8Array(triangles.length).fill(-1);
  const groups=[];
  for(let start=0;start<triangles.length;start++) {
    if(flip[start]!==-1) continue;
    flip[start]=0;
    const queue=[start], group=[];
    while(queue.length) {
      const current=queue.pop();
      group.push(current);
      for(const next of neighbours[current]) {
        const wanted=flip[current]^(next.flip?1:0);
        if(flip[next.triangle]===-1) { flip[next.triangle]=wanted; queue.push(next.triangle); }
        else if(flip[next.triangle]!==wanted) return {closed:false,reason:'inconsistent',shells:[]};
      }
    }
    groups.push(group);
  }
  // Every shell is re-oriented so its signed volume about one of its own
  // vertices is positive. The magnitude is unchanged, the reference stays close
  // to the geometry for numerical stability, and a shared convention lets the
  // clipped volume of all shells be summed with one sign rule.
  const shells=groups.map(group=>{
    const oriented=group.map(index=>{
      const triangle=triangles[index];
      return flip[index]?[triangle[0],triangle[2],triangle[1]]:[triangle[0],triangle[1],triangle[2]];
    });
    if(signedVolume(oriented,oriented[0][0])<0) {
      for(const triangle of oriented) [triangle[1],triangle[2]]=[triangle[2],triangle[1]];
    }
    return {indices:group,vertexIds:group.map(index=>vertexIds[index]),triangles:oriented};
  });
  return {closed:true,reason:'closed',shells};
}
