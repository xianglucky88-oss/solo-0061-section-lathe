// 沿一个坐标轴建立的三角面区间索引（基于端点坐标单元的线段树）。
// 第 i 个三角面覆盖闭合区间 [lo_i, hi_i]（已按容差扩张）。
// 所有端点把坐标轴切成单元，任意查询点先归入包含它的单元，
// 线段树只返回覆盖该单元的面：处理量随相交面数增长，
// 与远离该平面的面数无关。
export function buildAxisIndex(triangles, axis, epsilon) {
  const count = triangles.length;
  const lo = new Float64Array(count);
  const hi = new Float64Array(count);
  const endpoints = [];
  for (let face = 0; face < count; face++) {
    const triangle = triangles[face];
    let low = Infinity;
    let high = -Infinity;
    for (const point of triangle) {
      const value = point[axis];
      if (value < low) low = value;
      if (value > high) high = value;
    }
    lo[face] = low - epsilon;
    hi[face] = high + epsilon;
    endpoints.push(low - epsilon, high + epsilon);
  }
  const coords = [...new Set(endpoints)].sort((a, b) => a - b);
  const lowerBound = (target) => {
    let left = 0;
    let right = coords.length;
    while (left < right) {
      const middle = (left + right) >> 1;
      if (coords[middle] < target) left = middle + 1;
      else right = middle;
    }
    return left;
  };
  const upperBound = (target) => {
    let left = 0;
    let right = coords.length;
    while (left < right) {
      const middle = (left + right) >> 1;
      if (coords[middle] <= target) left = middle + 1;
      else right = middle;
    }
    return left;
  };
  // 单元 j 覆盖 [coords[j], coords[j+1])；落在 coords[k] 上的点归入单元 k，
  // 整体范围之外（含越过最后一个端点）的点没有任何面可交。
  const cellCount = Math.max(coords.length - 1, 0);
  const leafCount = Math.max(1, Math.pow(2, Math.ceil(Math.log2(Math.max(cellCount, 1)))));
  const buckets = Array.from({ length: leafCount * 2 }, () => []);
  const assign = (face, left, right) => {
    let l = left + leafCount;
    let r = right + leafCount;
    while (l <= r) {
      if (l & 1) buckets[l++].push(face);
      if (!(r & 1)) buckets[r--].push(face);
      l >>= 1;
      r >>= 1;
    }
  };
  for (let face = 0; face < count; face++) {
    const first = lowerBound(lo[face]);
    const last = Math.min(upperBound(hi[face]) - 1, cellCount - 1);
    if (first <= last) assign(face, first, last);
  }
  return {
    axis,
    epsilon,
    coords,
    cellCount,
    leafCount,
    query(value) {
      if (!cellCount || value < coords[0] || value > coords[coords.length - 1]) return [];
      const leaf = lowerBound(value);
      // value 恰为某端点时归该端点单元；否则归左侧单元。
      const cell = leaf < cellCount ? leaf : cellCount - 1;
      const found = [];
      for (let node = cell + leafCount; node > 0; node >>= 1) {
        for (const face of buckets[node]) {
          // 线段树按单元给出超集；闭合区间谓词剔除仅在单元边界相邻的面。
          // 过滤量只与覆盖该单元的面数有关，与远离平面的面数无关。
          if (lo[face] <= value && value <= hi[face]) found.push(face);
        }
      }
      // 线段树分桶可能打乱面序，按原面序返回，保持与逐面扫描完全一致的处理顺序。
      found.sort((a, b) => a - b);
      return found;
    },
  };
}
