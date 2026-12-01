import { parseObj } from '../core/obj.js';
import { buildModel } from '../core/model.js';
export async function readMesh(file) {
  if(file.size>12_000_000) throw new Error('OBJ 最大支持 12 MB。');
  return buildModel(parseObj(await file.text()));
}
