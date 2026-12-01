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
  const uniforms=Object.fromEntries(['angles','aspect','axis','cutoff','side','highlightFace'].map(name=>[name,gl.getUniformLocation(program,name)]));
  let current=null;
  return (model,plane,yaw,pitch,highlightFace=-1)=>{
    // Resize the drawing buffer to the CSS size so pixels stay square while the
    // canvas fills its frame.
    const width=canvas.clientWidth||canvas.width, height=canvas.clientHeight||canvas.height;
    if(width&&height&&(canvas.width!==width||canvas.height!==height)) { canvas.width=width; canvas.height=height; }
    if(current!==model) { upload(vertexData(model)); current=model; }
    gl.viewport(0,0,canvas.width,canvas.height); gl.clearColor(.055,.08,.116,1);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.uniform2f(uniforms.angles,yaw*Math.PI/180,pitch*Math.PI/180);
    gl.uniform1f(uniforms.aspect,canvas.width/canvas.height); gl.uniform1i(uniforms.axis,plane.axis);
    gl.uniform1f(uniforms.cutoff,(plane.value-model.box.center[plane.axis])/model.box.size);
    gl.uniform1f(uniforms.side,plane.invert?-1:1);
    gl.uniform1f(uniforms.highlightFace,highlightFace);
    gl.drawArrays(gl.TRIANGLES,0,model.faces*3);
  };
}
