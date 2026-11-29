'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

test('production T Chat page exists and calls the chat backend', () => {
  const root = path.join(__dirname, '..');
  const file = path.join(root, 'public', 'apps', 'chat.html');
  const html = fs.readFileSync(file, 'utf8');
  assert.match(html, /<title>T Chat/);
  assert.match(html, /\/api\/chat/);
  assert.match(html, /<script src="\/chat-theme\.js"><\/script>/);
  assert.ok(fs.existsSync(path.join(root, 'public', 'chat-theme.js')));
  assert.doesNotMatch(html, /body\s*\{[^}]*--(?:bg|panel|accent):/s, 'page styles must not override shared theme tokens');
  const scripts = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script\s*>/gi)]
    .map((match) => match[1].trim()).filter(Boolean);
  assert.ok(scripts.length, 'the page includes its chat client');
  for (const script of scripts) assert.doesNotThrow(() => new vm.Script(script));
  const ignored = spawnSync('git', ['check-ignore', '-q', 'public/apps/chat.html'], { cwd: root });
  assert.equal(ignored.status, 1, 'the production page must be included in deployments');
});

test('all T Chat logo and PWA icon references resolve to public assets', () => {
  const root = path.join(__dirname, '..');
  const html = fs.readFileSync(path.join(root, 'public', 'apps', 'chat.html'), 'utf8');
  const manifest = JSON.parse(fs.readFileSync(path.join(root, 'manifest-chat.json'), 'utf8'));
  const htmlIcons = [...html.matchAll(/(?:src|href)="(\/icons\/apps\/chat[^"]*)"/g)]
    .map((match) => match[1].split('?')[0]);
  const iconPaths = new Set([...htmlIcons, ...manifest.icons.map((icon) => icon.src)]);

  assert.ok(htmlIcons.length, 'the T Chat page declares its logo asset');
  for (const iconPath of iconPaths) {
    const file = path.join(root, 'public', iconPath.slice(1));
    assert.ok(fs.existsSync(file), `${iconPath} must exist in the public directory`);
  }
});

test('T Chat exposes downloadable themes and high-quality video settings', () => {
  const root = path.join(__dirname, '..');
  const html = fs.readFileSync(path.join(root, 'public', 'apps', 'chat.html'), 'utf8');
  assert.match(html, /id="stThemeFile"/);
  assert.match(html, /id="stThemeExport"/);
  assert.match(html, /id="stThemeImport"/);
  assert.match(html, /id="stVideoQuality"/);
  assert.match(html, /id="stBeauty"/);
  assert.match(html, /data-theme-color="background"/);
  assert.match(html, /data-theme-color="chatBackgroundAlt"/);
  assert.match(html, /captureStream\(/);
  assert.match(html, /1920/);
  assert.match(html, /maxBitrate/);
});

test('downloaded T Chat themes accept only the safe JSON colour palette', () => {
  const themeApi = require('../public/chat-theme.js');
  const parseTheme = themeApi.parse;
  const theme = {
    version: 1,
    name: 'Ocean',
    colors: {
      background: '#101820', panel: '#17232d', line: '#314554', text: '#eef7fb',
      muted: '#a8bbc6', accent: '#43b7d1', accentFill: '#087b94',
      chatBackground: '#102d3a', chatBackgroundAlt: '#0a202b'
    }
  };
  assert.equal(parseTheme(JSON.stringify(theme)).name, 'Ocean');
  assert.throws(() => parseTheme('<style>body{display:none}</style>'), /JSON/);
  assert.throws(() => parseTheme(JSON.stringify({ ...theme, colors: { ...theme.colors, accent: 'url(https://evil.test)' } })), /color/i);
  assert.throws(() => parseTheme(JSON.stringify({ ...theme, version: 2 })), /version/i);
  assert.throws(() => parseTheme(JSON.stringify({ ...theme, colors: { ...theme.colors, script: 'alert(1)' } })), /unsupported color/i);
  assert.equal(parseTheme(JSON.stringify({ ...theme, colors: { ...theme.colors, accent: '#abc' } })).colors.accent, '#aabbcc');

  const values = new Map();
  const style = { setProperty: (key, value) => values.set(key, value), removeProperty: key => values.delete(key) };
  themeApi.apply(theme, { style });
  assert.equal(values.get('--bg'), '#101820');
  assert.equal(values.get('--chat-wall-2'), '#0a202b');
  assert.equal(values.get('--chat-bubble-text'), '#eef7fb');
  themeApi.clear({ style });
  assert.equal(values.size, 0);
});