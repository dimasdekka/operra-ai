import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import assert from 'node:assert/strict';

const read=(file)=>readFileSync(new URL(`../src/${file}`,import.meta.url),'utf8');
const css=read('styles/surface-elevation.css');
const review=read('features/collect/customer-review.tsx');

test('workflow cards have an explicit solid surface, border and elevation',()=>{
  const panel=css.match(/\.operra-panel\s*\{([^}]+)\}/)?.[1];
  assert.ok(panel);
  assert.match(panel,/background-color:\s*var\(--surface\)/);
  assert.match(panel,/border:\s*1px solid var\(--panel-border\)/);
  assert.match(css,/border-width:\s*1px/);
  assert.doesNotMatch(css,/border(?:-width)?:\s*2px/);
  assert.match(panel,/box-shadow:\s*var\(--panel-rim\), var\(--panel-shadow\)/);
  for(const file of ['collect/collect-workspace.tsx','sales/sales-workspace.tsx','collect/customer-portal.tsx']){
    assert.match(read(`features/${file}`),/operra-panel/);
  }
});

test('customer responses distinguish the lane, individual cards and reply area',()=>{
  assert.match(review,/<article className="operra-panel/);
  assert.match(review,/operra-review-lane/);
  assert.match(review,/operra-reply-well/);
  assert.match(review,/data-status=\{request.status\}/);
  assert.match(css,/\.operra-request-status\[data-status="accepted"\]/);
  assert.match(css,/\.operra-request-status\[data-status="declined"\]/);
});

test('light panel outline has useful contrast and high-contrast mode keeps borders',()=>{
  const light=css.match(/\.operra-editorial,[\s\S]*?--panel-border:\s*(#[\da-f]{6})/i)?.[1];
  assert.ok(light);
  const luminance=(hex)=>{
    const channels=hex.slice(1).match(/../g).map(v=>parseInt(v,16)/255)
      .map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
    return .2126*channels[0]+.7152*channels[1]+.0722*channels[2];
  };
  assert.ok(1.05/(luminance(light)+.05)>=3,'White cards need at least 3:1 outline contrast');
  assert.match(css,/@media \(forced-colors: active\)/);
  assert.match(css,/border-color:\s*CanvasText/);
  assert.match(css,/:not\(\.border-border-error-default\)/);
  assert.match(css,/:not\(\[role="alert"\]\)/);
});

test('overview and configuration panels share elevation without heavy nested task shadows',()=>{
  for(const file of ['workspace/company-overview.tsx','workspace/department-workspace.tsx','care/care-context-editor.tsx','care/care-workspace.tsx']){
    assert.match(read(`features/${file}`),/operra-panel/);
  }
  assert.match(read('features/collect/collect-workspace.tsx'),/<article key=\{task.id\} className="operra-reply-well/);
  assert.match(read('features/sales/resolve-followup-form.tsx'),/operra-reply-well/);
});
