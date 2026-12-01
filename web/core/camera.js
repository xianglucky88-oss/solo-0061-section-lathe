const PROJECTION=1.55;
const FAR=1000;

// Matches the GLSL view matrix in ui/vertex-shader.js (pitch * yaw, row-major).
export function viewMatrix(yawDegrees,pitchDegrees) {
  const yaw=yawDegrees*Math.PI/180, pitch=pitchDegrees*Math.PI/180;
  const cy=Math.cos(yaw), sy=Math.sin(yaw);
  const cx=Math.cos(pitch), sx=Math.sin(pitch);
  return [
    cy,0,sy,
    sx*sy,cx,-sx*cy,
    -cx*sy,sx,cx*cy
  ];
}

export function applyMatrix(matrix,point) {
  return [0,1,2].map(row=>matrix[row*3]*point[0]+matrix[row*3+1]*point[1]+matrix[row*3+2]*point[2]);
}

export function transpose(matrix) {
  return [0,1,2].flatMap(column=>[0,1,2].map(row=>matrix[row*3+column]));
}

export function normalizedPoint(model,point) {
  return point.map((value,index)=>(value-model.box.center[index])/model.box.size);
}

export function projectToCanvas(view,model,canvas,point) {
  const [x,y]=applyMatrix(view,normalizedPoint(model,point));
  const aspect=canvas.width/canvas.height;
  return [(x*PROJECTION/aspect+1)*canvas.width/2,(1-y*PROJECTION)*canvas.height/2];
}

// The shader writes view-space z straight to gl_Position, so the eye sits at
// view-space -z looking toward +z. Map that basis into world space.
export function cameraWorld(view,size) {
  const toCamera=applyMatrix(transpose(view),[0,0,-1]);
  return {toCamera,rayDirection:toCamera.map(value=>-value),far:size*FAR};
}

export function canvasRayWorld(model,view,canvas,x,y) {
  const aspect=canvas.width/canvas.height;
  const ndcX=2*x/canvas.width-1, ndcY=1-2*y/canvas.height;
  const local=applyMatrix(transpose(view),[ndcX*aspect/PROJECTION,ndcY/PROJECTION,-FAR]);
  const {rayDirection}=cameraWorld(view,model.box.size);
  return {
    origin:local.map((value,index)=>model.box.center[index]+model.box.size*value),
    direction:rayDirection
  };
}
