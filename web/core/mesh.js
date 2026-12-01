import { buildModel } from './model.js';
// 兼容旧接口：把顶点+面包装为单零件模型。
export function meshModel({vertices,faces,groups}) {
  if(groups) return buildModel({vertices,groups});
  return buildModel({vertices,groups:[{name:'未命名',faces}]});
}
