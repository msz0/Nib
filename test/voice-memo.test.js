'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const island = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const main = fs.readFileSync(path.join(__dirname, '..', 'main.js'), 'utf8');

test('voice memo explicitly requests microphone access and offers speaker selection', () => {
  assert.match(island, /data-a="voiceRefresh">Allow mic & refresh/);
  assert.match(island, /getUserMedia\(\{audio:true\}\)/);
  assert.match(island, /data-a="voiceSelectOutput">Choose speaker/);
  assert.match(island, /selectOutput\.call\(navigator\.mediaDevices\)/);
});

test('voice memo records and plays through the selected devices', () => {
  assert.match(island, /micSettings\.deviceId=\{exact:input\}/);
  assert.match(island, /selectOutput\.call\(navigator\.mediaDevices,\{deviceId:selected\}\)/);
  assert.match(island, /if\(!selected\|\|selected==='default'\)selected=localStorage\.getItem\('nib:output'\)\|\|'default'/);
  assert.match(island, /await audio\.setSinkId\(selected\)/);
});

test('audio permissions are limited to the main Nib frame', () => {
  assert.match(main, /details\?\.isMainFrame !== true\) return callback\(false\);[\s\S]*permission === 'media' \|\| permission === 'speaker-selection'/);
  assert.match(main, /details\?\.isMainFrame !== true\) return false;[\s\S]*permission === 'media' \|\| permission === 'speaker-selection'/);
});
