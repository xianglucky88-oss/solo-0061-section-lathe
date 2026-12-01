// A face is only identifiable by an OBJ line when the mesh came from a file.
// The built-in sample is generated in code, so refer to it by face number.
export function faceReference(model,faceIndex) {
  return model.source==='obj'
    ?`OBJ 第 ${model.lines[faceIndex]} 行`
    :`内置样件面 #${faceIndex+1}`;
}

export function meshOrigin(model) {
  return model.source==='obj'?'OBJ':'内置样件';
}
