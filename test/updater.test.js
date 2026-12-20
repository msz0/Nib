'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { versionAtLeast } = require('../updater');

test('versionAtLeast compares release and prerelease versions', () => {
  assert.equal(versionAtLeast('0.4.2', '0.4.1'), true);
  assert.equal(versionAtLeast('0.4.2-beta.2', '0.4.2-beta.1'), true);
  assert.equal(versionAtLeast('0.4.2-beta.1', '0.4.2'), false);
  assert.equal(versionAtLeast('invalid', '0.4.2'), false);
});
