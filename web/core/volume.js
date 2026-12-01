function tetraVolume(reference,a,b,c) {
  const ax=a[0]-reference[0], ay=a[1]-reference[1], az=a[2]-reference[2];
  const bx=b[0]-reference[0], by=b[1]-reference[1], bz=b[2]-reference[2];
  const cx=c[0]-reference[0], cy=c[1]-reference[1], cz=c[2]-reference[2];
  return (ax*(by*cz-bz*cy)+ay*(bz*cx-bx*cz)+az*(bx*cy-by*cx))/6;
}

export function signedVolume(triangles,reference) {
  let volume=0;
  for(const triangle of triangles) volume+=tetraVolume(reference,triangle[0],triangle[1],triangle[2]);
  return volume;
}

// Magnitude of the volume enclosed by a closed triangle set. Tetrahedra are
// measured against a point on the surface, and the marching signal comes from
// the consistent winding, so the result does not depend on the input
// orientation at all.
export function enclosedVolume(triangles) {
  return Math.abs(signedVolume(triangles,triangles[0][0]));
}

function clipPoint(a,b,distanceA,distanceB) {
  const t=distanceA/(distanceA-distanceB);
  return [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];
}

// Signed volume of the portion of a closed surface on the low side of an
// axis-aligned plane. The reference sits inside the plane, so the planar cap
// that closes the clipped surface adds no volume. A reference near the model
// keeps the tetrahedra small and avoids cancellation far from the origin.
export function clippedSignedVolume(triangles,axis,value,anchor) {
  const reference=anchor?anchor.slice():[0,0,0];
  reference[axis]=value;
  let volume=0;
  for(const triangle of triangles) {
    const distances=triangle.map(vertex=>vertex[axis]-value);
    let below=0;
    for(const distance of distances) if(distance<=0) below++;
    if(below===0) continue;
    if(below===3) { volume+=tetraVolume(reference,triangle[0],triangle[1],triangle[2]); continue; }
    const polygon=[];
    for(let index=0;index<3;index++) {
      const next=(index+1)%3, here=distances[index], there=distances[next];
      if(here<=0) polygon.push(triangle[index]);
      if((here<0&&there>0)||(here>0&&there<0)) polygon.push(clipPoint(triangle[index],triangle[next],here,there));
    }
    for(let index=1;index+1<polygon.length;index++) volume+=tetraVolume(reference,polygon[0],polygon[index],polygon[index+1]);
  }
  return volume;
}

export function triangleArea(triangle) {
  const ax=triangle[1][0]-triangle[0][0], ay=triangle[1][1]-triangle[0][1], az=triangle[1][2]-triangle[0][2];
  const bx=triangle[2][0]-triangle[0][0], by=triangle[2][1]-triangle[0][1], bz=triangle[2][2]-triangle[0][2];
  return Math.hypot(ay*bz-az*by,az*bx-ax*bz,ax*by-ay*bx)/2;
}
