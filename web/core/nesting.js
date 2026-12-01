import { enclosedVolume, triangleArea } from './volume.js';

function triangleBox(triangle) {
  const min=triangle[0].slice(), max=triangle[0].slice();
  for(const point of triangle) for(let axis=0;axis<3;axis++) {
    if(point[axis]<min[axis]) min[axis]=point[axis];
    if(point[axis]>max[axis]) max[axis]=point[axis];
  }
  return {min,max};
}

function mergeBox(current,next) {
  if(!current) return {min:next.min.slice(),max:next.max.slice()};
  for(let axis=0;axis<3;axis++) {
    current.min[axis]=Math.min(current.min[axis],next.min[axis]);
    current.max[axis]=Math.max(current.max[axis],next.max[axis]);
  }
  return current;
}

function subtract(a,b) { return [a[0]-b[0],a[1]-b[1],a[2]-b[2]]; }
function cross(a,b) { return [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]; }
function dot(a,b) { return a[0]*b[0]+a[1]*b[1]+a[2]*b[2]; }

// Signed solid angle of a closed shell summed over its triangles. The magnitude
// is the winding number (1 inside), so it works for either handedness.
export function windingNumber(triangles,point) {
  let total=0;
  for(const [a,b,c] of triangles) {
    const u=subtract(a,point), v=subtract(b,point), w=subtract(c,point);
    const la=Math.hypot(u[0],u[1],u[2]), lb=Math.hypot(v[0],v[1],v[2]), lc=Math.hypot(w[0],w[1],w[2]);
    if(la===0||lb===0||lc===0) continue;
    const numerator=dot(u,cross(v,w));
    const denominator=la*lb*lc+dot(u,v)*lc+dot(v,w)*la+dot(w,u)*lb;
    total+=2*Math.atan2(numerator,denominator);
  }
  return total/(4*Math.PI);
}

function boxOf(triangles) {
  return triangles.reduce((current,triangle)=>mergeBox(current,triangleBox(triangle)),null);
}

// Locate a point that is strictly inside a closed shell. The centroid of a
// large triangle is pushed along its normal in both directions; the winding
// number confirms which direction is interior. Several projections and several
// triangles are tried so concave or thin shells still yield a sample.
function interiorPoint(shell) {
  const {triangles}=shell;
  const box=boxOf(triangles);
  const diagonal=Math.hypot(box.max[0]-box.min[0],box.max[1]-box.min[1],box.max[2]-box.min[2]);
  const ranked=triangles
    .map((triangle,index)=>({triangle,index,area:triangleArea(triangle)}))
    .sort((a,b)=>b.area-a.area)
    .slice(0,Math.min(24,triangles.length));
  for(const {triangle} of ranked) {
    const [a,b,c]=triangle;
    const centroid=[(a[0]+b[0]+c[0])/3,(a[1]+b[1]+c[1])/3,(a[2]+b[2]+c[2])/3];
    const normal=cross(subtract(b,a),subtract(c,a));
    const magnitude=Math.hypot(normal[0],normal[1],normal[2]);
    if(!(magnitude>0)) continue;
    const unit=normal.map(value=>value/magnitude);
    for(const sign of [1,-1]) {
      for(const step of [1e-4,1e-3,1e-2,0.05,0.1,0.25]) {
        const point=centroid.map((value,axis)=>value+unit[axis]*diagonal*step*sign);
        if(Math.abs(windingNumber(triangles,point))>0.5) return point;
      }
    }
  }
  return null;
}

// Material volume represented by a set of closed shells. Each shell encloses a
// solid; a shell nested inside another is a cavity and is subtracted; the next
// level is material again. The result is independent of winding direction.
export function shellVolumes(shells) {
  const info=shells.map(shell=>{
    const box=boxOf(shell.triangles);
    return {
      shell,
      volume:enclosedVolume(shell.triangles),
      box,
      diagonal:Math.hypot(box.max[0]-box.min[0],box.max[1]-box.min[1],box.max[2]-box.min[2]),
      inside:null,
      parent:-1
    };
  });
  // A shell can only be nested inside a shell whose bounding box covers it.
  // Candidates are examined from largest to smallest so the smallest enclosing
  // shell wins immediately; the winding number of the child's interior sample
  // decides containment.
  for(let child=0;child<info.length;child++) {
    const childInfo=info[child];
    const candidates=[];
    for(let candidate=0;candidate<info.length;candidate++) {
      if(candidate===child) continue;
      const other=info[candidate];
      if(!(other.volume>childInfo.volume)) continue;
      const margin=other.diagonal*1e-9;
      if(childInfo.box.min[0]<other.box.min[0]-margin||childInfo.box.max[0]>other.box.max[0]+margin) continue;
      if(childInfo.box.min[1]<other.box.min[1]-margin||childInfo.box.max[1]>other.box.max[1]+margin) continue;
      if(childInfo.box.min[2]<other.box.min[2]-margin||childInfo.box.max[2]>other.box.max[2]+margin) continue;
      candidates.push(candidate);
    }
    if(!candidates.length) continue;
    const point=interiorPoint(childInfo.shell);
    childInfo.inside=point;
    if(!point) { childInfo.uncertain=true; continue; }
    candidates.sort((a,b)=>info[a].volume-info[b].volume);
    for(const candidate of candidates) {
      if(Math.abs(windingNumber(info[candidate].shell.triangles,point))>0.5) { childInfo.parent=candidate; break; }
    }
  }
  for(const item of info) if(item.uncertain) return {shells:info,total:0,uncertain:true};
  const depth=index=>{
    let level=0, current=info[index].parent;
    while(current>=0) { level++; current=info[current].parent; }
    return level;
  };
  let solid=0;
  for(let index=0;index<info.length;index++) {
    const level=depth(index);
    info[index].depth=level;
    info[index].contribution=level%2===0?info[index].volume:-info[index].volume;
    solid+=info[index].contribution;
  }
  return {shells:info,total:Math.max(0,solid)};
}
