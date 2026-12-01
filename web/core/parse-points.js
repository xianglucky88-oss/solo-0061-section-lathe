// 把操作者输入的尺寸文本解析成（轴向位置，半径）点列。
// 每行一个点，也接受“（0，4）、（1，4）”这样的连写；# 之后为注释。
export function parsePoints(text) {
  const normalized=text
    .replace(/#[^\n]*/g,'')
    .replace(/[（），、−．]/g,ch=>({'（':'(', '）':')', '，':',', '、':',', '−':'-', '．':'.'}[ch]));
  const tokens=normalized.match(/[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/g);
  if(!tokens) throw new Error('请输入轮廓点：每行一个“轴向位置, 半径”。');
  if(tokens.length%2) throw new Error(`数值个数为奇数（${tokens.length} 个）：每个轮廓点需要轴向位置和半径两个数。`);
  if(tokens.length<6) throw new Error('轮廓至少需要 3 个点。');
  if(tokens.length>8000) throw new Error('轮廓点最多支持 4000 个。');
  const points=[];
  for(let index=0;index<tokens.length;index+=2) points.push([Number(tokens[index]),Number(tokens[index+1])]);
  return points;
}
