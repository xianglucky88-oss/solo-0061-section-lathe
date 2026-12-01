// 带孔简单多边形的三角剖分。外环按逆时针、孔按顺时针给出。
// 水平射线零面积桥把每个孔并入外环（面积守恒），链表耳切后焊接重复连接点。

function signedArea(points) {
  let area = 0;
  for (let i = 0; i < points.length; i++) {
    const [ax, ay] = points[i];
    const [bx, by] = points[(i + 1) % points.length];
    area += ax * by - bx * ay;
  }
  return area / 2;
}

function pointInPolygon(point, polygon) {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [xi, yi] = polygon[i], [xj, yj] = polygon[j], [x, y] = point;
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function cross2(a, b, c) {
  return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
}

function properCross(a, b, c, d, eps) {
  const r1 = cross2(a, b, c), r2 = cross2(a, b, d);
  const r3 = cross2(c, d, a), r4 = cross2(c, d, b);
  return ((r1 > eps && r2 < -eps) || (r1 < -eps && r2 > eps)) &&
         ((r3 > eps && r4 < -eps) || (r3 < -eps && r4 > eps));
}

// 孔顶点 hp 向右的水平射线与当前外环边的内部交点
function horizontalBridge(polygon, holes, hp, eps) {
  const candidates = [];
  for (let i = 0; i < polygon.length; i++) {
    const a = polygon[i], b = polygon[(i + 1) % polygon.length];
    if ((a[1] > hp[1]) === (b[1] > hp[1])) continue;
    const x = a[0] + ((hp[1] - a[1]) * (b[0] - a[0])) / (b[1] - a[1]);
    if (x <= hp[0] + eps) continue;
    const q = [x, hp[1]];
    let clear = true;
    for (const hole of holes) {
      for (let j = 0; j < hole.length; j++) {
        if (properCross(hp, q, hole[j], hole[(j + 1) % hole.length], eps)) { clear = false; break; }
      }
      if (!clear) break;
    }
    if (clear) candidates.push({ q, edge: i });
  }
  candidates.sort((p, r) => p.q[0] - r.q[0]);
  for (const candidate of candidates) {
    const mid = [(hp[0] + candidate.q[0]) / 2, hp[1]];
    if (pointInPolygon(mid, polygon) && !holes.some(hole => pointInPolygon(mid, hole))) {
      return candidate;
    }
  }
  return null;
}

function bridgeHoles(outer, holes, eps) {
  let polygon = outer.map(point => point.slice());
  const queue = holes.map(hole => hole.map(point => point.slice()));
  while (queue.length) {
    const hole = queue.shift();
    const rightmost = hole.reduce((best, point, i) => (point[0] > hole[best][0] ? i : best), 0);
    let bridge = null;
    for (let offset = 0; offset < hole.length && !bridge; offset++) {
      const holeIndex = (rightmost + offset) % hole.length;
      bridge = horizontalBridge(polygon, queue, hole[holeIndex], eps);
      if (bridge) bridge.holeIndex = holeIndex;
    }
    if (!bridge) throw new Error('孔与外环无法桥接。');
    const { q, edge, holeIndex } = bridge;
    const hp = hole[holeIndex];
    const next = [];
    for (let i = 0; i < polygon.length; i++) {
      next.push(polygon[i]);
      if (i === edge) {
        // 分割外环边：q → hp → 沿孔顺时针绕一周回到 hp → q（往返桥零面积，面积守恒）
        next.push(q);
        next.push(hp);
        for (let step = 1; step <= hole.length; step++) {
          next.push(hole[(holeIndex + step) % hole.length]);
        }
        next.push(q);
      }
    }
    polygon = next;
  }
  // 移除相邻的精确重复点
  const dedup = [];
  for (const point of polygon) {
    const last = dedup[dedup.length - 1];
    if (!last || Math.abs(last[0] - point[0]) > eps || Math.abs(last[1] - point[1]) > eps) {
      dedup.push(point);
    }
  }
  if (dedup.length > 1 &&
    Math.abs(dedup[0][0] - dedup[dedup.length - 1][0]) <= eps &&
    Math.abs(dedup[0][1] - dedup[dedup.length - 1][1]) <= eps) {
    dedup.pop();
  }
  return dedup;
}

function blocksEar(point, a, b, c, eps) {
  return cross2(a, b, point) > eps && cross2(b, c, point) > eps && cross2(c, a, point) > eps;
}

function linkedEarClip(data, eps) {
  const n = data.length;
  const prev = Array.from({ length: n }, (_, i) => (i - 1 + n) % n);
  const next = Array.from({ length: n }, (_, i) => (i + 1) % n);
  const alive = new Array(n).fill(true);
  const same = (i, j) =>
    Math.abs(data[i][0] - data[j][0]) <= eps && Math.abs(data[i][1] - data[j][1]) <= eps;
  // 零面积桥的相邻重复点（缝的嘴唇）直接作为耳切下，且不产生三角面；
  // 普通凸耳按“内部不含其它顶点”的标准空耳判定。
  const isEar = i => {
    const p = prev[i], q = next[i];
    if (same(p, i) || same(i, q)) return true;
    if (cross2(data[p], data[i], data[q]) <= eps) return false;
    for (let j = next[q]; j !== p; j = next[j]) {
      if (!alive[j]) continue;
      if (same(j, p) || same(j, i) || same(j, q)) continue;
      if (blocksEar(data[j], data[p], data[i], data[q], eps)) return false;
    }
    return true;
  };
  const faces = [];
  let remaining = n;
  let index = 0;
  let guard = n * n + 4;
  while (remaining > 3) {
    let found = false;
    for (let k = 0; k < remaining; k++) {
      if (alive[index] && isEar(index)) {
        const p = prev[index], q = next[index];
        if (!same(p, index) && !same(index, q) && !same(p, q) &&
          cross2(data[p], data[index], data[q]) > eps) {
          faces.push([p, index, q]);
        }
        alive[index] = false;
        next[p] = q;
        prev[q] = p;
        remaining--;
        index = q;
        found = true;
        break;
      }
      index = next[index];
    }
    if (!found) throw new Error('多边形无法完成耳切。');
    if (--guard < 0) throw new Error('耳切循环异常。');
  }
  const surviving = alive.map((on, i) => (on ? i : null)).filter(i => i !== null);
  if (surviving.length === 3) {
    const [p, i, q] = surviving;
    if (cross2(data[p], data[i], data[q]) > eps) faces.push([p, i, q]);
  }
  return faces;
}

export function triangulate(outerInput, holesInput = []) {
  const outer = signedArea(outerInput) > 0 ? outerInput : outerInput.slice().reverse();
  const holes = holesInput.map(hole => (signedArea(hole) < 0 ? hole : hole.slice().reverse()));
  const span = Math.max(...outer.flat().map(Math.abs), 1);
  const eps = span * 1e-10;
  const polygon = bridgeHoles(outer, holes, eps);
  const rawFaces = linkedEarClip(polygon, eps);
  // 焊接桥接中精确重复的连接点（q、hp 在环里各出现两次但不相邻）
  const weld = new Map();
  const points = [];
  const remap = polygon.map(point => {
    const key = point.join('/');
    if (!weld.has(key)) { weld.set(key, points.length); points.push(point); }
    return weld.get(key);
  });
  const uniqueFaces = new Map();
  for (const face of rawFaces) {
    const mapped = face.map(i => remap[i]);
    if (mapped.some((value, k) => mapped.indexOf(value) !== k)) continue;
    uniqueFaces.set(mapped.slice().sort((a, b) => a - b).join('/'), mapped);
  }
  return { points, faces: [...uniqueFaces.values()] };
}
