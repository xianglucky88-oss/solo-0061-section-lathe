import { triangulate } from './triangulate.js';

const LENGTH = 90;   // 每翼沿翼向的长度
const WIDTH = 20;    // 每翼宽度
const HEIGHT = 30;   // 工件高度（Z）
const ANGLE = Math.PI / 3; // 两翼夹角 60°，小于直角
const HOLE_RADIUS = 5;
const HOLE_DISTANCE = 45;

function circle(center, radius, count = 24) {
  // 顺时针，作为孔
  return Array.from({ length: count }, (_, index) => {
    const turn = -2 * Math.PI * index / count;
    return [center[0] + radius * Math.cos(turn), center[1] + radius * Math.sin(turn)];
  });
}

// 以折点为起点、u 为方向、n 为法向的矩形翼
function stripRect(bend, u, n, length, half) {
  return [
    bend.map((v, k) => v - half * n[k]),
    bend.map((v, k) => v + length * u[k] - half * n[k]),
    bend.map((v, k) => v + length * u[k] + half * n[k]),
    bend.map((v, k) => v + half * n[k]),
  ];
}

function pointInRect(point, bend, u, n, length, half, eps) {
  const t = (point[0] - bend[0]) * u[0] + (point[1] - bend[1]) * u[1];
  const s = (point[0] - bend[0]) * n[0] + (point[1] - bend[1]) * n[1];
  return t >= -eps && t <= length + eps && s >= -half - eps && s <= half + eps;
}

function edgeIntersection(a, b, c, d) {
  const rx = b[0] - a[0], ry = b[1] - a[1];
  const sx = d[0] - c[0], sy = d[1] - c[1];
  const denom = rx * sy - ry * sx;
  if (Math.abs(denom) < 1e-12) return null;
  const t = ((c[0] - a[0]) * sy - (c[1] - a[1]) * sx) / denom;
  const u = ((c[0] - a[0]) * ry - (c[1] - a[1]) * rx) / denom;
  if (t <= 1e-10 || t >= 1 - 1e-10 || u <= 1e-10 || u >= 1 - 1e-10) return null;
  return [a[0] + t * rx, a[1] + t * ry];
}

function rectEdges(rect) {
  return rect.map((point, index) => [point, rect[(index + 1) % rect.length]]);
}

// 两个矩形翼的并集外轮廓：分割边后剔除落在另一翼内部的段，再按端点链接成环。
function unionOutline(rect1, frame1, rect2, frame2, eps) {
  const pieces = [];
  for (const [rect, other, frame] of [[rect1, rect2, frame1], [rect2, rect1, frame2]]) {
    for (const [a, b] of rectEdges(rect)) {
      const cuts = [0, 1];
      for (const [c, d] of rectEdges(other)) {
        const hit = edgeIntersection(a, b, c, d);
        if (hit) cuts.push(Math.hypot(hit[0] - a[0], hit[1] - a[1]) / Math.hypot(b[0] - a[0], b[1] - a[1]));
      }
      cuts.sort((p, q) => p - q);
      for (let i = 0; i < cuts.length - 1; i++) {
        const [t0, t1] = [cuts[i], cuts[i + 1]];
        if (t1 - t0 <= 1e-10) continue;
        const p0 = [a[0] + (b[0] - a[0]) * t0, a[1] + (b[1] - a[1]) * t0];
        const p1 = [a[0] + (b[0] - a[0]) * t1, a[1] + (b[1] - a[1]) * t1];
        const mid = [(p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2];
        const otherFrame = frame === frame1 ? frame2 : frame1;
        if (!pointInRect(mid, otherFrame.bend, otherFrame.u, otherFrame.n, LENGTH, WIDTH / 2, eps)) {
          pieces.push([p0, p1]);
        }
      }
    }
  }
  // 交点坐标在不同边上各算一次会有浮点误差，统一量化到 eps 网格后再链接
  const snap = p => [Math.round(p[0] / eps) * eps, Math.round(p[1] / eps) * eps];
  const key = p => `${Math.round(p[0] / eps)},${Math.round(p[1] / eps)}`;
  const snapped = pieces.map(([p0, p1]) => [snap(p0), snap(p1)]);
  // 无向边邻接表：分叉点（T 型接头）可能挂多条边
  const adjacency = new Map();
  for (const [p0, p1] of snapped) {
    for (const [from, to] of [[p0, p1], [p1, p0]]) {
      const k = key(from);
      if (!adjacency.has(k)) adjacency.set(k, []);
      adjacency.get(k).push(to);
    }
  }
  const loop = [];
  const used = new Set();
  let previous = null;
  let current = snapped[0][0];
  for (let count = 0; count < snapped.length; count++) {
    const options = adjacency.get(key(current)) ?? [];
    // 优先走向未用过的边；避免在分叉点沿刚走来的边折回
    const next = options.find(point => !used.has(`${key(current)}/${key(point)}`) &&
      !(previous && key(point) === key(previous) && options.some(p => !used.has(`${key(current)}/${key(p)}`))))
      ?? options.find(point => !used.has(`${key(current)}/${key(point)}`));
    if (!next) throw new Error('并集轮廓无法链接。');
    used.add(`${key(current)}/${key(next)}`);
    loop.push(current);
    previous = current;
    current = next;
  }
  return loop;
}

// 锐角角座：两片等宽翼在折点处相接，俯视呈 V 形，各翼各穿一个通孔。
export function bracketMesh() {
  const u1 = [1, 0];
  const u2 = [Math.cos(ANGLE), Math.sin(ANGLE)];
  const n1 = [0, 1];
  const n2 = [Math.sin(ANGLE), -Math.cos(ANGLE)];
  const bend = [0, 0];
  const half = WIDTH / 2;

  const frame1 = { bend, u: u1, n: n1 };
  const frame2 = { bend, u: u2, n: n2 };
  const rect1 = stripRect(bend, u1, n1, LENGTH, half);
  const rect2 = stripRect(bend, u2, n2, LENGTH, half);
  const outline = unionOutline(rect1, frame1, rect2, frame2, 1e-8);

  const holes = [
    circle(u1.map(v => v * HOLE_DISTANCE), HOLE_RADIUS),
    circle(u2.map(v => v * HOLE_DISTANCE), HOLE_RADIUS),
  ];
  // triangulate 已焊接桥接重合点，直接沿 Z 拉伸成实体：底面 + 顶面 + 侧壁
  const { points, faces: planarFaces } = triangulate(outline, holes);
  const n = points.length;
  const vertices = [
    ...points.map(([x, y]) => [x, y, 0]),
    ...points.map(([x, y]) => [x, y, HEIGHT]),
  ];
  const solid = planarFaces.flatMap(([a, b, c]) => [[a, b, c], [a + n, c + n, b + n]]);
  // 侧壁只沿几何边界（外环与孔的物理边）生成；桥接缝在三角面邻接上可能重复，
  // 用“两端点都落在同一条边界环边上”的几何判据更可靠。
  const boundaryRings = [outline, ...holes];
  const onSegment = (p, a, b) => {
    const cross = (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
    if (Math.abs(cross) > 1e-7) return false;
    return p[0] >= Math.min(a[0], b[0]) - 1e-7 && p[0] <= Math.max(a[0], b[0]) + 1e-7 &&
           p[1] >= Math.min(a[1], b[1]) - 1e-7 && p[1] <= Math.max(a[1], b[1]) + 1e-7;
  };
  const isBoundaryEdge = (a, b) => boundaryRings.some(ring => ring.some((c, i) => {
    const d = ring[(i + 1) % ring.length];
    return onSegment(points[a], c, d) && onSegment(points[b], c, d);
  }));
  const wallEdges = new Set();
  for (const [a, b, c] of planarFaces) {
    for (const [x, y] of [[a, b], [b, c], [c, a]]) {
      if (isBoundaryEdge(x, y)) wallEdges.add(x < y ? `${x}/${y}` : `${y}/${x}`);
    }
  }
  for (const k of wallEdges) {
    const [a, b] = k.split('/').map(Number);
    solid.push([a, b, b + n], [a, b + n, a + n]);
  }
  return { vertices, faces: solid, preset: { axis: 2, bend, first: u1, second: u2 } };
}
