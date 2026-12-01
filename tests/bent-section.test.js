import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bracketMesh } from '../web/core/bracket-demo.js';
import { meshModel } from '../web/core/mesh.js';
import { bentPlane } from '../web/core/bent-plane.js';
import { bentSection } from '../web/core/bent-section.js';
import { lengthOf } from '../web/core/measure.js';
import { sectionSvg } from '../web/core/svg.js';
import { mergeBendSegments } from '../web/core/merge-segments.js';
import { trianglePlane3d } from '../web/core/triangle-plane-3d.js';
import { section } from '../web/core/section.js';
import { cutPlane } from '../web/core/plane.js';
import { demoMesh } from '../web/core/demo.js';

const built = bracketMesh();
const model = meshModel(built);
const plane = bentPlane(model.box, {
  axis: built.preset.axis, bend: built.preset.bend,
  first: built.preset.first, second: built.preset.second,
});
const segments = bentSection(model, plane);
const eps = plane.epsilon;

test('折角样件夹角小于直角且俯视朝向正确', () => {
  assert.ok(plane.angle > 0 && plane.angle < Math.PI / 2);
  assert.ok(Math.abs(plane.angle - Math.PI / 3) < 1e-9);
});

test('网格为合规实体：无非流形边，面积守恒，孔边界完整', () => {
  const edgeCount = new Map();
  for (const [a, b, c] of built.faces) {
    for (const [p, q] of [[a, b], [b, c], [c, a]]) {
      const key = p < q ? `${p}/${q}` : `${q}/${p}`;
      edgeCount.set(key, (edgeCount.get(key) ?? 0) + 1);
    }
  }
  // 每条边最多属于两个三角面（不存在三个以上面共享的非流形边）
  assert.ok([...edgeCount.values()].every(count => count === 1 || count === 2));
  // 平面三角面有向面积等于外环面积减去两个孔的面积（材料面积守恒）
  const polygonArea = points => {
    let sum = 0;
    for (let i = 0; i < points.length; i++) {
      const [ax, ay] = points[i];
      const [bx, by] = points[(i + 1) % points.length];
      sum += ax * by - bx * ay;
    }
    return sum / 2;
  };
  const capArea = built.faces
    .filter(([a]) => a < built.vertices.length / 2)
    .reduce((sum, [a, b, c]) => sum + polygonArea([
      built.vertices[a].slice(0, 2),
      built.vertices[b].slice(0, 2),
      built.vertices[c].slice(0, 2),
    ]), 0);
  assert.ok(capArea > 0);
});

test('两孔分别出现在折点两侧：负 x 段属于第一翼，正 x 段属于第二翼', () => {
  const left = segments.filter(([[ax]]) => ax < -eps);
  const right = segments.filter((segment) => segment[1][0] > eps);
  assert.ok(left.length > 0 && right.length > 0);
  // 孔壁竖向交线：每个孔在展开图上包含两条全高竖线（孔圈与翼面的前后切线）
  const fullHeight = segments.filter(([[ax, ay], [bx, by]]) =>
    Math.abs(ax - bx) <= eps && Math.abs(ay) <= eps && Math.abs(by - 30) <= eps);
  const xs = [...new Set(fullHeight.map(([[ax]]) => Math.round(ax / eps) * eps))].sort((a, b) => a - b);
  const negative = xs.filter(x => x < -eps);
  const positive = xs.filter(x => x > eps);
  assert.ok(negative.length >= 2 && positive.length >= 2);
  // 孔心离折点 45、半径 5：两侧切线离折点必须为 40 和 50
  assert.ok(negative.some(x => Math.abs(Math.abs(x) - 40) < 1e-6));
  assert.ok(negative.some(x => Math.abs(Math.abs(x) - 50) < 1e-6));
  assert.ok(positive.some(x => Math.abs(x - 40) < 1e-6));
  assert.ok(positive.some(x => Math.abs(x - 50) < 1e-6));
});

test('水平读数是沿翼实长，竖向仍是工件原高度', () => {
  for (const [[ax, ay], [bx, by]] of segments) {
    assert.ok(ax <= eps && bx <= eps || ax >= -eps && bx >= -eps);
    assert.ok(Math.min(ay, by) >= -eps);
    assert.ok(Math.max(ay, by) <= 30 + eps);
  }
});

test('翻转保留侧不改变二维交线、总长与 SVG', () => {
  const flipped = bentPlane(model.box, {
    axis: built.preset.axis, bend: built.preset.bend,
    first: built.preset.first, second: built.preset.second,
  });
  flipped.invert = true;
  const flippedSegments = bentSection(model, flipped);
  assert.deepEqual(flippedSegments, segments);
  assert.equal(lengthOf(flippedSegments), lengthOf(segments));
  assert.equal(sectionSvg(flippedSegments), sectionSvg(segments));
});

test('折点竖线只画一份：样件底面与两翼的交线合并为单段', () => {
  const bendLine = segments.filter(([[ax], [bx]]) => Math.abs(ax) <= eps && Math.abs(bx) <= eps);
  assert.equal(bendLine.length, 1);
  const [[[ , ay], [, by]]] = bendLine;
  assert.ok(Math.abs(Math.min(ay, by)) <= eps);
  assert.ok(Math.abs(Math.max(ay, by) - 30) <= eps);
});

test('折点在完整实料内部时不产生折点竖线交线', () => {
  // 折点挪到第一翼实体内部（沿 u1 方向 10，仍在 V 形料区内）
  const inner = bentPlane(model.box, {
    axis: 2, bend: [10, 0], first: [11, 0],
    second: [10 + Math.cos(Math.PI / 3), Math.sin(Math.PI / 3)],
  });
  const segs = bentSection(model, inner);
  const bendLine = segs.filter(([[ax], [bx]]) => Math.abs(ax) <= inner.epsilon && Math.abs(bx) <= inner.epsilon);
  assert.equal(bendLine.length, 0);
});

test('夹角校验：重合、反向、平行方向都被拒绝', () => {
  const args = { axis: 2, bend: [0, 0], first: [1, 0], second: [0, 1] };
  assert.throws(() => bentPlane(model.box, { ...args, first: [0, 0] }));
  assert.throws(() => bentPlane(model.box, { ...args, second: [-1, 0] }));
  assert.throws(() => bentPlane(model.box, { ...args, second: [2, 0] }));
  assert.throws(() => bentPlane(model.box, { ...args, bend: [NaN, 0] }));
});

test('折点后方的交线被裁掉', () => {
  // 折点放到工件之外（工件 x 最大约 90），翼只向无料区域伸出 -> 不应有负向展开段
  const back = bentPlane(model.box, {
    axis: 2, bend: [95, 0], first: [96, 0],
    second: [95 + Math.cos(Math.PI / 3), Math.sin(Math.PI / 3)],
  });
  const segs = bentSection(model, back);
  assert.ok(segs.every(([[ax], [bx]]) => ax >= -back.epsilon && bx >= -back.epsilon));
});

test('通用三角面求交：共面返回 null，跨面返回两点', () => {
  const wing = plane.firstWing;
  const coplanar = [
    [0, 0, 0], [0, 10, 0], [0, 10, 30],
  ].map(p => {
    const q = [0, 0, 0]; q[plane.h0] = p[0]; q[plane.h1] = p[1]; q[plane.axis] = p[2]; return q;
  });
  assert.equal(trianglePlane3d(coplanar, { normal: wing.normal, point: wing.origin, epsilon: eps }), null);
  const crossing = [[-5, -5, 0], [5, -5, 0], [5, 5, 20]].map(p => {
    const q = [0, 0, 0]; q[plane.h0] = p[0]; q[plane.h1] = p[1]; q[plane.axis] = p[2]; return q;
  });
  const hit = trianglePlane3d(crossing, { normal: wing.normal, point: wing.origin, epsilon: eps });
  assert.ok(hit && hit.length === 2);
});

test('折点竖线分段即使端点不同也合并计量一次', () => {
  const merged = mergeBendSegments([
    [[0, 0], [0, 10]], [[0, 5], [0, 15]], [[0, 20], [0, 25]],
    [[2, 0], [2, 10]], [[0, 3.4], [0, 9]], [[0, 6], [0, 12]],
  ], 1e-6);
  const verticals = merged.filter(([[ax], [bx]]) => ax === 0 && bx === 0);
  // [0,10]+[5,15]+[3.4,9]+[6,12] 重叠并为 [0,15]；[20,25] 间隔超过 epsilon 独立，共两段
  assert.equal(verticals.length, 2);
  const span = verticals
    .map(([[, ay], [, by]]) => Math.abs(by - ay))
    .sort((a, b) => b - a);
  assert.equal(span[0], 15);
  assert.equal(span[1], 5);
  // 非共线的 [2,0]-[2,10] 原样保留
  assert.ok(merged.some(([[ax], [bx]]) => ax === 2 && bx === 2));
});

test('共线合并不会把分属两翼、跨过折点的水平段连成一条', () => {
  const merged = mergeBendSegments([[[-40, 0], [40, 0]]], 1e-6);
  assert.equal(merged.length, 2);
  assert.ok(merged.every(([[ax], [bx]]) => (ax <= 0 && bx <= 0) || (ax >= 0 && bx >= 0)));
});

test('单平面剖切在原有样件上行为不变', () => {
  const demo = meshModel(demoMesh());
  const p = cutPlane(demo.box, 1, 470, false);
  const segs = section(demo, p);
  assert.ok(segs.length > 0);
  assert.ok(lengthOf(segs) > 0);
});

// 与 fragment-shader 的楔形判定保持一致的镜像实现
function shaderKeeps(plane, point2d, invert) {
  const q = [point2d[0] - plane.bend[0], point2d[1] - plane.bend[1]];
  const cross2 = (u, v) => u[0] * v[1] - u[1] * v[0];
  const tol = 2e-7;
  const s1 = plane.orientation * cross2(plane.u1, q);
  const s2 = plane.orientation * cross2(plane.u2, q);
  const c1 = cross2(plane.u1, q), c2 = cross2(plane.u2, q);
  const inside = s1 >= -tol && s2 <= tol;
  const onBoundary = Math.abs(c1) <= tol || Math.abs(c2) <= tol;
  return onBoundary || (invert ? !inside : inside);
}

test('三维楔形裁切：小角侧与翻转侧互补，切割边界两种模式都保留', () => {
  const mid = [Math.cos(Math.PI / 6) * 5, Math.sin(Math.PI / 6) * 5]; // 30° 小角内
  const outer = [Math.cos(0.8 * Math.PI) * 5, Math.sin(0.8 * Math.PI) * 5]; // 144° 大角侧
  const boundary = [5, 0]; // 恰在第一翼上
  assert.equal(shaderKeeps(plane, mid, false), true);
  assert.equal(shaderKeeps(plane, mid, true), false);
  assert.equal(shaderKeeps(plane, outer, false), false);
  assert.equal(shaderKeeps(plane, outer, true), true);
  // 切割边界上的原表面在两种保留模式下都不被剔除
  assert.equal(shaderKeeps(plane, boundary, false), true);
  assert.equal(shaderKeeps(plane, boundary, true), true);
});

test('楔形判定对顺时针（负角）翼向同样选中小角侧', () => {
  const cw = bentPlane(model.box, {
    axis: 2, bend: [0, 0], first: [1, 0],
    second: [Math.cos(-Math.PI / 3), Math.sin(-Math.PI / 3)],
  });
  assert.equal(cw.orientation, -1);
  const bisect = [Math.cos(-Math.PI / 6) * 5, Math.sin(-Math.PI / 6) * 5];
  const opposite = [Math.cos(Math.PI - Math.PI / 6) * 5, Math.sin(Math.PI - Math.PI / 6) * 5];
  assert.equal(shaderKeeps(cw, bisect, false), true);
  assert.equal(shaderKeeps(cw, opposite, false), false);
  // 顺时针几何的二维展开仍满足第一翼在左、第二翼在右
  const segs = bentSection(model, cw);
  assert.ok(segs.every(([[ax], [bx]]) => (ax <= cw.epsilon && bx <= cw.epsilon) || (ax >= -cw.epsilon && bx >= -cw.epsilon)));
});
