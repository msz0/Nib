'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const settings = fs.readFileSync(path.join(__dirname, '..', 'settings.js'), 'utf8');
const island = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const icons = require('../icons');

test('Cat has its own Settings category with a cat icon', () => {
  assert.match(settings, /\['cat', 'Cat', 'cat'\]/);
  assert.match(settings, /cat\(\) \{/);
  assert.ok(icons.stroke.cat);
  const islandPage = settings.slice(settings.indexOf('island() {'), settings.indexOf('music() {'));
  assert.doesNotMatch(islandPage, /catStudio|catColorEditor/);
});

test('personality choices give distinct expressions and update their descriptions', () => {
  for (const personality of ['friendly', 'playful', 'sleepy', 'grumpy', 'minimal']) {
    assert.ok(settings.includes(`${personality}:`), `Missing ${personality} description`);
    assert.ok(island.includes(`cat-${personality}`), `Missing ${personality} island behavior`);
  }
  assert.match(island, /personality==='playful'/);
});

test('Pet Nib action opens the island and triggers the existing pet response', () => {
  assert.match(settings, /S\.catPlaySignal=\(Number\(S\.catPlaySignal\)\|\|0\)\+1/);
  assert.match(island, /previousCatPlaySignal !== undefined/);
  assert.match(island, /pinned = true;\s*hover = true;\s*tab = 'home';\s*petCat\(\)/);
});
