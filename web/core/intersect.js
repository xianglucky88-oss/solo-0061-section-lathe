function subtract(a,b) { return [a[0]-b[0],a[1]-b[1],a[2]-b[2]]; }
function cross(a,b) { return [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]; }
function dot(a,b) { return a[0]*b[0]+a[1]*b[1]+a[2]*b[2]; }

function triangleBox(triangle) {
  const min=triangle[0].slice(), max=triangle[0].slice();
  for(const point of triangle) for(let axis=0;axis<3;axis++) {
    if(point[axis]<min[axis]) min[axis]=point[axis];
    if(point[axis]>max[axis]) max[axis]=point[axis];
  }
  return {min,max};
}

function boxesOverlap(a,b) {
  for(let axis=0;axis<3;axis++) {
    if(a.max[axis]<b.min[axis]||b.max[axis]<a.min[axis]) return false;
  }
  return true;
}

function mergeBoxes(a,b) {
  return {
    min:[Math.min(a.min[0],b.min[0]),Math.min(a.min[1],b.min[1]),Math.min(a.min[2],b.min[2])],
    max:[Math.max(a.max[0],b.max[0]),Math.max(a.max[1],b.max[1]),Math.max(a.max[2],b.max[2])]
  };
}

function buildTree(indices,boxes,centroids) {
  if(!indices.length) return null;
  const box=indices.reduce((current,index)=>current?mergeBoxes(current,boxes[index]):{min:boxes[index].min.slice(),max:boxes[index].max.slice()},null);
  if(indices.length<=8) return {box,indices};
  let low=[Infinity,Infinity,Infinity], high=[-Infinity,-Infinity,-Infinity];
  for(const index of indices) for(let axis=0;axis<3;axis++) {
    low[axis]=Math.min(low[axis],centroids[index][axis]);
    high[axis]=Math.max(high[axis],centroids[index][axis]);
  }
  let axis=0;
  if(high[1]-low[1]>high[axis]-low[axis]) axis=1;
  if(high[2]-low[2]>high[axis]-low[axis]) axis=2;
  const sorted=indices.slice().sort((a,b)=>centroids[a][axis]-centroids[b][axis]);
  const half=sorted.length>>1;
  return {
    box,
    left:buildTree(sorted.slice(0,half),boxes,centroids),
    right:buildTree(sorted.slice(half),boxes,centroids)
  };
}

// Triangles that share a vertex are legitimate neighbours: shells may touch at
// a single point, and a shared corner alone cannot make them pass through each
// other. Two triangles joined only at a vertex may still genuinely cross; that
// shows up through another pair of triangles that share no vertex.
function sharedVertex(first,second) {
  for(const id of first) if(second[0]===id||second[1]===id||second[2]===id) return true;
  return false;
}

function planeSection(triangle,distances,direction) {
  const points=[];
  for(let index=0;index<3;index++) if(Math.abs(distances[index])<=1e-12) points.push(triangle[index]);
  for(let index=0;index<3;index++) {
    const next=(index+1)%3, here=distances[index], there=distances[next];
    if((here<0&&there>0)||(here>0&&there<0)) {
      const t=here/(here-there);
      points.push([triangle[index][0]+(triangle[next][0]-triangle[index][0])*t,
        triangle[index][1]+(triangle[next][1]-triangle[index][1])*t,
        triangle[index][2]+(triangle[next][2]-triangle[index][2])*t]);
    }
  }
  if(!points.length) return null;
  let low=Infinity, high=-Infinity;
  for(const point of points) {
    const value=dot(point,direction);
    if(value<low) low=value;
    if(value>high) high=value;
  }
  return {low,high};
}

function coplanarOverlap(first,second,normal,tolerance) {
  const length=Math.hypot(normal[0],normal[1],normal[2]);
  let axis=0;
  if(Math.abs(normal[1])>Math.abs(normal[axis])) axis=1;
  if(Math.abs(normal[2])>Math.abs(normal[axis])) axis=2;
  const [u,v]=[0,1,2].filter(index=>index!==axis);
  const flat=triangle=>triangle.map(point=>[point[u],point[v]]);
  const a=flat(first), b=flat(second);
  for(const polygon of [a,b]) {
    for(let index=0;index<3;index++) {
      const next=(index+1)%3;
      const edge=[polygon[next][0]-polygon[index][0],polygon[next][1]-polygon[index][1]];
      const separating=[-edge[1],edge[0]];
      const scale=Math.hypot(separating[0],separating[1]);
      if(scale<=1e-15) continue;
      const unit=[separating[0]/scale,separating[1]/scale];
      let aLow=Infinity,aHigh=-Infinity,bLow=Infinity,bHigh=-Infinity;
      for(const point of a) { const value=point[0]*unit[0]+point[1]*unit[1]; aLow=Math.min(aLow,value); aHigh=Math.max(aHigh,value); }
      for(const point of b) { const value=point[0]*unit[0]+point[1]*unit[1]; bLow=Math.min(bLow,value); bHigh=Math.max(bHigh,value); }
      if(aHigh<=bLow+tolerance||bHigh<=aLow+tolerance) return false;
    }
  }
  return true;
}

function triangleIntersects(first,second,tolerance) {
  const na=cross(subtract(first[1],first[0]),subtract(first[2],first[0]));
  const nb=cross(subtract(second[1],second[0]),subtract(second[2],second[0]));
  const la=Math.hypot(na[0],na[1],na[2]), lb=Math.hypot(nb[0],nb[1],nb[2]);
  if(la<=tolerance||lb<=tolerance) return false;
  const ua=[na[0]/la,na[1]/la,na[2]/la], ub=[nb[0]/lb,nb[1]/lb,nb[2]/lb];
  const da=dot(ua,first[0]), db=dot(ub,second[0]);
  const distancesA=second.map(point=>dot(ua,point)-da);
  if(distancesA.every(value=>value>tolerance)||distancesA.every(value=>value<-tolerance)) return false;
  const distancesB=first.map(point=>dot(ub,point)-db);
  if(distancesB.every(value=>value>tolerance)||distancesB.every(value=>value<-tolerance)) return false;
  const direction=cross(ua,ub);
  if(Math.hypot(direction[0],direction[1],direction[2])<=1e-12) {
    if(Math.abs(dot(ua,second[0])-da)>tolerance) return false;
    return coplanarOverlap(first,second,ua,tolerance);
  }
  const firstSection=planeSection(first,distancesB,direction);
  const secondSection=planeSection(second,distancesA,direction);
  if(!firstSection||!secondSection) return false;
  return Math.min(firstSection.high,secondSection.high)>Math.max(firstSection.low,secondSection.low)+tolerance;
}

// Search for any pair of non-neighbouring triangles that crosses. Neighbours
// are the pairs sharing a welded vertex; legitimate surface connectivity never
// has to be tested. Returns {intersects, uncertain}; uncertain means the search
// budget was exhausted before a verdict.
export function findSelfIntersections(triangles,vertexIds,box,budget=4000000) {
  const count=triangles.length;
  if(count<2) return {intersects:false,uncertain:false};
  const diagonal=Math.hypot(box.spans[0],box.spans[1],box.spans[2]);
  const tolerance=Math.max(diagonal,Number.MIN_VALUE)*1e-10;
  const boxes=triangles.map(triangleBox);
  const centroidArrays=boxes.map(box=>[(box.min[0]+box.max[0])/2,(box.min[1]+box.max[1])/2,(box.min[2]+box.max[2])/2]);
  const root=buildTree(triangles.map((_,index)=>index),boxes,centroidArrays);
  const stack=[]; let tested=0;
  const collect=(node,query,out)=>{
    stack.length=0; stack.push(node);
    while(stack.length) {
      const current=stack.pop();
      if(!current||!boxesOverlap(current.box,query)) continue;
      if(current.indices) { for(const index of current.indices) out.push(index); continue; }
      stack.push(current.left,current.right);
    }
  };
  for(let index=0;index<count;index++) {
    const candidates=[];
    collect(root,boxes[index],candidates);
    for(const other of candidates) {
      if(other<=index) continue;
      if(sharedVertex(vertexIds[index],vertexIds[other])) continue;
      if(!boxesOverlap(boxes[index],boxes[other])) continue;
      tested++;
      if(tested>budget) return {intersects:false,uncertain:true};
      if(triangleIntersects(triangles[index],triangles[other],tolerance)) return {intersects:true,uncertain:false};
    }
  }
  return {intersects:false,uncertain:false};
}
