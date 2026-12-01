// 在同一个二维模型坐标系下比较两版剖线。
// 容差以模型单位计：A 上的点到 B 任一线段的距离不超过 tolerance 即视为被覆盖。
// 三角划分不同、各段长短不同都不影响判断，只按几何覆盖关系比较。
// 返回 { oldOnly, newOnly }，均为真正越过容差的子线段（按模型单位）。

function trimIntervals(intervals) {
  const merged = [];
  for (const interval of intervals.sort((a, b) => a[0] - b[0])) {
    const last = merged[merged.length - 1];
    if (last && interval[0] <= last[1]) last[1] = Math.max(last[1], interval[1]);
    else merged.push([...interval]);
  }
  return merged;
}

function bbox(segment, padding = 0) {
  const [a, b] = segment;
  return {
    minX: Math.min(a[0], b[0]) - padding,
    maxX: Math.max(a[0], b[0]) + padding,
    minY: Math.min(a[1], b[1]) - padding,
    maxY: Math.max(a[1], b[1]) + padding,
  };
}

// 判断未膨胀的 A 段是否与按容差膨胀后的 B 盒相交。
// 只膨胀 B、不膨胀 A：既纳入法向偏移在容差内的平行段，
// 又避免远处斜段因双向膨胀被误判为邻近。
function overlaps(paddedBox, segment) {
  const [a, b] = segment;
  const minX = Math.min(a[0], b[0]), maxX = Math.max(a[0], b[0]);
  const minY = Math.min(a[1], b[1]), maxY = Math.max(a[1], b[1]);
  return !(paddedBox.maxX < minX || paddedBox.minX > maxX || paddedBox.maxY < minY || paddedBox.minY > maxY);
}

function pointSegmentDistanceSquared(px, py, p, q) {
  const vx = q[0] - p[0], vy = q[1] - p[1];
  const wx = px - p[0], wy = py - p[1];
  const lengthSquared = vx * vx + vy * vy;
  const t = lengthSquared === 0 ? 0 : Math.max(0, Math.min(1, (wx * vx + wy * vy) / lengthSquared));
  const dx = px - (p[0] + t * vx), dy = py - (p[1] + t * vy);
  return dx * dx + dy * dy;
}

// 求 A(s)=a+s*u（s∈[0,1]）上到线段集合 other 的距离不超过 tolerance 的参数区间。
// 距离函数是分段凸二次函数；在“最近特征不变”的相邻候选参数之间，
// d(s)=tol 至多两个根，用二分精确定位，从而从真正越过容差的位置开始标记。
function coveredIntervals(a, u, length, other, tolerance) {
  if (length === 0) return [];
  const toleranceSquared = tolerance * tolerance;
  const distanceAt = s => {
    const px = a[0] + u[0] * s, py = a[1] + u[1] * s;
    let nearest = Infinity;
    for (const [p, q] of other) {
      const value = pointSegmentDistanceSquared(px, py, p, q);
      if (value < nearest) nearest = value;
    }
    return nearest;
  };

  // 候选参数：A 两端、other 各端点在 A 直线上的投影、A 与 other 直线的交点。
  const candidates = new Set([0, 1]);
  for (const [p, q] of other) {
    for (const c of [p, q]) {
      const s = ((c[0] - a[0]) * u[0] + (c[1] - a[1]) * u[1]) / (length * length);
      candidates.add(Math.max(0, Math.min(1, s)));
    }
    const vx = q[0] - p[0], vy = q[1] - p[1];
    const determinant = u[0] * (-vy) - u[1] * (-vx);
    if (Math.abs(determinant) > 1e-12) {
      const s = ((p[0] - a[0]) * (-vy) - (p[1] - a[1]) * (-vx)) / determinant;
      candidates.add(Math.max(0, Math.min(1, s)));
    }
  }
  const ordered = [...candidates].sort((x, y) => x - y);

  // 在相邻候选之间，最近点所属特征固定，距离为凸二次；符号改变处二分求根。
  const roots = [0, 1];
  for (let index = 0; index < ordered.length - 1; index++) {
    const low = ordered[index], high = ordered[index + 1];
    const fLow = distanceAt(low) - toleranceSquared;
    const fHigh = distanceAt(high) - toleranceSquared;
    if ((fLow <= 0) !== (fHigh <= 0)) {
      let left = low, right = high;
      for (let step = 0; step < 60; step++) {
        const middle = (left + right) / 2;
        if ((distanceAt(middle) - toleranceSquared <= 0) === (fLow <= 0)) left = middle;
        else right = middle;
      }
      roots.push((left + right) / 2);
    }
  }
  roots.sort((x, y) => x - y);

  const intervals = [];
  for (let index = 0; index < roots.length - 1; index++) {
    const low = roots[index], high = roots[index + 1];
    if (high - low <= 1e-12) continue;
    if (distanceAt((low + high) / 2) <= toleranceSquared) intervals.push([low, high]);
  }
  return intervals;
}

// 求 segments 中每条线段在 other 覆盖之外的部分（超出容差的子段）。
function excessSegments(segments, other, tolerance, epsilon) {
  if (!other.length) return segments.map(segment => segment.map(point => [...point]));
  const boxes = other.map(segment => bbox(segment, tolerance));
  const nearby = segment => {
    const result = [];
    for (let index = 0; index < other.length; index++) {
      if (overlaps(boxes[index], segment)) result.push(other[index]);
    }
    return result;
  };
  const output = [];
  for (const segment of segments) {
    const [a, b] = segment;
    const u = [b[0] - a[0], b[1] - a[1]];
    const length = Math.hypot(u[0], u[1]);
    if (length < epsilon) continue;
    const minParam = epsilon / length;
    const covered = trimIntervals(coveredIntervals(a, u, length, nearby(segment), tolerance));
    let cursor = 0;
    const cuts = [];
    for (const [start, end] of covered) {
      if (start > cursor + minParam) cuts.push([cursor, start]);
      cursor = Math.max(cursor, end);
    }
    if (cursor < 1 - minParam) cuts.push([cursor, 1]);
    for (const [start, end] of cuts) {
      if ((end - start) * length < epsilon) continue;
      output.push([
        [a[0] + u[0] * start, a[1] + u[1] * start],
        [a[0] + u[0] * end, a[1] + u[1] * end],
      ]);
    }
  }
  return output;
}

export function sectionDifference(oldSegments, newSegments, tolerance, epsilon = 1e-9) {
  const limit = Number.isFinite(tolerance) && tolerance > 0 ? tolerance : 0;
  return {
    oldOnly: excessSegments(oldSegments, newSegments, limit, epsilon),
    newOnly: excessSegments(newSegments, oldSegments, limit, epsilon),
  };
}
