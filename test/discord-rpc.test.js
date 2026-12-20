'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { encodeFrame, FrameParser, makePkce, voiceUser } = require('../discord-rpc');

test('Discord RPC frames decode when split across socket chunks', () => {
  const frame = encodeFrame(1, { cmd: 'DISPATCH', evt: 'READY' });
  const parser = new FrameParser();

  assert.deepEqual(parser.push(frame.subarray(0, 5)), []);
  assert.deepEqual(parser.push(frame.subarray(5)), [{ opcode: 1, payload: { cmd: 'DISPATCH', evt: 'READY' } }]);
});

test('Discord RPC parser returns multiple frames from one chunk', () => {
  const parser = new FrameParser();
  const first = encodeFrame(1, { nonce: '1' });
  const second = encodeFrame(1, { nonce: '2' });

  assert.deepEqual(parser.push(Buffer.concat([first, second])), [
    { opcode: 1, payload: { nonce: '1' } },
    { opcode: 1, payload: { nonce: '2' } }
  ]);
});

test('Discord RPC parser rejects oversized and malformed frames', () => {
  const parser = new FrameParser();
  const oversized = Buffer.alloc(8);
  oversized.writeUInt32LE(1024 * 1024 + 1, 4);
  assert.throws(() => parser.push(oversized), /size limit/);

  const malformed = Buffer.alloc(10);
  malformed.writeUInt32LE(1, 0);
  malformed.writeUInt32LE(2, 4);
  malformed.write('xx', 8);
  assert.throws(() => new FrameParser().push(malformed), /invalid frame/);
});

test('PKCE challenge is derived from a unique verifier', () => {
  const first = makePkce();
  const second = makePkce();
  assert.notEqual(first.verifier, second.verifier);
  assert.match(first.challenge, /^[A-Za-z0-9_-]+$/);
  assert.notEqual(first.verifier, first.challenge);
});

test('voice member data is reduced to safe display fields', () => {
  assert.deepEqual(voiceUser(
    { id: '123', username: '<Name>', avatar: 'avatar_hash' },
    { self_mute: true, self_deaf: false },
    'Server name'
  ), {
    id: '123',
    username: '<Name>',
    nick: 'Server name',
    avatar: 'avatar_hash',
    mute: false,
    selfMute: true,
    deaf: false,
    selfDeaf: false,
    speaking: false
  });
  assert.equal(voiceUser({ id: '1', avatar: '../bad' }).avatar, '');
});
