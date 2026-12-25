'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function fixture(mode) {
  let now = 0, serial = 0;
  const timers = new Map(), sessions = [], devices = new EventTarget();
  function advance(ms) {
    const end = now + ms;
    while (timers.size) {
      const [id, { at, callback }] = [...timers].sort((a,b) => a[1].at - b[1].at)[0];
      if (at > end) break;
      now = at;
      timers.delete(id);
      callback();
    }
    now = end;
  }
  class AudioContext {
    constructor() {
      if (mode === 'error') throw new Error('Web Audio unavailable');
      sessions.push(this);
      this.origin = now;
      this.state = mode === 'stalled' ? 'suspended' : 'running';
    }
    get currentTime() { return (now - this.origin) / 1000; }
    getOutputTimestamp() {
      if (mode === 'noClock') throw new Error('no clock');
      return { contextTime: mode === 'stalled' ? 0 : Math.max(0, this.currentTime - 0.12) };
    }
    resume() { return this.state === 'running' ? Promise.resolve() : new Promise(() => {}); }
    close() { this.state = 'closed'; return Promise.resolve(); }
    createConstantSource() {
      return {offset: { value:1 }, connect() {}, start() { assert.equal(this.offset.value, 0); }, stop() {}, disconnect() {}};
    }
  }
  const env = vm.createContext({
    AudioContext, Date: { now: () => now }, performance: {now: () => now},
    navigator: {mediaDevices: devices},
    setTimeout: (callback, ms) => { timers.set(++serial, {callback, at: now + ms}); return serial; },
    clearTimeout: id => timers.delete(id)
  });
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'audio-output.js'), 'utf8'), env);
  return { output: env.QTOutput, advance, sessions, timers, devices };
}

test('the output clock can lag behind rendering, the lead-in stays open until released', async () => {
  const {output, advance, sessions, timers} = fixture();
  let passed = false;
  const preparation = output.open(450);
  preparation.ready.then(() => { passed = true; });
  advance(550);
  await Promise.resolve();
  assert.equal(passed, false);
  advance(50);
  await preparation.ready;
  assert.equal(sessions[0].state, 'running');
  preparation.close();
  assert.equal(sessions[0].state, 'closed');
  assert.equal(timers.size, 0);
});

test('a suspended context cannot indefinitely block Chrome TTS', async () => {
  const {output, advance, timers} = fixture('stalled');
  const preparation = output.open(450);
  advance(830);
  await preparation.ready;
  preparation.close();
  assert.equal(timers.size, 0);
});

test('unavailable Web Audio and missing output timestamp both allow progress', async () => {
  for (const mode of ['error', 'noClock']) {
    const {output, advance} = fixture(mode);
    const preparation = output.open(450);
    advance(450);
    await preparation.ready;
    preparation.close();
  }
});

test('cancelling preparation does not mark a cold device warm or retain a timer', async () => {
  const {output, advance, sessions, timers} = fixture();
  const pending = output.open(850);
  advance(50);
  pending.close();
  pending.close();
  await pending.ready;
  assert.equal(timers.size, 0);
  const next = output.open(850);
  assert.equal(sessions.length, 2);
  next.close();
  assert.ok(sessions.every(s => s.state === 'closed'));
});

test('only confirmed playback skips preparation, never skipping dictionary decoding', async () => {
  const {output, advance, sessions, devices} = fixture();
  output.open(0).close();
  assert.equal(sessions.length, 0);
  output.confirmed();
  advance(14000);
  output.open(450).close();
  assert.equal(sessions.length, 0);
  const dictionary = output.open(450, true);
  assert.ok(dictionary.context);
  assert.equal(dictionary.preparing, false);
  dictionary.close();
  advance(1000);
  const cold = output.open(450);
  assert.ok(cold.preparing);
  cold.close();
  output.confirmed();
  devices.dispatchEvent(new Event('devicechange'));
  const changed = output.open(450);
  assert.ok(changed.preparing);
  changed.close();
});
