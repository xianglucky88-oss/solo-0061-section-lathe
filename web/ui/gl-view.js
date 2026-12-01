import { vertexShader } from './vertex-shader.js';
import { fragmentShader } from './fragment-shader.js';
import { overlayVertex, overlayFragment } from './overlay-shader.js';
import { glProgram } from './gl-program.js';
import { meshBuffer } from './gl-buffer.js';
import { vertexData } from '../core/vertex-data.js';
import { liftPoint } from '../core/planar-triangle.js';
function normalize(point, model) {
  return point.map((value,index)=>(value-model.box.center[index])/model.box.size);
}
function dashed(a, b, out, dash=0.014, gap=0.011) {
  const dx=b[0]-a[0], dy=b[1]-a[1], dz=b[2]-a[2];
  const length=Math.hypot(dx,dy,dz);
  if(length===0) return;
  const ux=dx/length, uy=dy/length, uz=dz/length;
  for(let t=0;t<length;t+=dash+gap) {
    const t2=Math.min(t+dash,length);
    out.push([a[0]+ux*t,a[1]+uy*t,a[2]+uz*t],[a[0]+ux*t2,a[1]+uy*t2,a[2]+uz*t2]);
  }
}
function marker(q, depth, axis, model) {
  const r=model.box.size*0.012, out=[];
  const center=liftPoint(q,depth,axis);
  const [h,v]=[[1,2],[0,2],[0,1]][axis];
  for(const [dir,sign] of [[h,1],[h,-1],[v,1],[v,-1]]) {
    const p=center.slice(); p[dir]+=sign*r; out.push(normalize(center,model),normalize(p,model));
  }
  return out;
}
export function glView(canvas) {
  const gl=canvas.getContext('webgl2');
  if(!gl) throw new Error('3D 视口需要 WebGL 2。二维剖面仍可用。');
  const program=glProgram(gl,vertexShader,fragmentShader);
  const overlay=glProgram(gl,overlayVertex,overlayFragment);
  gl.useProgram(program); gl.enable(gl.DEPTH_TEST);
  const upload=meshBuffer(gl);
  const uniforms=Object.fromEntries(['angles','aspect','axis','cutoff','side'].map(name=>[name,gl.getUniformLocation(program,name)]));
  const lineBuffer=gl.createBuffer();
  const lineUniforms=Object.fromEntries(['angles','aspect','tint'].map(name=>[name,gl.getUniformLocation(overlay,name)]));
  let current=null;
  function drawMesh(model,plane,yaw,pitch) {
    gl.useProgram(program); gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
    if(current!==model) { upload(vertexData(model)); current=model; }
    gl.viewport(0,0,canvas.width,canvas.height); gl.clearColor(.055,.08,.116,1);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.uniform2f(uniforms.angles,yaw*Math.PI/180,pitch*Math.PI/180);
    gl.uniform1f(uniforms.aspect,canvas.width/canvas.height); gl.uniform1i(uniforms.axis,plane.axis);
    gl.uniform1f(uniforms.cutoff,(plane.value-model.box.center[plane.axis])/model.box.size);
    gl.uniform1f(uniforms.side,plane.invert?-1:1);
    gl.drawArrays(gl.TRIANGLES,0,model.faces*3);
  }
  function drawLines(pairs, model, yaw, pitch, tint) {
    if(!pairs.length) return;
    const data=new Float32Array(pairs.flat(2));
    gl.useProgram(overlay); gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
    gl.bindBuffer(gl.ARRAY_BUFFER,lineBuffer);
    gl.bufferData(gl.ARRAY_BUFFER,data,gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0,3,gl.FLOAT,false,0,0);
    gl.uniform2f(lineUniforms.angles,yaw*Math.PI/180,pitch*Math.PI/180);
    gl.uniform1f(lineUniforms.aspect,canvas.width/canvas.height);
    gl.uniform4f(lineUniforms.tint,...tint);
    gl.drawArrays(gl.LINES,0,data.length/3);
  }
  function drawOverlay(model, plane, probes, yaw, pitch) {
    const solid=[], air=[], marks=[];
    for(const probe of probes) {
      for(const seg of probe.ray.segments) {
        solid.push(normalize(liftPoint(probe.q,seg.lo,plane.axis),model),normalize(liftPoint(probe.q,seg.hi,plane.axis),model));
      }
      for(const gap of probe.ray.gaps) {
        if(gap.hi-gap.lo<=plane.epsilon) continue;
        dashed(normalize(liftPoint(probe.q,gap.lo,plane.axis),model),normalize(liftPoint(probe.q,gap.hi,plane.axis),model),air);
      }
      marks.push(...marker(probe.q,plane.value,plane.axis,model));
    }
    drawLines(air,model,yaw,pitch,[0.62,0.79,1,0.9]);
    drawLines(solid,model,yaw,pitch,[1,0.82,0.4,1]);
    drawLines(marks,model,yaw,pitch,[1,1,1,0.95]);
    gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
    gl.useProgram(program);
  }
  return { draw:drawMesh, overlay:drawOverlay };
}
