export const vertexShader=`#version 300 es
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in float faceId;
uniform vec2 angles;
uniform float aspect;
out vec3 point;
out vec3 shade;
out float id;
void main() {
  float cx=cos(angles.y), sx=sin(angles.y), cy=cos(angles.x), sy=sin(angles.x);
  mat3 pitch=mat3(1,0,0, 0,cx,sx, 0,-sx,cx);
  mat3 yaw=mat3(cy,0,-sy, 0,1,0, sy,0,cy);
  mat3 view=pitch*yaw;
  vec3 p=view*position;
  point=position; shade=view*normal; id=faceId;
  gl_Position=vec4(p.x*1.55/aspect,p.y*1.55,p.z,1.0);
}`;
