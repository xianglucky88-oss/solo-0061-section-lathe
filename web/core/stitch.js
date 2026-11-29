export function stitch(faces,first,second,count) {
  for(let index=0;index<count;index++) {
    const next=(index+1)%count;
    faces.push([first+index,second+index,second+next],[first+index,second+next,first+next]);
  }
}
