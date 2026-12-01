function quad(vertices,faces,faceGroups,points,group,diagonal=0) {
  const base=vertices.length;
  vertices.push(...points);
  const triangles=diagonal===0?[[0,1,2],[0,2,3]]:[[1,2,3],[1,3,0]];
  for(const triangle of triangles) { faces.push(triangle.map(index=>base+index)); faceGroups.push(group); }
}

function boxPanels({webX=-20,webBottom=-30,diagonal=0,webDiagonal=diagonal}) {
  const vertices=[],faces=[],faceGroups=[];
  const y0=-25,y1=25,x0=-60,x1=60,z0=-30,z1=30;
  quad(vertices,faces,faceGroups,[[x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1]],'顶板',diagonal);
  quad(vertices,faces,faceGroups,[[x0,y0,z0],[x1,y0,z0],[x1,y1,z0],[x0,y1,z0]],'底板',diagonal);
  quad(vertices,faces,faceGroups,[[x0,y0,z0],[x0,y0,z1],[x0,y1,z1],[x0,y1,z0]],'左外板',diagonal);
  quad(vertices,faces,faceGroups,[[x1,y0,z0],[x1,y0,z1],[x1,y1,z1],[x1,y1,z0]],'右外板',diagonal);
  quad(vertices,faces,faceGroups,[[webX,y0,webBottom],[webX,y0,z1],[webX,y1,z1],[webX,y1,webBottom]],'中腹板',webDiagonal);
  return {vertices,faces,faceGroups,groups:['顶板','底板','左外板','右外板','中腹板']};
}

const THICKNESSES={顶板:2,底板:2,左外板:2,右外板:2,中腹板:1};

export function doubleCellMesh(options={}) {
  return {...boxPanels(options),thicknesses:{...THICKNESSES}};
}

export function slitMesh() {
  return {...boxPanels({webBottom:-28}),thicknesses:{...THICKNESSES}};
}

/** A closed channel with one extra wall hanging from it: the extra wall does
 *  not bound a cell and must be flagged. */
export function branchMesh() {
  const vertices=[], faces=[], faceGroups=[];
  // Closed box in the XZ plane, extruded along Y (the default cut axis).
  const y0=-10, y1=10;
  const outline=[[-40,-20],[40,-20],[40,20],[-40,20]];
  for(const [x,z] of outline) vertices.push([x,y0,z],[x,y1,z]);
  for(let index=0;index<outline.length;index++) {
    const next=(index+1)%outline.length;
    const a=index*2, b=a+1, c=next*2, d=c+1;
    faces.push([a,c,d],[a,d,b]);
    faceGroups.push('外框','外框');
  }
  // The blade leaves the box at the bottom left corner and runs outward, so
  // its cut line sits beside the closed wall instead of on top of it.
  const base=vertices.length;
  const corner=vertices[6];
  vertices.push([corner[0],y0,-40],[-10,y0,-40],[-10,y1,-40],[corner[0],y1,-40]);
  faces.push([base,base+1,base+2],[base,base+2,base+3]);
  faceGroups.push('伸出带','伸出带');
  return {vertices,faces,faceGroups,groups:['外框','伸出带'],thicknesses:{外框:2,伸出带:2}};
}
