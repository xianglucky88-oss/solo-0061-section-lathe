import { vertexShader } from './vertex-shader.js';
import { fragmentShader } from './fragment-shader.js';
import { glProgram } from './gl-program.js';
import { meshBuffer } from './gl-buffer.js';
import { vertexData } from '../core/vertex-data.js';
export function glView(canvas) {
  const gl=canvas.getContext('webgl2');
  if(!gl) throw new Error('3D 视口需要 WebGL 2。二维剖面仍可用。');
  const program=glProgram(gl,vertexShader,fragmentShader);
  gl.useProgram(program); gl.enable(gl.DEPTH_TEST);
  const upload=meshBuffer(gl);
  const uniforms=Object.fromEntries(['mode','angles','aspect','axis','cutoff','side','bend','u1','u2','hAxes','orient'].map(name=>[name,gl.getUniformLocation(program,name)]));
  let current=null;
  return (model,cut,yaw,pitch)=>{
    if(current!==model) { upload(vertexData(model)); current=model; }
    gl.viewport(0,0,canvas.width,canvas.height); gl.clearColor(.055,.08,.116,1);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.uniform2f(uniforms.angles,yaw*Math.PI/180,pitch*Math.PI/180);
    gl.uniform1f(uniforms.aspect,canvas.width/canvas.height);
    if(cut&&cut.kind==='bent') {
      gl.uniform1i(uniforms.mode,1);
      gl.uniform1i(uniforms.axis,cut.axis);
      gl.uniform1f(uniforms.side,cut.invert?-1:1);
      gl.uniform2f(uniforms.bend,...cut.bend);
      gl.uniform2f(uniforms.u1,...cut.u1);
      gl.uniform2f(uniforms.u2,...cut.u2);
      gl.uniform2f(uniforms.hAxes,cut.h0,cut.h1);
      gl.uniform1f(uniforms.orient,cut.orientation);
      gl.uniform1f(uniforms.cutoff,0);
    } else if(cut) {
      gl.uniform1i(uniforms.mode,0);
      gl.uniform1i(uniforms.axis,cut.axis);
      gl.uniform1f(uniforms.cutoff,(cut.value-model.box.center[cut.axis])/model.box.size);
      gl.uniform1f(uniforms.side,cut.invert?-1:1);
      gl.uniform2f(uniforms.bend,0,0);
      gl.uniform2f(uniforms.u1,0,0);
      gl.uniform2f(uniforms.u2,0,0);
      gl.uniform2f(uniforms.hAxes,0,0);
      gl.uniform1f(uniforms.orient,1);
    } else {
      gl.uniform1i(uniforms.mode,-1);
      gl.uniform1i(uniforms.axis,0);
      gl.uniform1f(uniforms.cutoff,0);
      gl.uniform1f(uniforms.side,1);
      gl.uniform1f(uniforms.orient,1);
    }
    gl.drawArrays(gl.TRIANGLES,0,model.faces*3);
  };
}
