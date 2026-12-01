import { retainedPolygon, polygonArea, centroid, keptSide } from './clip.js';
import { occluded } from './pick.js';
import { cameraWorld } from './camera.js';

export const FACE_STATES=Object.freeze({
  visible:'visible',
  occluded:'occluded',
  removed:'removed'
});

export const STATE_INFO=Object.freeze({
  visible:{label:'可见',color:'#3ee8ff',dashed:false},
  occluded:{label:'被遮挡',color:'#c69bff',dashed:true},
  removed:{label:'无可见保留面',color:'#8794a3',dashed:true}
});

export const STATE_HINTS=Object.freeze({
  visible:'该面在当前视图下可见。',
  occluded:'该面在这一处的保留表面被其他面挡住，只以虚线示出。',
  removed:'该面已被切掉，没有可见的保留表面。'
});

// Pull a test point a quarter of the way toward the face centre so it sits in
// the interior rather than on a grazing edge.
function insetToward(base,center) {
  return base.map((value,index)=>value+(center[index]-value)*0.25);
}

// Move a point a short, bounded distance toward the face centre so it leaves
// the exact cut line without jumping away from it.
function nudgeToward(base,center,size) {
  const into=center.map((value,index)=>value-base[index]);
  const length=Math.hypot(...into);
  if(!length) return base;
  const step=Math.min(length*0.5,size*2e-3);
  return base.map((value,index)=>value+into[index]/length*step);
}

function segmentSamples(segment) {
  const [a,b]=segment;
  return [0.15,0.5,0.85].map(t=>a.map((value,index)=>value+(b[index]-value)*t));
}

function fullyCutAway(triangle,plane) {
  const side=keptSide(plane);
  return triangle.every(point=>(point[plane.axis]-plane.value)*side>plane.clipEpsilon);
}

// Visibility of a face in the current view, judged where the reviewer is
// looking: at the picked point, else along the contribution segment, else over
// the whole retained polygon. A face with no retained surface and no segment is
// reported as removed and is never used for a highlight.
export function faceState(model,plane,faceIndex,{segment=null,point=null}={},view) {
  const triangle=model.triangles[faceIndex];
  if(!triangle) return {state:FACE_STATES.removed,area:0};
  if(fullyCutAway(triangle,plane)) return {state:FACE_STATES.removed,area:0};
  const retained=retainedPolygon(triangle,plane);
  const area=polygonArea(retained);
  if(area<=0&&!segment&&!point) return {state:FACE_STATES.removed,area:0};

  const center=centroid(retained);
  const size=model.box.size;
  let probes;
  if(point) probes=[insetToward(point,center)];
  else if(segment) {
    // Judged at the contribution segment: the reviewer is looking at that line,
    // and a wall may cover only the line while leaving the rest of the face
    // exposed. Samples are nudged slightly into the face before testing.
    probes=segmentSamples(segment).map(sample=>nudgeToward(sample,center,size));
  } else if(area>0) probes=[...retained.map(vertex=>insetToward(vertex,center)),center];
  else probes=[];
  if(!probes.length) return {state:FACE_STATES.removed,area};

  const {toCamera,far}=cameraWorld(view,size);
  const tolerance=size*1e-4;
  const visible=probes.some(sample=>!occluded(model,plane,sample,toCamera,far,faceIndex,tolerance*8));
  return {state:visible?FACE_STATES.visible:FACE_STATES.occluded,area};
}
