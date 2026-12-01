// 独立验证容差差异算法。运行：node --check 后由 node 直接执行（纯 ES 模块）。
import { sectionDifference } from '../web/core/difference.js';

let failures = 0;
function approx(actual, expected, eps = 1e-7) {
  return Math.abs(actual - expected) <= eps;
}
function check(name, condition, detail = '') {
  if (condition) console.log(`PASS ${name}`);
  else { failures += 1; console.error(`FAIL ${name} ${detail}`); }
}
function total(segments) {
  return segments.reduce((sum, [a, b]) => sum + Math.hypot(b[0] - a[0], b[1] - a[1]), 0);
}

// 1. 完全重合的两版：任何容差下都没有超差段。
{
  const line = [[[0, 0], [10, 0]]];
  const d = sectionDifference(line, line.map(s => s.map(p => [...p])), 0.1);
  check('重合线段无差异', d.oldOnly.length === 0 && d.newOnly.length === 0);
}

// 2. 平行偏移：距离小于容差判一致；大于容差则整段双方都多出。
{
  const oldS = [[[0, 0], [10, 0]]];
  const within = [[[0, 0.2], [10, 0.2]]];
  const ok = sectionDifference(oldS, within, 0.5);
  check('平行偏移在容差内一致', ok.oldOnly.length === 0 && ok.newOnly.length === 0);

  const beyond = [[[0, 2], [10, 2]]];
  const bad = sectionDifference(oldS, beyond, 0.5);
  check('平行偏移超差：双方各报整段',
    bad.oldOnly.length === 1 && bad.newOnly.length === 1 &&
    approx(total(bad.oldOnly), 10, 1e-6) && approx(total(bad.newOnly), 10, 1e-6));
}

// 3. 中段偏离：新版两端与旧版完全贴合，只有中部拱起。
//    期望只有真正越过容差的中段被标记，两端（仍在容差内）不报。
{
  const oldS = [[[0, 0], [10, 0]]];
  // 两端沿 x 轴贴合，中间两段斜升到 y=2 再回落。
  const bump = [
    [[0, 0], [2, 0]],
    [[2, 0], [3.5, 2]],
    [[3.5, 2], [6.5, 2]],
    [[6.5, 2], [8, 0]],
    [[8, 0], [10, 0]],
  ];
  const d = sectionDifference(oldS, bump, 0.5, 1e-9);
  check('中段偏离：旧版只报中间超差子段', d.oldOnly.length >= 1);
  const starts = d.oldOnly.map(([a]) => a[0]), ends = d.oldOnly.map(([, b]) => b[0]);
  const minStart = Math.min(...starts), maxEnd = Math.max(...ends);
  // 斜升段 y = 2*(x-2)/1.5。到斜段的点-线距离达到 0.5 时，
  // 法向解 x=2.375 再叠加圆盘切向分量 0.25，真正越界点 x=2.625；右端对称 7.375。
  check('中段标记从真正越界位置开始', approx(minStart, 2.625, 0.02) && approx(maxEnd, 7.375, 0.02),
    `got ${minStart.toFixed(3)}..${maxEnd.toFixed(3)}`);
  check('中段偏离：贴合的两端不被标记', minStart > 2.2 && maxEnd < 7.8);
  check('超差总长等于中段越界长度', approx(total(d.oldOnly), 7.375 - 2.625, 0.05),
    `got ${total(d.oldOnly).toFixed(3)}`);
}

// 4. 只在一版出现的开放线：整段如实记为该版多出。
{
  const oldS = [[[0, 0], [5, 0]]];
  const newS = [[[20, 20], [25, 20]]];
  const d = sectionDifference(oldS, newS, 0.5);
  check('仅旧版出现的线记为 oldOnly', d.oldOnly.length === 1 && approx(total(d.oldOnly), 5, 1e-6));
  check('仅新版出现的线记为 newOnly', d.newOnly.length === 1 && approx(total(d.newOnly), 5, 1e-6));
}

// 5. 长短不同但相互覆盖在容差内：伸出的部分才标记（端点圆盘容差会再吃掉 tol 长度）。
{
  const oldS = [[[0, 0], [10, 0]]];
  const newS = [[[2, 0], [12, 0]]];
  const d = sectionDifference(oldS, newS, 0.5);
  // 旧线 [0,2] 伸出，其中 [1.5,2] 在新线端点圆盘内，超差长度 1.5。
  check('旧线伸出段被标记', d.oldOnly.length === 1 && approx(total(d.oldOnly), 1.5, 1e-6));
  check('新线伸出段被标记', d.newOnly.length === 1 && approx(total(d.newOnly), 1.5, 1e-6));

  // 容差趋近 0 时伸出长度趋近真实差值 2。
  const exact = sectionDifference(oldS, newS, 1e-9, 1e-12);
  check('零容差下伸出长度等于真实差值', approx(total(exact.oldOnly), 2, 1e-6) && approx(total(exact.newOnly), 2, 1e-6));
}

// 6. 三角划分不同：一条整线对两条半线，共线重合时应无差异。
{
  const oldS = [[[0, 0], [10, 0]]];
  const newS = [[[0, 0], [5, 0]], [[5, 0], [10, 0]]];
  const d = sectionDifference(oldS, newS, 0.1);
  check('分段不同但共线重合判一致', d.oldOnly.length === 0 && d.newOnly.length === 0);
}

// 7. 垂直相交短线：交点附近在容差内，其余部分各自超出。
{
  const oldS = [[[0, 0], [10, 0]]];
  const newS = [[[5, -3], [5, 3]]];
  const d = sectionDifference(oldS, newS, 0.5);
  // 新线仅 y∈[-0.5,0.5] 长度 1 被覆盖，超出总长 6-1=5。
  check('垂直线仅交点邻域被覆盖', approx(total(d.newOnly), 5, 0.05), `got ${total(d.newOnly).toFixed(3)}`);
  // 旧线仅 x∈[4.5,5.5] 长度 1 被覆盖，超出 9。
  check('水平线仅交点邻域被覆盖', approx(total(d.oldOnly), 9, 0.05), `got ${total(d.oldOnly).toFixed(3)}`);
}

// 8. 零容差：仅精确共线重合才一致。
{
  const oldS = [[[0, 0], [10, 0]]];
  const shifted = [[[0, 1e-6], [10, 1e-6]]];
  const d = sectionDifference(oldS, shifted, 0, 1e-12);
  check('零容差下微小偏移也超差', total(d.oldOnly) > 9.9 && total(d.newOnly) > 9.9);
}

console.log(failures ? `\n${failures} 项失败` : '\n全部通过');
process.exit(failures ? 1 : 0);
