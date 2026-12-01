export function components(faces, vertexCount) {
  const parent=Int32Array.from({length:vertexCount},(_,index)=>index);
  const find=index=>{ while(parent[index]!==index){ parent[index]=parent[parent[index]]; index=parent[index]; } return index; };
  const union=(a,b)=>{ const ra=find(a),rb=find(b); if(ra!==rb) parent[rb]=ra; };
  for(const [a,b,c] of faces) { union(a,b); union(a,c); }
  const id=new Map(); let next=0;
  return faces.map(face=>{
    const root=find(face[0]);
    let current=id.get(root);
    if(current===undefined) { current=next++; id.set(root,current); }
    return current;
  });
}
