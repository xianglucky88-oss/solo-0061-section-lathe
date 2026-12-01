import { glView } from './gl-view.js';
import { fallbackView } from './fallback-view.js';
const GL='gl',FALLBACK='fallback';
export function meshView(canvas,onModeChange) {
  const host=canvas.parentElement;
  let mode=GL,draw=null,soft=null,state=null,ready=false;
  function ensureFallback() {
    if(!soft) {
      const layer=document.createElement('canvas');
      layer.className='fallback-layer';
      layer.width=canvas.width; layer.height=canvas.height;
      layer.setAttribute('aria-label','软件降级渲染的网格和裁切效果');
      host.appendChild(layer);
      soft=fallbackView(layer);
    }
    host.classList.add('is-fallback');
  }
  function enterFallback() {
    if(mode===FALLBACK) return;
    mode=FALLBACK; ensureFallback();
    if(ready) onModeChange?.(FALLBACK);
    if(state) soft(...state);
  }
  function bindLoss(view) {
    canvas.addEventListener('webglcontextlost',event=>{
      event.preventDefault(); enterFallback();
    });
    canvas.addEventListener('webglcontextrestored',()=>retry());
    return view;
  }
  function createGl() {
    const next=document.createElement('canvas');
    next.id=canvas.id; next.className=canvas.className;
    next.width=canvas.width; next.height=canvas.height;
    next.setAttribute('aria-label','网格和裁切效果');
    host.replaceChild(next,canvas);
    canvas=next;
    const view=bindLoss(glView(canvas));
    if(state) view(...state);
    return view;
  }
  try { draw=bindLoss(glView(canvas)); }
  catch(error) { draw=null; enterFallback(); }
  function retry() {
    if(mode===GL) return true;
    try {
      draw=createGl();
      host.classList.remove('is-fallback');
      mode=GL;
      if(ready) onModeChange?.(GL);
      return true;
    } catch(error) {
      draw=null; ensureFallback();
      if(state) soft(...state);
      return false;
    }
  }
  ready=true;
  return {
    render(model,plane,yaw,pitch) {
      state=[model,plane,yaw,pitch];
      if(mode===GL) {
        try { draw(...state); }
        catch(error) { enterFallback(); }
      }
      if(mode===FALLBACK) soft(...state);
    },
    retry,
    get mode(){ return mode; }
  };
}
