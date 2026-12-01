// 滑块仍按当前包围盒取比例，但切位以设备坐标绝对值保存，
// 校准后切位保持原值；移出工件时自然没有交线。
export function cutPlane(box,axis,slider,invert) {
  const fraction=Math.max(0,Math.min(1,slider/1000));
  return planeFromValue(box,axis,box.min[axis]+box.spans[axis]*fraction,invert);
}
export function planeFromValue(box,axis,value,invert) {
  return {axis,value,invert,epsilon:box.size*1e-8};
}
