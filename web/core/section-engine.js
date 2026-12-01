import { buildAxisIndex } from './axis-index.js';
import { trianglePlane } from './triangle-plane.js';
import { projectPoint } from './project-plane.js';
import { uniqueSegments } from './segments.js';

const yieldToEvents = () =>
  typeof globalThis.scheduler?.yield === 'function'
    ? globalThis.scheduler.yield.bind(globalThis.scheduler)
    : () => new Promise((resolve) => setTimeout(resolve, 0));

// 可中断、分批的剖面计算。索引按轴懒构建并缓存：
// 换层位时只枚举可能与当前平面相交的三角面，
// 交线规则与逐面扫描（section.js）完全相同。
export function sectionEngine(model, { chunkSize = 2048, wait = yieldToEvents() } = {}) {
  const indices = new Map();
  const indexFor = (axis, epsilon) => {
    const key = `${axis}:${epsilon}`;
    let index = indices.get(key);
    if (!index) {
      index = buildAxisIndex(model.triangles, axis, epsilon);
      indices.set(key, index);
    }
    return index;
  };
  return {
    async compute(plane, { signal } = {}) {
      const index = indexFor(plane.axis, plane.epsilon);
      const candidateFaces = index.query(plane.value);
      const raw = [];
      for (let start = 0; start < candidateFaces.length; start += chunkSize) {
        if (signal?.aborted) return null;
        const end = Math.min(start + chunkSize, candidateFaces.length);
        for (let position = start; position < end; position++) {
          const triangle = model.triangles[candidateFaces[position]];
          const intersection = trianglePlane(triangle, plane);
          if (intersection) raw.push(intersection.map((point) => projectPoint(point, plane.axis)));
        }
        if (end < candidateFaces.length) await wait();
      }
      if (signal?.aborted) return null;
      return uniqueSegments(raw, plane.epsilon);
    },
  };
}
