import { parseObj } from '../core/obj.js';
import { meshModel } from '../core/mesh.js';
import { decodeWorkFile, looksLikeWorkFile, WORK_FILE_NOT_OPENED } from '../core/workfile.js';
export async function readScene(file) {
  const bytes=new Uint8Array(await file.arrayBuffer());
  if(looksLikeWorkFile(file.name,bytes)) {
    const { mesh,settings }=decodeWorkFile(bytes);
    let model;
    try { model=meshModel(mesh); } catch { throw new Error(WORK_FILE_NOT_OPENED); }
    return { work:{ model,settings } };
  }
  if(file.size>12_000_000) throw new Error('OBJ 最大支持 12 MB。');
  return { model:meshModel(parseObj(new TextDecoder().decode(bytes))) };
}
