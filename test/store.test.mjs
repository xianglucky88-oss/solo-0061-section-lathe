import { test } from 'node:test';
import assert from 'node:assert/strict';

// section-store 内部使用全局 Worker，这里用最小假实现替换，
// 可控制回传时机与内容，专门验证三态与过期隔离。
const posted = [];
let installedHandler = null;
class FakeWorker {
  constructor(url) {
    this.url = String(url);
    posted.length = 0;
  }
  set onmessage(handler) {
    installedHandler = handler;
  }
  get onmessage() {
    return installedHandler;
  }
  postMessage(message) {
    posted.push(message);
  }
  terminate() {}
}
globalThis.Worker = FakeWorker;

const { sectionStore } = await import('../web/ui/section-store.js');

const model = { box: {}, faces: 3 };
const planeA = { axis: 1, value: 1, epsilon: 1e-8 };
const planeB = { axis: 1, value: 2, epsilon: 1e-8 };

test('初始为 pending；确认有交线后 ready，确认无交线后 empty', async () => {
  const store = sectionStore('about:blank');
  const seen = [];
  store.subscribe((state) => seen.push(state.kind));
  store.setModel(model);
  assert.equal(store.getState().kind, 'pending');

  store.request(planeA);
  const idA = posted.at(-1).id;
  // 编号不匹配的迟到消息不能改变状态。
  installedHandler({ data: { type: 'section', id: idA + 999, segments: [] } });
  assert.equal(store.getState().kind, 'pending');

  installedHandler({ data: { type: 'section', id: idA, segments: [] } });
  assert.equal(store.getState().kind, 'empty');

  store.request(planeB);
  const idB = posted.at(-1).id;
  const segments = [
    [[0, 0], [1, 1]],
  ];
  installedHandler({ data: { type: 'section', id: idB, segments } });
  assert.equal(store.getState().kind, 'ready');
  assert.deepEqual(store.getState().segments, segments);
  assert.ok(seen.includes('pending') && seen.includes('empty') && seen.includes('ready'));
});

test('过期结果（旧编号、或非 pending 时到达）不会覆盖当前层', () => {
  const store = sectionStore('about:blank');
  store.setModel(model);
  store.request(planeA);
  const idA = posted.at(-1).id;
  store.request(planeB); // 新一代，A 已过时
  const idB = posted.at(-1).id;
  const stale = [
    [[9, 9], [8, 8]],
  ];
  // 旧层位 A 的结果迟到：必须被丢弃。
  installedHandler({ data: { type: 'section', id: idA, segments: stale } });
  assert.equal(store.getState().kind, 'pending');
  // B 确认。
  installedHandler({
    data: { type: 'section', id: idB, segments: [[[0, 0], [1, 1]]] },
  });
  const confirmed = store.getState();
  assert.equal(confirmed.kind, 'ready');
  // 确认后又有同编号的迟到消息，不得重复或改写状态机（state 已非 pending）。
  installedHandler({ data: { type: 'section', id: idB, segments: stale } });
  assert.equal(store.getState(), confirmed);
  assert.deepEqual(store.getState().segments, [[[0, 0], [1, 1]]]);
});

test('换件使所有在途结果作废，并回到 pending', () => {
  const store = sectionStore('about:blank');
  store.setModel(model);
  store.request(planeA);
  const idA = posted.at(-1).id;
  const other = { box: {}, faces: 9 };
  store.setModel(other);
  assert.equal(store.getState().kind, 'pending');
  // 旧模型的迟到结果不能影响新模型。
  installedHandler({ data: { type: 'section', id: idA, segments: [[[0, 0], [1, 1]]] } });
  assert.equal(store.getState().kind, 'pending');
});

test('只有 ready 状态可下载；pending 与 empty 都被 downloadSection 拦截', async () => {
  let clicked = false;
  let created = null;
  globalThis.Blob = class {
    constructor(parts) {
      this.parts = parts;
    }
  };
  globalThis.URL = {
    createObjectURL: () => 'blob:fake',
    revokeObjectURL: () => {},
  };
  globalThis.document = {
    createElement: () => ({
      click() {
        clicked = true;
      },
      set href(_) {},
      set download(_) {},
    }),
  };
  const { downloadSection } = await import('../web/ui/download.js');
  downloadSection({ kind: 'pending' });
  downloadSection({ kind: 'empty' });
  assert.equal(clicked, false);
  downloadSection({ kind: 'ready', segments: [[[0, 0], [1, 1]]] });
  assert.equal(clicked, true);
  void created;
});
