export function meshBuffer(gl) {
  const buffer=gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  for(const [location,size,offset] of [[0,3,0],[1,3,12],[2,1,24]]) {
    gl.enableVertexAttribArray(location);
    gl.vertexAttribPointer(location,size,gl.FLOAT,false,28,offset);
  }
  return data=>gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
}
