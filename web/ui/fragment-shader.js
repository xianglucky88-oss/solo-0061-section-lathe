export const fragmentShader=`#version 300 es
precision highp float;
in vec3 point;
in vec3 shade;
uniform int mode;
uniform int axis;
uniform float cutoff;
uniform float side;
uniform vec2 bend;
uniform vec2 u1;
uniform vec2 u2;
uniform vec2 hAxes;
uniform float orient;
out vec4 pixel;
void main() {
  float rim=1.0;
  if(mode==0) {
    if((point[axis]-cutoff)*side>0.0000002) discard;
    rim=abs(point[axis]-cutoff);
  } else if(mode==1) {
    vec2 q=vec2(point[int(hAxes.x)],point[int(hAxes.y)])-bend;
    float c1=u1.x*q.y-u1.y*q.x;
    float c2=u2.x*q.y-u2.y*q.x;
    // 乘有向旋向后统一为：小角侧 orient·c1>=0 且 orient·c2<=0
    float s1=orient*c1, s2=orient*c2;
    bool inside=s1>=-0.0000002 && s2<=0.0000002;
    // 落在任一翼切割边界上的原表面两种模式都保留；
    // 内部点默认保留小角一侧（楔形），翻转后保留大角一侧。
    bool onBoundary=abs(c1)<=0.0000002 || abs(c2)<=0.0000002;
    bool kept=onBoundary || (side>0.0?inside:!inside);
    if(!kept) discard;
    rim=min(abs(c1),abs(c2));
  }
  vec3 n=length(shade)>0.0?normalize(shade):vec3(0.0);
  float intensity=0.32+0.68*abs(dot(n,normalize(vec3(-0.5,0.9,-1.0))));
  vec3 color=mix(vec3(0.96,0.67,0.35),vec3(0.39,0.63,0.88)*intensity,smoothstep(0.0,0.018,rim));
  pixel=vec4(color,1.0);
}`;
