'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const settings = fs.readFileSync(path.join(__dirname, '..', 'settings.js'), 'utf8');
const css = fs.readFileSync(path.join(__dirname, '..', 'settings.css'), 'utf8');

test('settings navigation preserves sidebar and per-page scroll positions', () => {
  assert.match(settings, /const pageScroll = Object\.create\(null\)/);
  assert.ok(settings.includes("const navScrollTop = $('#side .nav-groups')?.scrollTop || 0"));
  assert.match(settings, /pageScroll\[page\] = \$\('#main'\)\.scrollTop/);
  assert.match(settings, /m\.scrollTop = pageScroll\[page\] \|\| 0/);
  assert.match(settings, /if \(nextPage === page\) return/);
});

test('dashboard scroll containers keep stable native scrolling without visible scrollbars', () => {
  assert.match(css, /#side\{[^}]*height:100%;min-height:0;overflow:hidden/);
  assert.match(css, /\.nav-groups\{[^}]*overscroll-behavior:contain/);
  assert.match(css, /#main\{[^}]*min-height:0;[^}]*overscroll-behavior:contain/);
  assert.match(css, /html,body,#main,#side \.nav-groups\{[^}]*scrollbar-width:none[^}]*scroll-behavior:auto/);
  assert.match(css, /html::-webkit-scrollbar,body::-webkit-scrollbar,#main::-webkit-scrollbar,#side \.nav-groups::-webkit-scrollbar\{display:none/);
  assert.doesNotMatch(css, /#main\{[^}]*scroll-behavior:smooth/);
  assert.doesNotMatch(css, /\.nav-groups\{[^}]*scroll-behavior:smooth/);
});
