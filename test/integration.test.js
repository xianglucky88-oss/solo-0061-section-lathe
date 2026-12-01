import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { readFileSync } from 'node:fs';

function stub2d() {
  return new Proxy({}, { get:(t,prop)=>{
    if(prop==='canvas') return { width:850,height:380 };
    return ()=>{};
  }, set:()=>true });
}
test('application wires material map, probes, plane moves and inversion', async ()=>{
  const html=readFileSync(new URL('../web/index.html',import.meta.url),'utf8');
  const dom=new JSDOM(html,{ runScripts:'outside-only', pretendToBeVisual:true, url:'http://127.0.0.1:8161/' });
  const { window }=dom;
  // WebGL2 is unavailable in jsdom: glView must fail gracefully. 2D contexts get a recording stub.
  window.HTMLCanvasElement.prototype.getContext=function(type){ return type==='webgl2'?null:stub2d(); };
  window.HTMLCanvasElement.prototype.getBoundingClientRect=function(){ return {left:0,top:0,width:this.width||850,height:this.height||380}; };
  window.URL.createObjectURL=()=>'blob:stub'; window.URL.revokeObjectURL=()=>{};
  window.HTMLAnchorElement.prototype.click=function(){};
  global.document=window.document; global.window=window;
  global.HTMLCanvasElement=window.HTMLCanvasElement; global.MouseEvent=window.MouseEvent; global.Event=window.Event;
  await import(`../web/main.js?bust=${Date.now()}`);
  const $=id=>window.document.getElementById(id);
  const material=$('material'), probeList=$('probe-list');
  assert.ok($('status').textContent.includes('样件已就绪'));
  assert.ok($('part-count').textContent.includes('2 个独立零件'));
  // Probe click on the body annulus (model ~[30,0]), a solid ring rather than the central cavity.
  material.dispatchEvent(new window.MouseEvent('click',{ clientX:551, clientY:190, bubbles:true }));
  assert.equal(probeList.querySelectorAll('.probe-card').length,1);
  assert.ok(probeList.textContent.includes('实料'));
  // Move the cut plane: everything refreshes.
  $('offset').value=800; $('offset').dispatchEvent(new window.Event('input',{bubbles:true}));
  assert.ok($('coordinate').textContent);
  // Flip the retained side; the probe survives and recomputes.
  $('invert').checked=true; $('invert').dispatchEvent(new window.Event('input',{bubbles:true}));
  assert.equal(probeList.querySelectorAll('.probe-card').length,1);
  // Change the minimum thickness.
  $('minimum').value='10'; $('minimum').dispatchEvent(new window.Event('input',{bubbles:true}));
  assert.ok($('status').textContent);
  // Switching axis clears probes.
  $('axis').value='0'; $('axis').dispatchEvent(new window.Event('input',{bubbles:true}));
  assert.equal(probeList.querySelectorAll('.probe-card').length,0);
  assert.ok($('export-material').textContent.includes('料厚图'));
});
