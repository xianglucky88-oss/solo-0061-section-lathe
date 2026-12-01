export const fragmentShader=`#version 300 es
precision highp float;
in vec3 point;
in vec3 shade;
in float id;
uniform int axis;
uniform float cutoff;
uniform float side;
uniform float highlightFace;
out vec4 pixel;
void main() {
  if((point[axis]-cutoff)*side>0.0000002) discard;
  vec3 n=length(shade)>0.0?normalize(shade):vec3(0.0);
  float intensity=0.32+0.68*abs(dot(n,normalize(vec3(-0.5,0.9,-1.0))));
  float rim=abs(point[axis]-cutoff);
  vec3 color=mix(vec3(0.96,0.67,0.35),vec3(0.39,0.63,0.88)*intensity,smoothstep(0.0,0.018,rim));
  if(highlightFace>=0.0&&abs(id-highlightFace)<0.5) color=mix(color,vec3(0.30,0.95,1.0),0.6);
  pixel=vec4(color,1.0);
}`;
