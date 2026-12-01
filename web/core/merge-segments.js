// 展开图上的共线交线按区间合并：同一支撑线上的分段（包括相邻三角面沿公共棱
// 各自给出的重叠片段，以及折点竖线上两翼给出的不同分段）只画和量一份。
// 折点竖线是展开 x=0：分属两翼（x 异号）的共线段必须在 x=0 处分开，绝不连成跨越折点的线。

function canonicalDirection(a, b, epsilon) {
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  let d = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
  d = d.map(value => {
    if (Math.abs(value) <= epsilon / length) return 0;
    if (Math.abs(Math.abs(value) - 1) <= epsilon / length) return value > 0 ? 1 : -1;
    return value;
  });
  if (d[0] < 0 || (d[0] === 0 && d[1] < 0)) d = [-d[0], -d[1]];
  return d;
}

// 把一段在展开 x=0 处切成左、中、右三部分；返回归属标签 L/C/R 与端点
function splitBySide(a, b, epsilon) {
  const parts = [];
  const sign = x => (x < -epsilon ? -1 : x > epsilon ? 1 : 0);
  const sa = sign(a[0]), sb = sign(b[0]);
  if (sa === sb) {
    parts.push({ side: sa === 0 ? 'C' : sa < 0 ? 'L' : 'R', a, b });
  } else {
    const t = a[0] / (a[0] - b[0]);
    const cut = [0, a[1] + (b[1] - a[1]) * t];
    if (sa < 0 || sb < 0) parts.push({ side: 'L', a: sa < 0 ? a : b, b: cut });
    if (sa > 0 || sb > 0) parts.push({ side: 'R', a: sa > 0 ? a : b, b: cut });
  }
  return parts;
}

export function mergeBendSegments(segments, epsilon) {
  const groups = new Map();
  for (const segment of segments) {
    for (const { side, a, b } of splitBySide(segment[0], segment[1], epsilon)) {
      if (Math.hypot(b[0] - a[0], b[1] - a[1]) <= epsilon) continue;
      const direction = canonicalDirection(a, b, epsilon);
      // 直线的垂直支撑距离（法向投影）s = cross(d,a)，与段在直线上的位置无关
      const support = direction[0] * a[1] - direction[1] * a[0];
      const key = `${side}/${direction.map(v => v.toPrecision(12)).join(',')}/${Math.round(support / epsilon)}`;
      if (!groups.has(key)) groups.set(key, { direction, support, intervals: [] });
      const t0 = direction[0] * a[0] + direction[1] * a[1];
      const t1 = direction[0] * b[0] + direction[1] * b[1];
      groups.get(key).intervals.push(t0 <= t1 ? [t0, t1] : [t1, t0]);
    }
  }
  const kept = [];
  for (const { direction, support, intervals } of groups.values()) {
    intervals.sort((p, q) => p[0] - q[0]);
    const merged = [];
    for (const [start, end] of intervals) {
      const last = merged[merged.length - 1];
      if (last && start <= last[1] + epsilon) last[1] = Math.max(last[1], end);
      else merged.push([start, end]);
    }
    // p = t·d + s·n，其中法向 n = (-dy, dx)
    const normal = [-direction[1], direction[0]];
    const point = t => {
      const x = direction[0] * t + normal[0] * support;
      const y = direction[1] * t + normal[1] * support;
      // 折点竖线（x=0）上的浮点残差归零，保证两翼在折点处的读数严格一致
      return [Math.abs(x) <= epsilon ? 0 : x, y];
    };
    for (const [start, end] of merged) kept.push([point(start), point(end)]);
  }
  return kept;
}
