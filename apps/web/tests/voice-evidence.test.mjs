import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';

const source = await readFile(new URL('../src/features/care/voice-evidence.ts', import.meta.url), 'utf8');
const compiled = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ES2022 } });
const { evidenceFromEvent } = await import(`data:text/javascript;base64,${Buffer.from(compiled.outputText).toString('base64')}`);
const event = (name, result, status = 'succeeded') => ({ type: 'care.tool', name, result: { status, result } });

test('renders successful order results, excluding arbitrary private fields', () => {
  const view = evidenceFromEvent(event('get_order', { order_id: 'ORD-42', status: 'returned', secret: 'private' }));
  assert.equal(view.title, 'Your order');
  assert.deepEqual(view.fields, [{ label: 'Order', value: 'ORD-42' }, { label: 'Order status', value: 'returned' }]);
});
test('never presents failed, missing, or unrelated events as completed work', () => {
  for (const input of [event('get_order', { order_id: 'ORD-42' }, 'failed'), event('unknown', { status: 'done' }), event('get_order', null), event('get_order', []), { type: 'transcript.agent', text: 'I found an order' }]) assert.equal(evidenceFromEvent(input), null);
});
test('uses actual refund values and distinguishes queueing from live handoff', () => {
  const view = evidenceFromEvent(event('get_refund_status', { status: 'processing', amount_cents: 129900, currency: 'USD' }));
  assert.deepEqual(view.fields.at(-1), { label: 'Amount', value: 'USD 1299.00' });
  assert.match(evidenceFromEvent(event('escalate_to_human', { status: 'pending' })).description, /does not mean a person has joined/);
});
