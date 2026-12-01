import { STATE_INFO, STATE_HINTS } from '../core/face-state.js';

function row(item,{onLocate=null,showButton=false}={}) {
  const entry=document.createElement('li');
  entry.dataset.state=item.state;
  entry.append(`${item.reference} · 面 #${item.faceIndex+1}`);
  const tag=document.createElement('span');
  tag.className=`tag ${item.state}`;
  tag.textContent=(STATE_INFO[item.state]??STATE_INFO.removed).label;
  entry.append(tag);
  if(showButton) {
    const locate=document.createElement('button');
    locate.type='button';
    locate.textContent=item.emphasis?'已定位':'在 3D 中定位';
    locate.setAttribute('aria-pressed',String(item.emphasis));
    locate.onclick=()=>onLocate(item.faceIndex);
    entry.append(locate);
  }
  if(item.state!=='visible') {
    const hint=document.createElement('p');
    hint.className='row-hint';
    hint.textContent=STATE_HINTS[item.state];
    entry.append(hint);
  }
  return entry;
}

export function renderInspector(target,{selection,items,group,notice,onLocate}) {
  const title=target.querySelector('#inspect-title');
  const note=target.querySelector('#inspect-note');
  const list=target.querySelector('#inspect-list');
  if(!selection||!items.length) {
    target.hidden=true; note.textContent=''; list.replaceChildren();
    return;
  }
  target.hidden=false;
  list.replaceChildren();

  if(selection.kind==='face') {
    const item=items[0];
    title.textContent='定位原面';
    note.textContent=notice||`点中的三角面在当前剖线上贡献下列线段，来源为 ${item.reference}。`;
    list.append(row(item));
    return;
  }

  title.textContent='全部来源面';
  const count=group?group.sources.length:0;
  note.textContent=notice||(count>1
    ?`这段交线被 ${count} 张源面重合投到同一位置；普通预览与交线长仍只计一份。逐张选择可在 3D 中定位。`
    :'这段交线由 1 张源面贡献。逐张选择可在 3D 中定位。');
  for(const item of items) {
    const entry=row(item,{onLocate,showButton:true});
    list.append(entry);
  }
}
