export function cutPlane(box,axis,slider,invert) {
  const fraction=Math.max(0,Math.min(1,slider/1000));
  return {axis,value:box.min[axis]+box.spans[axis]*fraction,invert,epsilon:box.size*1e-8};
}

// 按模型坐标直接构造切面。不向任何工件边缘夹取：
// 当切面超出某一版范围时，该版 section() 自然得到空交线，而不是被悄悄移回边缘。
export function explicitPlane(axis,value,invert,box) {
  return {axis,value,invert,epsilon:box.size*1e-8};
}

// 滑块 0..1000 -> 基准件轴向上的模型坐标。
export function sliderToValue(box,axis,slider) {
  const fraction=Math.max(0,Math.min(1,slider/1000));
  return box.min[axis]+box.spans[axis]*fraction;
}

export function valueToSlider(box,axis,value) {
  if(!(box.spans[axis]>0)) return 0;
  return (value-box.min[axis])/box.spans[axis]*1000;
}
