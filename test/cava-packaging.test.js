'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const packageJson = require('../package.json');

const cavaDir = path.join(__dirname, '..', 'resources', 'cava');

test('CAVA and its corresponding source and notices are included as extra resources', () => {
  const resource = packageJson.build.extraResources.find(item => item.from === 'resources/cava' && item.to === 'cava');
  assert.ok(resource);
  assert.ok(packageJson.build.files.includes('!resources/cava/**'));
  for (const file of [
    'cava.exe',
    'config.ini',
    'CAVA-LICENSE.txt',
    'FFTW-COPYING.txt',
    'THIRD_PARTY_NOTICES.txt',
    'source/cava-1.0.0.tar.gz',
    'source/fftw-3.3.10.tar.gz'
  ]) {
    assert.ok(fs.statSync(path.join(cavaDir, file)).size > 0, `${file} should be bundled`);
  }
});

test('CAVA is default-off and captures system output to bounded raw ASCII frames', () => {
  const main = fs.readFileSync(path.join(__dirname, '..', 'main.js'), 'utf8');
  const settings = fs.readFileSync(path.join(__dirname, '..', 'settings.js'), 'utf8');
  const config = fs.readFileSync(path.join(cavaDir, 'config.ini'), 'utf8');

  assert.match(main, /spectrum:\s*false/);
  assert.match(settings, /Audio visualizer[\s\S]*all system audio/);
  assert.match(config, /bars\s*=\s*24/);
  assert.match(config, /method\s*=\s*raw/);
  assert.match(config, /data_format\s*=\s*ascii/);
  assert.match(config, /ascii_max_range\s*=\s*100/);
  assert.match(config, /raw_target\s*=\s*\/dev\/stdout/);
});
