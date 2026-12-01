export const overlayVertex=`#version 300 es
layout(location=0) in vec3 position;
uniform vec2 angles;
uniform float aspect;
void main() {
  float cx=cos(angles.y), sx=sin(angles.y), cy=cos(angles.x), sy=sin(angles.x);
  mat3 pitch=mat3(1,0,0, 0,cx,sx, 0,-sx,cx);
  mat3 yaw=mat3(cy,0,-sy, 0,1,0, sy,0,cy);
  vec3 p=pitch*yaw*position;
  gl_Position=vec4(p.x*1.55/aspect,p.y*1.55,p.z,1.0);
}`;
export const overlayFragment=`#version 300 es
precision highp float;
uniform vec4 tint;
out vec4 pixel;
void main() { pixel=tint; }`;
