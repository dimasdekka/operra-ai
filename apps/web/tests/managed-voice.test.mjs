import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';

// Compile in memory so these behavioral tests also run on the project's Node 20.
const source = await readFile(new URL('../src/features/voice/managed-voice-adapter.ts', import.meta.url), 'utf8');
const compiled = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ES2022 } });
const { ManagedVoiceAdapter } = await import(`data:text/javascript;base64,${Buffer.from(compiled.outputText).toString('base64')}`);

let sockets, sources, stopped, states, errors, handlers;
test('spoken words keep spaces, punctuation and contractions readable', async () => {
  const textSource = await readFile(new URL('../src/features/demo/transcript-text.ts', import.meta.url), 'utf8');
  const js = ts.transpileModule(textSource, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ES2022 } }).outputText;
  const { appendSpokenWord } = await import(`data:text/javascript;base64,${Buffer.from(js).toString('base64')}`);
  assert.equal(['Hi,', "I'm", "Operra's", 'AI', 'guide.', "I'll", 'show', 'you.'].reduce(appendSpokenWord, ''), "Hi, I'm Operra's AI guide. I'll show you.");
  assert.equal(['Hello', ',', 'world', '!'].reduce(appendSpokenWord, ''), 'Hello, world!');
  assert.equal(['I', "'m", ' ready', '.'].reduce(appendSpokenWord, ''), "I'm ready.");
  assert.equal(appendSpokenWord('Hello ', 'world'), 'Hello world');
  assert.equal(appendSpokenWord('Hello', ''), 'Hello');
});
class Socket {
  static OPEN = 1;
  readyState = 1;
  bufferedAmount = 0;
  sent = [];
  constructor() { sockets.push(this); }
  send(value) { this.sent.push(JSON.parse(value)); }
  close() { this.readyState = 3; }
  event(value) { this.onmessage({ data: JSON.stringify(value) }); }
}
class Context {
  state = 'running';
  currentTime = 0;
  destination = {};
  audioWorklet = { addModule: async () => {} };
  async resume() {}
  createGain() { return { gain: { value: 1 }, connect() {}, disconnect() {} }; }
  async close() { this.state = 'closed'; }
  createMediaStreamSource() { return { connect() {} }; }
  createBuffer(_, length, rate) { return { duration: length / rate, getChannelData: () => new Float32Array(length) }; }
  createBufferSource() {
    const source = { connect() {}, disconnect() {}, start() {}, stop() {}, onended: null };
    sources.push(source); return source;
  }
}
const stream = () => ({ getTracks: () => [{ stop() { stopped++; } }] });
test('typed questions use the live socket without stopping microphone or playback', async () => {
  const adapter = new ManagedVoiceAdapter();
  try {
    assert.equal(adapter.sendText('Hello'), false);
    await adapter.start('ws://test', 'token', handlers);
    sockets[0].event({ type: 'session.ready' });
    assert.equal(adapter.sendText(' Explain Operra '), true);
    assert.deepEqual(sockets[0].sent.at(-1), { type: 'input.text', text: 'Explain Operra' });
    assert.equal(stopped, 0);
    assert.equal(adapter.sendText(' '), false);
    assert.equal(adapter.sendText('x'.repeat(601)), false);
    adapter.end();
    assert.equal(adapter.sendText('Hello'), false);
  } finally { adapter.dispose(); }
});
beforeEach(() => {
  sockets = []; sources = []; stopped = 0; states = []; errors = [];
  globalThis.WebSocket = Socket;
  globalThis.AudioContext = Context;
  globalThis.AudioWorkletNode = class { port = {}; connect() {} disconnect() {} };
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { mediaDevices: { getUserMedia: async () => stream() } } });
  handlers = { onState: value => states.push(value), onError: value => errors.push(value), onEvent() {} };
});
test('ending while microphone permission is pending never opens a socket', async () => {
  let grant;
  navigator.mediaDevices.getUserMedia = () => new Promise(resolve => { grant = resolve; });
  const adapter = new ManagedVoiceAdapter();
  const starting = adapter.start('ws://test', 'token', handlers);
  await Promise.resolve();
  adapter.end(); grant(stream()); await starting;
  assert.equal(sockets.length, 0);
  assert.equal(stopped, 1);
  assert.deepEqual(errors, []);
});
test('playback remains speaking between chunks until reply.done', async () => {
  const adapter = new ManagedVoiceAdapter();
  try {
    await adapter.start('ws://test', 'token', handlers);
    const socket = sockets[0];
    socket.event({ type: 'session.ready' });
    socket.event({ type: 'reply.started' });
    socket.event({ type: 'reply.audio', data: 'AAA=' });
    sources[0].onended();
    assert.equal(states.at(-1), 'speaking');
    socket.event({ type: 'reply.done' });
    assert.equal(states.at(-1), 'listening');
  } finally { adapter.dispose(); }
});
test('invalid PCM ends the provider session rather than throwing in the event handler', async () => {
  const adapter = new ManagedVoiceAdapter();
  try {
    await adapter.start('ws://test', 'token', handlers);
    sockets[0].event({ type: 'reply.audio', data: 'AA==' });
    assert.equal(errors.length, 1);
    assert.deepEqual(sockets[0].sent, [{ type: 'session.end' }]);
  } finally { adapter.dispose(); }
});
test('an already-ended adapter cannot request microphone access', async () => {
  const adapter = new ManagedVoiceAdapter();
  adapter.end();
  navigator.mediaDevices.getUserMedia = () => assert.fail('unexpected microphone request');
  await adapter.start('ws://test', 'token', handlers);
  assert.equal(sockets.length, 0);
});

test('late provider events cannot restart speaking after end call', async () => {
  const adapter = new ManagedVoiceAdapter();
  try {
    await adapter.start('ws://test', 'token', handlers);
    adapter.end();
    const previousStates = [...states];
    sockets[0].event({ type: 'session.ready' });
    sockets[0].event({ type: 'reply.audio', data: 'AAA=' });
    sockets[0].event({ type: 'reply.done' });
    assert.deepEqual(states, previousStates);
    assert.equal(sources.length, 0);
  } finally { adapter.dispose(); }
});

test('microphone denial explains the recovery step', async () => {
  navigator.mediaDevices.getUserMedia = async () => { throw new DOMException('Denied', 'NotAllowedError'); };
  const adapter = new ManagedVoiceAdapter();
  await adapter.start('ws://test', 'token', handlers);
  assert.match(errors[0], /Allow microphone access/);
  assert.equal(sockets.length, 0);
});

test('null and non-event provider messages are ignored safely', async () => {
  const adapter = new ManagedVoiceAdapter();
  try {
    await adapter.start('ws://test', 'token', handlers);
    for (const value of [null, 1, 'text', {}]) sockets[0].event(value);
    assert.deepEqual(errors, []);
  } finally { adapter.dispose(); }
});
