import { parseObj } from '../core/obj.js';
import { meshModel } from '../core/mesh.js';
export async function readMesh(file) {
  if(file.size>12_000_000) throw new Error('OBJ 最大支持 12 MB。');
  return meshModel(parseObj(await file.text()));
}
