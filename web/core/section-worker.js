import { sectionEngine } from './section-engine.js';

// 同时适配浏览器 Web Worker 与 Node worker_threads（测试环境）。
// Node 侧通过动态 import 取得 parentPort；浏览器中该 import 会失败并回落到全局接口。
async function makeHost() {
  try {
    const threads = await import(/* @vite-ignore */ 'node:worker_threads');
    if (threads.parentPort) {
      return {
        onMessage: (handler) => threads.parentPort.on('message', handler),
        post: (message) => threads.parentPort.postMessage(message),
      };
    }
  } catch {
    // 浏览器环境没有 node: 内置模块，回落到全局 Worker 接口。
  }
  return {
    onMessage: (handler) => {
      globalThis.onmessage = (event) => handler(event.data);
    },
    post: (message) => globalThis.postMessage(message),
  };
}

// 后台线程承担全部几何处理；拖滑块、改轴、换件期间界面线程不再被长计算阻塞。
// 每一代请求带编号，新请求立刻让旧计算在分批边界中止，
// 过期结果即使算完也不会回传。
const host = await makeHost();
let model = null;
let engine = null;
let generation = 0;
let active = null;

function abortActive() {
  if (active) {
    active.controller.abort();
    active = null;
  }
}

host.onMessage(async (message) => {
  if (message.type === 'model') {
    // 换件：上一代计算全部作废。
    generation += 1;
    abortActive();
    model = message.model;
    engine = model ? sectionEngine(model) : null;
    host.post({ type: 'model', id: message.id });
    return;
  }
  if (message.type !== 'section' || !engine) return;
  const id = ++generation;
  abortActive();
  const controller = new AbortController();
  active = { id, controller };
  let segments = null;
  try {
    segments = await engine.compute(message.plane, { signal: controller.signal });
  } catch (error) {
    if (active?.id !== id) return;
    active = null;
    host.post({ type: 'error', id, message: error?.message ?? String(error) });
    return;
  }
  if (active?.id !== id) return; // 已被更新的请求取代，结果过时，丢弃。
  active = null;
  if (segments) host.post({ type: 'section', id, segments });
});
