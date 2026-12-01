import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Worker } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';
import { meshModel } from '../web/core/mesh.js';
import { demoMesh } from '../web/core/demo.js';
import { cutPlane } from '../web/core/plane.js';
import { section } from '../web/core/section.js';

const workerUrl = fileURLToPath(new URL('../web/core/section-worker.js', import.meta.url));

// 基于请求/应答编号的简单封装。
function startWorker() {
  const worker = new Worker(workerUrl);
  let nextId = 0;
  const pending = new Map();
  worker.on('message', (message) => pending.get(message.id)?.(message));
  return {
    post(message) {
      const id = ++nextId;
      return new Promise((resolve, reject) => {
        pending.set(id, (reply) => {
          pending.delete(id);
          resolve(reply);
        });
        worker.once('error', reject);
        worker.postMessage({ ...message, id });
      });
    },
    raw: worker,
    terminate: () => worker.terminate(),
  };
}

test('worker 对最新请求给出与逐面扫描一致的结果', async () => {
  const worker = startWorker();
  const model = meshModel(demoMesh());
  await worker.post({ type: 'model', model });
  const plane = cutPlane(model.box, 1, 470, false);
  const reply = await worker.post({ type: 'section', plane });
  assert.equal(reply.type, 'section');
  assert.deepEqual(reply.segments, section(model, plane));
  await worker.terminate();
});

test('快速反拖时旧层位结果被丢弃，只有最新层位回传', async () => {
  const worker = new Worker(workerUrl);
  const model = meshModel(demoMesh());
  const messages = [];
  const done = new Promise((resolve) => {
    worker.on('message', (message) => {
      if (message.type !== 'section') return;
      messages.push(message);
      if (message.id === 5) {
        worker.terminate().then(resolve);
      }
    });
  });
  worker.postMessage({ type: 'model', id: 1, model });
  const planes = [100, 800, 250, 640].map((slider) => cutPlane(model.box, 1, slider, false));
  planes.forEach((plane, index) => worker.postMessage({ type: 'section', id: index + 2, plane }));
  await done;
  // 最后一代（id=5）必然回传，且内容与逐面扫描一致。
  const last = messages.find((message) => message.id === 5);
  assert.ok(last);
  assert.deepEqual(last.segments, section(model, planes[3]));
  // 任何回传的结果都必须与其编号对应的请求匹配，旧结果不会冒充新层位。
  for (const message of messages) {
    assert.deepEqual(message.segments, section(model, planes[message.id - 2]));
  }
  assert.equal(messages.filter((message) => message.id === 5).length, 1);
});

test('换件后上一模型的计算作废', async () => {
  const worker = startWorker();
  const first = meshModel(demoMesh());
  await worker.post({ type: 'model', model: first });
  const second = meshModel(demoMesh());
  await worker.post({ type: 'model', model: second });
  const plane = cutPlane(second.box, 2, 500, false);
  const reply = await worker.post({ type: 'section', plane });
  assert.deepEqual(reply.segments, section(second, plane));
  await worker.terminate();
});
