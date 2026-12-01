import { subtract, dot } from './vector.js';

// 俯视坐标的两个轴：高度轴之外的另一对坐标轴
const horizontalAxes = [[1, 2], [0, 2], [0, 1]];

// 由折点和两个有先后顺序的方向点（俯视二维坐标）构造转折剖切。
// 每翼从折点沿自己的方向伸出，并沿高度轴贯穿整个工件。
export function bentPlane(box, { axis, bend, first, second }) {
  if (axis !== 0 && axis !== 1 && axis !== 2) throw new Error('高度轴无效。');
  const points = [bend, first, second];
  if (points.some(point => point.length !== 2 || point.some(value => !Number.isFinite(value)))) {
    throw new Error('折点和方向点需要有效的俯视坐标。');
  }
  const d1 = subtract(first, bend);
  const d2 = subtract(second, bend);
  const l1 = Math.hypot(...d1);
  const l2 = Math.hypot(...d2);
  if (!(l1 > 0) || !(l2 > 0)) throw new Error('方向点必须与折点错开。');
  const u1 = d1.map(value => value / l1);
  const u2 = d2.map(value => value / l2);
  const cosine = dot(u1, u2);
  // 两翼夹角必须大于零且小于平角
  if (cosine <= -1 + 1e-12 || cosine >= 1 - 1e-12) throw new Error('两翼夹角必须大于零且小于平角。');
  const angle = Math.acos(Math.max(-1, Math.min(1, cosine)));
  // 第二翼相对第一翼的有向旋向：+1 逆时针，-1 顺时针。
  // 小角侧统一判据为 orientation·cross(u1,q)>=0 且 orientation·cross(u2,q)<=0。
  const orientation = Math.sign(u1[0] * u2[1] - u1[1] * u2[0]);
  const [h0, h1] = horizontalAxes[axis];
  // 小角侧（楔形）的二维判定（q 为相对折点的俯视向量）：
  // cross2(u1,q) >= 0 且 cross2(u2,q) <= 0，即 q 的方向角介于两翼翼向之间。
  // 升回三维时把二维俯视坐标映射回对应坐标轴，高度坐标取 0。
  const lift = point => {
    const p = [0, 0, 0];
    p[h0] = point[0]; p[h1] = point[1];
    return p;
  };
  const vertical = [0, 0, 0];
  vertical[axis] = 1;
  const wing = (u, handed) => {
    // 翼是竖直半平面：法向 = 竖直轴 × 翼水平方向（带旋向符号）
    const horizontal = lift(u);
    const n = [
      vertical[1] * horizontal[2] - vertical[2] * horizontal[1],
      vertical[2] * horizontal[0] - vertical[0] * horizontal[2],
      vertical[0] * horizontal[1] - vertical[1] * horizontal[0],
    ].map(value => value * handed * orientation);
    return { horizontal, normal: n, origin: lift(bend) };
  };
  // 小角侧要求 orientation·cross2(u1,q)>=0、orientation·cross2(u2,q)<=0；
  // 翼法向已乘 orientation，故第一翼 handed=+1、第二翼 handed=-1。
  return {
    kind: 'bent',
    axis,
    epsilon: box.size * 1e-8,
    invert: false,
    angle,
    orientation,
    bend: bend.slice(),
    u1,
    u2,
    h0,
    h1,
    firstWing: wing(u1, 1),
    secondWing: wing(u2, -1),
    lift,
  };
}
