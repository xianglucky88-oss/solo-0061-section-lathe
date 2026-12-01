import { bounds } from './bounds.js';

// 两版剖线共用同一个坐标框：统一比例（模型单位 -> 像素）和同一原点。
// 画布与 SVG 都基于此框放置，保证下载图与屏幕位置一致。
export function sharedFrame(segmentGroups, width, height, margin = 24) {
  const points = segmentGroups.flat().flat();
  if (!points.length) return null;
  const box = bounds(points);
  const availableX = width - margin * 2;
  const availableY = height - margin * 2;
  const scale = Math.min(
    box.spans[0] > 0 ? availableX / box.spans[0] : Infinity,
    box.spans[1] > 0 ? availableY / box.spans[1] : Infinity,
  );
  const pixels = Number.isFinite(scale) && scale > 0 ? scale : availableX / Math.max(box.size, 1);
  const centerX = width / 2;
  const centerY = height / 2;
  return {
    width,
    height,
    scale: pixels,
    box,
    // 模型坐标 -> 画布像素坐标，Y 轴翻转。
    place([x, y]) {
      return [centerX + (x - box.center[0]) * pixels, centerY - (y - box.center[1]) * pixels];
    },
    // SVG 内部 group 的变换，使 group 内可直接写模型坐标。
    groupTransform: `translate(${centerX} ${centerY}) scale(${pixels} ${-pixels}) translate(${-box.center[0]} ${-box.center[1]})`,
  };
}
