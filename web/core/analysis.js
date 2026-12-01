import { weldVertices, buildShells } from './topology.js';
import { findSelfIntersections } from './intersect.js';
import { shellVolumes } from './nesting.js';

const REASONS = {
  open: '工件是开壳（存在未闭合边）',
  nonmanifold: '工件存在非流形边或壳体互相接触',
  inconsistent: '壳体的面绕序无法统一',
  'self-intersect': '工件自相交',
  undecidable: '无法判定壳体内外',
  empty: '工件没有可度量的实体体积'
};

export function reasonText(reason) {
  return REASONS[reason] || '无法判定实体体积';
}

// Derive the effective solid volume of the whole model and, per connected
// shell, the sign it contributes when several shells are nested (outer solid,
// cavity, island inside a cavity ...). Winding direction of any shell is
// irrelevant because each shell is re-oriented once its connectivity is known.
export function analyseModel(model) {
  const welded=weldVertices(model.vertices,model.box);
  const vertexIds=model.indices.map(face=>face.map(index=>welded.remap[index]));
  const built=buildShells(model.triangles,vertexIds);
  if(!built.closed) return {eligible:false,reason:built.reason,shells:[],total:0,faces:model.faces};
  const crossing=findSelfIntersections(model.triangles,vertexIds,model.box);
  if(crossing.uncertain) return {eligible:false,reason:'undecidable',shells:[],total:0,faces:model.faces};
  if(crossing.intersects) return {eligible:false,reason:'self-intersect',shells:[],total:0,faces:model.faces};
  const volumes=shellVolumes(built.shells);
  if(!volumes.shells.length) return {eligible:false,reason:'empty',shells:[],total:0,faces:model.faces};
  if(volumes.uncertain) return {eligible:false,reason:'undecidable',shells:[],total:0,faces:model.faces};
  const degenerate=model.box.size**3*1e-12;
  for(const info of volumes.shells) {
    if(!(info.volume>degenerate)) return {eligible:false,reason:'empty',shells:[],total:0,faces:model.faces};
  }
  if(!(volumes.total>degenerate)) return {eligible:false,reason:'empty',shells:[],total:0,faces:model.faces};
  return {
    eligible:true,
    reason:'closed',
    total:volumes.total,
    faces:model.faces,
    shells:volumes.shells.map(info=>({
      triangles:info.shell.triangles,
      volume:info.volume,
      depth:info.depth,
      sign:info.depth%2===0?1:-1
    }))
  };
}
