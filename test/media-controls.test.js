'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const media = require('../media');

const main = fs.readFileSync(path.join(__dirname, '..', 'main.js'), 'utf8');
const mediaSource = fs.readFileSync(path.join(__dirname, '..', 'media.js'), 'utf8');
const island = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const spotify = fs.readFileSync(path.join(__dirname, '..', 'spotify.js'), 'utf8');

test('playback and seek commands target the selected Windows media session only', () => {
  const control = main.slice(main.indexOf("ipcMain.handle('music:ctl'"), main.indexOf('const artCache'));
  const seek = main.slice(main.indexOf("ipcMain.handle('media:seek'"), main.indexOf("ipcMain.handle('media:volume:get'"));
  assert.match(control, /media\.nowPlaying\(selectedMediaId\)/);
  assert.match(control, /return active \? media\.control\(cmd, active\.sourceId\) : false/);
  assert.match(seek, /return active \? media\.seek\(position, active\.sourceId\) : false/);
  assert.match(mediaSource, /TicksPerSecond\);\$r=NzAw \(\$s\.TryChangePlaybackPositionAsync\(\$ticks\)\)/);
  assert.doesNotMatch(mediaSource, /TryChangePlaybackPositionAsync\(\[TimeSpan\]/);
  assert.doesNotMatch(control + seek, /spotify\.(control|seek)/);
  assert.doesNotMatch(spotify, /user-modify-playback-state|async function control|async function seek/);
});

test('native seek slider previews and seeks continuously while dragging', () => {
  const drag = island.slice(island.indexOf("isl.addEventListener('pointerdown'"), island.indexOf("isl.addEventListener('pointermove'"));
  const seekInput = island.slice(island.indexOf("pin.addEventListener('input'"), island.indexOf("pin.addEventListener('focusout'"));
  const seekCommit = island.slice(island.indexOf('function seekMediaToInput'), island.indexOf("document.addEventListener('pointercancel'"));
  assert.match(island, /<input class="bar" id="mediaProgress" type="range"/);
  assert.match(island, /e\.target\.id === 'mediaProgress'\) \{[\s\S]*mediaScrubbing = true;[\s\S]*paintMediaProgress/);
  assert.match(island, /e\.target\.id === 'mediaProgress'\) seekMediaToInput\(e\.target\)/);
  assert.match(island, /nib\.mediaSeek\(seconds\)/);
  assert.match(seekInput, /queueMediaSeek\(seconds\)/);
  assert.match(seekCommit, /queueMediaSeek\(seconds, true\)/);
  assert.match(seekCommit, /if \(mediaSeekInFlight\) return;\s*if \(immediate\)/);
  assert.match(seekCommit, /setTimeout\(flushMediaSeek, 50\)/);
  assert.match(island, /!mediaScrubbing && !mediaSeekInFlight && pendingMediaSeek === null/);
  assert.doesNotMatch(island, /mediaSeekFromPointer/);
  assert.match(drag, /closest\('button,input,textarea,select,a,summary,#menuBox,\[data-a\],#mediaProgress'\)/);
});

test('switching media players updates immediately and ignores stale poll results', () => {
  assert.match(island, /mediaSelectionRevision = 0/);
  assert.match(island, /const revision = \+\+mediaSelectionRevision/);
  assert.match(island, /title: player\.title,[\s\S]*?sourceId: player\.sourceId/);
  assert.match(island, /if \(revision !== mediaSelectionRevision\) return/);
});

test('per-app volume updates during input and the icon toggles mute', () => {
  const volumeInput = island.slice(island.indexOf("pin.addEventListener('input'"), island.indexOf("pin.addEventListener('focusout'"));
  const volumeCommit = island.slice(island.indexOf("document.addEventListener('change'"), island.indexOf('function paintMediaProgress'));
  const polling = island.slice(island.indexOf('async function pollNP()'), island.indexOf('let calT;'));
  assert.match(island, /class="media-volume-widget"/);
  assert.match(island, /media-volume-widget:hover input\[type=range\]\.media-volume-range/);
  assert.match(island, /media-volume-widget:focus-within input\[type=range\]\.media-volume-range/);
  assert.match(island, /media-volume-range::-webkit-slider-runnable-track\{height:3px/);
  assert.match(island, /slider\.style\.setProperty\('--volume-progress', percent \+ '%'\)/);
  assert.match(island, /id="appVolume" class="media-volume-range" type="range"/);
  assert.match(island, /\.ctl\{position:relative;display:flex;align-items:center;justify-content:center/);
  assert.match(island, /class="ctl"><div class="ctl-transport">[\s\S]*?data-k="next"/);
  assert.match(island, /media-volume-widget\{position:absolute;top:50%;right:0/);
  assert.match(island, /flex-direction:row-reverse/);
  assert.match(island, /id="appVolumeToggle" data-a="appVolumeToggle"/);
  assert.match(island, /const next = current > 0 \? 0 : Math\.max\(1, lastAppVolume \|\| 50\)/);
  assert.match(island, /nib\.mediaVolumeSet\(source, next \/ 100\)/);
  assert.match(volumeInput, /queueAppVolumeLevel\(value\)/);
  assert.match(volumeCommit, /queueAppVolumeLevel\(Number\(e\.target\.value\), true\)/);
  assert.match(island, /slider\.disabled = !mediaVolumeAvailable;/);
  assert.match(island, /if \(mediaVolumePending\) return;\s*if \(immediate\)/);
  assert.match(island, /trigger\.innerHTML = mediaVolumeIcon\(percent\)/);
  assert.match(island, /closest\('button,input,textarea,select,a,summary,#menuBox/);
  assert.doesNotMatch(island, /title="App volume \(not system volume\)"/);
  assert.match(polling, /refreshMediaVolume\(\)/);
});

test('media panel has a player switcher for active Windows sessions', () => {
  assert.match(island, /const mediaPlayerSection = \(\) =>/);
  assert.match(island, /Control player/);
  assert.match(island, /Follow active session/);
  assert.match(island, /mediaPlayers\.map\(player =>/);
  assert.match(island, /class="media-player-picker"/);
  assert.match(island, /data-media-player=/);
  assert.match(island, /nib\.mediaSelect\(next\)/);
  assert.match(island, /picker\.open = false/);
  assert.match(island, /@media\(max-width:340px\)\{\.media-player-trigger/);
  assert.doesNotMatch(island, /id="mediaPlayer"/);
  assert.match(main, /ipcMain\.handle\('media:players', \(\) => media\.players\(\)\)/);
});

test('session picker names common and otherwise identifiable media apps', () => {
  assert.equal(media.playerLabel('other', 'VideoLAN.VLC'), 'VLC');
  assert.equal(media.playerLabel('other', 'Microsoft.ZuneMusic_8wekyb3d8bbwe!App'), 'Windows Media Player');
  assert.equal(media.playerLabel('other', 'Acme.CustomPlayer!App'), 'Custom Player');
});

test('media controls use a generic equalizer icon instead of Spotify branding', () => {
  assert.match(main, /\['music', 'Media controls', 'Control Spotify or YouTube from one place', 'equalizer'\]/);
  assert.match(island, /const mediaBrandIcon = \(\) => isYouTube\(\) \? 'youtube' : 'equalizer'/);
});

test('now-playing discovery does not fall back to Spotify window-title scraping', () => {
  assert.doesNotMatch(media.nowPlaying.toString(), /NzTitle/);
  assert.doesNotMatch(main, /else if \(!m && spotify\.connected\(\)\)/);
});
