import { sectionEngine } from '../core/section-engine.js';

// 主界面与后台计算之间的协调层。
// 状态只有三种：
//   pending —— 最新层位尚未算好，二维图与下载均不可当作当前结果；
//   empty   —— 已逐面确认当前平面没有交线；
//   ready   —— 当前层位的交线已经确认。
// 任何过期结果都不会覆盖更新的层位，也不会被下载。
export function sectionStore(workerUrl) {
  let worker = null;
  let fallback = null;
  let token = 0;
  let state = { kind: 'pending' };
  let model = null;
  const listeners = new Set();
  const notify = () => {
    for (const listener of listeners) listener(state);
  };
  try {
    worker = new Worker(workerUrl, { type: 'module' });
    worker.onmessage = (event) => {
      const message = event.data;
      if (message.type === 'section' && message.id === token && state.kind === 'pending') {
        state = message.segments.length
          ? { kind: 'ready', segments: message.segments }
          : { kind: 'empty' };
        notify();
      }
    };
    worker.onerror = () => {
      // Worker 运行失败时退化为界面线程分批计算，状态机规则保持不变。
      worker?.terminate();
      worker = null;
      fallback = model ? sectionEngine(model) : null;
    };
  } catch {
    worker = null;
  }
  const runFallback = async (id, plane) => {
    if (!fallback) return;
    const segments = await fallback.compute(plane);
    if (id !== token) return;
    state = segments.length ? { kind: 'ready', segments } : { kind: 'empty' };
    notify();
  };
  return {
    subscribe(listener) {
      listeners.add(listener);
      listener(state);
      return () => listeners.delete(listener);
    },
    getState() {
      return state;
    },
    setModel(next) {
      model = next;
      token += 1;
      state = { kind: 'pending' };
      if (worker) worker.postMessage({ type: 'model', id: token, model });
      fallback = worker ? null : sectionEngine(model);
      notify();
    },
    request(plane) {
      const id = ++token;
      state = { kind: 'pending' };
      if (worker) worker.postMessage({ type: 'section', id, plane });
      else runFallback(id, plane);
      notify();
    },
  };
}
