import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildAxisIndex } from '../web/core/axis-index.js';
import { sectionEngine } from '../web/core/section-engine.js';
import { section } from '../web/core/section.js';
import { cutPlane } from '../web/core/plane.js';
import { meshModel } from '../web/core/mesh.js';
import { demoMesh } from '../web/core/demo.js';

// 带种子的伪随机数，保证测试可复现。
function mulberry32(seed) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randomModel(seed, faces = 400, vertices = 150) {
  const rand = mulberry32(seed);
  const picks = [];
  const coords = [-3, -1, 0, 0.5, 1, 2.5]; // 刻意制造跨面共享的坐标
  const points = Array.from({ length: vertices }, () => [
    coords[Math.floor(rand() * coords.length)] + (rand() - 0.5) * 0.02,
    coords[Math.floor(rand() * coords.length)] + (rand() - 0.5) * 0.02,
    coords[Math.floor(rand() * coords.length)] + (rand() - 0.5) * 0.02,
  ]);
  const faceList = [];
  for (let i = 0; i < faces; i++) {
    const a = Math.floor(rand() * vertices);
    let b = Math.floor(rand() * vertices);
    let c = Math.floor(rand() * vertices);
    if (b === a) b = (b + 1) % vertices;
    if (c === a || c === b) c = (c + 2) % vertices;
    faceList.push([a, b, c]);
  }
  return meshModel({ vertices: points, faces: faceList });
}

test('索引选中的面与暴力区间重叠判定完全一致（含端点、间隙、越界值）', () => {
  const rand = mulberry32(42);
  const intervals = Array.from({ length: 300 }, () => {
    const a = rand() * 10 - 5;
    const b = rand() * 10 - 5;
    return [Math.min(a, b), Math.max(a, b)];
  });
  const epsilon = 1e-7;
  const triangles = intervals.map(([lo, hi]) => [
    [lo, 0, 0],
    [hi, 0, 0],
    [(lo + hi) / 2, 1, 0],
  ]);
  const index = buildAxisIndex(triangles, 0, epsilon);
  const values = [-100, ...intervals.flat(), ...intervals.flatMap(([lo, hi]) => [lo - epsilon, hi + epsilon, (lo + hi) / 2]), 42];
  // 间隙值：取相邻端点之间的中点。
  const ends = [...new Set(intervals.flatMap(([lo, hi]) => [lo - epsilon, hi + epsilon]))].sort((a, b) => a - b);
  for (let i = 0; i < ends.length - 1; i++) values.push((ends[i] + ends[i + 1]) / 2);
  for (const value of values) {
    const expected = intervals
      .map(([lo, hi], face) => (lo - epsilon <= value && value <= hi + epsilon ? face : -1))
      .filter((face) => face >= 0);
    assert.deepEqual(index.query(value), expected, `value=${value}`);
  }
});

test('引擎结果与逐面扫描在大量随机层位、三个轴上完全相同', async () => {
  for (const seed of [1, 7, 99]) {
    const model = randomModel(seed);
    const engine = sectionEngine(model, { chunkSize: 37 });
    for (const axis of [0, 1, 2]) {
      for (let slider = 0; slider <= 1000; slider += 13) {
        const plane = cutPlane(model.box, axis, slider, false);
        const expected = section(model, plane);
        const actual = await engine.compute(plane);
        assert.deepEqual(actual, expected, `seed=${seed} axis=${axis} slider=${slider}`);
      }
    }
  }
});

test('演示样件逐层位与逐面扫描一致（含 invert 与边界滑块）', async () => {
  const model = meshModel(demoMesh());
  const engine = sectionEngine(model);
  for (const axis of [0, 1, 2]) {
    for (const slider of [0, 1, 250, 470, 500, 777, 999, 1000]) {
      for (const invert of [false, true]) {
        const plane = cutPlane(model.box, axis, slider, invert);
        assert.deepEqual(await engine.compute(plane), section(model, plane));
      }
    }
  }
});

test('掠过顶点、沿边、整面共面时沿用现有交线规则', () => {
  // 两个三角形共享一条边；再加一个整体落在平面上的面。
  const vertices = [
    [0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0.5, 0, 1],
  ];
  const faces = [
    [0, 1, 4], // 边 0-1 在平面 y=0 上
    [1, 3, 4], // 顶点 1 在平面上，另两点同侧上方 -> 无交线
    [0, 2, 3], // 整体在平面 y=0 上 -> 共面，不计交线
  ];
  const model = meshModel({ vertices, faces });
  const epsilon = model.box.size * 1e-8;
  const plane = { axis: 1, value: 0, invert: false, epsilon };
  const engine = sectionEngine(model);
  const expected = section(model, plane);
  return engine.compute(plane).then((actual) => {
    assert.deepEqual(actual, expected);
    // 共享边产生一条交线，共面面不产生交线。
    assert.equal(actual.length, 1);
  });
});

test('epsilon 边界（顶点恰好在容差带上）与逐面扫描一致', () => {
  const vertices = [
    [0, 0, 0], [1, 0, 0], [0, 0, 1],
  ];
  const model = meshModel({ vertices, faces: [[0, 1, 2]] });
  const epsilon = model.box.size * 1e-8;
  const engine = sectionEngine(model);
  for (const delta of [-epsilon, 0, epsilon, epsilon * 1.5]) {
    const plane = { axis: 1, value: delta, invert: false, epsilon };
    return engine.compute(plane).then((actual) => {
      assert.deepEqual(actual, section(model, plane), `delta=${delta}`);
    });
  }
});

test('远离平面的面不增加处理量：候选数只与相交面数相关', () => {
  const rand = mulberry32(123);
  // 平面 y≈0 附近的 8 个小三角面。
  const vertices = [];
  const faces = [];
  for (let i = 0; i < 8; i++) {
    const base = vertices.length;
    vertices.push([rand(), rand() * 0.01, rand()], [rand() + 1, rand() * 0.01, rand()], [rand(), rand() * 0.01, rand() + 1]);
    faces.push([base, base + 1, base + 2]);
  }
  const distantCounts = [0, 5000, 20000];
  const seen = [];
  for (const distant of distantCounts) {
    const points = vertices.slice();
    const faceList = faces.slice();
    for (let i = 0; i < distant; i++) {
      const base = points.length;
      // 全部位于 y=1000 附近，远离 y=0 的平面。
      points.push([rand(), 1000 + rand(), rand()], [rand() + 1, 1000 + rand(), rand()], [rand(), 1000 + rand(), rand() + 1]);
      faceList.push([base, base + 1, base + 2]);
    }
    const model = meshModel({ vertices: points, faces: faceList });
    const index = buildAxisIndex(model.triangles, 1, model.box.size * 1e-8);
    const candidates = index.query(0.005);
    seen.push(candidates.length);
    assert.ok(candidates.every((face) => face < 8), '远处的面不应进入候选集');
  }
  assert.equal(new Set(seen).size, 1, '无论远处有多少面，候选数量保持不变');
  // 空层位（任何面都碰不到的间隙值）候选为零。
  const model = meshModel(demoMesh());
  const index = buildAxisIndex(model.triangles, 1, model.box.size * 1e-8);
  assert.deepEqual(index.query(model.box.max[1] + 100), []);
});

test('单轴范围为零的扁平网格仍与逐面扫描一致', async () => {
  const vertices = [
    [0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1],
  ];
  const model = meshModel({ vertices, faces: [[0, 1, 2], [0, 2, 3]] });
  const engine = sectionEngine(model);
  for (const axis of [0, 1, 2]) {
    const plane = cutPlane(model.box, axis, 500, false);
    assert.deepEqual(await engine.compute(plane), section(model, plane));
  }
});

test('中止信号在分批边界生效，预中止与运行中中止都返回 null', async () => {
  const model = randomModel(5, 5000, 1000);
  const engine = sectionEngine(model, { chunkSize: 8 });
  const preAborted = new AbortController();
  preAborted.abort();
  assert.equal(await engine.compute(cutPlane(model.box, 1, 500, false), { signal: preAborted.signal }), null);

  const controller = new AbortController();
  const running = engine.compute(cutPlane(model.box, 0, 333, false), { signal: controller.signal });
  controller.abort();
  assert.equal(await running, null);
});
