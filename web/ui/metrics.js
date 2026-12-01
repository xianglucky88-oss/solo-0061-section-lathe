export function metrics(target,model,arrangement,solution) {
  const rows=[
    ['零件数',model.partCount],
    ['三角面',model.faces],
    ['截面区域',arrangement.faces.length],
    ['重叠区域',arrangement.faces.filter(face=>face.overlap).length],
    ['接合界面',arrangement.interfaces.length],
    ['排线状态',solution.ok?'已分配':'配不出'],
  ];
  target.replaceChildren(...rows.flatMap(([label,value])=>{
    const key=document.createElement('dt'), item=document.createElement('dd');
    key.textContent=label; item.textContent=String(value); return [key,item];
  }));
}
