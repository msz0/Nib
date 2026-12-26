'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const { createCavaSpectrum } = require('../cava-spectrum');

class FakeChild extends EventEmitter {
  constructor() {
    super();
    this.stdout = new EventEmitter();
    this.killCalls = 0;
  }

  kill() {
    this.killCalls += 1;
    return true;
  }

  write(chunk) {
    this.stdout.emit('data', chunk);
  }
}

function createHarness(options = {}) {
  const child = new FakeChild();
  const frames = [];
  const errors = [];
  const process = createCavaSpectrum({
    executable: 'cava-bundled',
    args: ['-p', 'cava.conf'],
    spawn(executable, args, spawnOptions) {
      assert.equal(executable, 'cava-bundled');
      assert.deepEqual(args, ['-p', 'cava.conf']);
      assert.deepEqual(spawnOptions.stdio, ['ignore', 'pipe', 'ignore']);
      return child;
    },
    onFrame: (frame) => frames.push(frame),
    onError: (error) => errors.push(error),
    ...options,
  });
  return { child, frames, errors, process };
}

test('parses semicolon-delimited frames across arbitrary chunks', () => {
  const { child, frames, errors } = createHarness();
  child.write(Buffer.from('0;1;2;'));
  child.write(Buffer.from('3;4;5;6;7;8;9;10;11;12;13;14;15;16;17;18;19;20;21;22;'));
  child.write(Buffer.from('23;\r\n1;1;1;1;1;1;1;1;1;1;1;1;1;1;1;1;1;1;1;1;1;1;1;1;\n'));

  assert.deepEqual(frames[0], Array.from({ length: 24 }, (_, index) => index));
  assert.deepEqual(frames[1], Array(24).fill(1));
  assert.deepEqual(errors, []);
});

test('rejects invalid counts, malformed values, out-of-range values and oversized frames', () => {
  const { child, frames, errors } = createHarness({ maxFrameBytes: 64 });
  child.write('1;2\n');
  child.write(`${Array(23).fill('1').join(';')};wat\n`);
  child.write(`${Array(23).fill('1').join(';')};101\n`);
  child.write(`${'1'.repeat(65)}\n`);
  child.write(`${Array(24).fill('2').join(';')}\n`);

  assert.equal(frames.length, 1);
  assert.deepEqual(frames[0], Array(24).fill(2));
  assert.equal(errors.length, 4);
});

test('stop is idempotent and prevents future frames', () => {
  const { child, frames, process } = createHarness();
  process.stop();
  process.stop();
  child.write(`${Array(24).fill('1').join(';')}\n`);

  assert.equal(process.stopped, true);
  assert.equal(child.killCalls, 1);
  assert.equal(frames.length, 0);
});

test('child errors and unexpected exits stop the reader and report a failure once', () => {
  const errored = createHarness();
  const failure = new Error('spawn failed');
  errored.child.emit('error', failure);
  errored.child.write(`${Array(24).fill('1').join(';')}\n`);
  assert.equal(errored.process.stopped, true);
  assert.deepEqual(errored.errors, [failure]);
  assert.equal(errored.frames.length, 0);

  const exited = createHarness();
  exited.child.emit('close', 2, null);
  exited.child.emit('close', 2, null);
  assert.equal(exited.process.stopped, true);
  assert.equal(exited.errors.length, 1);
  assert.match(exited.errors[0].message, /code 2/);

  const cleanExit = createHarness();
  cleanExit.child.emit('close', 0, null);
  assert.equal(cleanExit.process.stopped, true);
  assert.match(cleanExit.errors[0].message, /code 0/);
});
