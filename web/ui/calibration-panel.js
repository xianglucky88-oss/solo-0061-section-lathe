// 编号量测点对的录入表格：每行一组工件坐标与设备坐标（逗号/空格分隔）。
const MIN_PAIRS=5;
function parseTriplet(text) {
  const parts=text.split(/[,\s]+/).map(s=>s.trim()).filter(Boolean).map(Number);
  return parts.length===3&&parts.every(Number.isFinite)?parts:null;
}
export function calibrationPanel({body,addButton,removeButton,calibrateButton,resetButton,status,onCalibrate,onReset,initialRows=6}) {
  let rows=initialRows;
  function render() {
    const values=[...body.querySelectorAll('tr')].map(row=>[...row.querySelectorAll('input')].map(input=>input.value));
    body.replaceChildren();
    for(let i=0;i<rows;i++) {
      const tr=document.createElement('tr');
      const id=document.createElement('td'); id.textContent=String(i+1);
      tr.append(id);
      for(const column of[0,1]) {
        const td=document.createElement('td'); const input=document.createElement('input');
        input.type='text'; input.autocomplete='off'; input.placeholder='x, y, z';
        input.setAttribute('aria-label',column===0?`第 ${i+1} 对工件坐标`:`第 ${i+1} 对设备坐标`);
        input.value=values[i]?.[column]??'';
        td.append(input); tr.append(td);
      }
      body.append(tr);
    }
    removeButton.disabled=rows<=MIN_PAIRS;
  }
  function readPairs() {
    const pairs=[]; const bad=[];
    [...body.querySelectorAll('tr')].forEach((row,index)=>{
      const inputs=row.querySelectorAll('input');
      const part=parseTriplet(inputs[0].value), device=parseTriplet(inputs[1].value);
      if(!part||!device) bad.push(index+1); else pairs.push({index,part,device});
    });
    return {pairs,bad};
  }
  function setStatus(text,kind='') {
    status.textContent=text; status.dataset.kind=kind;
  }
  addButton.onclick=()=>{ rows++; render(); };
  removeButton.onclick=()=>{ if(rows>MIN_PAIRS){ rows--; render(); } };
  calibrateButton.onclick=()=>{
    const {pairs,bad}=readPairs();
    if(bad.length) { setStatus(`第 ${bad.join('、')} 行坐标无效或不完整，每行需要三个数字。`,'error'); return; }
    if(pairs.length<MIN_PAIRS) { setStatus(`至少需要 ${MIN_PAIRS} 对量测点。`,'error'); return; }
    onCalibrate(pairs,setStatus);
  };
  resetButton.onclick=onReset;
  render();
  return {readPairs,setStatus,render,MIN_PAIRS};
}
