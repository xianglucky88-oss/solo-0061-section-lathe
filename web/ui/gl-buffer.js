export function meshBuffer(gl) {
  const buffer=gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  for(const location of [0,1]) {
    gl.enableVertexAttribArray(location);
    gl.vertexAttribPointer(location,3,gl.FLOAT,false,24,location*12);
  }
  return data=>gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
}
