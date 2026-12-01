import { trianglePlane3d } from './triangle-plane-3d.js';
import { uniqueSegments } from './segments.js';
import { mergeBendSegments } from './merge-segments.js';
import { dot } from './vector.js';

// 把三角面与翼（过折点的竖直半平面）的交线段裁到从折点伸出的一侧，
// 再展开成二维：x 为沿翼从折点量出的实长，y 为工件原高度。
function wingSegments(model, plane, wing, direction) {
  const result = [];
  for (const triangle of model.triangles) {
    const intersection = trianglePlane3d(triangle, {
      normal: wing.normal, point: wing.origin, epsilon: plane.epsilon,
    });
    if (!intersection) continue;
    const clipped = intersection.map(point => {
      let along = dot(point, wing.horizontal) - dot(wing.origin, wing.horizontal);
      if (Math.abs(along) <= plane.epsilon) along = 0;
      if (along < 0) return null; // 只取从折点伸出的部分
      return [direction * along, point[plane.axis]];
    });
    if (clipped.every(Boolean) && (clipped[0][0] !== clipped[1][0] || clipped[0][1] !== clipped[1][1])) {
      result.push(clipped);
    }
  }
  return result;
}

// 转折剖面展开：第一翼摊到折点竖线（x=0）左边，第二翼摊到右边。
export function bentSection(model, plane) {
  const first = wingSegments(model, plane, plane.firstWing, -1);
  const second = wingSegments(model, plane, plane.secondWing, 1);
  // 先按现有交线规则去重，再把折点竖线上的重叠分段（可能来自两翼）合并计量。
  const segments = uniqueSegments([...first, ...second], plane.epsilon);
  return mergeBendSegments(segments, plane.epsilon);
}
