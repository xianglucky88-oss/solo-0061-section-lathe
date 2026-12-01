import { ring } from './ring.js';
import { stitch } from './stitch.js';
function frustumFaces(count, rings, offsetX) {
  const faces=[];
  const at=(ring,index)=>ring*count+index;
  const center=rings*count;
  for(let ring=0;ring+1<rings;ring++) stitch(faces,ring*count,(ring+1)*count,count);
  for(let i=0;i<count;i++) {
    const next=(i+1)%count;
    faces.push([center,at(0,i),at(0,next)]);
    faces.push([center,at(rings-1,next),at(rings-1,i)]);
  }
  return { faces, offsetX };
}
function cappedFrustum(radii, y0, height, count, offsetX) {
  const vertices=radii.flatMap((radius,layer)=>ring(radius,y0+height*layer/(radii.length-1),count)
    .map(([x,y,z])=>[x+offsetX,y,z]));
  vertices.push([offsetX,y0+height/2,0]);
  const { faces }=frustumFaces(count,radii.length,offsetX);
  return { vertices, faces };
}
export function demoMesh() {
  const count=16;
  const sections=[[23,-18],[39,-15],[39,12],[28,21],[14,21],[14,-18]];
  const body=sections.flatMap(([radius,y])=>ring(radius,y,count));
  const faces=[];
  for(let index=0;index<sections.length;index++) stitch(faces,index*count,((index+1)%sections.length)*count,count);
  // Disconnected second part: sloped thin-walled-looking cap above the body, separated by air,
  // whose footprint overlaps the body annulus only on one side.
  const cap=cappedFrustum([10,4],26,7,count,22);
  return { vertices:[...body,...cap.vertices], faces:[...faces,...cap.faces.map(face=>face.map(index=>index+body.length))] };
}
