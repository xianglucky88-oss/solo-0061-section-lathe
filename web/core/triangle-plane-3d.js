import { edgePoint } from './edge-plane.js';

// 通用平面（单位法向 normal + 平面上一点 point）与三角面求交，
// 共面三角面返回 null，规则与 triangle-plane.js 保持一致。
export function trianglePlane3d(triangle, { normal, point, epsilon }) {
  const distances = triangle.map(p =>
    (p[0] - point[0]) * normal[0] +
    (p[1] - point[1]) * normal[1] +
    (p[2] - point[2]) * normal[2]);
  const onPlane = distances.map(distance => Math.abs(distance) <= epsilon);
  if (onPlane.every(Boolean)) return null;
  const points = triangle.filter((_, index) => onPlane[index]);
  for (let index = 0; index < 3; index++) {
    const next = (index + 1) % 3;
    if (!onPlane[index] && !onPlane[next] && distances[index] * distances[next] < 0) {
      points.push(edgePoint(triangle[index], triangle[next], distances[index], distances[next]));
    }
  }
  return points.length === 2 ? points : null;
}
