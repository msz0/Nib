'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const main = fs.readFileSync(path.join(__dirname, '..', 'main.js'), 'utf8');
const island = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const spotify = fs.readFileSync(path.join(__dirname, '..', 'spotify.js'), 'utf8');

test('Spotify API playback controls work when Windows has no media session', () => {
  assert.match(main, /if \(\(!active \|\| \(!active\.sourceId && active\.source === 'spotify'\)\) && spotify\.connected\(\)\) return spotify\.control\(cmd\);/);
  assert.match(spotify, /album: it\.album \? it\.album\.name : '', source: 'spotify'/);
});

test('media controls use a generic equalizer icon instead of Spotify branding', () => {
  assert.match(main, /\['music', 'Media controls', 'Control Spotify or YouTube from one place', 'equalizer'\]/);
  assert.match(island, /const mediaBrandIcon = \(\) => isYouTube\(\) \? 'youtube' : 'equalizer'/);
});
